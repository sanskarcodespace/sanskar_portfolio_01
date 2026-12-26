-- All times are absolute. Usage windows and recurrence are based on Asia/Kolkata.
alter table public.automation_control
 add column daily_limit int not null default 5 check(daily_limit between 1 and 30),
 add column monthly_limit int not null default 100 check(monthly_limit between 1 and 500),
 add column editorial boolean not null default true,
 add column optimize boolean not null default true,
 add column cadence text not null default 'off' check(cadence in ('off','daily','weekly','monthly')),
 add column research_at timestamptz,
 add column research_day int check(research_day between 1 and 31),
 add column topics jsonb not null default '[]',
 add column researched_at timestamptz,
 add column heartbeat timestamptz;
grant update(daily_limit,monthly_limit,editorial,optimize,cadence,research_at,research_day,topics,researched_at) on public.automation_control to authenticated;

create table public.editorial_calendar (
 id uuid primary key default gen_random_uuid(), brief jsonb not null, due timestamptz not null,
 state text not null check(state in ('planned','scheduled','running','complete','failed','cancelled')),
 job_id uuid references public.automation_jobs(id), error text, updated_at timestamptz not null default now()
);
create index editorial_due on public.editorial_calendar(due) where state='scheduled';
create table public.editorial_events (
 id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('research','generation','improvement')),
 started_at timestamptz not null default now(), tokens int check(tokens>=0), success boolean
);
create index editorial_time on public.editorial_events(started_at desc);
do $$
declare t text;
begin
 foreach t in array array['editorial_calendar','editorial_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update on public.%I to authenticated',t);
  execute format('create policy owner_access on public.%I for all to authenticated using ((select journal_private.is_owner())) with check ((select journal_private.is_owner()))',t);
 end loop;
end $$;



create function journal_private.automation_budget() returns trigger language plpgsql security definer set search_path='' as $$
declare c public.automation_control;
begin
 select * into c from public.automation_control for update;
 if c.paused then raise exception 'paused';end if;
 if (select count(*) from public.automation_runs where started_at>=date_trunc('day',now(),'Asia/Kolkata'))>=c.daily_limit then raise exception 'daily limit';end if;
 if (select count(*) from public.automation_runs where started_at>=date_trunc('month',now(),'Asia/Kolkata'))>=c.monthly_limit then raise exception 'monthly limit';end if;
 return new;
end $$;
create trigger automation_budget before insert on public.automation_runs for each row execute function journal_private.automation_budget();

-- The worker has a separate random capability. It has no login or table grants.
create table journal_private.editorial_clock (singleton boolean primary key default true check(singleton),key_hash bytea not null);
revoke all on journal_private.editorial_clock from public,anon,authenticated;
create function journal_private.is_clock() returns boolean language sql security definer stable set search_path='' as $$
 select exists(select from journal_private.editorial_clock c where c.key_hash=sha256(convert_to(nullif(current_setting('request.headers',true),'')::jsonb->>'x-portfolio-clock','UTF8'))
 and exists(select from public.admin_profiles where enabled))
$$;
revoke all on function journal_private.is_clock() from public,anon,authenticated;

create function public.take_editorial_turn(activity text) returns uuid language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
 if not journal_private.is_owner() and not journal_private.is_clock() then raise insufficient_privilege;end if;
 if (select paused from public.automation_control for update) then raise exception 'paused';end if;
 if activity='improvement' and (select count(*) from public.editorial_events where kind='improvement' and started_at>=date_trunc('day',now(),'Asia/Kolkata'))>=20
 or (select count(*) from public.editorial_events where started_at>now()-interval '1 minute')>=5 then raise exception 'request limit';end if;
 insert into public.editorial_events(kind) values(activity) returning id into ticket;return ticket;
end $$;
revoke all on function public.take_editorial_turn(text) from public,anon;
grant execute on function public.take_editorial_turn(text) to authenticated,anon;

-- Only the loopback clock may claim a due item. Skip locked rows, never replay an expired request.
create function public.claim_editorial_work() returns jsonb language plpgsql security definer set search_path='' as $$
declare plan public.editorial_calendar; c public.automation_control;
begin
 if not journal_private.is_clock() or not exists(select from public.admin_profiles where enabled) then raise insufficient_privilege;end if;
 update public.automation_control set heartbeat=now() where singleton returning * into c;
 if c.paused then return null;end if;
 update public.automation_runs set stage='failed',finished_at=now(),error='Run interrupted. Retry manually.'
 where finished_at is null and started_at<now()-interval '3 minutes';
 update public.editorial_calendar set state='failed',error='Interrupted. Check execution history.',updated_at=now()
 where state='running' and updated_at<now()-interval '4 minutes';
 if c.cadence<>'off' and c.research_at<=now() then
   update public.automation_control set research_at=now()+interval '1 day' where singleton;
   return jsonb_build_object('research',true,'control',c,'lease',now()+interval '1 day');
 end if;
 select * into plan from public.editorial_calendar where state='scheduled' and due<=now() order by due for update skip locked limit 1;
 if not found then return null;end if;
 update public.editorial_calendar set state='running',error=null,updated_at=now() where id=plan.id returning * into plan;
 return jsonb_build_object('plan',plan,'control',c);
end $$;
revoke all on function public.claim_editorial_work() from public,anon,authenticated;
grant execute on function public.claim_editorial_work() to anon;

create function public.begin_scheduled_draft(plan uuid, daily int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.editorial_calendar; j public.automation_jobs; r public.automation_runs;
begin
 if not journal_private.is_clock() then raise insufficient_privilege;end if;
 if (select paused from public.automation_control for update) then raise exception 'paused';end if;
 if (select count(*) from public.automation_runs where started_at>=date_trunc('day',now(),'Asia/Kolkata'))>=daily then raise exception 'daily limit';end if;
 select * into p from public.editorial_calendar where id=plan and state='running' and job_id is null and due<=now() for update;
 if not found then raise exception 'stale';end if;
 insert into public.automation_jobs(brief,fingerprint) values(p.brief,lower(regexp_replace(trim(p.brief->>'topic'),'[[:space:]]+',' ','g'))||':'||(p.brief->>'language')) returning * into j;
 update public.editorial_calendar set job_id=j.id where id=plan;
 insert into public.automation_runs(job_id,section,attempt,stage) values(j.id,-1,1,'dispatch') returning * into r;
 return jsonb_build_object('job',j,'run',r);
end $$;
revoke all on function public.begin_scheduled_draft(uuid,int) from public,anon,authenticated;
grant execute on function public.begin_scheduled_draft(uuid,int) to anon;

-- Only a claimed calendar job can use the clock's draft-only path. Keep write_issue owner-only.
create or replace function public.automation_step(run_id uuid, next_step text, problem text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not journal_private.is_owner() and not (journal_private.is_clock() and exists(
  select from public.automation_runs r join public.editorial_calendar p on p.job_id=r.job_id where r.id=run_id and p.state='running' and r.section=-1
 )) then raise insufficient_privilege;end if;
 if next_step<>'failed' and (select paused from public.automation_control) then raise exception 'paused';end if;
 update public.automation_runs set stage=next_step,error=left(problem,160),
 finished_at=case when next_step='failed' then now() end
 where id=run_id and finished_at is null and (next_step='failed' or
   (started_at>now()-interval '3 minutes' and (stage,next_step) in
    (('dispatch','research'),('research','outline'),('outline','compose'),('compose','save'))));
 if not found then raise exception 'stale';end if;
 if next_step='failed' then
  update public.editorial_calendar set state='failed',error=left(problem,160),updated_at=now()
  where job_id=(select job_id from public.automation_runs where id=run_id and section=-1);
 end if;
end $$;

create or replace function public.automation_finish(run_id uuid, doc jsonb, existing_tags uuid[], tag_names text[], report jsonb, posts jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.automation_jobs; r public.automation_runs; tags uuid[]:='{}'; label text; tag uuid; saved jsonb; article uuid;
 a public.articles; worker boolean:=journal_private.is_clock();
begin
 if not worker and not journal_private.is_owner() then raise insufficient_privilege;end if;
 if (select paused from public.automation_control for update) then raise exception 'paused';end if;
 select * into r from public.automation_runs where id=run_id and stage='save' and finished_at is null
   and started_at>now()-interval '3 minutes' for update;
 if not found then raise exception 'stale';end if;
 select * into j from public.automation_jobs where id=r.job_id and decision<>'archived' for update;
 if not found then raise exception 'stale';end if;
 if r.section<0 then
   if j.article_id is not null then raise exception 'stale';end if;
   foreach label in array tag_names loop
     insert into public.tags(name) values(label) on conflict do nothing;
     select id into tag from public.tags where lower(name)=lower(label) and archived_at is null;
     if tag is not null and not tag=any(tags) then tags=array_append(tags,tag);end if;
   end loop;
 else
   if worker or not exists(select from public.articles where id=j.article_id and status='draft' and updated_at=r.expected)
    then raise exception 'stale';end if;
   tags=existing_tags;
 end if;
 if worker then
   if not exists(select from public.editorial_calendar where job_id=j.id and state='running' and due<=now()) then raise insufficient_privilege;end if;
   select * into a from jsonb_populate_record(null::public.articles,doc);
   if a.title is distinct from j.brief->>'topic' or a.category_id is distinct from (j.brief->>'category')::uuid then raise exception 'stale';end if;
   insert into public.articles(title,slug,subtitle,description,author_id,author_name,category_id,content,excerpt,links,theme,emphasis,reading_minutes,seo_title,seo_description,design,status)
   values(a.title,a.slug,a.subtitle,a.description,(select id from public.admin_profiles where enabled),(select author_name from public.journal_settings),a.category_id,a.content,a.excerpt,a.links,a.theme,a.emphasis,a.reading_minutes,a.seo_title,a.seo_description,a.design,'draft') returning id into article;
   insert into public.article_tags(article_id,tag_id,position) select article,id,ord from unnest(tags) with ordinality as u(id,ord);
 else
   saved=public.write_issue(doc,tags,j.article_id,r.expected,'save',null);
   article=(saved->>'id')::uuid;
 end if;
 update public.automation_jobs set article_id=article,notes=report,
  social=case when r.section<0 then posts else social end,decision='review',approved_revision=null,updated_at=now() where id=j.id;
 update public.automation_runs set stage='complete',finished_at=now() where id=run_id;
 if r.section=-1 then update public.editorial_calendar set state='complete',error=null,updated_at=now() where job_id=j.id;end if;
 return article;
end $$;
grant execute on function public.automation_step(uuid,text,text),public.automation_finish(uuid,jsonb,uuid[],text[],jsonb,jsonb) to anon;


create function public.editorial_library(run_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not journal_private.is_clock() or not exists(select from public.automation_runs r join public.editorial_calendar p on p.job_id=r.job_id
 where r.id=run_id and r.stage='compose' and p.state='running' and r.started_at>now()-interval '3 minutes') then raise insufficient_privilege; end if;
 return jsonb_build_object('settings',(select jsonb_build_object('author_name',author_name) from public.journal_settings),
 'categories',(select jsonb_agg(c) from public.categories c where archived_at is null),
 'articles',coalesce((select jsonb_agg(x) from (select a.id,a.title,a.slug,a.subtitle,a.description,a.content,a.design,a.updated_at,a.edition_saved_at,a.status,
 exists(select from public.automation_jobs j where j.article_id=a.id and j.decision='approved' and j.approved_revision=a.updated_at) approved
 from public.articles a where a.status<>'archived') x),'[]'), 'tags','[]'::jsonb,'media','[]'::jsonb,'activity','[]'::jsonb);
end $$;
create function public.editorial_receipt(kind text, ref uuid, payload jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if not journal_private.is_clock() then raise insufficient_privilege;end if;
 if kind='research' then
  update public.automation_control set research_at=(payload->>'next')::timestamptz,topics=coalesce(payload->'topics',topics),
    researched_at=case when payload?'topics' then now() else researched_at end where cadence=payload->>'cadence' and research_at=(payload->>'lease')::timestamptz;
 elsif kind='event' then
  update public.editorial_events set tokens=(payload->>'tokens')::int,success=(payload->>'success')::boolean where id=ref and success is null;
 elsif kind='failed' then
  update public.editorial_calendar set state='failed',error=left(payload->>'error',170),updated_at=now() where id=ref and state='running';
 end if;
end $$;
revoke all on function public.editorial_library(uuid),public.editorial_receipt(text,uuid,jsonb) from public,authenticated;
grant execute on function public.editorial_library(uuid),public.editorial_receipt(text,uuid,jsonb) to anon;
notify pgrst,'reload schema';

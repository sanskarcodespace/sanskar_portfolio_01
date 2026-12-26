-- The hosted operator installs the destination and Vault key separately.
-- A local database has no destination, no cron jobs and no outbound requests.
create table journal_private.cloud_setup (
 singleton boolean primary key default true check(singleton),
 origin text not null check(origin ~ '^https://[a-z]{20}\.supabase\.co$'),
 secret_id uuid not null,
 drafts text not null default 'off' check(drafts in ('off','daily','weekly','monthly')),
 drafts_at timestamptz, drafts_day int,
 freshness text not null default 'off' check(freshness in ('off','daily','weekly','monthly')),
 freshness_at timestamptz, freshness_day int,
 reminders jsonb not null default '[]',
 checked_at timestamptz, last_seen timestamptz
);
alter table public.editorial_calendar add column series boolean not null default false;
create table journal_private.cloud_work (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('draft','research','freshness')),
 scheduled timestamptz not null, due timestamptz not null default now(),
 plan uuid references public.editorial_calendar, run uuid unique references public.automation_runs,
 state text not null default 'pending' check(state in ('pending','sent','working','failed','complete')),
 attempts int not null default 0 check(attempts between 0 and 3),
 request bigint, digest bytea, expires timestamptz, last_error text,
 event uuid references public.editorial_events, finished timestamptz, started timestamptz,
 unique(plan)
);
create index cloud_due on journal_private.cloud_work(due) where state='pending';
create unique index cloud_single on journal_private.cloud_work((true)) where state in ('sent','working');
create table journal_private.cloud_calls(
 id bigint generated always as identity primary key, work uuid not null references journal_private.cloud_work,
 started timestamptz not null default now(), request bigint, error text, claimed timestamptz,
 finished timestamptz, provider_at timestamptz, tokens int
);
create index cloud_recent on journal_private.cloud_calls(started);
alter table journal_private.cloud_setup enable row level security;
alter table journal_private.cloud_work enable row level security;
alter table journal_private.cloud_calls enable row level security;
revoke all on journal_private.cloud_setup,journal_private.cloud_work,journal_private.cloud_calls from public,anon,authenticated,service_role;

create function journal_private.next_ist(at_time timestamptz, cadence text, desired int)
returns timestamptz language plpgsql stable set search_path='' as $$
declare d timestamp:=at_time at time zone 'Asia/Kolkata'; firstday timestamp;
begin
 if cadence='off' or d is null then return null;end if;
 loop
  if cadence='monthly' then
   firstday:=date_trunc('month',d)+interval '1 month';
   d:=firstday + (least(desired,extract(day from firstday+interval '1 month - 1 day')::int)-1)*interval '1 day' + d::time;
  else d:=d+case cadence when 'weekly' then interval '7 days' else interval '1 day' end;end if;
  exit when d>now() at time zone 'Asia/Kolkata';
 end loop;
 return d at time zone 'Asia/Kolkata';
end $$;

-- A configured cloud database cannot be claimed by the loopback scheduler.
create or replace function journal_private.is_clock() returns boolean language sql security definer stable set search_path='' as $$
 select not exists(select from journal_private.cloud_setup)
 and exists(select from journal_private.editorial_clock c where c.key_hash=sha256(convert_to(nullif(current_setting('request.headers',true),'')::jsonb->>'x-portfolio-clock','UTF8'))
 and exists(select from public.admin_profiles where enabled))
$$;

create function journal_private.wakeup() returns void language plpgsql security definer set search_path='' as $$
declare active_job bigint; previous text; pattern text; upcoming timestamptz;
begin
 if not exists(select from journal_private.cloud_setup) then return;end if;
 perform pg_advisory_xact_lock(114102);
 select jobid,schedule into active_job,previous from cron.job where jobname='portfolio-editorial';
 if exists(select from journal_private.cloud_work where state in ('sent','working')) then
  pattern:='* * * * *';
 else
  select least(case when c.cadence<>'off' then c.research_at end,s.drafts_at,s.freshness_at,
     (select min(due) from public.editorial_calendar where state='scheduled' and not series),
     (select min(due) from journal_private.cloud_work where state='pending'))
   into upcoming from public.automation_control c cross join journal_private.cloud_setup s
   where not c.paused and exists(select from public.admin_profiles where enabled);
  if upcoming is not null then
   -- Check distant schedules hourly at their UTC minute. A missed slot recovers on the next check.
   pattern:=case when upcoming<=now()+interval '1 minute' then '*'
     else extract(minute from to_timestamp(ceil(extract(epoch from upcoming)/60)*60) at time zone 'UTC')::text end ||' * * * *';
  end if;
 end if;
 if pattern is null then
  if active_job is not null then perform cron.unschedule(active_job);end if;
 elsif active_job is null then
  perform cron.schedule('portfolio-editorial',pattern,'select journal_private.cloud_tick()');
 elsif previous<>pattern then perform cron.alter_job(active_job,schedule:=pattern);end if;
end $$;
create function journal_private.arm_cloud() returns trigger language plpgsql security definer set search_path='' as $$
begin perform journal_private.wakeup();return null;end $$;
create trigger arm_plan after insert or update or delete on public.editorial_calendar
for each statement execute function journal_private.arm_cloud();
create trigger arm_config after update of paused,cadence,research_at on public.automation_control
for each statement execute function journal_private.arm_cloud();

create function journal_private.cloud_failure(task uuid,problem text,transient boolean)
returns void language plpgsql security definer set search_path='' as $$
declare q journal_private.cloud_work; again boolean;
begin
 select * into strict q from journal_private.cloud_work where id=task for update;
 if q.state not in ('sent','working','pending') then return;end if;
 again:=transient and q.attempts<3;
 update journal_private.cloud_calls set error=left(problem,160),finished=now() where work=q.id and finished is null;
 update public.editorial_events set success=false where id=q.event and success is null;
 update journal_private.cloud_work set state=case when again then 'pending' else 'failed' end,
  plan=case when not again and q.run is null then null else plan end,
  digest=null,expires=null,last_error=left(problem,160),finished=case when not again then now() end,
  due=case when again then now()+case when q.attempts=1 then interval '1 minute' else interval '4 minutes' end else due end
  where id=q.id;
 update public.automation_runs set stage='failed',error=left(problem,160),finished_at=now() where id=q.run and finished_at is null;
 if not again then
  update public.editorial_calendar set state='failed',error=left(problem,160),updated_at=now() where id=q.plan;
 end if;
end $$;

create function journal_private.cloud_tick() returns void language plpgsql security definer set search_path='' as $$
declare s journal_private.cloud_setup; c public.automation_control; p public.editorial_calendar;
 q journal_private.cloud_work; r public.automation_runs; j public.automation_jobs;
 rid bigint; connection int; t text; secret text; body jsonb; series_due boolean; msg text; slot timestamptz;
begin
 if not pg_try_advisory_xact_lock(114101) then return;end if;
 select * into c from public.automation_control for update;
 select * into s from journal_private.cloud_setup for update;
 if not found then return;end if;
 select * into q from journal_private.cloud_work where state in ('sent','working') for update;
 if found then
  select status_code,headers->>'x-worker-failure' into connection,msg from net._http_response where id=q.request;
  if q.expires>now() and coalesce(connection,200)<400 then return;end if;
  perform journal_private.cloud_failure(q.id,case when connection>=400 then 'Worker HTTP '||connection||case when msg~'^(connection|decode|rpc-[0-9]{3}(-[A-Z0-9]{5,9})?)$' then ' · '||msg else '' end
    else 'Worker timed out. Check the last request.' end,
    not exists(select from journal_private.cloud_calls where work=q.id and provider_at is not null and finished is null));
 end if;
 if c.paused or not exists(select from public.admin_profiles where enabled) then
  perform journal_private.wakeup();return;
 end if;
 if c.cadence<>'off' and c.research_at<=now() then
  insert into journal_private.cloud_work(kind,scheduled) values('research',c.research_at);
  update public.automation_control set research_at=journal_private.next_ist(c.research_at,c.cadence,c.research_day) where singleton;
 end if;
 if s.freshness<>'off' and s.freshness_at<=now() then
  insert into journal_private.cloud_work(kind,scheduled) values('freshness',s.freshness_at);
  update journal_private.cloud_setup set freshness_at=journal_private.next_ist(s.freshness_at,s.freshness,s.freshness_day) where singleton;
 end if;
 series_due:=s.drafts<>'off' and s.drafts_at<=now();
 if series_due then
  update journal_private.cloud_setup set drafts_at=journal_private.next_ist(s.drafts_at,s.drafts,s.drafts_day) where singleton;
 end if;
 for p in select * from public.editorial_calendar where state='scheduled' and due<=now() and not series
   order by due for update skip locked limit 8 loop
   update public.editorial_calendar set state='running',updated_at=now() where id=p.id;
   insert into journal_private.cloud_work(kind,scheduled,plan) values('draft',p.due,p.id);
 end loop;
 if series_due then
  select * into p from public.editorial_calendar where series and state='scheduled' and due<=now()
    order by due,id for update skip locked limit 1;
  if found then
   update public.editorial_calendar set state='running',updated_at=now() where id=p.id;
   insert into journal_private.cloud_work(kind,scheduled,plan) values('draft',s.drafts_at,p.id);
  end if;
 end if;
 select * into q from journal_private.cloud_work where state='pending' and due<=now()
 order by due,id for update skip locked limit 1;
 perform journal_private.wakeup();
 if q.id is null then return;end if;
 if exists(select from journal_private.cloud_calls where started>now()-interval '55 seconds') then return;end if;
 if (select count(*) from journal_private.cloud_calls where started>=date_trunc('month',now(),'Asia/Kolkata'))>=1000 then
  perform journal_private.cloud_failure(q.id,'Monthly cloud invocation limit reached.',false);return;
 end if;
 if q.kind='draft' then
  begin
   if q.run is null then
    select * into strict p from public.editorial_calendar where id=q.plan and state='running' and job_id is null for update;
    insert into public.automation_jobs(brief,fingerprint) values(p.brief,
     lower(regexp_replace(trim(p.brief->>'topic'),'[[:space:]]+',' ','g'))||':'||(p.brief->>'language')) returning * into j;
    update public.editorial_calendar set job_id=j.id where id=p.id;
    insert into public.automation_runs(job_id,section,attempt,stage) values(j.id,-1,1,'dispatch') returning * into r;
   else
    select * into strict r from public.automation_runs where id=q.run for update;
    if r.stage='failed' and q.attempts>0 and r.attempt<3 then
      insert into public.automation_runs(job_id,section,attempt,expected,stage)
        values(r.job_id,r.section,r.attempt+1,r.expected,'dispatch') returning * into r;
    elsif r.stage<>'dispatch' or r.finished_at is not null then raise exception 'stale';end if;
   end if;
   select * into strict j from public.automation_jobs where id=r.job_id and decision<>'archived';
   update journal_private.cloud_work set run=r.id where id=q.id;
  exception when unique_violation then
   perform journal_private.cloud_failure(q.id,'Duplicate topic or active job. Review existing drafts.',false);return;
  when others then
   msg:=case when sqlerrm in ('daily limit','monthly limit','stale') then sqlerrm else 'Check the draft, schedule or generation limits.' end;
   perform journal_private.cloud_failure(q.id,msg,false);return;
  end;
 end if;
 select decrypted_secret into strict secret from vault.decrypted_secrets where id=s.secret_id;
 t:=encode(extensions.gen_random_bytes(32),'hex');
 body:=jsonb_build_object('id',q.id,'ticket',t);
 rid:=net.http_post(url:=s.origin||'/functions/v1/portfolio-editorial',
  headers:=jsonb_build_object('Content-Type','application/json','X-Portfolio-Signature',
   encode(extensions.hmac(q.id::text||':'||t,secret,'sha256'),'hex')),body:=body,timeout_milliseconds:=110000);
 insert into journal_private.cloud_calls(work,request) values(q.id,rid);
 update journal_private.cloud_work set state='sent',started=now(),attempts=attempts+1,
    digest=extensions.digest(t,'sha256'),expires=now()+interval '135 seconds',request=rid,event=null where id=q.id;
 perform journal_private.wakeup();
end $$;

create function journal_private.cloud_save(run_key uuid, result jsonb) returns uuid
 language plpgsql security definer set search_path='' as $$
declare r public.automation_runs; j public.automation_jobs; a public.articles; target uuid;
 label text; tag uuid; tags uuid[]:='{}';
begin
 select * into strict r from public.automation_runs where id=run_key and finished_at is null and stage='compose' for update;
 select * into strict j from public.automation_jobs where id=r.job_id and decision<>'archived' for update;
 select * into a from jsonb_populate_record(null::public.articles,result->'doc');
 if r.section<0 then
  if j.article_id is not null or a.title is distinct from j.brief->>'topic' or a.category_id is distinct from (j.brief->>'category')::uuid then raise exception 'stale';end if;
  insert into public.articles(title,slug,subtitle,description,author_id,author_name,category_id,content,excerpt,links,theme,emphasis,reading_minutes,seo_title,seo_description,design,status)
   values(a.title,a.slug,a.subtitle,a.description,(select id from public.admin_profiles where enabled),(select author_name from public.journal_settings),a.category_id,a.content,a.excerpt,a.links,a.theme,a.emphasis,a.reading_minutes,a.seo_title,a.seo_description,a.design,'draft') returning id into target;
  for label in select jsonb_array_elements_text(result->'names') limit 12 loop
   insert into public.tags(name) values(label) on conflict do nothing;
   select id into tag from public.tags where lower(name)=lower(label) and archived_at is null;
   if tag is not null and not tag=any(tags) then tags=array_append(tags,tag);end if;
  end loop;
  insert into public.article_tags(article_id,tag_id,position) select target,id,ord from unnest(tags) with ordinality as u(id,ord);
 else
  update public.articles set content=a.content,excerpt=a.excerpt,reading_minutes=a.reading_minutes
   where id=j.article_id and status='draft' and origin_key is null and updated_at=r.expected returning id into target;
  if not found then raise exception 'stale';end if;
 end if;
 update public.automation_jobs set article_id=target,notes=result->'notes',
  social=case when r.section<0 then result->'posts' else social end,
  decision='review',approved_revision=null,approved_tags=null,updated_at=now() where id=j.id;
 update public.automation_runs set stage='complete',finished_at=now() where id=r.id;
 update public.editorial_calendar set state='complete',error=null,updated_at=now() where job_id=j.id and r.section=-1;
 return target;
end $$;

-- The queue ticket expires and can be claimed once. The proof never travels in pg_net.
create function public.portfolio_worker(task uuid,ticket text,proof text,action text,payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare q journal_private.cloud_work; c public.automation_control; s journal_private.cloud_setup;
 r public.automation_runs; j public.automation_jobs; item jsonb; secret text; ev uuid; used int; reason text;
begin
 if length(ticket) is distinct from 64 or length(proof) is distinct from 64 or pg_column_size(payload)>1500000 then raise insufficient_privilege;end if;
 select * into q from journal_private.cloud_work where id=task and digest=extensions.digest(ticket,'sha256') and expires>now();
 if not found then raise insufficient_privilege;end if;
 select * into c from public.automation_control for update;
 select * into s from journal_private.cloud_setup for update;
 select decrypted_secret into strict secret from vault.decrypted_secrets where id=s.secret_id;
 if encode(extensions.hmac('worker:'||task::text||':'||ticket,secret,'sha256'),'hex') is distinct from proof then raise insufficient_privilege;end if;
 select * into q from journal_private.cloud_work where id=task and digest=extensions.digest(ticket,'sha256') and expires>clock_timestamp() for update;
 if not found or not exists(select from public.admin_profiles where enabled) then raise insufficient_privilege;end if;
 if c.paused then
  perform journal_private.cloud_failure(task,'Paused before completion. Retry after resuming.',false);
  perform journal_private.wakeup();return null;
 end if;
 if action='claim' and q.state='sent' then
  update journal_private.cloud_setup set last_seen=now() where singleton;
  update journal_private.cloud_work set state='working' where id=q.id;
  update journal_private.cloud_calls set claimed=now() where work=q.id and finished is null;
  if q.kind='freshness' then return jsonb_build_object('kind',q.kind);end if;
  if q.kind='research' then
   insert into public.editorial_events(kind) values('research') returning id into ev;
   update journal_private.cloud_work set event=ev where id=q.id;
   return jsonb_build_object('kind',q.kind);
  end if;
  update public.automation_runs set stage='research' where id=q.run and stage='dispatch' and finished_at is null returning * into r;
  if not found then raise exception 'stale';end if;
  select * into strict j from public.automation_jobs where id=r.job_id and decision<>'archived';
  return jsonb_build_object('kind',q.kind,'run',r,'job',j,'editorial',c.editorial,'optimize',c.optimize);
 end if;
 if q.state<>'working' then raise insufficient_privilege;end if;
 if action='library' and q.kind='draft' then
   update public.automation_runs set stage='compose' where id=q.run and stage='research' and finished_at is null returning * into r;
   if not found then raise exception 'stale';end if;
   select * into strict j from public.automation_jobs where id=r.job_id and decision<>'archived';
   return jsonb_build_object('settings',(select jsonb_build_object('author_name',author_name) from public.journal_settings),
    'categories',(select jsonb_agg(ca) from public.categories ca where archived_at is null),
    'articles',coalesce((select jsonb_agg(x) from (select a.id,a.title,a.slug,a.subtitle,a.description,a.content,a.design,a.seo_title,a.updated_at,a.edition_saved_at,a.status,a.origin_key,a.published_at,
       exists(select from public.automation_jobs z where z.article_id=a.id and z.decision='approved' and z.approved_revision=a.updated_at) approved
       from public.articles a where a.status<>'archived' and a.id is distinct from j.article_id) x),'[]'),
    'original',(select to_jsonb(a)||jsonb_build_object('tag_ids',coalesce((select jsonb_agg(tag_id order by position) from public.article_tags where article_id=a.id),'[]'))
       from public.articles a where a.id=j.article_id and a.origin_key is null and a.status='draft' and a.updated_at=r.expected),
    'editions',coalesce((select jsonb_agg(jsonb_build_object('article_id',e.article_id,'slug',e.slug,'header',e.header))
      from public.journal_editions e where e.available_at<=now() and (e.retired_at is null or e.retired_at>now()) and e.article_id is distinct from j.article_id),'[]'),
    'tags','[]'::jsonb,'media','[]'::jsonb,'activity','[]'::jsonb);
 end if;
 if action='provider' and q.kind='draft' and q.event is null then
   if not exists(select from public.automation_runs x join public.automation_jobs z on z.id=x.job_id
    where x.id=q.run and x.stage='compose' and z.brief->>'engine'='groq') then raise insufficient_privilege;end if;
   if (select count(*) from journal_private.cloud_calls where provider_at>=date_trunc('day',now(),'Asia/Kolkata'))>=12
      or exists(select from public.editorial_events where kind<>'research' and started_at>now()-interval '60 seconds') then
     return jsonb_build_object('blocked',true);
   end if;
   insert into public.editorial_events(kind) values('generation') returning id into ev;
   update journal_private.cloud_work set event=ev where id=q.id;
   update journal_private.cloud_calls set provider_at=now() where work=q.id and finished is null;
   return jsonb_build_object('blocked',false);
 end if;
 used:=(payload->>'tokens')::int;
 if action='fail' then
  reason:=coalesce(nullif(payload->>'message',''),'Worker error');
  perform journal_private.cloud_failure(task,reason,coalesce((payload->>'retry')::boolean,false));
 elsif action='finish' then
  if q.kind='draft' then
   perform journal_private.cloud_save(q.run,payload);
  elsif q.kind='research' then
   if jsonb_array_length(payload->'topics') not between 1 and 60 then raise exception 'invalid';end if;
   update public.automation_control set topics=payload->'topics',researched_at=now() where singleton;
  else
   update journal_private.cloud_setup set checked_at=now(),reminders=coalesce((select jsonb_agg(jsonb_build_object(
     'id',a.id,'title',a.title,'since',coalesce(a.edition_saved_at,a.published_at)))
     from public.articles a where a.status in ('published','scheduled') and exists(
      select from public.journal_editions e where e.article_id=a.id and e.available_at<=now() and (e.retired_at is null or e.retired_at>now()))
      and coalesce(a.edition_saved_at,a.published_at)<now()-interval '180 days'),'[]') where singleton;
  end if;
  update journal_private.cloud_work set state='complete',digest=null,expires=null,finished=now(),last_error=null where id=q.id;
  update journal_private.cloud_calls set finished=now() where work=q.id and finished is null;
 else raise insufficient_privilege;end if;
 update public.editorial_events set success=action='finish',tokens=used where id=q.event;
 update journal_private.cloud_calls set tokens=used where work=q.id and request=q.request;
 perform journal_private.wakeup();return jsonb_build_object('received',true);
end $$;
revoke all on function public.portfolio_worker(uuid,text,text,text,jsonb) from public,authenticated;
grant execute on function public.portfolio_worker(uuid,text,text,text,jsonb) to anon;

create function public.cloud_action(input jsonb) returns void language plpgsql security definer set search_path='' as $$
declare s journal_private.cloud_setup; task text:=input->>'action'; q journal_private.cloud_work;
 a timestamptz; cadence text; result jsonb; r public.automation_runs; c public.automation_control;
begin
 if not journal_private.is_owner() then raise insufficient_privilege;end if;
 select * into c from public.automation_control for update;
 select * into strict s from journal_private.cloud_setup for update;
 if task in ('drafts','freshness') then
  cadence:=input->>'cadence';a:=case when cadence='off' then null else (input->>'at')::timestamptz end;
  if cadence<>'off' and (a is null or a<=now() or not isfinite(a)) then raise exception 'future time required';end if;
  if task='drafts' then update journal_private.cloud_setup set drafts=cadence,drafts_at=a,drafts_day=extract(day from a at time zone 'Asia/Kolkata') where singleton;
  else update journal_private.cloud_setup set freshness=cadence,freshness_at=a,freshness_day=extract(day from a at time zone 'Asia/Kolkata') where singleton;end if;
  perform journal_private.wakeup();return;
 end if;
 if c.paused then raise exception 'paused';end if;
 if task='repeat' then
  select * into strict q from journal_private.cloud_work where id=(input->>'task')::uuid and kind<>'draft' and state='failed' and attempts<3 for update;
  update journal_private.cloud_work set state='pending',finished=null,due=now() where id=q.id;
 elsif task in ('start','retry','regenerate') then
   if exists(select from journal_private.cloud_work where kind='draft' and state in ('pending','sent','working')) then raise exception 'busy';end if;
   result:=public.automation_begin(case when task='start' then input->'brief' end,
     (input->>'job')::uuid,case when task='retry' then (input->>'run')::uuid end,
     case when task='regenerate' then (input->>'section')::int else -1 end,
     (input->>'revision')::timestamptz,least(12,c.daily_limit));
   select * into r from jsonb_populate_record(null::public.automation_runs,result->'run');
   insert into journal_private.cloud_work(kind,scheduled,run,attempts) values('draft',now(),r.id,r.attempt-1);
 else raise exception 'invalid';end if;
 perform journal_private.wakeup();
 perform journal_private.cloud_tick();
end $$;
create function public.cloud_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s journal_private.cloud_setup; c public.automation_control; stamp timestamptz:=date_trunc('month',now(),'Asia/Kolkata'); armed boolean;
begin
 if not journal_private.is_owner() then raise insufficient_privilege;end if;
 select * into s from journal_private.cloud_setup;
 if not found then return null;end if;
 select * into c from public.automation_control;
 select exists(select from cron.job where jobname='portfolio-editorial' and active) into armed;
 return jsonb_build_object('armed',armed,'seen',s.last_seen,'checked',s.checked_at,'reminders',s.reminders,
   'drafts',s.drafts,'drafts_at',s.drafts_at,'freshness',s.freshness,'freshness_at',s.freshness_at,
   'last',(select max(finished) from journal_private.cloud_work where state='complete'),
   'next',case when not c.paused then least(s.freshness_at,s.drafts_at,c.research_at,
     (select min(due) from public.editorial_calendar where state='scheduled' and not series),
     (select min(due) from journal_private.cloud_work where state='pending')) end,
   'calls',(select count(*) from journal_private.cloud_calls where started>=stamp),
   'requests',(select count(*) from journal_private.cloud_calls where provider_at>=stamp),
   'today',(select count(*) from journal_private.cloud_calls where provider_at>=date_trunc('day',now(),'Asia/Kolkata')),
   'tokens',(select coalesce(sum(tokens),0) from journal_private.cloud_calls where provider_at>=stamp),
   'pending',exists(select from journal_private.cloud_work where state in ('sent','working','pending')),
   'history',coalesce((select jsonb_agg(x) from (select w.id,w.kind,w.state,w.scheduled,w.started,w.finished,w.attempts,w.due,w.last_error,w.run,
     (select jsonb_agg(jsonb_build_object('at',h.started,'error',h.error,'tokens',h.tokens) order by h.started) from journal_private.cloud_calls h where h.work=w.id) calls
     from journal_private.cloud_work w order by coalesce(w.finished,w.started,w.scheduled) desc limit 30)x),'[]'));
end $$;
revoke all on function public.cloud_status(),public.cloud_action(jsonb) from public,anon;
grant execute on function public.cloud_status(),public.cloud_action(jsonb) to authenticated;
revoke all on function journal_private.next_ist(timestamptz,text,int),journal_private.wakeup(),
journal_private.arm_cloud(),journal_private.cloud_failure(uuid,text,boolean),journal_private.cloud_tick(),
journal_private.cloud_save(uuid,jsonb) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';

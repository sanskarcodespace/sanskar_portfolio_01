-- The owner reserves a run. Neither n8n nor the anonymous API can write a draft.
create table public.automation_control (
 singleton boolean primary key default true check (singleton), paused boolean not null default false
);
insert into public.automation_control default values;
create table public.automation_jobs (
 id uuid primary key default gen_random_uuid(),
 brief jsonb not null, fingerprint text not null,
 article_id uuid unique references public.articles(id) on delete restrict,
 decision text not null default 'review' check(decision in ('review','approved','rejected','archived')),
 approved_revision timestamptz, approved_tags uuid[],
 notes jsonb not null default '{}', social jsonb not null default '{}',
 updated_at timestamptz not null default now()
);
create unique index automation_unique on public.automation_jobs(fingerprint) where decision <> 'archived';
create table public.automation_runs (
 id uuid primary key default gen_random_uuid(),
 job_id uuid not null references public.automation_jobs(id),
 section int not null, expected timestamptz,
 attempt int not null check(attempt between 1 and 3),
 stage text not null check(stage in ('dispatch','research','outline','compose','save','complete','failed')),
 error text, started_at timestamptz not null default now(), finished_at timestamptz
);
create unique index automation_active on public.automation_runs(job_id) where finished_at is null;
create index automation_time on public.automation_runs(started_at desc);
do $$
declare t text;
begin
 foreach t in array array['automation_control','automation_jobs','automation_runs'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select journal_private.is_owner()))',t);
 end loop;
end $$;
grant update(paused) on public.automation_control to authenticated;
create policy owner_control on public.automation_control for update to authenticated
 using ((select journal_private.is_owner())) with check ((select journal_private.is_owner()));

create function public.automation_begin(payload jsonb, job uuid, retry uuid, part int, revision timestamptz, daily int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.automation_jobs; r public.automation_runs; n int:=1; stamp text;
begin
 if not journal_private.is_owner() then raise insufficient_privilege;end if;
 if (select paused from public.automation_control for update) then raise exception 'paused';end if;
 update public.automation_runs set stage='failed',error='Run expired',finished_at=now()
 where finished_at is null and started_at<now()-interval '3 minutes';
 if daily is null or daily not between 1 and 30 or (select count(*) from public.automation_runs
    where started_at>=date_trunc('day',now(),'Asia/Kolkata'))>=daily then raise exception 'daily limit';end if;
 if job is null then
   if payload is null or part<>-1 or retry is not null then raise exception 'invalid';end if;
   stamp=lower(regexp_replace(trim(payload->>'topic'),'[[:space:]]+',' ','g'))||':'||(payload->>'language');
   insert into public.automation_jobs(brief,fingerprint) values(payload,stamp) returning * into j;
 else
   select * into j from public.automation_jobs where id=job and decision<>'archived' for update;
   if not found then raise exception 'stale';end if;
   select * into r from public.automation_runs where job_id=job order by started_at desc limit 1;
   if retry is not null then
     if r.id is distinct from retry or r.stage<>'failed' or r.attempt>=3 then raise exception 'retry limit';end if;
     part=r.section;revision=r.expected;n=r.attempt+1;
   elsif part<0 or (r.stage='failed' and part=r.section and r.expected=revision) then raise exception 'use retry';end if;
   if (part<0)<>(j.article_id is null) then raise exception 'invalid';end if;
   if part>=0 and not exists(select from public.articles where id=j.article_id and status='draft' and updated_at=revision)
     then raise exception 'stale';end if;
 end if;
 insert into public.automation_runs(job_id,section,attempt,expected,stage) values(j.id,part,n,revision,'dispatch') returning * into r;
 return jsonb_build_object('job',j,'run',r);
end $$;

create function public.automation_step(run_id uuid, next_step text, problem text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not journal_private.is_owner() then raise insufficient_privilege;end if;
 if next_step<>'failed' and (select paused from public.automation_control) then raise exception 'paused';end if;
 update public.automation_runs set stage=next_step,error=left(problem,160),
 finished_at=case when next_step='failed' then now() end
 where id=run_id and finished_at is null and (next_step='failed' or
   (started_at>now()-interval '3 minutes' and (stage,next_step) in
    (('dispatch','research'),('research','outline'),('outline','compose'),('compose','save'))));
 if not found then raise exception 'stale';end if;
end $$;

create function public.automation_finish(run_id uuid, doc jsonb, existing_tags uuid[], tag_names text[], report jsonb, posts jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.automation_jobs; r public.automation_runs; tags uuid[]:='{}'; label text; tag uuid; saved jsonb; article uuid;
begin
 if not journal_private.is_owner() then raise insufficient_privilege;end if;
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
   if not exists(select from public.articles where id=j.article_id and status='draft' and updated_at=r.expected)
    then raise exception 'stale';end if;
   tags=existing_tags;
 end if;
 saved=public.write_issue(doc,tags,j.article_id,r.expected,'save',null);
 article=(saved->>'id')::uuid;
 update public.automation_jobs set article_id=article,notes=report,
  social=case when r.section<0 then posts else social end,decision='review',approved_revision=null,updated_at=now() where id=j.id;
 update public.automation_runs set stage='complete',finished_at=now() where id=run_id;
 return article;
end $$;

create function public.automation_review(job uuid, action text, revision timestamptz, changed timestamptz, posts jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare j public.automation_jobs; a public.articles;
begin
 if not journal_private.is_owner() then raise insufficient_privilege;end if;
 select * into j from public.automation_jobs where id=job and updated_at=changed and decision<>'archived' for update;
 if not found or exists(select from public.automation_runs where job_id=job and finished_at is null and started_at>now()-interval '3 minutes')
 then raise exception 'stale';end if;
 select * into a from public.articles where id=j.article_id and updated_at=revision for update;
 if (j.article_id is not null and not found) or (j.article_id is null and action<>'archive') then raise exception 'stale';end if;
 if action='social' then
  update public.automation_jobs set social=posts,updated_at=now() where id=job;
 elsif action='archive' then
  if a.status in ('scheduled','published') then raise exception 'withdraw first';end if;
  update public.articles set status='archived',archived_at=now() where id=a.id and status='draft';
  update public.automation_jobs set decision='archived',approved_revision=null,updated_at=now() where id=job;
 elsif action in ('approve','reject') and a.status<>'archived' then
  update public.automation_jobs set decision=case when action='approve' then 'approved' else 'rejected' end,
   approved_revision=case when action='approve' then revision end,
   approved_tags=array(select tag_id from public.article_tags where article_id=a.id order by position),
   updated_at=now() where id=job;
 else raise exception 'invalid';end if;
end $$;

-- Compare the approved working copy before the editor creates an edition.
create function journal_private.automation_gate() returns trigger language plpgsql security definer set search_path='' as $$
declare j public.automation_jobs; ignored text[]:=array['updated_at','status','approved_at','published_at','scheduled_at','edition_saved_at','archived_at'];
begin
 if tg_table_name='articles' then
  select * into j from public.automation_jobs where article_id=old.id;
  if not found then return new;end if;
  if new.edition_saved_at='infinity'::timestamptz then
    if j.decision<>'approved' or j.approved_revision is distinct from old.updated_at
      or (to_jsonb(old)-ignored) is distinct from (to_jsonb(new)-ignored)
      then raise exception 'editorial approval required' using errcode='P1090';end if;
  else
    update public.automation_jobs set decision=case when new.status='archived' then 'archived'
      when decision='rejected' then 'rejected' else 'review' end,approved_revision=null,updated_at=now() where id=j.id;
  end if;
 else
  select * into j from public.automation_jobs where article_id=new.article_id;
  if found and (j.decision<>'approved' or j.approved_tags is distinct from
     array(select tag_id from public.article_tags where article_id=new.article_id order by position))
     then raise exception 'editorial approval required' using errcode='P1090';end if;
 end if;
 return new;
end $$;
create trigger automation_approval before update on public.articles for each row execute function journal_private.automation_gate();
create trigger automation_edition before insert on public.journal_editions for each row execute function journal_private.automation_gate();
do $$
declare fn regprocedure;
begin
 foreach fn in array array['public.automation_begin(jsonb,uuid,uuid,integer,timestamptz,integer)'::regprocedure,
  'public.automation_step(uuid,text,text)'::regprocedure,
  'public.automation_finish(uuid,jsonb,uuid[],text[],jsonb,jsonb)'::regprocedure,
  'public.automation_review(uuid,text,timestamptz,timestamptz,jsonb)'::regprocedure] loop
 execute format('revoke all on function %s from public,anon',fn);
 execute format('grant execute on function %s to authenticated',fn);
 end loop;
end $$;
notify pgrst,'reload schema';

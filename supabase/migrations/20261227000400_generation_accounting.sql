begin;
-- Count reservations in IST without retaining article identifiers or relying on editable history.
create table if not exists journal_private.generation_days (
  day date primary key,
  attempts integer not null check (attempts > 0)
);
alter table journal_private.generation_days enable row level security;
alter table journal_private.analytics_keys enable row level security;
alter table journal_private.analytics_seen enable row level security;
alter table journal_private.editorial_clock enable row level security;
revoke all on journal_private.generation_days from public, anon, authenticated, service_role;

lock table public.automation_runs in share row exclusive mode;
insert into journal_private.generation_days(day,attempts)
select (stamp at time zone 'Asia/Kolkata')::date,count(*)
from (
  select started_at as stamp from public.automation_runs
  union all
  -- Historical cleanup detached draft work from its deleted runs. Each dispatch reserved one attempt.
  select h.started from journal_private.cloud_calls h
  join journal_private.cloud_work w on w.id=h.work
  where w.kind='draft' and w.run is null
) reservations group by 1 on conflict(day) do nothing;

create or replace function journal_private.attempt_counts() returns table(today int, month int)
language sql stable set search_path='' as $$
  with t as (select (now() at time zone 'Asia/Kolkata')::date as ist)
  select coalesce(sum(attempts) filter (where day=ist),0)::int,coalesce(sum(attempts),0)::int
  from journal_private.generation_days cross join t
  where day between date_trunc('month',ist::timestamp)::date and ist
$$;
revoke all on function journal_private.attempt_counts() from public,anon,authenticated,service_role;

create or replace function public.generation_usage() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not journal_private.is_owner() then raise insufficient_privilege; end if;
  return (select to_jsonb(u) from journal_private.attempt_counts() u);
end $$;
revoke all on function public.generation_usage() from public,anon;
grant execute on function public.generation_usage() to authenticated;

-- One transaction holds the control row across the limit check, reservation and run insertion.
create or replace function journal_private.automation_budget() returns trigger
language plpgsql security definer set search_path='' as $$
declare c public.automation_control; usage record;
begin
  select * into strict c from public.automation_control for update;
  if c.paused then raise exception 'paused';end if;
  select * into usage from journal_private.attempt_counts();
  if usage.today>=c.daily_limit or (usage.today>=12 and exists(select from journal_private.cloud_setup))
    then raise exception 'daily limit';end if;
  if usage.month>=c.monthly_limit then raise exception 'monthly limit';end if;
  insert into journal_private.generation_days as d(day,attempts)
  values ((now() at time zone 'Asia/Kolkata')::date,1)
  on conflict(day) do update set attempts=d.attempts+1;
  return new;
end $$;
notify pgrst,'reload schema';
commit;

-- Ingest credentials are scoped to one stream. No privileges on journal data.
create table journal_private.analytics_keys (
  stream text primary key check (stream in ('test','live')),
  digest bytea not null
);
create table journal_private.analytics_seen (
  day date not null,
  stream text not null,
  receipt text not null,
  primary key (day,stream,receipt)
);
revoke all on journal_private.analytics_keys,journal_private.analytics_seen from public,anon,authenticated;

create table public.analytics_totals (
  stream text not null check (stream in ('test','live')),
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  metric text not null check (metric in ('views','visitors','sessions','engaged','page','source',
    'device','browser','country','action','outcome','latency','related','reads','door','starts')),
  label text not null check (length(label)<=180),
  value bigint not null check (value>=0),
  primary key(stream,day,hour,metric,label)
);
alter table public.analytics_totals enable row level security;
revoke all on public.analytics_totals from public,anon,authenticated;
grant select on public.analytics_totals to authenticated;
create policy analytics_owner_read on public.analytics_totals for select to authenticated
 using ((select journal_private.is_owner()) and day >= (now() at time zone 'Asia/Kolkata')::date - 179);

-- Only hourly counters and daily breakdowns survive the short deduplication window.
create function public.collect_portfolio_event(
  token text, channel text, receipt_id text, visitor_id text, session_id text,
  page_path text, event_kind text, dimensions jsonb
) returns boolean language plpgsql security definer set search_path='' as $$
declare
  local_time timestamp := now() at time zone 'Asia/Kolkata';
  today date := local_time::date;
  hh int := extract(hour from local_time);
  new_session boolean;
  new_visitor boolean;
  outcome text := dimensions->>'outcome';
begin
  if not exists(select 1 from journal_private.analytics_keys k where k.stream=channel
    and k.digest=extensions.digest(token,'sha256')) then raise insufficient_privilege; end if;
  if page_path like '/articles/%' and not exists(
    select 1 from public.journal_editions e where '/articles/'||e.slug=page_path
      and e.available_at<=now() and (e.retired_at is null or e.retired_at>now())
  ) then return false; end if;

  delete from journal_private.analytics_seen where day<today-1;
  delete from public.analytics_totals where day<today-179;
  insert into journal_private.analytics_seen values(today,channel,'e'||receipt_id) on conflict do nothing;
  if not found then return false; end if;
  insert into journal_private.analytics_seen values(today,channel,'v'||visitor_id) on conflict do nothing;
  new_visitor := found;
  insert into journal_private.analytics_seen values(today,channel,'s'||session_id) on conflict do nothing;
  new_session := found;

  insert into public.analytics_totals as t(stream,day,hour,metric,label,value)
  select channel,today,slot,metric,label,amount from (values
    (hh,'views','',1,event_kind='view'),
    (hh,'visitors','',1,new_visitor),
    (hh,'sessions','',1,new_session),
    (hh,'engaged','',(dimensions->>'seconds')::int,event_kind='engage'),
    (0,'page',page_path,1,event_kind='view'),
    (0,'source',dimensions->>'source',1,new_session),
    (0,'device',dimensions->>'device',1,new_session),
    (0,'browser',dimensions->>'browser',1,new_session),
    (0,'country',dimensions->>'country',1,new_session and dimensions ? 'country'),
    (0,'action',event_kind,1,event_kind not in ('view','engage','answer')),
    (0,'door',dimensions->>'project',1,event_kind='door'),
    (0,'reads',page_path,1,event_kind='complete'),
    (0,'starts','',1,event_kind='question' and dimensions->>'first'='true'),
    (0,'related','',1,event_kind='answer' and dimensions->>'related'='true'),
    (0,'outcome',outcome,1,event_kind='answer'),
    (0,'latency','',(dimensions->>'ms')::int,event_kind='answer' and outcome not in ('error','cancelled'))
  ) as m(slot,metric,label,amount,include) where include
  order by slot,metric,label
  on conflict (stream,day,hour,metric,label) do update set value=t.value+excluded.value;
  return true;
end $$;
revoke all on function public.collect_portfolio_event(text,text,text,text,text,text,text,jsonb) from public,authenticated;
grant execute on function public.collect_portfolio_event(text,text,text,text,text,text,text,jsonb) to anon;
notify pgrst, 'reload schema';

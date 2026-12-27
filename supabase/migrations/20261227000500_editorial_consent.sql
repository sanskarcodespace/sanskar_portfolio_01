begin;
-- No article or identity data. Each grant covers an exact session, revision and selection for three minutes.
create table journal_private.editorial_previews (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope ~ '^[a-f0-9]{64}$'),
  indices integer[] not null check (cardinality(indices) between 1 and 18),
  expires timestamptz not null default now()+interval '3 minutes'
);
alter table journal_private.editorial_previews enable row level security;
revoke all on journal_private.editorial_previews from public,anon,authenticated,service_role;

create function public.prepare_editorial_preview(scope_hash text, selection integer[]) returns uuid
language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
  if not journal_private.is_owner() then raise insufficient_privilege;end if;
  perform pg_advisory_xact_lock(114103);
  delete from journal_private.editorial_previews where expires<=now();
  if (select count(*) from journal_private.editorial_previews)>=32 then
    delete from journal_private.editorial_previews where id=(select id from journal_private.editorial_previews order by expires limit 1);
  end if;
  insert into journal_private.editorial_previews(scope,indices) values(scope_hash,selection) returning id into ticket;
  return ticket;
end $$;

create function public.consume_editorial_preview(ticket uuid,scope_hash text,selection integer[]) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if not journal_private.is_owner() then raise insufficient_privilege;end if;
  delete from journal_private.editorial_previews where id=ticket and scope=scope_hash and expires>clock_timestamp()
    and cardinality(selection) between 1 and 18 and indices @> selection;
  return found;
end $$;
revoke all on function public.prepare_editorial_preview(text,integer[]),public.consume_editorial_preview(uuid,text,integer[]) from public,anon;
grant execute on function public.prepare_editorial_preview(text,integer[]),public.consume_editorial_preview(uuid,text,integer[]) to authenticated;
notify pgrst,'reload schema';
commit;

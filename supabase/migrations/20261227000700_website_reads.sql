-- Reuse a public snapshot only when its version still matches the database.
create function public.read_site(known bigint)
returns table(version bigint,changed_at timestamptz,content jsonb)
language sql stable security invoker set search_path='' as $$
 select l.version,l.changed_at,case when known is distinct from l.version then l.content end
 from public.site_live l where l.id;
$$;
revoke all on function public.read_site(bigint) from public;
grant execute on function public.read_site(bigint) to anon,authenticated;
notify pgrst,'reload schema';

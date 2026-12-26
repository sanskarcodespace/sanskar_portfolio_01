-- Enrolling a verified factor immediately invalidates password-only access, including through REST.
create or replace function journal_private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.admin_profiles a
    join auth.sessions s on s.user_id = a.id
    where a.id = auth.uid() and a.enabled and s.id::text = auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after > now())
      and (auth.jwt()->>'aal' = 'aal2' or (
        not a.require_mfa and not exists (
          select from auth.mfa_factors f where f.user_id = a.id and f.status = 'verified'
        )
      ))
  )
$$;
revoke all on function journal_private.is_owner() from public, anon;
grant execute on function journal_private.is_owner() to authenticated;

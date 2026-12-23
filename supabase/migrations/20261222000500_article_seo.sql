-- Keep URL history on the released snapshot, under the same visibility policy as its text.
create index journal_history on public.journal_editions(article_id,available_at);

create function public.edition_metadata() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  first_release timestamptz;
  aliases text[];
begin
  select min(available_at), array_agg(distinct slug) filter (where slug <> new.slug)
  into first_release, aliases
  from public.journal_editions
  where article_id = new.article_id and available_at <= now()
    and (retired_at is null or retired_at > available_at);

  new.header := (new.header #- '{design,focus}') || jsonb_build_object(
    'published_at', coalesce(first_release,new.available_at),
    'updated_at', new.available_at,
    'aliases', coalesce(aliases, '{}'::text[])
  );
  return new;
end $$;
revoke all on function public.edition_metadata() from public, anon, authenticated;
create trigger edition_metadata before insert on public.journal_editions
for each row execute function public.edition_metadata();

-- A permanent redirect must never send a reader to a different author's article.
create function public.reserve_edition_slug() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('portfolio journal'),hashtext(new.slug));
  if exists(select from public.journal_editions where slug = new.slug
    and article_id <> new.id and (retired_at is null or retired_at > available_at))
  then raise unique_violation; end if;
  return new;
end $$;
revoke all on function public.reserve_edition_slug() from public, anon, authenticated;
create trigger reserve_edition_slug before insert or update of slug on public.articles
for each row execute function public.reserve_edition_slug();

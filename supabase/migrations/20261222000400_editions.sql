-- Articles remain the working copies. Only immutable editions are visible to readers.
alter table public.articles add column design jsonb not null default '{}'::jsonb,
 add column inline_ids uuid[] not null default '{}', add column edition_saved_at timestamptz;
alter policy published on public.articles using (
 edition_saved_at is null and status='published' and published_at<=now()
 and approved_at<=now() and archived_at is null and (scheduled_at is null or scheduled_at<=now())
);
create table public.journal_editions(
 id uuid primary key default gen_random_uuid(),
 article_id uuid not null references public.articles(id),
 slug text not null,
 available_at timestamptz not null,
 retired_at timestamptz,
 header jsonb not null, body jsonb not null, paths text[] not null,
 check(jsonb_typeof(header)='object')
);
create index edition_slug on public.journal_editions(slug,available_at);
alter table public.journal_editions enable row level security;
revoke all on public.journal_editions from public,anon,authenticated;
grant select on public.journal_editions to anon,authenticated;
create policy released on public.journal_editions for select to anon,authenticated
 using (available_at<=now() and (retired_at is null or retired_at>now()));
-- Only a released version's specific immutable WebP bytes are readable.
create policy edition_images on storage.objects for select to anon using (
 bucket_id='journal-private' and exists (
  select 1 from public.journal_editions e where storage.objects.name=any(e.paths)
 )
);
create function journal_private.edition_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='media_assets' then
  if new.archived_at is not null and exists(select from public.articles a where new.id=any(a.inline_ids)) then
    raise exception 'Inline image in use' using errcode='23503';
  end if;
  if (new.archived_at is not null or new.storage_path is distinct from old.storage_path)
    and exists(select from public.journal_editions where old.storage_path=any(paths) and (retired_at is null or retired_at>now())) then
    raise exception 'Image in release' using errcode='23503';
  end if;
 elsif tg_table_name='article_revisions' then
  new.snapshot=new.snapshot||jsonb_build_object('tag_ids',coalesce((select jsonb_agg(tag_id order by position) from public.article_tags where article_id=new.article_id),'[]'::jsonb));
 else
  if new.status in ('archived','draft') then
   update public.journal_editions set retired_at=now() where article_id=new.id and (retired_at is null or retired_at>now());
   new.edition_saved_at=null;new.scheduled_at=null;new.approved_at=null;new.published_at=null;
  elsif new.edition_saved_at='infinity'::timestamptz then
   new.edition_saved_at=new.updated_at;
  end if;
 end if;
 return new;
end $$;
-- This runs after guard, which assigns updated_at.
create trigger release_state before update or insert on public.articles for each row execute function journal_private.edition_guard();
create trigger release_media before update on public.media_assets for each row execute function journal_private.edition_guard();
create trigger revision_tags before insert on public.article_revisions for each row execute function journal_private.edition_guard();

create function public.write_issue(doc jsonb, tag_ids uuid[], issue uuid, expected timestamptz, intent text, release_time timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 a public.articles; prev public.articles; saved public.articles;
 release boolean=intent in ('publish','schedule');
 start_at timestamptz=case when intent='schedule' then release_time else now() end;
 active_ids uuid[]; media jsonb; files text[]; header jsonb;
begin
 if not journal_private.is_owner() then raise insufficient_privilege; end if;
 if intent is null or intent not in ('save','publish','schedule','unpublish','archive')
 or cardinality(tag_ids)>30 or octet_length(doc::text)>1500000 then raise exception 'invalid' using errcode='22023';end if;
 if intent='schedule' and (start_at is null or start_at<=now() or not isfinite(start_at)) then raise exception 'invalid date' using errcode='22023';end if;
 select * into a from jsonb_populate_record(null::public.articles,doc);
 -- Serialize slug reservations across work in progress and queued editions.
 perform pg_advisory_xact_lock(hashtext('portfolio journal'),hashtext(a.slug));
 if exists(select from public.journal_editions e where e.slug=a.slug and e.article_id is distinct from issue and (retired_at is null or retired_at>now())) then raise unique_violation;end if;
 if issue is not null then
  select * into prev from public.articles where id=issue and author_id=auth.uid() for update;
  if not found or prev.updated_at is distinct from expected or prev.status='archived' then raise serialization_failure;end if;
 else
  if intent in ('unpublish','archive') then raise exception 'missing' using errcode='22023';end if;
  prev.status='draft';
 end if;
 active_ids=array_remove(array_append(array_append(a.inline_ids,a.cover_id),a.social_id),null);
 perform from public.media_assets where id=any(active_ids) and archived_at is null for share;
 if exists(select from unnest(active_ids) i where not exists(select from public.media_assets m where m.id=i and archived_at is null)) then raise foreign_key_violation;end if;
 a.status=case intent when 'archive' then 'archived' when 'unpublish' then 'draft'
   when 'publish' then 'published' when 'schedule' then 'scheduled'
   else case when prev.status='scheduled' and prev.scheduled_at<=now() then 'published' else prev.status end end;
 if release then
  a.approved_at=now();a.published_at=start_at;a.scheduled_at=case when intent='schedule' then start_at end;
  a.edition_saved_at='infinity'::timestamptz;
 else
  a.approved_at=prev.approved_at;a.published_at=prev.published_at;a.scheduled_at=prev.scheduled_at;
  a.edition_saved_at=prev.edition_saved_at;
 end if;
 if issue is null then
  insert into public.articles(title,slug,subtitle,description,author_id,author_name,category_id,content,excerpt,links,cover_id,theme,emphasis,reading_minutes,featured,seo_title,seo_description,social_id,design,inline_ids,status,approved_at,published_at,scheduled_at,edition_saved_at)
  values(a.title,a.slug,a.subtitle,a.description,auth.uid(),a.author_name,a.category_id,a.content,a.excerpt,a.links,a.cover_id,a.theme,a.emphasis,a.reading_minutes,a.featured,a.seo_title,a.seo_description,a.social_id,a.design,a.inline_ids,a.status,a.approved_at,a.published_at,a.scheduled_at,a.edition_saved_at) returning * into saved;
 else
  update public.articles set title=a.title,slug=a.slug,subtitle=a.subtitle,description=a.description,author_name=a.author_name,
   category_id=a.category_id,content=a.content,excerpt=a.excerpt,links=a.links,cover_id=a.cover_id,theme=a.theme,emphasis=a.emphasis,
   reading_minutes=a.reading_minutes,featured=a.featured,seo_title=a.seo_title,seo_description=a.seo_description,social_id=a.social_id,
   design=a.design,inline_ids=a.inline_ids,status=a.status,approved_at=a.approved_at,published_at=a.published_at,scheduled_at=a.scheduled_at,
   archived_at=case when intent='archive' then now() end,edition_saved_at=a.edition_saved_at where id=issue returning * into saved;
  delete from public.article_tags where article_id=issue;
 end if;
 insert into public.article_tags(article_id,tag_id,position)
 select saved.id,id,ord from unnest(tag_ids) with ordinality as u(id,ord);
 if release then
  select coalesce(jsonb_object_agg(id,jsonb_build_object('url',coalesce(public_path,'/api/journal/media/'||storage_path),'alt',alt)),'{}'::jsonb),
   coalesce(array_agg(storage_path) filter(where storage_path is not null),'{}') into media,files from public.media_assets where id=any(active_ids);
  header= (to_jsonb(saved)-array['author_id','content','inline_ids','archived_at','edition_saved_at','approved_at','scheduled_at','created_at'])
   ||jsonb_build_object('media',media,'category',(select name from public.categories where id=a.category_id),
     'tags',coalesce((select jsonb_agg(t.name order by x.position) from public.article_tags x join public.tags t on t.id=x.tag_id where x.article_id=saved.id),'[]'::jsonb));
  -- Replace only a future release. The current edition stays readable up to the cutover.
  update public.journal_editions set retired_at=case when available_at>now() then now() else start_at end
    where article_id=saved.id and (retired_at is null or retired_at>now());
  insert into public.journal_editions(article_id,slug,available_at,header,body,paths)
    values(saved.id,saved.slug,start_at,header,saved.content,files);
 end if;
 return jsonb_build_object('id',saved.id,'volume',saved.volume,'status',saved.status,'updated_at',saved.updated_at,
  'scheduled_at',saved.scheduled_at,'published_at',saved.published_at,'edition_saved_at',saved.edition_saved_at);
end $$;
revoke all on function public.write_issue(jsonb,uuid[],uuid,timestamptz,text,timestamptz) from public,anon;
grant execute on function public.write_issue(jsonb,uuid[],uuid,timestamptz,text,timestamptz) to authenticated;
notify pgrst, 'reload schema';

-- Use a restricted service-only function for the initial import. Inserts are atomic per issue.
create function public.import_issue(doc jsonb,tag_ids uuid[]) returns void
language plpgsql security invoker set search_path='' as $$
declare a public.articles; new_id uuid;
begin
 select * into a from jsonb_populate_record(null::public.articles,doc);
 if a.origin_key is null then raise exception 'Missing source identifier'; end if;
 insert into public.articles(origin_key,slug,volume,title,subtitle,description,author_name,author_id,category_id,content,excerpt,links,cover_id,theme,emphasis,reading_minutes,featured,seo_title,seo_description)
 values(a.origin_key,a.slug,a.volume,a.title,a.subtitle,a.description,a.author_name,a.author_id,a.category_id,a.content,a.excerpt,a.links,a.cover_id,a.theme,a.emphasis,a.reading_minutes,a.featured,a.seo_title,a.seo_description)
 on conflict(origin_key) do nothing returning id into new_id;
 if new_id is not null then
  insert into public.article_tags(article_id,tag_id,position)
  select new_id,id,ord from unnest(tag_ids) with ordinality as u(id,ord);
 end if;
end $$;
revoke all on function public.import_issue(jsonb,uuid[]) from public,anon,authenticated;
grant execute on function public.import_issue(jsonb,uuid[]) to service_role;
notify pgrst,'reload schema';

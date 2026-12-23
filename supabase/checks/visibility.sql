-- Run through psql as the local operator on the original three-draft seed.
-- All rows are transaction-local. Nothing is published. No sequence is advanced.
begin;
do $$ begin
 if (select count(*) from public.articles where origin_key in ('fit','flow','qubit') and status='draft')<>3 then raise exception 'Expected three original drafts'; end if;
 if (select count(*) from public.articles where status='published')<>0 then raise exception 'Use a private seed only';end if;
 if exists(select from public.articles where volume>=2000000000) then raise exception 'Unexpected volume';end if;
end $$;
insert into public.articles(volume,title,slug,author_id,author_name,category_id,content,theme,reading_minutes,status,published_at,approved_at,scheduled_at)
 select 2000000000+n,'Visibility check','visibility-check-'||n,author_id,author_name,category_id,
 '{"chapters":[]}'::jsonb,'ink',1,case n when 4 then 'scheduled' else 'published' end,
 case n when 2 then now()+interval '1 day' else now() end,
 case n when 5 then now()+interval '1 day' else now() end,
 case when n in (3,4) then now()+interval '1 hour' end
 from public.articles cross join generate_series(1,5) n where origin_key='fit';
set local role anon;
do $$begin
 if (select count(*) from public.articles)<>1 or not exists(select from public.articles where slug='visibility-check-1') then raise exception 'Invalid visitor visibility';end if;
 if has_table_privilege('public.admin_profiles','SELECT') or has_table_privilege('public.admin_activity','SELECT') or has_table_privilege('public.media_assets','SELECT') or has_any_column_privilege('public.articles','INSERT,UPDATE') then raise exception 'Overbroad anonymous grants';end if;
end$$;
reset role;
set local role authenticated;
do $$begin
 if (select count(*) from public.articles)<>1 or exists(select from public.admin_profiles) or exists(select from public.article_revisions) then raise exception 'Nonowner access';end if;
 if has_column_privilege('public.articles','approved_at','UPDATE') or has_table_privilege('public.articles','DELETE') then raise exception 'Overbroad article grants';end if;
end$$;
rollback;
select 'Local visibility checks passed' as result;

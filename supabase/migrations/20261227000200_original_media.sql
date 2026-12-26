-- Preserve original file formats independently of the WebP-only upload bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('portfolio-originals','portfolio-originals',false,8388608,array['image/webp','image/jpeg','image/svg+xml']);

create policy portfolio_originals_read on storage.objects for select to authenticated
using (bucket_id = 'portfolio-originals' and (select journal_private.is_owner()));

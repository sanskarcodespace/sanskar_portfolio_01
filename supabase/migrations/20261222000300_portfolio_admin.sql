-- Supabase manages the storage table. Preserve the portfolio-only bucket,
-- roles and owner predicate while replacing the original policy labels.
create policy portfolio_journal_read on storage.objects for select to authenticated
 using (bucket_id='journal-private' and (select journal_private.is_owner()));
create policy portfolio_journal_upload on storage.objects for insert to authenticated
 with check (bucket_id='journal-private' and (select journal_private.is_owner()) and name ~ '^[0-9a-f-]{36}\.webp$');


drop policy studio_read on storage.objects;
drop policy studio_upload on storage.objects;

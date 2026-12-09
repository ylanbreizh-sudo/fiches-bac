drop policy if exists "fiches public read" on storage.objects;
create policy "fiches read published" on storage.objects for select to anon
using (bucket_id = 'fiches' and exists (select 1 from public.sheets s where s.file_path = storage.objects.name));
create policy "fiches read published or admin" on storage.objects for select to authenticated
using (bucket_id = 'fiches' and (exists (select 1 from public.sheets s where s.file_path = storage.objects.name) or (select public.has_role((select auth.uid()), 'admin'))));
create index if not exists sheets_file_path_idx on public.sheets(file_path);
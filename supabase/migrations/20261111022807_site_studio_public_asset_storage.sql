
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-studio-assets',
  'site-studio-assets',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp','image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "site studio owners upload assets for their own sites"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'site-studio-assets'
  and exists (
    select 1
    from public.site_projects as project
    where project.id::text = (storage.foldername(name))[1]
      and project.owner_user_id = (select auth.uid())
  )
);

create policy "site studio owners delete assets for their own sites"
on storage.objects for delete to authenticated
using (
  bucket_id = 'site-studio-assets'
  and exists (
    select 1
    from public.site_projects as project
    where project.id::text = (storage.foldername(name))[1]
      and project.owner_user_id = (select auth.uid())
  )
);

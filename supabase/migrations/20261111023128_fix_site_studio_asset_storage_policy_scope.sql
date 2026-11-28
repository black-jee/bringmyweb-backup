
drop policy if exists "site studio owners upload assets for their own sites" on storage.objects;
drop policy if exists "site studio owners delete assets for their own sites" on storage.objects;

create policy "site studio owners upload assets for their own sites"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'site-studio-assets'
  and exists (
    select 1
    from public.site_projects as project
    where project.id::text = split_part(objects.name, '/', 1)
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
    where project.id::text = split_part(objects.name, '/', 1)
      and project.owner_user_id = (select auth.uid())
  )
);

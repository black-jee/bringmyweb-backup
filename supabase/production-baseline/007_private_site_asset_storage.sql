-- Production baseline draft 007: private Site Studio asset bucket and owner-scoped Storage policies.
-- Not a Supabase migration. Depends on modules 001-006 and Supabase Storage being installed.
-- Production gets only the private bucket. The historical public bucket is intentionally absent.

begin;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'site-studio-assets-private',
  'site-studio-assets-private',
  false,
  3145728,
  array['image/jpeg','image/png','image/webp','image/avif']::text[]
)
on conflict (id) do nothing;

do $verify_bucket$
declare
  v_bucket storage.buckets%rowtype;
begin
  select * into v_bucket
  from storage.buckets
  where id = 'site-studio-assets-private';

  if not found
     or v_bucket.public is distinct from false
     or v_bucket.file_size_limit is distinct from 3145728
     or v_bucket.allowed_mime_types is distinct from array['image/jpeg','image/png','image/webp','image/avif']::text[] then
    raise exception 'site_studio_private_asset_bucket_configuration_mismatch';
  end if;
end;
$verify_bucket$;

-- The path format is exactly <project-uuid>/<opaque-asset-id>. No nested paths,
-- caller-selected bucket IDs, arbitrary project paths, or overwrite/delete policy.
create policy "site studio private asset owner upload"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'site-studio-assets-private'
  and owner_id = (select auth.uid()::text)
  and name ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/ast_[A-Za-z0-9_-]{8,80}$'
  and (select private.is_active_account_for_write())
  and exists (
    select 1
    from public.site_projects as project
    where project.id::text = split_part(objects.name, '/', 1)
      and project.owner_user_id = (select auth.uid())
  )
);

-- SELECT is required for owner preview and signed-URL creation. It does not
-- authorize public reads: the bucket is private and anon has no policy.
create policy "site studio private asset owner read"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'site-studio-assets-private'
  and owner_id = (select auth.uid()::text)
  and (select private.is_active_account())
  and exists (
    select 1
    from public.site_projects as project
    where project.id::text = split_part(objects.name, '/', 1)
      and project.owner_user_id = (select auth.uid())
  )
);

-- Deliberately no browser UPDATE or DELETE policy. Replacements use unique asset
-- IDs with upsert=false; deletion is handled by the audited service-role lifecycle.

comment on policy "site studio private asset owner upload" on storage.objects is
  'Allows active owners to upload new, uniquely named image assets only under their own Site Studio project.';
comment on policy "site studio private asset owner read" on storage.objects is
  'Allows active owners to read their own private Site Studio assets for editor previews and signed URLs.';

commit;

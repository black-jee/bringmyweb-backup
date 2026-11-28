-- PROPOSAL ONLY — do not apply until the public proxy and both frontend render paths are validated.
-- Private storage boundary for Site Studio customer assets.
-- Public visitor access is streamed only by the site-public-asset Edge Function,
-- which verifies the active published version and canonical entitlement predicate.

-- Fail safely if any existing object is oversized or has unknown size metadata.
-- Audit/resize those objects before retrying this proposal; do not delete them.
do $block$
declare
  v_bucket_found boolean;
begin
  select exists (
    select 1 from storage.buckets bucket
     where bucket.id = 'site-studio-assets'
  ) into v_bucket_found;

  if not v_bucket_found then
    raise exception 'site_studio_assets_bucket_missing';
  end if;

  if exists (
    select 1
      from storage.objects object
     where object.bucket_id = 'site-studio-assets'
       and case
         when object.metadata->>'size' ~ '^[0-9]+$'
           then (object.metadata->>'size')::bigint > 3145728
         else true
       end
  ) then
    raise exception 'site_studio_assets_size_preflight_failed';
  end if;

  -- Do not leave an anonymous SELECT/ALL policy behind when the bucket
  -- becomes private. Existing policy definitions must be reconciled first.
  if exists (
    select 1
      from pg_policies p
     where p.schemaname = 'storage'
       and p.tablename = 'objects'
       and p.cmd in ('SELECT', 'ALL')
       and p.roles && array['anon', 'public']::name[]
       and coalesce(p.qual, '') ilike '%site-studio-assets%'
  ) then
    raise exception 'site_studio_assets_anonymous_read_policy_present';
  end if;
end;
$block$;

update storage.buckets
   set public = false,
       file_size_limit = 3145728
 where id = 'site-studio-assets';

do $verify$
begin
  if not exists (
    select 1 from storage.buckets bucket
     where bucket.id = 'site-studio-assets'
       and bucket.public is false
       and bucket.file_size_limit = 3145728
  ) then
    raise exception 'site_studio_assets_private_bucket_verification_failed';
  end if;
end;
$verify$;

drop policy if exists "site studio owners read assets for their own sites" on storage.objects;
create policy "site studio owners read assets for their own sites"
on storage.objects for select to authenticated
using (
  bucket_id = 'site-studio-assets'
  and (select private.is_active_account())
  and exists (
    select 1
      from public.site_projects project
     where project.id::text = split_part(objects.name, '/', 1)
       and project.owner_user_id = (select auth.uid())
  )
);

-- Existing owner INSERT and DELETE policies remain in place.
-- No anonymous SELECT policy is created. Public access uses a no-store image proxy that checks entitlement and the active
-- published document on every request; editor previews use owner-signed URLs.

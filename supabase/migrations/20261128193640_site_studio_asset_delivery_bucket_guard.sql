begin;
-- A database flag alone must never expose assets while the Storage bucket remains public
-- or permits objects larger than the proxy's supported maximum.
create or replace function private.site_publication_release_ready()
returns boolean
language sql stable security definer
set search_path=''
as $function$
  select coalesce((
    select settings.public_enforcement_enabled
       and settings.private_asset_delivery_enabled
       and bucket.public is false
       and bucket.file_size_limit=3145728
       and bucket.allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
      from private.site_billing_enforcement_settings settings
      join storage.buckets bucket on bucket.id='site-studio-assets'
     where settings.singleton=true
  ),false);
$function$;
revoke all on function private.site_publication_release_ready() from public,anon,authenticated,service_role;

create or replace function public.site_public_asset_delivery_is_enabled()
returns boolean
language sql stable security definer
set search_path=''
as $function$
  select coalesce((
    select settings.private_asset_delivery_enabled
       and bucket.public is false
       and bucket.file_size_limit=3145728
       and bucket.allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
      from private.site_billing_enforcement_settings settings
      join storage.buckets bucket on bucket.id='site-studio-assets'
     where settings.singleton=true
  ),false);
$function$;
revoke all on function public.site_public_asset_delivery_is_enabled() from public,anon,authenticated;
grant execute on function public.site_public_asset_delivery_is_enabled() to service_role;
commit;

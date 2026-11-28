begin;
alter table private.site_billing_enforcement_settings
  add column if not exists preview_publishing_enabled boolean not null default false;

create or replace function private.site_preview_publishing_release_ready()
returns boolean language sql stable security definer set search_path=''
as $function$
 select coalesce((select settings.private_asset_delivery_enabled
   and settings.preview_publishing_enabled
   and bucket.public is false
   and bucket.file_size_limit=3145728
   and bucket.allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
   from private.site_billing_enforcement_settings settings
   join storage.buckets bucket on bucket.id='site-studio-assets-private'
   where settings.singleton=true),false);
$function$;
revoke all on function private.site_preview_publishing_release_ready() from public,anon,authenticated,service_role;
commit;

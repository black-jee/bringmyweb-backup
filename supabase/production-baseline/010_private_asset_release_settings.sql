-- Production baseline draft 010: fail-closed private asset release settings.
-- Forward-only candidate; not a Supabase migration and not applied to any live project.
-- Depends on 001_identity.sql, 007_private_site_asset_storage.sql and Supabase Storage.
-- This module does NOT implement billing entitlement or enable public delivery.

begin;

create table private.site_asset_release_settings (
  singleton boolean primary key default true check (singleton is true),
  public_enforcement_enabled boolean not null default false,
  private_asset_delivery_enabled boolean not null default false,
  preview_publishing_enabled boolean not null default false,
  updated_at timestamptz not null default pg_catalog.now()
);

insert into private.site_asset_release_settings (
  singleton,
  public_enforcement_enabled,
  private_asset_delivery_enabled,
  preview_publishing_enabled
)
values (true, false, false, false)
on conflict (singleton) do nothing;

alter table private.site_asset_release_settings enable row level security;
alter table private.site_asset_release_settings force row level security;
revoke all on table private.site_asset_release_settings
  from public, anon, authenticated, service_role;

create or replace function private.site_private_asset_bucket_is_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce((
    select bucket.public is false
       and bucket.file_size_limit = 3145728
       and bucket.allowed_mime_types @>
         array['image/jpeg','image/png','image/webp','image/avif']::text[]
      from storage.buckets as bucket
     where bucket.id = 'site-studio-assets-private'
  ), false);
$function$;

revoke all on function private.site_private_asset_bucket_is_ready()
  from public, anon, authenticated, service_role;

create or replace function private.site_preview_publishing_release_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce((
    select settings.private_asset_delivery_enabled
       and settings.preview_publishing_enabled
       and private.site_private_asset_bucket_is_ready()
      from private.site_asset_release_settings as settings
     where settings.singleton = true
  ), false);
$function$;

revoke all on function private.site_preview_publishing_release_ready()
  from public, anon, authenticated, service_role;

-- Exact RPC contract already used by site-public-asset/index.ts.
-- It deliberately reports false unless the private bucket and release switch
-- are both correct. It does not grant entitlement to any project.
create or replace function public.site_public_asset_delivery_is_enabled()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce((
    select settings.private_asset_delivery_enabled
       and private.site_private_asset_bucket_is_ready()
      from private.site_asset_release_settings as settings
     where settings.singleton = true
  ), false);
$function$;

revoke all on function public.site_public_asset_delivery_is_enabled()
  from public, anon, authenticated, service_role;
grant execute on function public.site_public_asset_delivery_is_enabled()
  to service_role;

comment on table private.site_asset_release_settings is
  'Singleton release switches for private Site Studio asset delivery and Preview publishing. Every switch defaults off; browser roles have no access.';
comment on function private.site_private_asset_bucket_is_ready() is
  'Checks the exact private Production bucket ID, privacy, 3 MiB limit and required image MIME allowlist.';
comment on function private.site_preview_publishing_release_ready() is
  'Internal readiness predicate for Preview publishing; requires both release switches and the verified private bucket.';
comment on function public.site_public_asset_delivery_is_enabled() is
  'Service-role-only Edge Function gate. Confirms the private asset release switch and private bucket configuration; it is not a project entitlement predicate.';

commit;

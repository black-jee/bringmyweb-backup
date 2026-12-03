-- Production baseline draft 004: canonical active frontend package releases.
-- Values are taken from the two packages whose current registry metadata is status=active.
-- Retired packages are intentionally not seeded. This is not a migration.

begin;

insert into public.site_package_releases (
  package_id, package_version, schema_version, is_active
)
values
  ('tpl_dimw_universal_business_v1', '1.0.0', 1, true),
  ('tpl_leadflow_digital_agency_v1', '1.0.0', 1, true)
on conflict (package_id, package_version, schema_version) do nothing;

comment on table public.site_package_releases is
  'Release allowlist. Seeded only from the current frontend registry entries marked active; retired packages are excluded.';

commit;

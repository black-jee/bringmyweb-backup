-- Register the generic HTML-import package for the isolated Site Studio Preview environment.
-- This migration must be applied to Testing001 only after explicit user approval.
insert into public.site_package_releases (
  package_id, package_version, schema_version, is_active
)
values (
  'tpl_imported_website_v1', '1.0.0', 1, true
)
on conflict (package_id, package_version, schema_version)
do update set is_active = excluded.is_active;

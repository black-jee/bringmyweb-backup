-- Register the Bhavishya Residences package release in the isolated Site Studio database.
-- The package is active only when its manifest, schema, default document, renderer and editor
-- are included in the Preview application bundle.
insert into public.site_package_releases (
  package_id, package_version, schema_version, is_active
)
values (
  'tpl_bhavishya_residences_v1', '1.0.0', 1, true
)
on conflict (package_id, package_version, schema_version)
do update set is_active = excluded.is_active;

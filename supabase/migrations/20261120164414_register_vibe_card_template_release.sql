-- Register Vibe Card only after its manifest, default document, renderer and editor
-- are present in the Site Studio application bundle.
-- This release is intentionally scoped to Testing001/Preview until separately reviewed.
insert into public.site_package_releases (
  package_id, package_version, schema_version, is_active
)
values (
  'tpl_vibe_card_v1', '1.0.0', 1, true
)
on conflict (package_id, package_version, schema_version)
do update set is_active = excluded.is_active;

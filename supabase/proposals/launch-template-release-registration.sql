-- Reviewed additive launch template release registration.
-- Testing001 and Production may use the same exact package only after
-- environment-specific approval. No deletion, retirement, or reactivation.
-- Existing inactive identities cause a failure rather than silently changing state.
do $release$
begin
  insert into public.site_package_releases
    (package_id, package_version, schema_version, is_active)
  values
    ('tpl_skillbridge_education_v1', '1.0.0', 1, true),
    ('tpl_biostudio_v1', '1.0.0', 1, true)
  on conflict (package_id, package_version, schema_version) do nothing;

  if (select count(*) from public.site_package_releases
      where is_active and (package_id,package_version,schema_version) in (
        ('tpl_dimw_universal_business_v1','1.0.0',1),
        ('tpl_leadflow_digital_agency_v1','1.0.0',1),
        ('tpl_skillbridge_education_v1','1.0.0',1),
        ('tpl_biostudio_v1','1.0.0',1)
      )) <> 4 then
    raise exception 'launch_template_release_registration_incomplete';
  end if;
  if has_table_privilege('anon','public.site_package_releases','INSERT')
    or has_table_privilege('authenticated','public.site_package_releases','INSERT')
    or has_table_privilege('anon','public.site_package_releases','UPDATE')
    or has_table_privilege('authenticated','public.site_package_releases','UPDATE') then
    raise exception 'launch_template_release_client_write_grant';
  end if;
end
$release$;

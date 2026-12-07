-- REVIEW ONLY. Add the two missing first-launch template releases.
-- Never run automatically on a hosted database. Production release approval required.
-- Preserve the historical baseline and every existing package row.
begin;
lock table public.site_package_releases in share row exclusive mode;
do $guard$
begin
 if (select count(*) from public.site_package_releases where is_active and package_version='1.0.0' and schema_version=1 and package_id in ('tpl_dimw_universal_business_v1','tpl_leadflow_digital_agency_v1'))<>2 then
  raise exception 'existing launch releases missing or inactive';
 end if;
 if exists(select 1 from public.site_package_releases where is_active and (package_version<>'1.0.0' or schema_version<>1 or package_id not in ('tpl_dimw_universal_business_v1','tpl_leadflow_digital_agency_v1','tpl_skillbridge_education_v1','tpl_biostudio_v1'))) then
  raise exception 'unexpected active release inventory';
 end if;
 if exists(select 1 from public.site_package_releases where package_id in ('tpl_skillbridge_education_v1','tpl_biostudio_v1') and package_version='1.0.0' and schema_version=1 and not is_active) then
  raise exception 'explicitly inactive release requires separate review';
 end if;
end $guard$;
insert into public.site_package_releases(package_id,package_version,schema_version,is_active)
values ('tpl_skillbridge_education_v1','1.0.0',1,true),('tpl_biostudio_v1','1.0.0',1,true)
on conflict(package_id,package_version,schema_version) do nothing;
do $guard$
begin
 if (select count(*) from public.site_package_releases where is_active)<>4 then raise exception 'launch release inventory mismatch'; end if;
 if has_table_privilege('anon','public.site_package_releases','INSERT,UPDATE,DELETE,TRUNCATE')
 or has_table_privilege('authenticated','public.site_package_releases','INSERT,UPDATE,DELETE,TRUNCATE') then raise exception 'unsafe release catalog ACL'; end if;
end $guard$;
commit;

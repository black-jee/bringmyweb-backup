-- REVIEW ONLY: testing001 new website creation gate.
-- Preserves all existing release rows, drafts, payment and publishing routines.
-- Apply only to the matching environment with release approval.
begin;
do $preflight$
begin
 if pg_catalog.md5(pg_catalog.pg_get_functiondef('private.create_site_draft_internal(text,text,text,integer,jsonb)'::regprocedure)) <> 'f2e5ded0fd9fddb28db8e526ed3964f5' then
   raise exception 'site_creation_gate_source_changed';
 end if;
 if (select count(*) from public.site_package_releases where is_active and package_version='1.0.0' and schema_version=1 and package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')) <> 2 then
   raise exception 'required_launch_templates_unavailable';
 end if;
 if has_table_privilege('anon','public.site_drafts','INSERT') or has_table_privilege('authenticated','public.site_drafts','INSERT') then
   raise exception 'direct_client_draft_insert_unexpected';
 end if;
end $preflight$;

CREATE OR REPLACE FUNCTION private.create_site_draft_internal(p_name text, p_package_id text, p_package_version text, p_schema_version integer, p_document jsonb)
 RETURNS TABLE(project_id uuid, site_draft_id uuid, revision bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_project_id uuid;
  v_draft_id uuid;
  v_slug_prefix text;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise exception 'site_name_invalid' using errcode = '22023';
  end if;
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'site_document_invalid' using errcode = '22023';
  end if;
  -- Launch catalogue: restrict creation, not existing release validity.
  if p_package_id is null or p_package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then
    raise exception using errcode = '22023', message = 'site_template_not_available_for_new_websites';
  end if;
  if not exists (
    select 1
    from public.site_package_releases r
    where r.package_id = p_package_id
      and r.package_version = p_package_version
      and r.schema_version = p_schema_version
      and r.is_active
  ) then
    raise exception 'site_package_unavailable' using errcode = '22023';
  end if;

  v_slug_prefix := left(
    regexp_replace(lower(btrim(p_name)), '[^a-z0-9]+', '-', 'g'),
    71
  );
  v_slug_prefix := regexp_replace(v_slug_prefix, '-+$', '');

  insert into public.site_projects(owner_user_id, name, slug)
  values (
    v_owner,
    btrim(p_name),
    coalesce(nullif(v_slug_prefix, ''), 'site')
      || '-' || substr(gen_random_uuid()::text, 1, 8)
  )
  returning id into v_project_id;

  insert into public.site_drafts(
    project_id, owner_user_id, package_id, package_version, schema_version, document
  )
  values (
    v_project_id, v_owner, p_package_id, p_package_version, p_schema_version, p_document
  )
  returning id into v_draft_id;

  return query select v_project_id, v_draft_id, 1::bigint;
end;
$function$;

do $verify$
begin
 if position('site_template_not_available_for_new_websites' in pg_catalog.pg_get_functiondef('private.create_site_draft_internal(text,text,text,integer,jsonb)'::regprocedure))=0 then
   raise exception 'site_creation_gate_not_installed';
 end if;
 if (select p.proowner::regrole::text from pg_proc p where p.oid='private.create_site_draft_internal(text,text,text,integer,jsonb)'::regprocedure) is distinct from 'postgres' then
   raise exception 'site_creation_gate_owner_changed';
 end if;
 if (select p.proacl::text from pg_proc p where p.oid='private.create_site_draft_internal(text,text,text,integer,jsonb)'::regprocedure) is distinct from '{postgres=X/postgres,authenticated=X/postgres}' then
   raise exception 'site_creation_gate_acl_changed';
 end if;
end $verify$;
commit;

-- REVIEW ONLY: restore the exact pre-change function in production.
-- Only run if the current function is exactly the gated candidate; otherwise review drift.
begin;
do $guard$
begin
 if pg_catalog.pg_get_functiondef('public.create_site_draft(text,text,text,integer,jsonb)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION public.create_site_draft(p_name text, p_package_id text, p_package_version text, p_schema_version integer, p_document jsonb)
 RETURNS TABLE(project_id uuid, site_draft_id uuid, revision bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_draft_id uuid;
  v_slug_prefix text;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;
  if p_name is null or pg_catalog.char_length(pg_catalog.btrim(p_name)) not between 1 and 80 then
    raise exception using errcode = '22023', message = 'invalid project name';
  end if;
  if p_document is null or pg_catalog.jsonb_typeof(p_document) <> 'object'
     or pg_catalog.octet_length(p_document::text) > 1048576 then
    raise exception using errcode = '22023', message = 'invalid or oversized site document';
  end if;
  -- Launch catalogue: restrict creation, not existing release validity.
  if p_package_id is null or p_package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then
    raise exception using errcode = '22023', message = 'site_template_not_available_for_new_websites';
  end if;
  if not exists (
    select 1 from public.site_package_releases as release
    where release.package_id = p_package_id
      and release.package_version = p_package_version
      and release.schema_version = p_schema_version
      and release.is_active
  ) then
    raise exception using errcode = '22023', message = 'package release is unavailable';
  end if;

  v_slug_prefix := pg_catalog.left(
    pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.btrim(p_name)), '[^a-z0-9]+', '-', 'g'),
    71
  );
  v_slug_prefix := pg_catalog.regexp_replace(v_slug_prefix, '-+$', '');

  insert into public.site_projects(owner_user_id, name, slug)
  values (
    v_user_id,
    pg_catalog.btrim(p_name),
    coalesce(nullif(v_slug_prefix, ''), 'site') || '-' || pg_catalog.substr(gen_random_uuid()::text, 1, 8)
  )
  returning id into v_project_id;

  insert into public.site_drafts(
    project_id, owner_user_id, package_id, package_version, schema_version, document
  )
  values (
    v_project_id, v_user_id, p_package_id, p_package_version, p_schema_version, p_document
  )
  returning id into v_draft_id;

  return query select v_project_id, v_draft_id, 1::bigint;
end;
$function$
$expected$ then raise exception 'site_creation_gate_rollback_source_changed'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.create_site_draft(p_name text, p_package_id text, p_package_version text, p_schema_version integer, p_document jsonb)
 RETURNS TABLE(project_id uuid, site_draft_id uuid, revision bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_draft_id uuid;
  v_slug_prefix text;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;
  if p_name is null or pg_catalog.char_length(pg_catalog.btrim(p_name)) not between 1 and 80 then
    raise exception using errcode = '22023', message = 'invalid project name';
  end if;
  if p_document is null or pg_catalog.jsonb_typeof(p_document) <> 'object'
     or pg_catalog.octet_length(p_document::text) > 1048576 then
    raise exception using errcode = '22023', message = 'invalid or oversized site document';
  end if;
  if not exists (
    select 1 from public.site_package_releases as release
    where release.package_id = p_package_id
      and release.package_version = p_package_version
      and release.schema_version = p_schema_version
      and release.is_active
  ) then
    raise exception using errcode = '22023', message = 'package release is unavailable';
  end if;

  v_slug_prefix := pg_catalog.left(
    pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.btrim(p_name)), '[^a-z0-9]+', '-', 'g'),
    71
  );
  v_slug_prefix := pg_catalog.regexp_replace(v_slug_prefix, '-+$', '');

  insert into public.site_projects(owner_user_id, name, slug)
  values (
    v_user_id,
    pg_catalog.btrim(p_name),
    coalesce(nullif(v_slug_prefix, ''), 'site') || '-' || pg_catalog.substr(gen_random_uuid()::text, 1, 8)
  )
  returning id into v_project_id;

  insert into public.site_drafts(
    project_id, owner_user_id, package_id, package_version, schema_version, document
  )
  values (
    v_project_id, v_user_id, p_package_id, p_package_version, p_schema_version, p_document
  )
  returning id into v_draft_id;

  return query select v_project_id, v_draft_id, 1::bigint;
end;
$function$;
commit;

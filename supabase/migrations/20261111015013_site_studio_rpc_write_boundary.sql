
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.create_site_draft_internal(
  p_name text, p_package_id text, p_package_version text,
  p_schema_version integer, p_document jsonb
) returns table(project_id uuid, site_draft_id uuid, revision bigint)
language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_project_id uuid; v_draft_id uuid;
begin
  if v_owner is null then raise exception 'site_authentication_required' using errcode = '28000'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise exception 'site_name_invalid' using errcode = '22023';
  end if;
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'site_document_invalid' using errcode = '22023';
  end if;
  if not exists (select 1 from public.site_package_releases r
    where r.package_id = p_package_id and r.package_version = p_package_version
      and r.schema_version = p_schema_version and r.is_active) then
    raise exception 'site_package_unavailable' using errcode = '22023';
  end if;
  insert into public.site_projects(owner_user_id, name, slug)
  values (v_owner, btrim(p_name), lower(regexp_replace(btrim(p_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8))
  returning id into v_project_id;
  insert into public.site_drafts(project_id, owner_user_id, package_id, package_version, schema_version, document)
  values (v_project_id, v_owner, p_package_id, p_package_version, p_schema_version, p_document)
  returning id into v_draft_id;
  return query select v_project_id, v_draft_id, 1::bigint;
end;
$$;

create or replace function public.create_site_draft(
  p_name text, p_package_id text, p_package_version text,
  p_schema_version integer, p_document jsonb
) returns table(project_id uuid, site_draft_id uuid, revision bigint)
language sql security invoker set search_path = public, pg_temp
as $$ select * from private.create_site_draft_internal(p_name,p_package_id,p_package_version,p_schema_version,p_document) $$;

create or replace function private.save_site_draft_internal(
  p_site_draft_id uuid, p_expected_revision bigint, p_package_id text,
  p_package_version text, p_schema_version integer, p_document jsonb
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_revision bigint; v_project_id uuid;
begin
  if v_owner is null then raise exception 'site_authentication_required' using errcode = '28000'; end if;
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'site_document_invalid' using errcode = '22023';
  end if;
  update public.site_drafts d set document = p_document, revision = d.revision + 1, updated_at = now()
  where d.id = p_site_draft_id and d.owner_user_id = v_owner
    and d.revision = p_expected_revision and d.package_id = p_package_id
    and d.package_version = p_package_version and d.schema_version = p_schema_version
  returning d.revision, d.project_id into v_revision, v_project_id;
  if v_revision is null then
    if exists (select 1 from public.site_drafts d where d.id = p_site_draft_id and d.owner_user_id = v_owner) then
      raise exception 'site_draft_revision_conflict' using errcode = '40001';
    end if;
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  update public.site_projects set updated_at = now() where id = v_project_id and owner_user_id = v_owner;
  return v_revision;
end;
$$;

create or replace function public.save_site_draft(
  p_site_draft_id uuid, p_expected_revision bigint, p_package_id text,
  p_package_version text, p_schema_version integer, p_document jsonb
) returns bigint
language sql security invoker set search_path = public, pg_temp
as $$ select private.save_site_draft_internal(p_site_draft_id,p_expected_revision,p_package_id,p_package_version,p_schema_version,p_document) $$;

create or replace function private.publish_site_version_internal(p_site_draft_id uuid, p_expected_revision bigint)
returns table(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_draft public.site_drafts%rowtype; v_version_id uuid; v_version_number integer; v_slug text; v_published_at timestamptz;
begin
  if v_owner is null then raise exception 'site_authentication_required' using errcode = '28000'; end if;
  select * into v_draft from public.site_drafts d
  where d.id = p_site_draft_id and d.owner_user_id = v_owner for update;
  if not found then raise exception 'site_operation_not_authorized' using errcode = '42501'; end if;
  if v_draft.revision <> p_expected_revision then raise exception 'site_draft_revision_conflict' using errcode = '40001'; end if;
  select coalesce(max(v.version_number), 0) + 1 into v_version_number
  from public.site_versions v where v.project_id = v_draft.project_id and v.owner_user_id = v_owner;
  insert into public.site_versions(project_id, owner_user_id, version_number, package_id, package_version, schema_version, document)
  values (v_draft.project_id, v_owner, v_version_number, v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document)
  returning id into v_version_id;
  insert into public.site_publications(project_id, version_id, owner_user_id, is_published, published_at, updated_at)
  values (v_draft.project_id, v_version_id, v_owner, true, now(), now())
  on conflict (project_id) do update set version_id = excluded.version_id, is_published = true, published_at = now(), updated_at = now()
  returning public.site_publications.published_at into v_published_at;
  update public.site_projects set status = 'published', updated_at = now()
  where id = v_draft.project_id and owner_user_id = v_owner;
  select p.slug into v_slug from public.site_projects p where p.id = v_draft.project_id and p.owner_user_id = v_owner;
  return query select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$$;

create or replace function public.publish_site_version(p_site_draft_id uuid, p_expected_revision bigint)
returns table(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamptz)
language sql security invoker set search_path = public, pg_temp
as $$ select * from private.publish_site_version_internal(p_site_draft_id,p_expected_revision) $$;

create or replace function private.unpublish_site_internal(p_project_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_count integer;
begin
  if v_owner is null then raise exception 'site_authentication_required' using errcode = '28000'; end if;
  update public.site_publications set is_published = false, updated_at = now()
  where project_id = p_project_id and owner_user_id = v_owner;
  get diagnostics v_count = row_count;
  if v_count = 0 then raise exception 'site_operation_not_authorized' using errcode = '42501'; end if;
  update public.site_projects set status = 'draft', updated_at = now()
  where id = p_project_id and owner_user_id = v_owner;
  return true;
end;
$$;

create or replace function public.unpublish_site(p_project_id uuid)
returns boolean language sql security invoker set search_path = public, pg_temp
as $$ select private.unpublish_site_internal(p_project_id) $$;

revoke all on function private.create_site_draft_internal(text,text,text,integer,jsonb) from public, anon;
revoke all on function private.save_site_draft_internal(uuid,bigint,text,text,integer,jsonb) from public, anon;
revoke all on function private.publish_site_version_internal(uuid,bigint) from public, anon;
revoke all on function private.unpublish_site_internal(uuid) from public, anon;
grant execute on function private.create_site_draft_internal(text,text,text,integer,jsonb) to authenticated;
grant execute on function private.save_site_draft_internal(uuid,bigint,text,text,integer,jsonb) to authenticated;
grant execute on function private.publish_site_version_internal(uuid,bigint) to authenticated;
grant execute on function private.unpublish_site_internal(uuid) to authenticated;

revoke all on table public.site_package_releases from anon, public, authenticated;
revoke all on table public.site_projects from anon, public, authenticated;
revoke all on table public.site_drafts from anon, public, authenticated;
revoke all on table public.site_versions from anon, public, authenticated;
revoke all on table public.site_publications from anon, public, authenticated;
revoke all on table public.site_enquiries from anon, public, authenticated;

grant select on public.site_package_releases to anon, authenticated;
grant select on public.site_projects to authenticated;
grant select on public.site_drafts to authenticated;
grant select on public.site_versions to authenticated;
grant select on public.site_publications to authenticated;
grant select on public.site_enquiries to authenticated;

grant select (id, name, slug, status) on public.site_projects to anon;
grant select (project_id, version_id, is_published, published_at) on public.site_publications to anon;
grant select (id, project_id, document) on public.site_versions to anon;

revoke all on function public.create_site_draft(text,text,text,integer,jsonb) from public, anon;
revoke all on function public.load_site_draft(uuid) from public, anon;
revoke all on function public.save_site_draft(uuid,bigint,text,text,integer,jsonb) from public, anon;
revoke all on function public.publish_site_version(uuid,bigint) from public, anon;
revoke all on function public.unpublish_site(uuid) from public, anon;
revoke all on function public.get_published_site(text) from public;
grant execute on function public.create_site_draft(text,text,text,integer,jsonb) to authenticated;
grant execute on function public.load_site_draft(uuid) to authenticated;
grant execute on function public.save_site_draft(uuid,bigint,text,text,integer,jsonb) to authenticated;
grant execute on function public.publish_site_version(uuid,bigint) to authenticated;
grant execute on function public.unpublish_site(uuid) to authenticated;
grant execute on function public.get_published_site(text) to anon, authenticated;

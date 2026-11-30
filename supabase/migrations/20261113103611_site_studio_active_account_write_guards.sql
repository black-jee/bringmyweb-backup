-- Enforce the existing account-suspension contract at every Site Studio write boundary.
-- This is intentionally separate from the nine-migration Site Studio foundation batch.
begin;

-- Serialize authenticated writes against account-deletion preparation.
-- The deletion RPCs take this same per-user transaction advisory lock before
-- creating the deletion job and collecting Storage paths.
create or replace function private.is_active_account_for_write()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return false;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  return coalesce((select private.is_active_account()), false);
end;
$function$;

revoke all on function private.is_active_account_for_write() from public, anon;
grant execute on function private.is_active_account_for_write() to authenticated;

create or replace function private.create_site_draft_internal(
  p_name text, p_package_id text, p_package_version text,
  p_schema_version integer, p_document jsonb
) returns table(project_id uuid, site_draft_id uuid, revision bigint)
language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_project_id uuid; v_draft_id uuid;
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
  if not exists (
    select 1 from public.site_package_releases r
    where r.package_id = p_package_id
      and r.package_version = p_package_version
      and r.schema_version = p_schema_version
      and r.is_active
  ) then
    raise exception 'site_package_unavailable' using errcode = '22023';
  end if;

  insert into public.site_projects(owner_user_id, name, slug)
  values (
    v_owner,
    btrim(p_name),
    lower(regexp_replace(btrim(p_name), '[^a-zA-Z0-9]+', '-', 'g'))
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
$$;

create or replace function private.save_site_draft_internal(
  p_site_draft_id uuid, p_expected_revision bigint, p_package_id text,
  p_package_version text, p_schema_version integer, p_document jsonb
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_revision bigint; v_project_id uuid;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'site_document_invalid' using errcode = '22023';
  end if;

  update public.site_drafts d
  set document = p_document, revision = d.revision + 1, updated_at = now()
  where d.id = p_site_draft_id
    and d.owner_user_id = v_owner
    and d.revision = p_expected_revision
    and d.package_id = p_package_id
    and d.package_version = p_package_version
    and d.schema_version = p_schema_version
  returning d.revision, d.project_id into v_revision, v_project_id;

  if v_revision is null then
    if exists (
      select 1 from public.site_drafts d
      where d.id = p_site_draft_id and d.owner_user_id = v_owner
    ) then
      raise exception 'site_draft_revision_conflict' using errcode = '40001';
    end if;
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  update public.site_projects
  set updated_at = now()
  where id = v_project_id and owner_user_id = v_owner;

  return v_revision;
end;
$$;

create or replace function private.publish_site_version_internal(
  p_site_draft_id uuid, p_expected_revision bigint
) returns table(
  project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamptz
)
language plpgsql security definer set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  select d.* into v_draft
  from public.site_drafts d
  where d.id = p_site_draft_id and d.owner_user_id = v_owner
  for update;

  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  select coalesce(max(v.version_number), 0) + 1
  into v_version_number
  from public.site_versions v
  where v.project_id = v_draft.project_id and v.owner_user_id = v_owner;

  insert into public.site_versions(
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  )
  values (
    v_draft.project_id, v_owner, v_version_number,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  )
  returning id into v_version_id;

  insert into public.site_publications as publication(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  )
  values (v_draft.project_id, v_version_id, v_owner, true, now(), now())
  on conflict on constraint site_publications_pkey
  do update set
    version_id = excluded.version_id,
    is_published = true,
    published_at = now(),
    updated_at = now()
  returning publication.published_at into v_published_at;

  update public.site_projects as project
  set status = 'published', updated_at = now()
  where project.id = v_draft.project_id and project.owner_user_id = v_owner;

  select project.slug into v_slug
  from public.site_projects as project
  where project.id = v_draft.project_id and project.owner_user_id = v_owner;

  return query
  select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$$;

create or replace function private.unpublish_site_internal(p_project_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid := auth.uid(); v_count integer;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  update public.site_publications
  set is_published = false, updated_at = now()
  where project_id = p_project_id and owner_user_id = v_owner;
  get diagnostics v_count = row_count;

  if v_count = 0 then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  update public.site_projects
  set status = 'draft', updated_at = now()
  where id = p_project_id and owner_user_id = v_owner;

  return true;
end;
$$;

-- Owner-facing RLS must also stop suspended users from reading or mutating Site Studio rows.
drop policy if exists "owners read their site projects" on public.site_projects;
create policy "owners read their site projects" on public.site_projects
for select to authenticated
using ((select private.is_active_account()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners create their site projects" on public.site_projects;
create policy "owners create their site projects" on public.site_projects
for insert to authenticated
with check ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners update their site projects" on public.site_projects;
create policy "owners update their site projects" on public.site_projects
for update to authenticated
using ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id)
with check ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners read their site drafts" on public.site_drafts;
create policy "owners read their site drafts" on public.site_drafts
for select to authenticated
using ((select private.is_active_account()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners create their site drafts" on public.site_drafts;
create policy "owners create their site drafts" on public.site_drafts
for insert to authenticated
with check ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners update their site drafts" on public.site_drafts;
create policy "owners update their site drafts" on public.site_drafts
for update to authenticated
using ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id)
with check ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners read immutable site versions" on public.site_versions;
create policy "owners read immutable site versions" on public.site_versions
for select to authenticated
using ((select private.is_active_account()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners create site versions" on public.site_versions;
create policy "owners create site versions" on public.site_versions
for insert to authenticated
with check ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners read their site publications" on public.site_publications;
create policy "owners read their site publications" on public.site_publications
for select to authenticated
using ((select private.is_active_account()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners create site publications" on public.site_publications;
create policy "owners create site publications" on public.site_publications
for insert to authenticated
with check ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners update site publications" on public.site_publications;
create policy "owners update site publications" on public.site_publications
for update to authenticated
using ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id)
with check ((select private.is_active_account_for_write()) and (select auth.uid()) = owner_user_id);

drop policy if exists "owners read their site enquiries" on public.site_enquiries;
create policy "owners read their site enquiries" on public.site_enquiries
for select to authenticated
using ((select private.is_active_account()) and (select auth.uid()) = owner_user_id);

drop policy if exists "site studio owners upload assets for their own sites" on storage.objects;
create policy "site studio owners upload assets for their own sites"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'site-studio-assets'
  and (select private.is_active_account_for_write())
  and exists (
    select 1
    from public.site_projects as project
    where project.id::text = split_part(objects.name, '/', 1)
      and project.owner_user_id = (select auth.uid())
  )
);

drop policy if exists "site studio owners delete assets for their own sites" on storage.objects;
create policy "site studio owners delete assets for their own sites"
on storage.objects for delete to authenticated
using (
  bucket_id = 'site-studio-assets'
  and (select private.is_active_account())
  and exists (
    select 1
    from public.site_projects as project
    where project.id::text = split_part(objects.name, '/', 1)
      and project.owner_user_id = (select auth.uid())
  )
);

commit;

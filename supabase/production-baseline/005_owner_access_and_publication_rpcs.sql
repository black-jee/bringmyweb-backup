-- Production baseline draft 005: owner policies and narrow Site Studio RPC boundary.
-- Not a Supabase migration. Depends on modules 001-004.
-- Direct browser DML remains revoked. Mutations occur only through reviewed RPCs.

begin;

grant usage on schema public to anon, authenticated;

-- Package metadata is intentionally the only directly readable Site Studio table
-- for anonymous visitors; only currently active releases are visible.
grant select on table public.site_package_releases to anon, authenticated;
create policy "read active package releases"
on public.site_package_releases
for select
to anon, authenticated
using (is_active);

-- Owners may read only their own Site Studio records while their account is active.
create policy "owners read own projects"
on public.site_projects
for select
to authenticated
using (owner_user_id = (select auth.uid()) and (select private.is_active_account()));

create policy "owners read own drafts"
on public.site_drafts
for select
to authenticated
using (owner_user_id = (select auth.uid()) and (select private.is_active_account()));

create policy "owners read own versions"
on public.site_versions
for select
to authenticated
using (owner_user_id = (select auth.uid()) and (select private.is_active_account()));

create policy "owners read own publications"
on public.site_publications
for select
to authenticated
using (owner_user_id = (select auth.uid()) and (select private.is_active_account()));

create policy "owners read own enquiries"
on public.site_enquiries
for select
to authenticated
using (owner_user_id = (select auth.uid()) and (select private.is_active_account()));

grant select on table
  public.site_projects,
  public.site_drafts,
  public.site_versions,
  public.site_publications,
  public.site_enquiries
to authenticated;

-- Create a project and its initial draft atomically.
create or replace function public.create_site_project(
  p_name text,
  p_slug text,
  p_package_id text,
  p_package_version text,
  p_schema_version integer,
  p_document jsonb
)
returns table(project_id uuid, draft_id uuid, revision bigint)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_draft_id uuid;
  v_revision bigint;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;
  if p_name is null or pg_catalog.char_length(pg_catalog.btrim(p_name)) not between 1 and 80 then
    raise exception using errcode = '22023', message = 'invalid project name';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*-[a-f0-9]{8}$' then
    raise exception using errcode = '22023', message = 'invalid project slug';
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

  insert into public.site_projects(owner_user_id, name, slug)
  values (v_user_id, pg_catalog.btrim(p_name), p_slug)
  returning id into v_project_id;

  insert into public.site_drafts(
    project_id, owner_user_id, package_id, package_version, schema_version, document
  )
  values (
    v_project_id, v_user_id, p_package_id, p_package_version, p_schema_version, p_document
  )
  returning id, site_drafts.revision into v_draft_id, v_revision;

  project_id := v_project_id;
  draft_id := v_draft_id;
  revision := v_revision;
  return next;
end;
$function$;

-- Optimistic concurrency: a stale editor cannot overwrite a newer draft.
create or replace function public.save_site_draft(
  p_project_id uuid,
  p_expected_revision bigint,
  p_document jsonb
)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_revision bigint;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;
  if p_expected_revision is null or p_expected_revision < 1
     or p_document is null or pg_catalog.jsonb_typeof(p_document) <> 'object'
     or pg_catalog.octet_length(p_document::text) > 1048576 then
    raise exception using errcode = '22023', message = 'invalid draft revision or document';
  end if;

  perform 1
  from public.site_projects as project
  where project.id = p_project_id and project.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'project not found';
  end if;

  update public.site_drafts as draft
  set document = p_document,
      revision = draft.revision + 1,
      updated_at = pg_catalog.now()
  where draft.project_id = p_project_id
    and draft.owner_user_id = v_user_id
    and draft.revision = p_expected_revision
  returning draft.revision into v_revision;

  if v_revision is null then
    raise exception using errcode = '40001', message = 'draft revision conflict; reload before saving';
  end if;

  update public.site_projects
  set updated_at = pg_catalog.now()
  where id = p_project_id and owner_user_id = v_user_id;

  return v_revision;
end;
$function$;

-- Publish creates a new immutable snapshot and atomically moves the public pointer.
create or replace function public.publish_site_draft(p_project_id uuid)
returns table(version_id uuid, version_number integer, published_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_next_version integer;
  v_version_id uuid;
  v_published_at timestamptz := pg_catalog.now();
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;

  perform 1
  from public.site_projects as project
  where project.id = p_project_id and project.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'project not found';
  end if;

  select draft.* into v_draft
  from public.site_drafts as draft
  where draft.project_id = p_project_id and draft.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'draft not found';
  end if;

  if not exists (
    select 1 from public.site_package_releases as release
    where release.package_id = v_draft.package_id
      and release.package_version = v_draft.package_version
      and release.schema_version = v_draft.schema_version
      and release.is_active
  ) then
    raise exception using errcode = '22023', message = 'draft package release is no longer active';
  end if;

  select coalesce(pg_catalog.max(version.version_number), 0) + 1
  into v_next_version
  from public.site_versions as version
  where version.project_id = p_project_id;

  insert into public.site_versions(
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  )
  values (
    p_project_id, v_user_id, v_next_version,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  )
  returning id into v_version_id;

  insert into public.site_publications(project_id, version_id, owner_user_id, is_published, published_at, updated_at)
  values (p_project_id, v_version_id, v_user_id, true, v_published_at, v_published_at)
  on conflict (project_id) do update
  set version_id = excluded.version_id,
      is_published = true,
      published_at = excluded.published_at,
      updated_at = excluded.updated_at;

  update public.site_projects
  set status = 'published', updated_at = v_published_at
  where id = p_project_id and owner_user_id = v_user_id;

  version_id := v_version_id;
  version_number := v_next_version;
  published_at := v_published_at;
  return next;
end;
$function$;

-- Public rendering returns only the current published snapshot, never drafts or owner metadata.
create or replace function public.get_published_site_by_slug(p_slug text)
returns table(
  project_name text,
  project_slug text,
  package_id text,
  package_version text,
  schema_version integer,
  document jsonb,
  version_number integer,
  published_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    project.name,
    project.slug,
    version.package_id,
    version.package_version,
    version.schema_version,
    version.document,
    version.version_number,
    publication.published_at
  from public.site_projects as project
  join public.site_publications as publication
    on publication.project_id = project.id
   and publication.owner_user_id = project.owner_user_id
   and publication.is_published
  join public.site_versions as version
    on version.id = publication.version_id
   and version.project_id = project.id
   and version.owner_user_id = project.owner_user_id
  where project.slug = p_slug
    and project.status = 'published'
  limit 1;
$function$;

-- Function execution is the only browser write surface. Do not grant direct table DML.
revoke all on function public.create_site_project(text,text,text,text,integer,jsonb) from public, anon, authenticated, service_role;
revoke all on function public.save_site_draft(uuid,bigint,jsonb) from public, anon, authenticated, service_role;
revoke all on function public.publish_site_draft(uuid) from public, anon, authenticated, service_role;
revoke all on function public.get_published_site_by_slug(text) from public, anon, authenticated, service_role;

grant execute on function public.create_site_project(text,text,text,text,integer,jsonb) to authenticated;
grant execute on function public.save_site_draft(uuid,bigint,jsonb) to authenticated;
grant execute on function public.publish_site_draft(uuid) to authenticated;
grant execute on function public.get_published_site_by_slug(text) to anon, authenticated;

comment on function public.create_site_project(text,text,text,text,integer,jsonb) is
  'Creates an owner project and initial draft atomically; requires active account and active package release.';
comment on function public.save_site_draft(uuid,bigint,jsonb) is
  'Saves draft with expected-revision optimistic concurrency and per-account deletion/write serialization.';
comment on function public.publish_site_draft(uuid) is
  'Creates a new immutable version and atomically advances the public publication pointer.';
comment on function public.get_published_site_by_slug(text) is
  'Public read-only projection of the current published snapshot; never returns drafts or owner identifiers.';

commit;

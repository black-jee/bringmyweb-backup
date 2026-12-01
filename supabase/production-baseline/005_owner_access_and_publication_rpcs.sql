-- Production baseline draft 005: owner reads and the Site Studio browser RPC contract.
-- Not a Supabase migration. Depends on modules 001-004.
-- RPC names/arguments/return columns match the current Site Studio frontend adapters.
-- Direct browser table DML remains revoked.

begin;

grant usage on schema public to anon, authenticated;

grant select on table public.site_package_releases to anon, authenticated;
create policy "read active package releases"
on public.site_package_releases
for select
to anon, authenticated
using (is_active);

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

-- Current frontend create API: create_site_draft(name, package identity, document).
create or replace function public.create_site_draft(
  p_name text,
  p_package_id text,
  p_package_version text,
  p_schema_version integer,
  p_document jsonb
)
returns table(project_id uuid, site_draft_id uuid, revision bigint)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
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

-- Read RPC signature used by createSupabaseDraftAdapter.loadDraft.
create or replace function public.load_site_draft(p_site_draft_id uuid)
returns table(
  site_draft_id uuid,
  revision bigint,
  package_id text,
  package_version text,
  schema_version integer,
  document jsonb
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select draft.id, draft.revision, draft.package_id, draft.package_version,
         draft.schema_version, draft.document
  from public.site_drafts as draft
  where draft.id = p_site_draft_id
    and draft.owner_user_id = (select auth.uid())
    and (select private.is_active_account());
$function$;

-- Save RPC signature used by createSupabaseDraftAdapter.saveDraft.
create or replace function public.save_site_draft(
  p_site_draft_id uuid,
  p_expected_revision bigint,
  p_package_id text,
  p_package_version text,
  p_schema_version integer,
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
  v_project_id uuid;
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

  select draft.project_id into v_project_id
  from public.site_drafts as draft
  where draft.id = p_site_draft_id and draft.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  perform 1 from public.site_projects as project
  where project.id = v_project_id and project.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  update public.site_drafts as draft
  set document = p_document,
      revision = draft.revision + 1,
      updated_at = pg_catalog.now()
  where draft.id = p_site_draft_id
    and draft.owner_user_id = v_user_id
    and draft.revision = p_expected_revision
    and draft.package_id = p_package_id
    and draft.package_version = p_package_version
    and draft.schema_version = p_schema_version
  returning draft.revision into v_revision;

  if v_revision is null then
    raise exception using errcode = '40001', message = 'site draft revision conflict';
  end if;

  update public.site_projects
  set updated_at = pg_catalog.now()
  where id = v_project_id and owner_user_id = v_user_id;

  return v_revision;
end;
$function$;

-- Publish RPC signature used by the current Site Studio workspace.
create or replace function public.publish_site_version(
  p_site_draft_id uuid,
  p_expected_revision bigint
)
returns table(
  project_id uuid,
  version_id uuid,
  version_number integer,
  slug text,
  published_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_draft public.site_drafts%rowtype;
  v_next_version integer;
  v_version_id uuid;
  v_slug text;
  v_published_at timestamptz := pg_catalog.now();
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;

  select draft.project_id into v_project_id
  from public.site_drafts as draft
  where draft.id = p_site_draft_id and draft.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  perform 1 from public.site_projects as project
  where project.id = v_project_id and project.owner_user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;

  select draft.* into v_draft
  from public.site_drafts as draft
  where draft.id = p_site_draft_id and draft.owner_user_id = v_user_id
  for update;
  if not found or v_draft.revision <> p_expected_revision then
    raise exception using errcode = '40001', message = 'site draft revision conflict';
  end if;

  if not exists (
    select 1 from public.site_package_releases as release
    where release.package_id = v_draft.package_id
      and release.package_version = v_draft.package_version
      and release.schema_version = v_draft.schema_version
      and release.is_active
  ) then
    raise exception using errcode = '22023', message = 'package release is unavailable';
  end if;

  select coalesce(pg_catalog.max(version.version_number), 0) + 1
  into v_next_version
  from public.site_versions as version
  where version.project_id = v_project_id;

  insert into public.site_versions(
    project_id, owner_user_id, version_number,
    package_id, package_version, schema_version, document
  )
  values (
    v_project_id, v_user_id, v_next_version,
    v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document
  )
  returning id into v_version_id;

  insert into public.site_publications(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  )
  values (v_project_id, v_version_id, v_user_id, true, v_published_at, v_published_at)
  on conflict on constraint site_publications_pkey do update
  set version_id = excluded.version_id,
      is_published = true,
      published_at = excluded.published_at,
      updated_at = excluded.updated_at;

  update public.site_projects
  set status = 'published', updated_at = v_published_at
  where id = v_project_id and owner_user_id = v_user_id;

  select project.slug into v_slug
  from public.site_projects as project
  where project.id = v_project_id and project.owner_user_id = v_user_id;

  return query select v_project_id, v_version_id, v_next_version, v_slug, v_published_at;
end;
$function$;

-- The public page expects project_id, project_name, document and published_at.
create or replace function public.get_published_site(p_slug text)
returns table(
  project_id uuid,
  project_name text,
  document jsonb,
  published_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select project.id, project.name, version.document, publication.published_at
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

-- Current workspace project rename API.
create or replace function public.rename_site_project(p_project_id uuid, p_name text)
returns table(project_id uuid, name text)
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_name text;
begin
  if v_user_id is null or not coalesce(private.is_active_account_for_write(), false) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;
  if p_project_id is null or p_name is null
     or pg_catalog.char_length(pg_catalog.btrim(p_name)) not between 1 and 80 then
    raise exception using errcode = '22023', message = 'invalid project name';
  end if;

  update public.site_projects as project
  set name = pg_catalog.btrim(p_name), updated_at = pg_catalog.statement_timestamp()
  where project.id = p_project_id and project.owner_user_id = v_user_id
  returning project.id, project.name into v_project_id, v_name;

  if v_project_id is null then
    raise exception using errcode = '42501', message = 'site operation not authorized';
  end if;
  return query select v_project_id, v_name;
end;
$function$;

revoke all on function public.create_site_draft(text,text,text,integer,jsonb) from public, anon, authenticated, service_role;
revoke all on function public.load_site_draft(uuid) from public, anon, authenticated, service_role;
revoke all on function public.save_site_draft(uuid,bigint,text,text,integer,jsonb) from public, anon, authenticated, service_role;
revoke all on function public.publish_site_version(uuid,bigint) from public, anon, authenticated, service_role;
revoke all on function public.get_published_site(text) from public, anon, authenticated, service_role;
revoke all on function public.rename_site_project(uuid,text) from public, anon, authenticated, service_role;

grant execute on function public.create_site_draft(text,text,text,integer,jsonb) to authenticated;
grant execute on function public.load_site_draft(uuid) to authenticated;
grant execute on function public.save_site_draft(uuid,bigint,text,text,integer,jsonb) to authenticated;
grant execute on function public.publish_site_version(uuid,bigint) to authenticated;
grant execute on function public.get_published_site(text) to anon, authenticated;
grant execute on function public.rename_site_project(uuid,text) to authenticated;

commit;

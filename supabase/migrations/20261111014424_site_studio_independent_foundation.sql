
create table public.site_package_releases (
  package_id text not null,
  package_version text not null,
  schema_version integer not null check (schema_version > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (package_id, package_version, schema_version)
);

insert into public.site_package_releases (package_id, package_version, schema_version, is_active)
values ('tpl_serene_studio_v1', '1.0.0', 1, true)
on conflict (package_id, package_version, schema_version) do update set is_active = excluded.is_active;

create table public.site_projects (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index site_projects_owner_updated_idx on public.site_projects(owner_user_id, updated_at desc);

create table public.site_drafts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.site_projects(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision >= 1),
  package_id text not null,
  package_version text not null,
  schema_version integer not null check (schema_version > 0),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (package_id, package_version, schema_version)
    references public.site_package_releases(package_id, package_version, schema_version)
);
create index site_drafts_owner_updated_idx on public.site_drafts(owner_user_id, updated_at desc);

create table public.site_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  package_id text not null,
  package_version text not null,
  schema_version integer not null,
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  created_at timestamptz not null default now(),
  unique(project_id, version_number),
  foreign key (package_id, package_version, schema_version)
    references public.site_package_releases(package_id, package_version, schema_version)
);
create index site_versions_owner_project_idx on public.site_versions(owner_user_id, project_id, version_number desc);

create table public.site_publications (
  project_id uuid primary key references public.site_projects(id) on delete cascade,
  version_id uuid not null references public.site_versions(id),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index site_publications_owner_idx on public.site_publications(owner_user_id, updated_at desc);

create table public.site_enquiries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete cascade,
  version_id uuid not null references public.site_versions(id),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 100),
  sender_email text check (sender_email is null or char_length(sender_email) <= 254),
  sender_phone text check (sender_phone is null or char_length(sender_phone) <= 30),
  message text not null check (char_length(message) between 1 and 4000),
  created_at timestamptz not null default now(),
  check (sender_email is not null or sender_phone is not null)
);
create index site_enquiries_owner_created_idx on public.site_enquiries(owner_user_id, created_at desc);

alter table public.site_package_releases enable row level security;
alter table public.site_projects enable row level security;
alter table public.site_drafts enable row level security;
alter table public.site_versions enable row level security;
alter table public.site_publications enable row level security;
alter table public.site_enquiries enable row level security;

create policy "active site packages are readable" on public.site_package_releases
for select to anon, authenticated using (is_active = true);

create policy "owners read their site projects" on public.site_projects
for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "owners create their site projects" on public.site_projects
for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "owners update their site projects" on public.site_projects
for update to authenticated using ((select auth.uid()) = owner_user_id)
with check ((select auth.uid()) = owner_user_id);

create policy "owners read their site drafts" on public.site_drafts
for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "owners create their site drafts" on public.site_drafts
for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "owners update their site drafts" on public.site_drafts
for update to authenticated using ((select auth.uid()) = owner_user_id)
with check ((select auth.uid()) = owner_user_id);

create policy "owners read immutable site versions" on public.site_versions
for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "owners create site versions" on public.site_versions
for insert to authenticated with check ((select auth.uid()) = owner_user_id);

create policy "owners read their site publications" on public.site_publications
for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "owners create site publications" on public.site_publications
for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "owners update site publications" on public.site_publications
for update to authenticated using ((select auth.uid()) = owner_user_id)
with check ((select auth.uid()) = owner_user_id);

create policy "owners read their site enquiries" on public.site_enquiries
for select to authenticated using ((select auth.uid()) = owner_user_id);

grant select on public.site_package_releases to anon, authenticated;
grant select, insert, update on public.site_projects to authenticated;
grant select, insert, update on public.site_drafts to authenticated;
grant select, insert on public.site_versions to authenticated;
grant select, insert, update on public.site_publications to authenticated;
grant select on public.site_enquiries to authenticated;

create or replace function public.create_site_draft(
  p_name text,
  p_package_id text,
  p_package_version text,
  p_schema_version integer,
  p_document jsonb
) returns table(project_id uuid, site_draft_id uuid, revision bigint)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_project_id uuid;
  v_draft_id uuid;
begin
  if v_owner is null then raise exception 'site_authentication_required' using errcode = '28000'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise exception 'site_name_invalid' using errcode = '22023';
  end if;
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'site_document_invalid' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.site_package_releases r
    where r.package_id = p_package_id and r.package_version = p_package_version
      and r.schema_version = p_schema_version and r.is_active
  ) then raise exception 'site_package_unavailable' using errcode = '22023'; end if;

  insert into public.site_projects(owner_user_id, name, slug)
  values (v_owner, btrim(p_name), lower(regexp_replace(btrim(p_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8))
  returning id into v_project_id;

  insert into public.site_drafts(project_id, owner_user_id, package_id, package_version, schema_version, document)
  values (v_project_id, v_owner, p_package_id, p_package_version, p_schema_version, p_document)
  returning id into v_draft_id;

  return query select v_project_id, v_draft_id, 1::bigint;
end;
$$;

create or replace function public.load_site_draft(p_site_draft_id uuid)
returns table(site_draft_id uuid, revision bigint, package_id text, package_version text, schema_version integer, document jsonb)
language sql
security invoker
set search_path = public, pg_temp
as $$
  select d.id, d.revision, d.package_id, d.package_version, d.schema_version, d.document
  from public.site_drafts d
  where d.id = p_site_draft_id and d.owner_user_id = (select auth.uid())
$$;

create or replace function public.save_site_draft(
  p_site_draft_id uuid,
  p_expected_revision bigint,
  p_package_id text,
  p_package_version text,
  p_schema_version integer,
  p_document jsonb
) returns bigint
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_revision bigint;
begin
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'site_document_invalid' using errcode = '22023';
  end if;
  update public.site_drafts d
  set document = p_document, revision = d.revision + 1, updated_at = now()
  where d.id = p_site_draft_id
    and d.owner_user_id = (select auth.uid())
    and d.revision = p_expected_revision
    and d.package_id = p_package_id
    and d.package_version = p_package_version
    and d.schema_version = p_schema_version
  returning d.revision into v_revision;
  if v_revision is null then
    if exists (select 1 from public.site_drafts d where d.id = p_site_draft_id and d.owner_user_id = (select auth.uid())) then
      raise exception 'site_draft_revision_conflict' using errcode = '40001';
    end if;
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  return v_revision;
end;
$$;

create or replace function public.publish_site_version(p_site_draft_id uuid, p_expected_revision bigint)
returns table(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamptz)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_draft public.site_drafts%rowtype; v_version_id uuid; v_version_number integer; v_slug text; v_published_at timestamptz;
begin
  select * into v_draft from public.site_drafts d
  where d.id = p_site_draft_id and d.owner_user_id = (select auth.uid())
  for update;
  if not found then raise exception 'site_operation_not_authorized' using errcode = '42501'; end if;
  if v_draft.revision <> p_expected_revision then raise exception 'site_draft_revision_conflict' using errcode = '40001'; end if;
  select coalesce(max(v.version_number), 0) + 1 into v_version_number
  from public.site_versions v where v.project_id = v_draft.project_id;
  insert into public.site_versions(project_id, owner_user_id, version_number, package_id, package_version, schema_version, document)
  values (v_draft.project_id, v_draft.owner_user_id, v_version_number, v_draft.package_id, v_draft.package_version, v_draft.schema_version, v_draft.document)
  returning id into v_version_id;
  insert into public.site_publications(project_id, version_id, owner_user_id, is_published, published_at, updated_at)
  values (v_draft.project_id, v_version_id, v_draft.owner_user_id, true, now(), now())
  on conflict (project_id) do update set version_id = excluded.version_id, is_published = true, published_at = now(), updated_at = now()
  returning published_at into v_published_at;
  update public.site_projects set status = 'published', updated_at = now() where id = v_draft.project_id and owner_user_id = (select auth.uid());
  select slug into v_slug from public.site_projects where id = v_draft.project_id;
  return query select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$$;

create or replace function public.unpublish_site(p_project_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_count integer;
begin
  update public.site_publications set is_published = false, updated_at = now()
  where project_id = p_project_id and owner_user_id = (select auth.uid());
  get diagnostics v_count = row_count;
  if v_count = 0 then raise exception 'site_operation_not_authorized' using errcode = '42501'; end if;
  update public.site_projects set status = 'draft', updated_at = now()
  where id = p_project_id and owner_user_id = (select auth.uid());
  return true;
end;
$$;

create or replace function public.get_published_site(p_slug text)
returns table(project_id uuid, project_name text, document jsonb, published_at timestamptz)
language sql
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.name, v.document, pub.published_at
  from public.site_projects p
  join public.site_publications pub on pub.project_id = p.id and pub.is_published = true
  join public.site_versions v on v.id = pub.version_id and v.project_id = p.id
  where p.slug = p_slug and p.status = 'published'
  limit 1
$$;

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

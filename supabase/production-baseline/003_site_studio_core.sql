-- Production baseline draft 003: Site Studio core relational model.
-- Not a Supabase migration. Depends on 001_identity.sql and 002_account_state.sql.
-- No browser grants or policies are installed in this module; those are a separate reviewed layer.

begin;

create table public.site_package_releases (
  package_id text not null check (package_id ~ '^[a-z0-9_]{3,100}$'),
  package_version text not null check (package_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  schema_version integer not null check (schema_version > 0),
  is_active boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  primary key (package_id, package_version, schema_version)
);

create table public.site_projects (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8}$'),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (id, owner_user_id)
);
create index site_projects_owner_updated_idx
  on public.site_projects(owner_user_id, updated_at desc, id);

create table public.site_drafts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision >= 1),
  package_id text not null,
  package_version text not null,
  schema_version integer not null check (schema_version > 0),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  foreign key (project_id, owner_user_id)
    references public.site_projects(id, owner_user_id) on delete cascade,
  foreign key (package_id, package_version, schema_version)
    references public.site_package_releases(package_id, package_version, schema_version)
);
create index site_drafts_owner_updated_idx
  on public.site_drafts(owner_user_id, updated_at desc, id);

create table public.site_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  package_id text not null,
  package_version text not null,
  schema_version integer not null check (schema_version > 0),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  created_at timestamptz not null default pg_catalog.now(),
  unique(project_id, version_number),
  unique(project_id, id, owner_user_id),
  foreign key (project_id, owner_user_id)
    references public.site_projects(id, owner_user_id) on delete cascade,
  foreign key (package_id, package_version, schema_version)
    references public.site_package_releases(package_id, package_version, schema_version)
);
create index site_versions_owner_project_idx
  on public.site_versions(owner_user_id, project_id, version_number desc, id);

create table public.site_publications (
  project_id uuid primary key,
  version_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  is_published boolean not null default true,
  published_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  foreign key (project_id, owner_user_id)
    references public.site_projects(id, owner_user_id) on delete cascade,
  foreign key (project_id, version_id, owner_user_id)
    references public.site_versions(project_id, id, owner_user_id)
);
create index site_publications_owner_idx
  on public.site_publications(owner_user_id, updated_at desc, project_id);

create table public.site_enquiries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  version_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 100),
  sender_email text check (sender_email is null or char_length(sender_email) <= 254),
  sender_phone text check (sender_phone is null or char_length(sender_phone) <= 30),
  message text not null check (char_length(message) between 1 and 4000),
  created_at timestamptz not null default pg_catalog.now(),
  check (sender_email is not null or sender_phone is not null),
  foreign key (project_id, owner_user_id)
    references public.site_projects(id, owner_user_id) on delete cascade,
  foreign key (project_id, version_id, owner_user_id)
    references public.site_versions(project_id, id, owner_user_id)
);
create index site_enquiries_owner_created_idx
  on public.site_enquiries(owner_user_id, created_at desc, id);
create index site_enquiries_project_created_idx
  on public.site_enquiries(project_id, created_at desc, id);

-- Fail closed until the separate owner/public RLS and explicit grant layer is installed.
alter table public.site_package_releases enable row level security;
alter table public.site_package_releases force row level security;
alter table public.site_projects enable row level security;
alter table public.site_projects force row level security;
alter table public.site_drafts enable row level security;
alter table public.site_drafts force row level security;
alter table public.site_versions enable row level security;
alter table public.site_versions force row level security;
alter table public.site_publications enable row level security;
alter table public.site_publications force row level security;
alter table public.site_enquiries enable row level security;
alter table public.site_enquiries force row level security;

revoke all on table
  public.site_package_releases,
  public.site_projects,
  public.site_drafts,
  public.site_versions,
  public.site_publications,
  public.site_enquiries
from public, anon, authenticated, service_role;

comment on table public.site_package_releases is
  'Immutable package release identity; activation is controlled by trusted release operations.';
comment on table public.site_projects is
  'Site Studio project ownership and canonical public slug.';
comment on table public.site_drafts is
  'Single mutable draft per project with optimistic revision and immutable package identity.';
comment on table public.site_versions is
  'Immutable published snapshots, constrained to the owning project.';
comment on table public.site_publications is
  'Current public publication pointer; project/version/owner consistency enforced by composite FK.';
comment on table public.site_enquiries is
  'Public visitor enquiries, isolated by project/version/owner and readable only through approved owner policies.';

commit;

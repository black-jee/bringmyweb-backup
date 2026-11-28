-- Minimal PostgreSQL-only compatibility scaffold for an isolated Neon Free
-- PostgreSQL 17 validation database. NEVER run against Production or Testing001.
--
-- This is NOT a Supabase emulator. It supplies only the catalog objects needed
-- to compile the nine Site Studio migrations and inspect PostgreSQL grants/RLS
-- metadata. It does not reproduce GoTrue/Auth tokens, PostgREST, Storage API,
-- realtime, Edge Functions, Supabase-managed triggers, or object authorization.
--
-- Run this file first on a disposable, empty Neon database, then apply ONLY the
-- nine Site Studio migrations in timestamp order, then run the pgTAP contract.
-- Do not put application/user data in this validation database.

do $roles$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end
$roles$;

create schema if not exists auth;
create schema if not exists storage;

create table if not exists auth.users (
  id uuid primary key
);

create or replace function auth.uid()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $function$
  select nullif(pg_catalog.current_setting('request.jwt.claim.sub', true), '')::pg_catalog.uuid
$function$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null,
  name text not null,
  owner_id uuid,
  created_at timestamptz not null default now(),
  unique (bucket_id, name)
);

-- Minimal SQL-compatible equivalent of Supabase Storage's foldername helper.
-- The first Site Studio Storage migration references this helper before the
-- following migration replaces that policy with a qualified split_part check.
create or replace function storage.foldername(name text)
returns text[]
language sql
immutable
strict
set search_path = ''
as $function$
  select (pg_catalog.string_to_array(name, '/'))[
    1:pg_catalog.array_length(pg_catalog.string_to_array(name, '/'), 1) - 1
  ]
$function$;

alter table storage.objects enable row level security;

-- Supabase's Storage API owns object access in production. These grants merely
-- let PostgreSQL compile/evaluate catalog policies in this isolated harness.
grant usage on schema storage to authenticated;

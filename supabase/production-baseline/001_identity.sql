-- Production baseline draft 001: minimal Site Studio identity and profile provisioning.
-- This file is intentionally outside supabase/migrations until the full baseline is approved.
-- It is NOT applied to Production or Testing001 by CI or Supabase CLI.
-- Requires Supabase-managed auth.users and roles anon/authenticated/service_role.

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
-- Authenticated policies and narrowly granted helper calls need schema visibility.
-- This does not expose private through PostgREST; only explicitly granted functions are callable.
grant usage on schema private to authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'New member'
    check (char_length(display_name) between 1 and 80),
  platform_role text not null default 'member'
    check (platform_role in ('member', 'owner')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

revoke all on table public.profiles from public, anon, authenticated;
grant usage on schema public to authenticated, service_role;
grant select on table public.profiles to authenticated, service_role;

create policy "members read their own profile"
on public.profiles
for select
to authenticated
using ((select auth.uid()) = id);

create or replace function private.provision_site_studio_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_display_name text;
begin
  -- User metadata is untrusted profile text only. It is never consulted for role.
  v_display_name := coalesce(
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(pg_catalog.btrim(pg_catalog.split_part(coalesce(new.email, ''), '@', 1)), ''),
    'New member'
  );

  insert into public.profiles (id, display_name, platform_role)
  values (new.id, pg_catalog.left(v_display_name, 80), 'member')
  on conflict (id) do nothing;

  return new;
end;
$function$;

revoke all on function private.provision_site_studio_profile() from public, anon, authenticated, service_role;

create trigger on_auth_user_created_provision_site_studio_profile
after insert on auth.users
for each row
execute function private.provision_site_studio_profile();

comment on table public.profiles is
  'Minimal Site Studio identity profile. Role assignment is privileged and is never derived from user-editable Auth metadata.';
comment on column public.profiles.platform_role is
  'member is the default self-service role; owner is assigned only by a separately authorized one-time bootstrap.';
comment on function private.provision_site_studio_profile() is
  'SECURITY DEFINER Auth trigger. Creates a member profile from bounded display metadata; ignores all role metadata.';

commit;

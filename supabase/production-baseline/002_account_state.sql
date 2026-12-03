-- Production baseline draft 002: account state and serialized write barrier.
-- Not a Supabase migration. Do not apply to Production until full baseline approval.
-- Depends on 001_identity.sql and Supabase-managed auth.users/auth.uid().

begin;

create table private.account_deletion_jobs (
  -- Intentionally no Auth FK: the barrier and Storage manifest must survive Auth deletion.
  user_id uuid primary key,
  object_paths text[] not null default '{}'::text[],
  site_asset_paths text[] not null default '{}'::text[],
  created_at timestamptz not null default pg_catalog.now(),
  constraint account_deletion_object_paths_are_strings
    check (array_position(object_paths, null) is null),
  constraint account_deletion_site_asset_paths_are_strings
    check (array_position(site_asset_paths, null) is null)
);

alter table private.account_deletion_jobs enable row level security;
alter table private.account_deletion_jobs force row level security;
revoke all on table private.account_deletion_jobs from public, anon, authenticated, service_role;

create index account_deletion_jobs_created_at_idx
  on private.account_deletion_jobs(created_at, user_id);

create or replace function private.is_active_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from auth.users as account
    where account.id = (select auth.uid())
      and (account.banned_until is null or account.banned_until <= pg_catalog.now())
      and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
      and not exists (
        select 1
        from private.account_deletion_jobs as deletion
        where deletion.user_id = account.id
      )
  );
$function$;

revoke all on function private.is_active_account() from public, anon, authenticated, service_role;
grant execute on function private.is_active_account() to authenticated;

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

  -- This is the shared lock key for every owner write and account-deletion
  -- preparation path. Keep the hash seed and key expression stable.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  return coalesce((select private.is_active_account()), false);
end;
$function$;

revoke all on function private.is_active_account_for_write() from public, anon, authenticated, service_role;
grant execute on function private.is_active_account_for_write() to authenticated;

comment on table private.account_deletion_jobs is
  'Durable account deletion barrier. A row blocks all authenticated account writes until Storage cleanup and Auth deletion are independently confirmed.';
comment on function private.is_active_account() is
  'True only for the current Auth user when not banned, not app-metadata suspended, and without a pending deletion barrier.';
comment on function private.is_active_account_for_write() is
  'Acquires the per-user deletion/write advisory transaction lock before checking active account state.';

commit;

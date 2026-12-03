-- Disposable PostgreSQL 17 contract test for clean Production account deletion.
-- This script is invoked only by test-production-baseline-postgres17.sh.
-- All fixtures are rolled back. It does not call a live Supabase or Storage API.

begin;

insert into auth.users(id, email)
values ('a1111111-1111-4111-8111-111111111111', 'deletion-fixture@example.invalid');

insert into public.site_projects(id, owner_user_id, name, slug, status)
values (
  'b2222222-2222-4222-8222-222222222222',
  'a1111111-1111-4111-8111-111111111111',
  'Account deletion fixture',
  'account-deletion-fixture-12345678',
  'draft'
);

insert into storage.objects(bucket_id, name, owner_id)
values (
  'site-studio-assets-private',
  'b2222222-2222-4222-8222-222222222222/ast_abcdefgh',
  'a1111111-1111-4111-8111-111111111111'
);

set local role service_role;
set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"role":"service_role"}';

do $prepare$
declare
  v_payment_paths text[];
  v_site_paths text[];
begin
  v_payment_paths := public.prepare_account_deletion('a1111111-1111-4111-8111-111111111111');
  if v_payment_paths is distinct from '{}'::text[] then
    raise exception 'production_payment_evidence_manifest_should_be_empty';
  end if;

  v_site_paths := public.prepare_site_asset_deletion('a1111111-1111-4111-8111-111111111111');
  if v_site_paths is distinct from array[
    'private:b2222222-2222-4222-8222-222222222222/ast_abcdefgh'
  ]::text[] then
    raise exception 'production_site_asset_manifest_mismatch: %', v_site_paths;
  end if;
end;
$prepare$;

reset role;
do $barrier$
begin
  if not exists (
    select 1 from private.account_deletion_jobs
     where user_id = 'a1111111-1111-4111-8111-111111111111'
       and object_paths = '{}'::text[]
       and site_asset_paths = array[
         'private:b2222222-2222-4222-8222-222222222222/ast_abcdefgh'
       ]::text[]
       and storage_cleanup_completed_at is null
       and storage_cleanup_manifest_md5 is null
  ) then
    raise exception 'durable_account_deletion_manifest_or_initial_receipt_state_invalid';
  end if;

  if exists (
    select 1
      from pg_constraint constraint_row
     where constraint_row.conrelid = 'private.account_deletion_jobs'::regclass
       and constraint_row.contype = 'f'
       and constraint_row.confrelid = 'auth.users'::regclass
  ) then
    raise exception 'deletion_job_must_not_have_auth_foreign_key';
  end if;

  if exists (
    select 1
      from pg_constraint constraint_row
      join pg_attribute attribute_row
        on attribute_row.attrelid = constraint_row.conrelid
       and attribute_row.attnum = any(constraint_row.conkey)
     where constraint_row.contype = 'f'
       and constraint_row.confrelid = 'auth.users'::regclass
       and attribute_row.attname = 'owner_user_id'
       and constraint_row.confdeltype <> 'c'
  ) then
    raise exception 'owner_personal_data_must_cascade_on_auth_deletion';
  end if;
end;
$barrier$;

set local role authenticated;
set local request.jwt.claim.sub = 'a1111111-1111-4111-8111-111111111111';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"a1111111-1111-4111-8111-111111111111","role":"authenticated"}';
do $write_barrier$
begin
  if private.is_active_account_for_write() is distinct from false then
    raise exception 'account_writes_not_blocked_by_deletion_job';
  end if;
end;
$write_barrier$;

reset role;
-- The disposable SQL harness simulates the successful external Storage API
-- removal by deleting only its synthetic Storage row.
delete from storage.objects
 where bucket_id = 'site-studio-assets-private'
   and name = 'b2222222-2222-4222-8222-222222222222/ast_abcdefgh';

delete from auth.users
 where id = 'a1111111-1111-4111-8111-111111111111';

do $auth_cascade$
begin
  if exists (
    select 1 from auth.users
     where id = 'a1111111-1111-4111-8111-111111111111'
  ) then
    raise exception 'Auth identity remained after deletion';
  end if;
  if exists (
    select 1 from public.profiles
     where id = 'a1111111-1111-4111-8111-111111111111'
  ) then
    raise exception 'Auth-linked profile remained after deletion';
  end if;
  if exists (
    select 1 from public.site_projects
     where id = 'b2222222-2222-4222-8222-222222222222'
  ) then
    raise exception 'owner project remained after Auth cascade';
  end if;
  if not exists (
    select 1 from private.account_deletion_jobs
     where user_id = 'a1111111-1111-4111-8111-111111111111'
       and site_asset_paths = array[
         'private:b2222222-2222-4222-8222-222222222222/ast_abcdefgh'
       ]::text[]
       and storage_cleanup_completed_at is null
       and storage_cleanup_manifest_md5 is null
  ) then
    raise exception 'deletion manifest did not survive Auth/project cascade';
  end if;
end;
$auth_cascade$;

set local role service_role;
set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"role":"service_role"}';

do $receipt_required$
begin
  begin
    perform public.complete_account_deletion_storage('a1111111-1111-4111-8111-111111111111');
    raise exception 'completion_unexpectedly_succeeded_without_storage_receipt';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Storage cleanup is not confirmed for the current manifests' then
        raise;
      end if;
  end;
end;
$receipt_required$;

select public.mark_account_deletion_storage_cleanup_complete(
  'a1111111-1111-4111-8111-111111111111'
);

reset role;
-- A receipt is bound to both persisted arrays. Tampering with either manifest
-- invalidates it and cannot clear the account-deletion barrier.
update private.account_deletion_jobs
   set site_asset_paths = '{}'::text[]
 where user_id = 'a1111111-1111-4111-8111-111111111111';

set local role service_role;
set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"role":"service_role"}';

do $manifest_bound$
begin
  begin
    perform public.complete_account_deletion_storage('a1111111-1111-4111-8111-111111111111');
    raise exception 'completion_unexpectedly_succeeded_after_manifest_tampering';
  exception
    when sqlstate '55000' then
      if sqlerrm <> 'Storage cleanup is not confirmed for the current manifests' then
        raise;
      end if;
  end;
end;
$manifest_bound$;

reset role;
update private.account_deletion_jobs
   set site_asset_paths = array[
     'private:b2222222-2222-4222-8222-222222222222/ast_abcdefgh'
   ]::text[],
       storage_cleanup_completed_at = null,
       storage_cleanup_manifest_md5 = null
 where user_id = 'a1111111-1111-4111-8111-111111111111';

set local role service_role;
set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"role":"service_role"}';

select public.mark_account_deletion_storage_cleanup_complete(
  'a1111111-1111-4111-8111-111111111111'
);

do $resume$
declare
  v_manifest jsonb;
begin
  v_manifest := public.resume_account_deletion_storage('a1111111-1111-4111-8111-111111111111');
  if v_manifest -> 'payment_evidence_paths' is distinct from '[]'::jsonb
     or v_manifest -> 'site_asset_paths' is distinct from to_jsonb(array[
       'private:b2222222-2222-4222-8222-222222222222/ast_abcdefgh'
     ]::text[]) then
    raise exception 'account_deletion_resume_manifest_mismatch: %', v_manifest;
  end if;

  if public.complete_account_deletion_storage('a1111111-1111-4111-8111-111111111111') is distinct from true then
    raise exception 'account_deletion_completion_returned_false';
  end if;
end;
$resume$;

reset role;
do $completed$
begin
  if exists (
    select 1 from private.account_deletion_jobs
     where user_id = 'a1111111-1111-4111-8111-111111111111'
  ) then
    raise exception 'account_deletion_barrier_not_cleared_after_verified_receipt';
  end if;
end;
$completed$;

rollback;

\echo PASS: Production account deletion serializes writes, persists private asset manifests, requires Auth absence and a manifest-bound Storage receipt, and resumes idempotently

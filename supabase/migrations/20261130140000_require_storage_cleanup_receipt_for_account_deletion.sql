-- A deletion-job row is the durable account-write barrier. Do not let a
-- privileged caller clear it merely because Auth is absent: the external
-- Storage cleanup must also be acknowledged for the exact persisted manifests.
begin;

alter table private.account_deletion_jobs
  add column if not exists storage_cleanup_completed_at timestamptz,
  add column if not exists storage_cleanup_manifest_md5 text;

create or replace function public.mark_account_deletion_storage_cleanup_complete(
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_object_paths text[];
  v_site_asset_paths text[];
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  if exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'Auth identity still exists; Storage cleanup cannot be finalized'
      using errcode = '55000';
  end if;

  select job.object_paths, job.site_asset_paths
    into v_object_paths, v_site_asset_paths
    from private.account_deletion_jobs job
   where job.user_id = p_user_id
   for update;
  if not found then
    -- A concurrent retry may already have recorded the receipt and cleared
    -- the job. Auth absence plus no remaining job is an idempotent success.
    return true;
  end if;

  update private.account_deletion_jobs
     set storage_cleanup_completed_at = statement_timestamp(),
         storage_cleanup_manifest_md5 = md5(
           jsonb_build_array(v_object_paths, v_site_asset_paths)::text
         )
   where user_id = p_user_id;

  return true;
end;
$function$;

revoke all on function public.mark_account_deletion_storage_cleanup_complete(uuid)
  from public, anon, authenticated;
grant execute on function public.mark_account_deletion_storage_cleanup_complete(uuid)
  to service_role;

-- Preserve the existing RPC identity and ACL, but require both Auth absence
-- and an acknowledgement bound to the exact stored Storage manifests.
create or replace function public.complete_account_deletion_storage(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_object_paths text[];
  v_site_asset_paths text[];
  v_completed_at timestamptz;
  v_manifest_md5 text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  if exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'Auth identity still exists; deletion barrier retained'
      using errcode = '55000';
  end if;

  select job.object_paths, job.site_asset_paths,
         job.storage_cleanup_completed_at, job.storage_cleanup_manifest_md5
    into v_object_paths, v_site_asset_paths, v_completed_at, v_manifest_md5
    from private.account_deletion_jobs job
   where job.user_id = p_user_id
   for update;
  if not found then
    -- Concurrent/repeated deletion completion is a successful no-op once
    -- Auth is absent and no deletion barrier remains.
    return true;
  end if;

  if v_completed_at is null
     or v_manifest_md5 is distinct from md5(
       jsonb_build_array(v_object_paths, v_site_asset_paths)::text
     ) then
    raise exception 'Storage cleanup is not confirmed for the current manifests'
      using errcode = '55000';
  end if;

  delete from private.account_deletion_jobs
   where user_id = p_user_id;

  return found;
end;
$function$;

revoke all on function public.mark_account_deletion_storage_cleanup_complete(uuid)
  from public, anon, authenticated;
grant execute on function public.mark_account_deletion_storage_cleanup_complete(uuid)
  to service_role;

do $verify$
begin
  if not has_function_privilege(
       'service_role',
       'public.mark_account_deletion_storage_cleanup_complete(uuid)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.mark_account_deletion_storage_cleanup_complete(uuid)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.mark_account_deletion_storage_cleanup_complete(uuid)',
       'EXECUTE'
     )
     or not has_function_privilege(
       'service_role',
       'public.complete_account_deletion_storage(uuid)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.complete_account_deletion_storage(uuid)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.complete_account_deletion_storage(uuid)',
       'EXECUTE'
     )
     or position(
       'storage_cleanup_manifest_md5'
       in pg_get_functiondef('public.complete_account_deletion_storage(uuid)'::regprocedure)
     ) = 0
     or position(
       'Auth identity still exists; deletion barrier retained'
       in pg_get_functiondef('public.complete_account_deletion_storage(uuid)'::regprocedure)
     ) = 0 then
    raise exception 'account_deletion_storage_completion_contract_invalid';
  end if;
end;
$verify$;

commit;

-- A deletion-job row is the durable account-write barrier. Do not let a
-- privileged caller clear it merely because Auth is absent: the external
-- Storage cleanup must also be acknowledged for the exact persisted manifests.
begin;

alter table private.account_deletion_jobs
  add column if not exists storage_cleanup_completed_at timestamptz,
  add column if not exists storage_cleanup_manifest_md5 text;

-- Preserve the complete manifest across projects that were deleted before
-- account deletion began. Path-prefix ownership handles older rows whose
-- Storage owner metadata is absent; owner metadata also captures orphaned
-- objects whose site_projects row has already cascaded away.
create or replace function public.prepare_site_asset_deletion(p_user_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_paths text[];
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  if not exists (
    select 1 from private.account_deletion_jobs job where job.user_id = p_user_id
  ) then
    raise exception 'account deletion job is not prepared' using errcode = '55000';
  end if;

  select coalesce(array_agg(paths.asset_path order by paths.asset_path), '{}'::text[])
    into v_paths
    from (
      select distinct so.name as asset_path
        from storage.objects so
       where so.bucket_id = 'site-studio-assets'
         and (
           so.owner_id = p_user_id::text
           or so.owner = p_user_id
           or exists (
             select 1 from public.site_projects sp
              where sp.owner_user_id = p_user_id
                and left(so.name, length(sp.id::text) + 1) = sp.id::text || '/'
           )
         )
      union
      select distinct 'private:' || so.name as asset_path
        from storage.objects so
       where so.bucket_id = 'site-studio-assets-private'
         and (
           so.owner_id = p_user_id::text
           or so.owner = p_user_id
           or exists (
             select 1 from public.site_projects sp
              where sp.owner_user_id = p_user_id
                and left(so.name, length(sp.id::text) + 1) = sp.id::text || '/'
           )
         )
    ) paths;

  update private.account_deletion_jobs
     set site_asset_paths = v_paths
   where user_id = p_user_id;

  return v_paths;
end;
$function$;

revoke all on function public.prepare_site_asset_deletion(uuid)
  from public, anon, authenticated;
grant execute on function public.prepare_site_asset_deletion(uuid)
  to service_role;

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
       'so.owner_id = p_user_id::text'
       in pg_get_functiondef('public.prepare_site_asset_deletion(uuid)'::regprocedure)
     ) = 0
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

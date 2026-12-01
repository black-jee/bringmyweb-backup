-- Production baseline draft 019: durable account deletion and Storage receipt lifecycle.
-- Not a Supabase migration. Apply only as part of the reviewed clean Production baseline.
-- Depends on modules 001-007 and Supabase-managed Auth/Storage schemas.
--
-- This baseline intentionally has no Production payment-evidence bucket or ledger.
-- Therefore object_paths remains empty; Site Studio assets are tracked separately.
-- The Edge Function still consumes the same RPC contract and can remove empty lists.

begin;

alter table private.account_deletion_jobs
  add column storage_cleanup_completed_at timestamptz,
  add column storage_cleanup_manifest_md5 text;

alter table private.account_deletion_jobs
  add constraint account_deletion_storage_receipt_consistency
  check (
    (storage_cleanup_completed_at is null and storage_cleanup_manifest_md5 is null)
    or (
      storage_cleanup_completed_at is not null
      and storage_cleanup_manifest_md5 is not null
      and storage_cleanup_manifest_md5 ~ '^[0-9a-f]{32}
    )
  );

create or replace function public.prepare_account_deletion(p_user_id uuid)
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

  if not exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'target account does not exist' using errcode = 'P0002';
  end if;

  insert into private.account_deletion_jobs(user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select job.object_paths
    into v_paths
    from private.account_deletion_jobs job
   where job.user_id = p_user_id
   for update;

  return coalesce(v_paths, '{}'::text[]);
end;
$function$;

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
  if not exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'target account does not exist' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(asset.asset_path order by asset.asset_path), '{}'::text[])
    into v_paths
    from (
      select distinct 'private:' || object.name as asset_path
        from storage.objects object
       where object.bucket_id = 'site-studio-assets-private'
         and (
           object.owner_id = p_user_id::text
           or exists (
             select 1
               from public.site_projects project
              where project.owner_user_id = p_user_id
                and left(object.name, pg_catalog.length(project.id::text) + 1)
                    = project.id::text || '/'
           )
         )
    ) asset;

  update private.account_deletion_jobs
     set site_asset_paths = v_paths,
         storage_cleanup_completed_at = null,
         storage_cleanup_manifest_md5 = null
   where user_id = p_user_id;

  return v_paths;
end;
$function$;

create or replace function public.resume_account_deletion_storage(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_manifest jsonb;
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

  if exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'target account still exists; normal preparation is required'
      using errcode = '55000';
  end if;

  select pg_catalog.jsonb_build_object(
    'payment_evidence_paths', job.object_paths,
    'site_asset_paths', job.site_asset_paths
  )
    into v_manifest
    from private.account_deletion_jobs job
   where job.user_id = p_user_id;

  if not found then
    raise exception 'account deletion job not found' using errcode = 'P0002';
  end if;

  return v_manifest;
end;
$function$;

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
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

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
    return true;
  end if;

  update private.account_deletion_jobs
     set storage_cleanup_completed_at = pg_catalog.statement_timestamp(),
         storage_cleanup_manifest_md5 = pg_catalog.md5(
           pg_catalog.jsonb_build_array(v_object_paths, v_site_asset_paths)::text
         )
   where user_id = p_user_id;

  return true;
end;
$function$;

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
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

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
    return true;
  end if;

  if v_completed_at is null
     or v_manifest_md5 is distinct from pg_catalog.md5(
       pg_catalog.jsonb_build_array(v_object_paths, v_site_asset_paths)::text
     ) then
    raise exception 'Storage cleanup is not confirmed for the current manifests'
      using errcode = '55000';
  end if;

  delete from private.account_deletion_jobs
   where user_id = p_user_id;

  return found;
end;
$function$;

revoke all on function public.prepare_account_deletion(uuid)
  from public, anon, authenticated;
revoke all on function public.prepare_site_asset_deletion(uuid)
  from public, anon, authenticated;
revoke all on function public.resume_account_deletion_storage(uuid)
  from public, anon, authenticated;
revoke all on function public.mark_account_deletion_storage_cleanup_complete(uuid)
  from public, anon, authenticated;
revoke all on function public.complete_account_deletion_storage(uuid)
  from public, anon, authenticated;

grant execute on function public.prepare_account_deletion(uuid) to service_role;
grant execute on function public.prepare_site_asset_deletion(uuid) to service_role;
grant execute on function public.resume_account_deletion_storage(uuid) to service_role;
grant execute on function public.mark_account_deletion_storage_cleanup_complete(uuid) to service_role;
grant execute on function public.complete_account_deletion_storage(uuid) to service_role;

comment on function public.prepare_account_deletion(uuid) is
  'Service-role only. Creates the durable account write barrier and returns the Production payment-evidence manifest (empty until Production billing exists).';
comment on function public.prepare_site_asset_deletion(uuid) is
  'Service-role only. Persists owner-scoped private Site Studio Storage paths before Auth deletion.';
comment on function public.resume_account_deletion_storage(uuid) is
  'Service-role only. Returns the exact persisted manifests after Auth removal; never rebuilds from cascaded project rows.';
comment on function public.mark_account_deletion_storage_cleanup_complete(uuid) is
  'Service-role only. Records a receipt bound to the exact persisted Storage manifests after Auth identity absence.';
comment on function public.complete_account_deletion_storage(uuid) is
  'Service-role only. Clears the durable deletion barrier only after Auth absence and a matching Storage cleanup receipt.';

do $verify$
begin
  if not has_function_privilege('service_role', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.mark_account_deletion_storage_cleanup_complete(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.mark_account_deletion_storage_cleanup_complete(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.mark_account_deletion_storage_cleanup_complete(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE') then
    raise exception 'production_account_deletion_rpc_acl_invalid';
  end if;

  if (select count(*) from pg_proc
       where oid in (
         'public.prepare_account_deletion(uuid)'::regprocedure,
         'public.prepare_site_asset_deletion(uuid)'::regprocedure,
         'public.resume_account_deletion_storage(uuid)'::regprocedure,
         'public.mark_account_deletion_storage_cleanup_complete(uuid)'::regprocedure,
         'public.complete_account_deletion_storage(uuid)'::regprocedure
       )
       and prosecdef
       and coalesce(proconfig, array[]::text[]) @> array['search_path=""']) <> 5 then
    raise exception 'production_account_deletion_rpc_security_contract_invalid';
  end if;
end;
$verify$;

commit;

    )
  );

create or replace function public.prepare_account_deletion(p_user_id uuid)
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

  if not exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'target account does not exist' using errcode = 'P0002';
  end if;

  insert into private.account_deletion_jobs(user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select job.object_paths
    into v_paths
    from private.account_deletion_jobs job
   where job.user_id = p_user_id
   for update;

  return coalesce(v_paths, '{}'::text[]);
end;
$function$;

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
  if not exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'target account does not exist' using errcode = 'P0002';
  end if;

  select coalesce(array_agg(asset.asset_path order by asset.asset_path), '{}'::text[])
    into v_paths
    from (
      select distinct 'private:' || object.name as asset_path
        from storage.objects object
       where object.bucket_id = 'site-studio-assets-private'
         and (
           object.owner_id = p_user_id::text
           or exists (
             select 1
               from public.site_projects project
              where project.owner_user_id = p_user_id
                and left(object.name, pg_catalog.length(project.id::text) + 1)
                    = project.id::text || '/'
           )
         )
    ) asset;

  update private.account_deletion_jobs
     set site_asset_paths = v_paths,
         storage_cleanup_completed_at = null,
         storage_cleanup_manifest_md5 = null
   where user_id = p_user_id;

  return v_paths;
end;
$function$;

create or replace function public.resume_account_deletion_storage(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_manifest jsonb;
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

  if exists (select 1 from auth.users account where account.id = p_user_id) then
    raise exception 'target account still exists; normal preparation is required'
      using errcode = '55000';
  end if;

  select pg_catalog.jsonb_build_object(
    'payment_evidence_paths', job.object_paths,
    'site_asset_paths', job.site_asset_paths
  )
    into v_manifest
    from private.account_deletion_jobs job
   where job.user_id = p_user_id;

  if not found then
    raise exception 'account deletion job not found' using errcode = 'P0002';
  end if;

  return v_manifest;
end;
$function$;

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
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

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
    return true;
  end if;

  update private.account_deletion_jobs
     set storage_cleanup_completed_at = pg_catalog.statement_timestamp(),
         storage_cleanup_manifest_md5 = pg_catalog.md5(
           pg_catalog.jsonb_build_array(v_object_paths, v_site_asset_paths)::text
         )
   where user_id = p_user_id;

  return true;
end;
$function$;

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
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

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
    return true;
  end if;

  if v_completed_at is null
     or v_manifest_md5 is distinct from pg_catalog.md5(
       pg_catalog.jsonb_build_array(v_object_paths, v_site_asset_paths)::text
     ) then
    raise exception 'Storage cleanup is not confirmed for the current manifests'
      using errcode = '55000';
  end if;

  delete from private.account_deletion_jobs
   where user_id = p_user_id;

  return found;
end;
$function$;

revoke all on function public.prepare_account_deletion(uuid)
  from public, anon, authenticated;
revoke all on function public.prepare_site_asset_deletion(uuid)
  from public, anon, authenticated;
revoke all on function public.resume_account_deletion_storage(uuid)
  from public, anon, authenticated;
revoke all on function public.mark_account_deletion_storage_cleanup_complete(uuid)
  from public, anon, authenticated;
revoke all on function public.complete_account_deletion_storage(uuid)
  from public, anon, authenticated;

grant execute on function public.prepare_account_deletion(uuid) to service_role;
grant execute on function public.prepare_site_asset_deletion(uuid) to service_role;
grant execute on function public.resume_account_deletion_storage(uuid) to service_role;
grant execute on function public.mark_account_deletion_storage_cleanup_complete(uuid) to service_role;
grant execute on function public.complete_account_deletion_storage(uuid) to service_role;

comment on function public.prepare_account_deletion(uuid) is
  'Service-role only. Creates the durable account write barrier and returns the Production payment-evidence manifest (empty until Production billing exists).';
comment on function public.prepare_site_asset_deletion(uuid) is
  'Service-role only. Persists owner-scoped private Site Studio Storage paths before Auth deletion.';
comment on function public.resume_account_deletion_storage(uuid) is
  'Service-role only. Returns the exact persisted manifests after Auth removal; never rebuilds from cascaded project rows.';
comment on function public.mark_account_deletion_storage_cleanup_complete(uuid) is
  'Service-role only. Records a receipt bound to the exact persisted Storage manifests after Auth identity absence.';
comment on function public.complete_account_deletion_storage(uuid) is
  'Service-role only. Clears the durable deletion barrier only after Auth absence and a matching Storage cleanup receipt.';

do $verify$
begin
  if not has_function_privilege('service_role', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.mark_account_deletion_storage_cleanup_complete(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.prepare_account_deletion(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.prepare_site_asset_deletion(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.resume_account_deletion_storage(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.mark_account_deletion_storage_cleanup_complete(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.mark_account_deletion_storage_cleanup_complete(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.complete_account_deletion_storage(uuid)', 'EXECUTE') then
    raise exception 'production_account_deletion_rpc_acl_invalid';
  end if;

  if (select count(*) from pg_proc
       where oid in (
         'public.prepare_account_deletion(uuid)'::regprocedure,
         'public.prepare_site_asset_deletion(uuid)'::regprocedure,
         'public.resume_account_deletion_storage(uuid)'::regprocedure,
         'public.mark_account_deletion_storage_cleanup_complete(uuid)'::regprocedure,
         'public.complete_account_deletion_storage(uuid)'::regprocedure
       )
       and prosecdef
       and coalesce(proconfig, array[]::text[]) @> array['search_path=""']) <> 5 then
    raise exception 'production_account_deletion_rpc_security_contract_invalid';
  end if;
end;
$verify$;

commit;

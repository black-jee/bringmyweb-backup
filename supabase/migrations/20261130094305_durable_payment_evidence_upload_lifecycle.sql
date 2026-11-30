-- Durable lifecycle ledger for public registration payment-evidence uploads.
-- An intent is committed before Storage I/O. Account deletion refuses to pass
-- an in-flight intent and includes every settled object path in its manifest.
begin;

create table if not exists private.payment_evidence_upload_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  organizer_id uuid not null,
  registration_id uuid not null,
  object_path text not null unique,
  file_size_bytes bigint not null check (file_size_bytes between 1 and 3000000),
  status text not null default 'pending'
    check (status in ('pending', 'cleanup_pending', 'recorded')),
  failure_code text,
  cleanup_attempt_count integer not null default 0 check (cleanup_attempt_count >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  recorded_at timestamptz
);

create index if not exists payment_evidence_upload_jobs_owner_status_idx
  on private.payment_evidence_upload_jobs (owner_user_id, status, created_at);

alter table private.payment_evidence_upload_jobs enable row level security;
revoke all on table private.payment_evidence_upload_jobs
  from public, anon, authenticated, service_role;

create or replace function public.begin_payment_evidence_upload(
  p_owner_user_id uuid,
  p_organizer_id uuid,
  p_registration_id uuid,
  p_object_path text,
  p_file_size_bytes bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_user_id is null or p_organizer_id is null
     or p_registration_id is null or p_object_path is null
     or p_file_size_bytes is null then
    raise exception 'upload intent fields are required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_owner_user_id::text, 0)
  );

  if not exists (
       select 1
         from auth.users u
        where u.id = p_owner_user_id
          and (u.banned_until is null or u.banned_until <= pg_catalog.now())
          and coalesce(u.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
     )
     or exists (
       select 1 from private.account_deletion_jobs j
       where j.user_id = p_owner_user_id
     ) then
    raise exception 'organizer account is not accepting uploads' using errcode = '55000';
  end if;

  if not exists (
    select 1 from public.organizers o
     where o.id = p_organizer_id and o.owner_user_id = p_owner_user_id
  ) then
    raise exception 'organizer ownership could not be verified' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.registrations r
     where r.id = p_registration_id and r.organizer_id = p_organizer_id
  ) then
    raise exception 'registration ownership could not be verified' using errcode = '42501';
  end if;

  if p_object_path !~ (
    '^' || p_organizer_id::text || '/' || p_registration_id::text ||
    '/[0-9a-fA-F-]{36}[.](png|jpg|webp)$'
  ) then
    raise exception 'payment evidence object path is invalid' using errcode = '22023';
  end if;

  insert into private.payment_evidence_upload_jobs (
    owner_user_id, organizer_id, registration_id, object_path, file_size_bytes
  ) values (
    p_owner_user_id, p_organizer_id, p_registration_id, p_object_path, p_file_size_bytes
  )
  returning id into v_id;

  return v_id;
end;
$function$;

create or replace function public.finish_payment_evidence_upload(p_upload_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_job private.payment_evidence_upload_jobs%rowtype;
  v_owner_user_id uuid;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_upload_id is null then
    raise exception 'upload id is required' using errcode = '22004';
  end if;

  select owner_user_id into v_owner_user_id
    from private.payment_evidence_upload_jobs
   where id = p_upload_id;
  if not found then
    raise exception 'payment evidence upload intent not found' using errcode = 'P0002';
  end if;

  -- Use the same lock order as intent creation, failure handling, and deletion.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner_user_id::text, 0)
  );

  select * into v_job
    from private.payment_evidence_upload_jobs
   where id = p_upload_id
   for update;
  if not found then
    raise exception 'payment evidence upload intent not found' using errcode = 'P0002';
  end if;

  if v_job.status = 'recorded' then
    return true;
  end if;
  if v_job.status <> 'pending' then
    raise exception 'payment evidence upload is not finalizable' using errcode = '55000';
  end if;

  if exists (
    select 1 from private.account_deletion_jobs j
     where j.user_id = v_job.owner_user_id
  ) then
    raise exception 'account deletion has started; upload must be cleaned up' using errcode = '55000';
  end if;

  insert into public.payment_evidence (
    registration_id, organizer_id, private_object_path, review_status
  ) values (
    v_job.registration_id, v_job.organizer_id, v_job.object_path, 'pending'
  );

  update private.payment_evidence_upload_jobs
     set status = 'recorded',
         failure_code = null,
         recorded_at = statement_timestamp(),
         updated_at = statement_timestamp()
   where id = p_upload_id;

  return true;
end;
$function$;

create or replace function public.fail_payment_evidence_upload(
  p_upload_id uuid,
  p_failure_code text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_upload_id is null then
    raise exception 'upload id is required' using errcode = '22004';
  end if;

  select owner_user_id into v_owner_user_id
    from private.payment_evidence_upload_jobs
   where id = p_upload_id;
  if not found then
    raise exception 'payment evidence upload intent not found' using errcode = 'P0002';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner_user_id::text, 0)
  );

  update private.payment_evidence_upload_jobs
     set status = 'cleanup_pending',
         failure_code = left(coalesce(nullif(p_failure_code, ''), 'upload_failed'), 64),
         updated_at = statement_timestamp()
   where id = p_upload_id
     and status = 'pending';

  if not found then
    -- A retry after a successful finalize is an idempotent no-op.
    return exists (
      select 1 from private.payment_evidence_upload_jobs
       where id = p_upload_id and status in ('cleanup_pending', 'recorded')
    );
  end if;
  return true;
end;
$function$;

revoke all on function public.begin_payment_evidence_upload(uuid, uuid, uuid, text, bigint)
  from public, anon, authenticated;
revoke all on function public.finish_payment_evidence_upload(uuid)
  from public, anon, authenticated;
revoke all on function public.fail_payment_evidence_upload(uuid, text)
  from public, anon, authenticated;
grant execute on function public.begin_payment_evidence_upload(uuid, uuid, uuid, text, bigint)
  to service_role;
grant execute on function public.finish_payment_evidence_upload(uuid)
  to service_role;
grant execute on function public.fail_payment_evidence_upload(uuid, text)
  to service_role;

-- Service-role recovery queue. Only explicitly settled cleanup intents are
-- eligible for automatic removal; pending uploads require operator resolution.
create or replace function public.list_payment_evidence_upload_recovery_queue(p_limit integer default 100)
returns table(
  upload_id uuid,
  owner_user_id uuid,
  object_path text,
  upload_status text,
  created_at timestamptz,
  failure_code text
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  return query
  select u.id, u.owner_user_id, u.object_path, u.status, u.created_at, u.failure_code
    from private.payment_evidence_upload_jobs u
   where u.status = 'cleanup_pending'
     and not exists (
       select 1 from private.account_deletion_jobs d
        where d.user_id = u.owner_user_id
     )
     and (
       u.cleanup_attempt_count = 0
       or u.updated_at <= pg_catalog.statement_timestamp()
         - pg_catalog.make_interval(secs => least(
             3600,
             30 * (2 ^ least(u.cleanup_attempt_count, 7))::integer
           ))
     )
   order by u.updated_at, u.created_at
   limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$function$;

create or replace function public.list_stale_payment_evidence_upload_intents(p_limit integer default 100)
returns table(
  upload_id uuid,
  owner_user_id uuid,
  object_path text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  return query
  select u.id, u.owner_user_id, u.object_path, u.created_at
    from private.payment_evidence_upload_jobs u
   where u.status = 'pending'
     and u.created_at <= pg_catalog.statement_timestamp() - interval '30 minutes'
   order by u.created_at
   limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$function$;

create or replace function public.defer_payment_evidence_upload_cleanup(
  p_upload_id uuid,
  p_failure_code text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  select owner_user_id into v_owner_user_id
    from private.payment_evidence_upload_jobs
   where id = p_upload_id and status = 'cleanup_pending';
  if not found then
    return false;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner_user_id::text, 0)
  );

  if exists (
    select 1 from private.account_deletion_jobs j
     where j.user_id = v_owner_user_id
  ) then
    return false;
  end if;

  update private.payment_evidence_upload_jobs
     set cleanup_attempt_count = cleanup_attempt_count + 1,
         failure_code = left(coalesce(nullif(p_failure_code, ''), 'cleanup_failed'), 64),
         updated_at = pg_catalog.statement_timestamp()
   where id = p_upload_id and status = 'cleanup_pending';
  return found;
end;
$function$;

create or replace function public.resolve_abandoned_payment_evidence_upload(
  p_upload_id uuid,
  p_confirm_no_request_in_flight boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_confirm_no_request_in_flight is distinct from true then
    raise exception 'explicit no-request-in-flight confirmation is required'
      using errcode = '42501';
  end if;

  select u.owner_user_id into v_owner_user_id
    from private.payment_evidence_upload_jobs u
   where u.id = p_upload_id
     and u.status = 'pending'
     and u.created_at <= pg_catalog.statement_timestamp() - interval '30 minutes';
  if not found then
    raise exception 'upload is not eligible for abandoned-intent recovery'
      using errcode = '55000';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner_user_id::text, 0)
  );

  if exists (
    select 1 from private.account_deletion_jobs j
     where j.user_id = v_owner_user_id
  ) then
    raise exception 'account deletion is already prepared; preserve its manifest'
      using errcode = '55000';
  end if;

  update private.payment_evidence_upload_jobs
     set status = 'cleanup_pending',
         failure_code = 'operator_confirmed_abandoned',
         updated_at = pg_catalog.statement_timestamp()
   where id = p_upload_id
     and status = 'pending'
     and created_at <= pg_catalog.statement_timestamp() - interval '30 minutes';

  return found;
end;
$function$;

-- Called only after a trusted Storage worker has successfully removed the path.
-- If account deletion won the owner lock first, keep the row for its persisted manifest.
create or replace function public.confirm_payment_evidence_upload_cleanup(p_upload_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

  select owner_user_id into v_owner_user_id
    from private.payment_evidence_upload_jobs
   where id = p_upload_id
     and status = 'cleanup_pending';
  if not found then
    return false;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner_user_id::text, 0)
  );

  if exists (
    select 1 from private.account_deletion_jobs j
     where j.user_id = v_owner_user_id
  ) then
    return false;
  end if;

  delete from private.payment_evidence_upload_jobs
   where id = p_upload_id and status = 'cleanup_pending';
  return found;
end;
$function$;

revoke all on function public.list_stale_payment_evidence_upload_intents(integer)
  from public, anon, authenticated;
grant execute on function public.list_stale_payment_evidence_upload_intents(integer)
  to service_role;
revoke all on function public.defer_payment_evidence_upload_cleanup(uuid, text)
  from public, anon, authenticated;
grant execute on function public.defer_payment_evidence_upload_cleanup(uuid, text)
  to service_role;
revoke all on function public.list_payment_evidence_upload_recovery_queue(integer)
  from public, anon, authenticated;
revoke all on function public.resolve_abandoned_payment_evidence_upload(uuid, boolean)
  from public, anon, authenticated;
revoke all on function public.confirm_payment_evidence_upload_cleanup(uuid)
  from public, anon, authenticated;
grant execute on function public.list_payment_evidence_upload_recovery_queue(integer)
  to service_role;
grant execute on function public.resolve_abandoned_payment_evidence_upload(uuid, boolean)
  to service_role;
grant execute on function public.confirm_payment_evidence_upload_cleanup(uuid)
  to service_role;

-- Run during the same transaction that creates the deletion job. A pending
-- intent means a Storage request may still be in flight, so deletion must wait.
-- Settled and failed intents contribute their exact paths to the durable manifest.
create or replace function private.guard_payment_evidence_uploads_before_account_deletion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_paths text[];
begin
  if exists (
    select 1 from private.payment_evidence_upload_jobs u
     where u.owner_user_id = new.user_id
       and u.status = 'pending'
  ) then
    raise exception 'payment evidence upload is still in flight; retry account deletion'
      using errcode = '55000';
  end if;

  select coalesce(array_agg(distinct u.object_path order by u.object_path), '{}'::text[])
    into v_paths
    from private.payment_evidence_upload_jobs u
   where u.owner_user_id = new.user_id;

  new.object_paths := array(
    select distinct paths.object_path
      from unnest(coalesce(new.object_paths, '{}'::text[]) || coalesce(v_paths, '{}'::text[]))
        as paths(object_path)
     order by paths.object_path
  );

  return new;
end;
$function$;

revoke all on function private.guard_payment_evidence_uploads_before_account_deletion()
  from public, anon, authenticated, service_role;

drop trigger if exists guard_payment_evidence_uploads_before_account_deletion
  on private.account_deletion_jobs;
create trigger guard_payment_evidence_uploads_before_account_deletion
before insert on private.account_deletion_jobs
for each row
execute function private.guard_payment_evidence_uploads_before_account_deletion();

-- Only the receipt-gated completion transaction may discard upload intents.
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
     or v_manifest_md5 is distinct from md5(
       jsonb_build_array(v_object_paths, v_site_asset_paths)::text
     ) then
    raise exception 'Storage cleanup is not confirmed for the current manifests'
      using errcode = '55000';
  end if;

  delete from private.payment_evidence_upload_jobs
   where owner_user_id = p_user_id;

  delete from private.account_deletion_jobs
   where user_id = p_user_id;

  return found;
end;
$function$;

revoke all on function public.complete_account_deletion_storage(uuid)
  from public, anon, authenticated;
grant execute on function public.complete_account_deletion_storage(uuid)
  to service_role;

do $verify$
begin
  if not has_function_privilege(
       'service_role',
       'public.begin_payment_evidence_upload(uuid,uuid,uuid,text,bigint)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.begin_payment_evidence_upload(uuid,uuid,uuid,text,bigint)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.begin_payment_evidence_upload(uuid,uuid,uuid,text,bigint)',
       'EXECUTE'
     )
     or not has_function_privilege(
       'service_role',
       'public.list_payment_evidence_upload_recovery_queue(integer)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.list_payment_evidence_upload_recovery_queue(integer)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.list_payment_evidence_upload_recovery_queue(integer)',
       'EXECUTE'
     )
     or not has_function_privilege(
       'service_role',
       'public.list_stale_payment_evidence_upload_intents(integer)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.list_stale_payment_evidence_upload_intents(integer)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.list_stale_payment_evidence_upload_intents(integer)',
       'EXECUTE'
     )
     or not has_function_privilege(
       'service_role',
       'public.defer_payment_evidence_upload_cleanup(uuid,text)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.defer_payment_evidence_upload_cleanup(uuid,text)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.defer_payment_evidence_upload_cleanup(uuid,text)',
       'EXECUTE'
     )
     or not has_function_privilege(
       'service_role',
       'public.confirm_payment_evidence_upload_cleanup(uuid)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.confirm_payment_evidence_upload_cleanup(uuid)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.confirm_payment_evidence_upload_cleanup(uuid)',
       'EXECUTE'
     )
     or not exists (
       select 1
         from pg_catalog.pg_trigger t
        where t.tgfoid =
          'private.guard_payment_evidence_uploads_before_account_deletion()'::regprocedure
          and t.tgrelid = 'private.account_deletion_jobs'::regclass
          and not t.tgisinternal
     ) then
    raise exception 'payment_evidence_upload_lifecycle_contract_invalid';
  end if;
end;
$verify$;

commit;

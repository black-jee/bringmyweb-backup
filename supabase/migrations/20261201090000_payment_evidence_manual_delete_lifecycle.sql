-- Route organiser-initiated evidence deletion through the durable cleanup ledger.
-- Storage is removed by the authenticated Edge Function before this RPC is called.
begin;

create or replace function public.mark_payment_evidence_upload_manually_deleted(
  p_owner_user_id uuid,
  p_object_path text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_status text;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_user_id is null or p_object_path is null or p_object_path = '' then
    raise exception 'owner and object path are required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_owner_user_id::text, 0)
  );

  -- If account deletion already owns the manifest, leave its durable record
  -- untouched. The account-deletion worker is responsible for this path.
  if exists (
    select 1 from private.account_deletion_jobs job
     where job.user_id = p_owner_user_id
  ) then
    return false;
  end if;

  select job.status into v_status
    from private.payment_evidence_upload_jobs job
   where job.owner_user_id = p_owner_user_id
     and job.object_path = p_object_path
   for update;

  -- Legacy evidence predating the lifecycle ledger has no job to transition.
  if not found then
    return true;
  end if;

  if v_status = 'recorded' then
    update private.payment_evidence_upload_jobs
       set status = 'cleanup_pending',
           failure_code = 'organiser_manually_deleted',
           updated_at = pg_catalog.statement_timestamp()
     where owner_user_id = p_owner_user_id
       and object_path = p_object_path
       and status = 'recorded';
    return found;
  end if;

  -- Idempotent retry if the previous response was lost.
  return v_status = 'cleanup_pending';
end;
$function$;

revoke all on function public.mark_payment_evidence_upload_manually_deleted(uuid, text)
  from public, anon, authenticated;
grant execute on function public.mark_payment_evidence_upload_manually_deleted(uuid, text)
  to service_role;


-- The caller invokes this only after begin-intent returned an error and before
-- it has ever called Storage. No upload request can still be in flight.
create or replace function public.fail_payment_evidence_upload_before_storage(
  p_owner_user_id uuid,
  p_object_path text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_status text;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_user_id is null or p_object_path is null or p_object_path = '' then
    raise exception 'owner and object path are required' using errcode = '22004';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_owner_user_id::text, 0)
  );

  if exists (
    select 1 from private.account_deletion_jobs job
     where job.user_id = p_owner_user_id
  ) then
    return false;
  end if;

  update private.payment_evidence_upload_jobs
     set status = 'cleanup_pending',
         failure_code = 'intent_failed_before_storage',
         updated_at = pg_catalog.statement_timestamp()
   where owner_user_id = p_owner_user_id
     and object_path = p_object_path
     and status = 'pending';

  if found then
    return true;
  end if;

  select job.status into v_status
    from private.payment_evidence_upload_jobs job
   where job.owner_user_id = p_owner_user_id
     and job.object_path = p_object_path;

  -- No intent was committed, so there is no object or ledger entry to clean.
  if not found then
    return true;
  end if;
  return v_status = 'cleanup_pending';
end;
$function$;

revoke all on function public.fail_payment_evidence_upload_before_storage(uuid, text)
  from public, anon, authenticated;
grant execute on function public.fail_payment_evidence_upload_before_storage(uuid, text)
  to service_role;

-- A manually confirmed abandoned intent cannot be finalized: no Storage request
-- remains in flight and the intent is still pending. Remove its incomplete
-- registration row while retaining the upload job/path for Storage cleanup.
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
  v_registration_id uuid;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_confirm_no_request_in_flight is distinct from true then
    raise exception 'explicit no-request-in-flight confirmation is required'
      using errcode = '42501';
  end if;

  select job.owner_user_id into v_owner_user_id
    from private.payment_evidence_upload_jobs job
   where job.id = p_upload_id
     and job.status = 'pending'
     and job.created_at <= pg_catalog.statement_timestamp() - interval '30 minutes';
  if not found then
    raise exception 'upload is not eligible for abandoned-intent recovery'
      using errcode = '55000';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner_user_id::text, 0)
  );

  if exists (
    select 1 from private.account_deletion_jobs job
     where job.user_id = v_owner_user_id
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
     and created_at <= pg_catalog.statement_timestamp() - interval '30 minutes'
  returning registration_id into v_registration_id;
  if not found then
    return false;
  end if;

  delete from public.registrations registration
   where registration.id = v_registration_id
     and not exists (
       select 1 from public.payment_evidence evidence
        where evidence.registration_id = registration.id
     );

  return true;
end;
$function$;


-- PostgreSQL grants EXECUTE to PUBLIC on newly created functions by default.
-- Explicitly remove that default before the ACL verification below.
revoke all on function public.resolve_abandoned_payment_evidence_upload(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.resolve_abandoned_payment_evidence_upload(uuid, boolean)
  to service_role;


do $verify$
begin
  if not has_function_privilege(
       'service_role',
       'public.mark_payment_evidence_upload_manually_deleted(uuid,text)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.mark_payment_evidence_upload_manually_deleted(uuid,text)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.mark_payment_evidence_upload_manually_deleted(uuid,text)',
       'EXECUTE'
     )
     or not has_function_privilege(
       'service_role',
       'public.fail_payment_evidence_upload_before_storage(uuid,text)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.fail_payment_evidence_upload_before_storage(uuid,text)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.fail_payment_evidence_upload_before_storage(uuid,text)',
       'EXECUTE'
     )
     or not has_function_privilege(
       'service_role',
       'public.resolve_abandoned_payment_evidence_upload(uuid,boolean)',
       'EXECUTE'
     )
     or has_function_privilege(
       'authenticated',
       'public.resolve_abandoned_payment_evidence_upload(uuid,boolean)',
       'EXECUTE'
     )
     or has_function_privilege(
       'anon',
       'public.resolve_abandoned_payment_evidence_upload(uuid,boolean)',
       'EXECUTE'
     ) then
    raise exception 'payment_evidence_manual_delete_lifecycle_acl_invalid';
  end if;
end;
$verify$;

commit;

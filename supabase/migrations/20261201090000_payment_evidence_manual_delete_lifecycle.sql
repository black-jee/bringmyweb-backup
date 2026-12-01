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
     ) then
    raise exception 'payment_evidence_manual_delete_lifecycle_acl_invalid';
  end if;
end;
$verify$;

commit;

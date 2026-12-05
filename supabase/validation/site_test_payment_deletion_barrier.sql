-- Testing001 review-only. Do not install automatically or in Production.
-- Retain all unresolved financial records; no existing rows are changed.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('public.prepare_account_deletion(uuid)'::regprocedure)) is distinct from '915b5ba74981208dc9e3c271c44fd7cb'
 then raise exception 'test_deletion_baseline_changed'; end if;
end;$guard$;
create function private.site_test_account_has_unresolved_payment(p_owner uuid)
returns boolean language sql security definer set search_path='' as $fn$
select p_owner is null or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'));
$fn$;
revoke all on function private.site_test_account_has_unresolved_payment(uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.prepare_account_deletion(p_user_id uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth'
AS $function$
declare
  v_paths text[];
  v_existing private.account_deletion_jobs%rowtype;
  v_organizer_ids uuid[];
  v_event_ids uuid[];
  v_registration_ids uuid[];
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  -- Serialize concurrent retries for the same account so no caller can
  -- observe an empty path list while another request is preparing the job.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  if exists (
    select 1 from public.profiles
    where id = p_user_id and platform_role = 'owner'
  ) then
    raise exception 'platform owner accounts are protected' using errcode = '42501';
  end if;

  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'target account does not exist' using errcode = 'P0002';
  end if;

  -- The per-owner mutex above is shared with reservation/claim/finalization.
  -- Even an existing deletion job cannot authorize cleanup of an unresolved payment.
  if private.site_test_account_has_unresolved_payment(p_user_id) then
    raise exception 'site_payment_resolution_required_before_deletion' using errcode='55000';
  end if;

  select * into v_existing
  from private.account_deletion_jobs
  where user_id = p_user_id
  for update;

  if found then
    return v_existing.object_paths;
  end if;

  select coalesce(array_agg(id), '{}'::uuid[])
  into v_organizer_ids
  from public.organizers
  where owner_user_id = p_user_id;

  select coalesce(array_agg(id), '{}'::uuid[])
  into v_event_ids
  from public.events
  where organizer_id = any(v_organizer_ids);

  select coalesce(array_agg(distinct r.id), '{}'::uuid[])
  into v_registration_ids
  from public.registrations r
  where r.organizer_id = any(v_organizer_ids)
     or r.event_id = any(v_event_ids);

  -- Include both metadata-linked evidence and any orphaned objects left
  -- behind by a failed compensating upload cleanup.
  select coalesce(array_agg(distinct object_path), '{}'::text[])
  into v_paths
  from (
    select pe.private_object_path as object_path
    from public.payment_evidence pe
    where (pe.organizer_id = any(v_organizer_ids)
       or pe.registration_id = any(v_registration_ids))
      and exists (
        select 1
        from unnest(v_organizer_ids) as owned_organizer_id
        where left(pe.private_object_path, length(owned_organizer_id::text) + 1)
          = owned_organizer_id::text || '/'
      )
    union
    select so.name as object_path
    from storage.objects so
    cross join unnest(v_organizer_ids) as organizer_id
    where so.bucket_id = 'payment-evidence'
      and left(so.name, length(organizer_id::text) + 1) = organizer_id::text || '/'
  ) collected_paths;

  insert into private.account_deletion_jobs(user_id, object_paths)
  values (p_user_id, v_paths);

  -- All relational cleanup below is one PostgreSQL transaction.
  delete from public.payment_evidence
  where organizer_id = any(v_organizer_ids)
     or registration_id = any(v_registration_ids);

  delete from public.registrations
  where id = any(v_registration_ids);

  delete from public.organizer_event_access
  where event_id = any(v_event_ids)
     or user_id = p_user_id
     or granted_by = p_user_id;

  delete from public.audit_logs
  where organizer_id = any(v_organizer_ids);

  delete from public.organizer_applications
  where applicant_user_id = p_user_id;

  update public.organizer_applications
  set reviewed_by = null
  where reviewed_by = p_user_id;

  update public.payment_evidence
  set reviewed_by = null
  where reviewed_by = p_user_id;

  update public.audit_logs
  set actor_user_id = null
  where actor_user_id = p_user_id;

  delete from public.events
  where id = any(v_event_ids);

  delete from public.organizers
  where id = any(v_organizer_ids);

  return v_paths;
end;
$function$;
revoke all on function public.prepare_account_deletion(uuid) from public,anon,authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;

-- Defense in depth: direct job creation and normal RPC preparation share the
-- same owner mutex. Never allow a deletion job to be created around checkout.
create function private.guard_test_account_deletion_job()
returns trigger language plpgsql security definer set search_path='' as $fn$
begin
 if new.user_id is null then raise exception 'target user is required' using errcode='22004'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text,0));
 if private.site_test_account_has_unresolved_payment(new.user_id) then
   raise exception 'site_payment_resolution_required_before_deletion' using errcode='55000';
 end if;
 return new;
end;$fn$;
revoke all on function private.guard_test_account_deletion_job() from public,anon,authenticated,service_role;
create trigger site_test_payment_deletion_job_guard before insert on private.account_deletion_jobs
for each row execute function private.guard_test_account_deletion_job();
commit;

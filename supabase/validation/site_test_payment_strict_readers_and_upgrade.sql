-- Testing001 review-only; after claim and trial/renewal proposals.
-- Do not install before existing unverified records have a reconciliation decision.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('private.site_project_has_preview_entitlement(uuid)'::regprocedure))<>'7b573c9028c35912bd23f075adb1c7d7'
 or md5(pg_get_functiondef('public.site_project_has_public_entitlement(uuid)'::regprocedure))<>'05a9b2e48e9ebfa4f55f82456af14b7e'
 or md5(pg_get_functiondef('public.reserve_site_test_payment_upgrade_order(uuid,text,uuid)'::regprocedure))<>'bdae1a000e6559986e237163e7364deb'
 or md5(pg_get_functiondef('public.get_my_site_publishing_entitlement(uuid)'::regprocedure))<>'41b28d10cca87651812040e7c76cad66'
 then raise exception 'test_strict_reader_baseline_changed';end if;
end;$guard$;
CREATE OR REPLACE FUNCTION public.reserve_site_test_payment_upgrade_order(p_project_id uuid, p_target_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(upgrade_order_id uuid, receipt text, target_plan_id text, amount_minor bigint, currency text, duration_days integer, order_status text, provider_order_id text, quote_expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_existing private.site_test_payment_upgrade_orders%rowtype;
  v_quote record;
  v_expires timestamptz := statement_timestamp() + interval '10 minutes';
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_upgrade_request_required' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));

  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_existing.target_plan_id is distinct from p_target_plan_id then
      raise exception 'test_payment_upgrade_idempotency_conflict' using errcode='23505';
    end if;
    return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
      v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
      v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
    return;
  end if;

  -- Release/account gates apply only to creating a new payable order. An
  -- idempotent retry must still retrieve its existing order after checkout is
  -- disabled or an account's new-write gate changes.
  if not coalesce(private.is_active_account_for_write(),false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;
  if not coalesce(private.site_studio_schema_installation_ready(),false) then
    raise exception 'site_studio_schema_not_ready' using errcode='55000';
  end if;
  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton=true and settings.enabled=true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.status in ('reserved','provider_unknown','created')
   order by o.created_at desc limit 1
   for update;
  if found then
    raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  if exists(select 1 from private.site_test_payment_orders o where o.project_id=p_project_id and o.status in ('pending','requesting','provider_unknown','created')) then
    raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;
  if private.test_checkout_state(p_project_id,v_owner,clock_timestamp())<>'active'
   or not exists(select 1 from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner and b.billing_period_start<=clock_timestamp()) then
    raise exception 'test_payment_upgrade_source_not_eligible' using errcode='55000';
  end if;
  v_expires:=clock_timestamp()+interval '10 minutes';
  select * into v_quote
    from public.get_site_test_payment_upgrade_quote(p_project_id,p_target_plan_id);
  if not found then
    raise exception 'test_payment_upgrade_quote_unavailable' using errcode='55000';
  end if;
  if v_quote.amount_due_minor <= 0 then
    raise exception 'test_payment_upgrade_no_amount_due' using errcode='55000';
  end if;

  insert into private.site_test_payment_upgrade_orders(
    project_id,owner_user_id,client_request_id,
    source_plan_id,source_amount_minor,source_period_start,source_period_end,
    source_razorpay_order_id,source_razorpay_payment_id,
    target_plan_id,target_amount_minor,target_duration_days,
    unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,
    package_id,package_version,schema_version,published_version_id,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,
    v_quote.source_plan_id,v_quote.source_amount_minor,v_quote.source_period_start,v_quote.source_period_end,
    (select b.razorpay_order_id from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner),
    (select b.razorpay_payment_id from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner),
    v_quote.target_plan_id,v_quote.target_amount_minor,v_quote.target_duration_days,
    v_quote.unused_credit_minor,v_quote.amount_due_minor,v_quote.quote_as_of,v_expires,
    v_quote.package_id,v_quote.package_version,v_quote.schema_version,v_quote.published_version_id,
    'upg_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_existing;

  return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
    v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
    v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
end;
$function$;
create or replace function public.claim_site_test_payment_upgrade_provider_request(
  p_upgrade_order_id uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $function$
declare
  v_owner uuid;
  v_project uuid;
begin
  if (auth.jwt()->>'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  select o.owner_user_id,o.project_id into v_owner,v_project
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-test-payment:'||v_project::text,0));
  if not exists (
    select 1 from auth.users u where u.id=v_owner
      and (u.banned_until is null or u.banned_until<=pg_catalog.clock_timestamp())
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  ) or exists(select 1 from private.account_deletion_jobs d where d.user_id=v_owner)
    or not exists(select 1 from public.site_projects p where p.id=v_project and p.owner_user_id=v_owner)
    or not coalesce(private.site_preview_publishing_release_ready(),false)
    or not coalesce(private.site_studio_schema_installation_ready(),false)
  then return false; end if;
  perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  -- Recheck the exact source after obtaining both writer mutexes.
  if exists(select 1 from private.site_test_payment_orders o where o.project_id=v_project and o.status in ('pending','requesting','provider_unknown','created'))
  or private.test_checkout_state(v_project,v_owner,clock_timestamp())<>'active'
  or not exists(select 1 from private.site_test_payment_upgrade_orders o
    join public.site_billing_accounts b on b.project_id=o.project_id and b.owner_user_id=o.owner_user_id
    join public.site_publications s on s.project_id=o.project_id and s.owner_user_id=o.owner_user_id and s.is_published
    join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id
    where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
    and b.billing_status='active' and b.cancelled_at is null
    and b.billing_period_start<=clock_timestamp() and b.billing_period_end>clock_timestamp()
    and (b.billing_plan_id,b.amount_minor,b.billing_period_start,b.billing_period_end,b.razorpay_order_id,b.razorpay_payment_id)
      =(o.source_plan_id,o.source_amount_minor,o.source_period_start,o.source_period_end,o.source_razorpay_order_id,o.source_razorpay_payment_id)
    and (v.package_id,v.package_version,v.schema_version)=(o.package_id,o.package_version,o.schema_version))
  then return false; end if;
  update private.site_test_payment_upgrade_orders o
     set status='provider_unknown',updated_at=pg_catalog.clock_timestamp()
   where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
     and o.status='reserved' and o.provider_order_id is null
     and o.quote_expires_at>pg_catalog.clock_timestamp();
  return found;
end;
$function$;
revoke all on function public.claim_site_test_payment_upgrade_provider_request(uuid) from public,anon,authenticated;
grant execute on function public.claim_site_test_payment_upgrade_provider_request(uuid) to service_role;
create or replace function public.get_my_site_publishing_entitlement(p_project_id uuid)
returns table(entitlement_status text,entitlement_type text,starts_at timestamptz,expires_at timestamptz)
language plpgsql stable security definer set search_path='' as $fn$
declare v_owner uuid:=auth.uid(); v_now timestamptz:=statement_timestamp(); b public.site_billing_accounts%rowtype; state text;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception 'account_unavailable' using errcode='42501'; end if;
 if not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner) then raise exception 'site_operation_not_authorized' using errcode='42501'; end if;
 state:=private.test_checkout_state(p_project_id,v_owner,v_now);
 select x.* into b from public.site_billing_accounts x where x.project_id=p_project_id and x.owner_user_id=v_owner;
 if state='active' then return query select 'active'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='renewal' then return query select 'expired'::text,'paid'::text,b.billing_period_start,b.billing_period_end; return; end if;
 if state='trial' then return query select case when b.trial_ends_at>v_now then 'active' else 'expired' end,'trial'::text,b.first_published_at,b.trial_ends_at; return; end if;
 if state='new' and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=v_owner)
 and not exists(select 1 from public.site_billing_accounts x where x.owner_user_id=v_owner)
 and not exists(select 1 from public.site_publications x where x.owner_user_id=v_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
 and coalesce(private.site_preview_publishing_release_ready(),false) then return query select 'eligible'::text,'trial'::text,null::timestamptz,null::timestamptz; return; end if;
 return query select 'unavailable'::text,null::text,null::timestamptz,null::timestamptz;
end;$fn$;
revoke all on function public.get_my_site_publishing_entitlement(uuid) from public,anon;
grant execute on function public.get_my_site_publishing_entitlement(uuid) to authenticated;
-- Snapshot existing visibility before replacing the readers. Locks prevent a
-- concurrent billing/publication/evidence change from invalidating the check.
-- A busy deployment fails safely instead of waiting indefinitely.
set local lock_timeout='5s';
lock table public.site_projects,public.site_versions,public.site_publications,public.site_billing_accounts,
 private.site_account_trial_claims,private.site_billing_enforcement_settings,
 private.site_test_payment_orders,private.site_test_payment_webhook_events,
 private.site_test_payment_upgrade_orders,private.site_test_payment_upgrade_webhook_events
 in share row exclusive mode;
create temporary table bmw_test_visibility_before on commit drop as
select p.id,
 private.site_project_has_preview_entitlement(p.id) as preview_visible,
 public.site_project_has_public_entitlement(p.id) as public_visible
from public.site_projects p where p.status='published';
-- Preserve existing grandfathering. No shape-only grace or fabricated payment.
create or replace function private.site_project_has_preview_entitlement(p_project_id uuid)
returns boolean language sql stable security definer set search_path='' as $fn$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and p.status='published'
 and (b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp()))));
$fn$;
-- Preserve the prior API ACL and explicit rollout switch.
create or replace function public.site_project_has_public_entitlement(p_project_id uuid)
returns boolean language plpgsql stable security definer set search_path='' as $fn$
begin
 if not exists(select 1 from public.site_projects p join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and p.status='published') then return false;end if;
 if not coalesce((select s.public_enforcement_enabled from private.site_billing_enforcement_settings s where s.singleton),false) then return true;end if;
 return private.site_project_has_preview_entitlement(p_project_id);
end;$fn$;
do $visibility_guard$
declare v_count bigint;
begin
 select count(*) into v_count from pg_temp.bmw_test_visibility_before x
 where (x.preview_visible and not coalesce(private.site_project_has_preview_entitlement(x.id),false))
 or (x.public_visible and not coalesce(public.site_project_has_public_entitlement(x.id),false));
 if v_count>0 then raise exception 'test_visibility_reconciliation_required' using errcode='55000',detail=format('%s existing visible project(s) would lose access; no changes committed',v_count);end if;
end;$visibility_guard$;
commit;

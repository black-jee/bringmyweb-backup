-- Testing001 review-only; not an automatic migration. Requires coordinated claim/retention/reader rollout.
begin;
do $guard$ begin
 if to_regprocedure('public.claim_site_test_payment_upgrade_provider_request(uuid)') is null or md5(pg_get_functiondef('public.create_site_test_payment_order(uuid,text,uuid)'::regprocedure)) is distinct from '0e80cd8c0fd81364b20e97a5c32db52c'
 OR md5(pg_get_functiondef('public.complete_site_test_payment_order(text,text,integer,text)'::regprocedure)) is distinct from '314c9a3702cef8949415de4c9d02db3f'
 OR md5(pg_get_functiondef('public.claim_site_test_payment_provider_request(uuid)'::regprocedure)) is distinct from '9374665c64adf8a2b1cbbcd9512a61da'
 OR md5(pg_get_functiondef('public.get_my_site_publishing_entitlement(uuid)'::regprocedure)) is distinct from '41b28d10cca87651812040e7c76cad66'
 OR md5(pg_get_functiondef('public.reserve_site_test_payment_upgrade_order(uuid,text,uuid)'::regprocedure)) is distinct from 'bdae1a000e6559986e237163e7364deb'
 OR md5(pg_get_functiondef('private.claim_site_account_trial(uuid)'::regprocedure)) is distinct from 'e0bff3efa420e91de8625331df874801'
 OR md5(pg_get_functiondef('private.create_site_billing_trial_on_first_publication()'::regprocedure)) is distinct from 'cf0ff5afb039eb35f8be1697c0caee7a'
 then raise exception 'test_renewal_baseline_changed'; end if;
end;$guard$;
-- Verified historical payment evidence does not itself grant active access.
create function private.test_billing_has_verified_capture(p_project uuid,p_owner uuid,p_at timestamptz)
returns boolean language sql security definer set search_path='' as $fn$
select exists(select 1 from public.site_billing_accounts b where b.project_id=p_project and b.owner_user_id=p_owner
 and b.currency='INR' and b.pricing_version='dimw-test-one-time-v1' and b.last_payment_at<=p_at
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and ((b.billing_plan_id='publish_1_month' and b.amount_minor=30000 and b.billing_period_end=b.billing_period_start+interval '30 days')
 or (b.billing_plan_id='publish_3_months' and b.amount_minor=70000 and b.billing_period_end=b.billing_period_start+interval '90 days')
 or (b.billing_plan_id='publish_6_months' and b.amount_minor=120000 and b.billing_period_end=b.billing_period_start+interval '180 days'))
 and (exists(select 1 from private.site_test_payment_orders o join private.site_test_payment_webhook_events e on e.order_id=o.id
 where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id and o.status='paid' and o.verification_status='verified' and o.replaced_by is null
 and o.plan_id=b.billing_plan_id and o.amount_minor=b.amount_minor and o.currency=b.currency
 and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id and o.paid_at=b.last_payment_at
 and b.billing_period_end=b.billing_period_start+make_interval(days=>o.duration_days)
 and (b.billing_period_start=o.paid_at or (b.billing_period_start=b.trial_ends_at and o.paid_at<b.trial_ends_at
 and exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id and c.claimed_at=b.first_published_at and c.trial_ends_at=b.trial_ends_at and c.trial_ends_at=c.claimed_at+interval '24 hours')))
 and e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at<=p_at and e.event_created_at<=p_at
 and e.verification_source in ('webhook','checkout_api','reconciliation_api'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o join private.site_test_payment_upgrade_webhook_events e on e.upgrade_order_id=o.id
 where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id and o.status='paid' and o.target_plan_id=b.billing_plan_id and o.target_amount_minor=b.amount_minor
 and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id and o.paid_at=b.last_payment_at and b.billing_period_start=o.paid_at
 and b.billing_period_end=o.paid_at+make_interval(days=>o.target_duration_days)
 and o.amount_due_minor>0 and o.amount_due_minor=o.target_amount_minor-o.unused_credit_minor
 and e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at<=p_at and e.event_created_at<=p_at
 and e.verification_source in ('webhook','checkout_api','reconciliation_api'))));
$fn$;
revoke all on function private.test_billing_has_verified_capture(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
create function private.test_billing_has_trial_proof(p_project uuid,p_owner uuid,p_at timestamptz)
returns boolean language sql security definer set search_path='' as $fn$
select exists(select 1 from public.site_billing_accounts b join private.site_account_trial_claims c on c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id
 where b.project_id=p_project and b.owner_user_id=p_owner and b.billing_status in ('trialing','paused')
 and c.claimed_at=b.first_published_at and c.trial_ends_at=b.trial_ends_at and c.trial_ends_at=c.claimed_at+interval '24 hours' and c.claimed_at<=p_at
 and (b.billing_status='trialing' or c.trial_ends_at<=p_at)
 and b.billing_plan_id is null and b.last_payment_at is null and b.razorpay_order_id is null and b.razorpay_payment_id is null
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and b.billing_period_start is null and b.billing_period_end is null and b.grace_ends_at is null and not b.cancel_at_period_end and b.cancellation_requested_at is null and b.cancelled_at is null);
$fn$;
revoke all on function private.test_billing_has_trial_proof(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
create function private.test_checkout_state(p_project uuid,p_owner uuid,p_at timestamptz)
returns text language plpgsql security definer set search_path='' as $fn$
declare b public.site_billing_accounts%rowtype; p public.site_projects%rowtype;
begin
 select * into p from public.site_projects s where s.id=p_project and s.owner_user_id=p_owner;
 if not found or p.status not in ('draft','published') then return 'review'; end if;
 if not exists(select 1 from public.site_drafts d join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.project_id=p_project and d.owner_user_id=p_owner and r.is_active) then return 'review'; end if;
 if exists(select 1 from private.site_publishing_orders o where o.project_id=p_project and o.status in ('pending','requesting','provider_unknown','created','paid')) then return 'review'; end if;
 select * into b from public.site_billing_accounts s where s.project_id=p_project and s.owner_user_id=p_owner;
 if not found then
 if p.status='draft' and not exists(select 1 from public.site_publications s where s.project_id=p_project)
 and not exists(select 1 from public.site_billing_accounts s where s.project_id=p_project)
 and not exists(select 1 from private.site_test_payment_orders o where o.project_id=p_project and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=p_project and o.status='paid') then return 'new'; end if;
 return 'review'; end if;
 if not exists(select 1 from public.site_publications s join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id
 join public.site_drafts d on d.project_id=s.project_id and d.owner_user_id=s.owner_user_id
 where s.project_id=p_project and s.owner_user_id=p_owner and (d.package_id,d.package_version,d.schema_version)=(v.package_id,v.package_version,v.schema_version)
 and ((p.status='published' and s.is_published) or (p.status='draft' and not s.is_published))) then return 'review'; end if;
 if private.test_billing_has_trial_proof(p_project,p_owner,p_at) then return 'trial'; end if;
 if private.test_billing_has_verified_capture(p_project,p_owner,p_at) then
 if b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>p_at then return 'active'; end if;
 if b.billing_status in ('active','paused','cancelled','completed') and b.billing_period_end<=p_at then return 'renewal'; end if;
 end if;
 return 'review';
end;
$fn$;
revoke all on function private.test_checkout_state(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.create_site_test_payment_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_days integer;
  v_row private.site_test_payment_orders%rowtype;
  v_settings private.site_test_payment_lane_settings%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;

  -- Fail closed before creating a provider order. The finalizer repeats this
  -- gate after provider verification, but checkout must not accept payment
  -- while private asset delivery and Preview publication are unreleased.
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;

  -- Match the account-suspension and deletion-race guard used by the normal
  -- publishing-order RPC. This helper serializes writes against deletion.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;

  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_request_required' using errcode='22023';
  end if;

  select * into v_settings
    from private.site_test_payment_lane_settings
   where singleton=true;
  if not found or not coalesce(v_settings.enabled,false) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  if p_plan_id='publish_1_month' then
    v_amount:=30000; v_days:=30;
  elsif p_plan_id='publish_3_months' then
    v_amount:=70000; v_days:=90;
  elsif p_plan_id='publish_6_months' then
    v_amount:=120000; v_days:=180;
  else
    raise exception 'unsupported_publishing_plan' using errcode='22023';
  end if;

  -- Share one transaction-scoped serialization key with the finalizer.
  -- Acquire it before project/order row locks to keep both RPCs deadlock-safe.
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text, 0));

  perform 1
    from public.site_projects p
   where p.id=p_project_id and p.owner_user_id=v_owner and p.status in ('draft','published')
   for update;
  if not found then
    raise exception 'test_payment_site_not_available' using errcode='42501';
  end if;

  perform 1
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id=d.package_id
     and r.package_version=d.package_version
     and r.schema_version=d.schema_version
   where d.project_id=p_project_id and d.owner_user_id=v_owner and r.is_active
   for share of d;
  if not found then
    raise exception 'test_payment_template_not_registered' using errcode='42501';
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_row.plan_id is distinct from p_plan_id then raise exception 'test_payment_order_plan_change_blocked' using errcode='55000'; end if;
    if v_row.status<>'paid' and private.test_checkout_state(p_project_id,v_owner,clock_timestamp()) not in ('new','trial','renewal') then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.status in ('pending','requesting','provider_unknown','created')
   order by o.created_at desc
   limit 1
   for update;
  if found then
    if v_row.plan_id <> p_plan_id then
      raise exception 'test_payment_order_plan_change_blocked' using errcode='55000';
    end if;
    if v_row.status in ('requesting','provider_unknown') then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    if v_row.status='created' and v_row.provider_order_id is null then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  if private.test_checkout_state(p_project_id,v_owner,clock_timestamp()) not in ('new','trial','renewal') then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
  if exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=p_project_id and o.status in ('reserved','provider_unknown','created')) then raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000'; end if;
  perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
  if not found then raise exception 'test_payment_lane_not_enabled' using errcode='42501'; end if;
  insert into private.site_test_payment_orders(
    project_id,owner_user_id,client_request_id,plan_id,amount_minor,
    currency,duration_days,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,p_plan_id,v_amount,
    'INR',v_days,'test_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_row;

  return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
    v_row.duration_days,v_row.status,v_row.provider_order_id;
end;
$function$;
CREATE OR REPLACE FUNCTION private.claim_site_account_trial(p_project_id uuid)
 RETURNS TABLE(claimed_project_id uuid, claimed_at timestamp with time zone, trial_ends_at timestamp with time zone, created_now boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_project_owner uuid;
  v_inserted integer := 0;
  v_claim private.site_account_trial_claims%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  -- Preserve the existing publishing release gate while moving the owner
  -- barrier ahead of every claim lookup/return path.
  if not coalesce((select private.site_preview_publishing_release_ready()), false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode = '42501';
  end if;

  -- This helper takes the per-owner advisory transaction lock before checking
  -- deletion/suspension state. Keep it before BOTH existing and new claim paths.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  select p.owner_user_id into v_project_owner
    from public.site_projects p
   where p.id = p_project_id;
  if not found or v_project_owner is distinct from v_owner then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  select c.* into v_claim
    from private.site_account_trial_claims c
   where c.owner_user_id = v_owner
   for update;
  if found then
    if v_claim.claimed_project_id is distinct from p_project_id then
      raise exception 'account_trial_already_claimed_for_another_site'
        using errcode = '55000';
    end if;
    return query select v_claim.claimed_project_id, v_claim.claimed_at,
                        v_claim.trial_ends_at, false;
    return;
  end if;

  if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
  or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
  or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid')) then raise exception 'account_trial_reconciliation_required' using errcode='55000'; end if;
  -- Any existing billing row OR any other published project means this
  -- account has history that requires explicit reconciliation.
  if exists (
    select 1 from public.site_billing_accounts b
     where b.owner_user_id = v_owner
  ) or exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
     where project.owner_user_id = v_owner
       and project.id <> p_project_id
  ) then
    raise exception 'account_trial_reconciliation_required' using errcode = '55000';
  end if;

  insert into private.site_account_trial_claims (
    owner_user_id, claimed_project_id, claimed_at, trial_ends_at
  )
  values (v_owner, p_project_id, now(), now() + interval '24 hours')
  on conflict (owner_user_id) do nothing;
  get diagnostics v_inserted = row_count;

  select c.* into v_claim
    from private.site_account_trial_claims c
   where c.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'account_trial_claim_unavailable' using errcode = '55000';
  end if;
  if v_claim.claimed_project_id is distinct from p_project_id then
    raise exception 'account_trial_already_claimed_for_another_site'
      using errcode = '55000';
  end if;

  return query select v_claim.claimed_project_id, v_claim.claimed_at,
                      v_claim.trial_ends_at, (v_inserted = 1);
end;
$function$;
create or replace function public.claim_site_test_payment_provider_request(p_order_id uuid)
returns boolean language plpgsql security definer set search_path='' as $fn$
declare v_owner uuid; v_project uuid;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 select o.owner_user_id,o.project_id into v_owner,v_project from private.site_test_payment_orders o where o.id=p_order_id;
 if not found or v_owner is null or v_project is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
 if not exists(select 1 from auth.users u where u.id=v_owner and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
 or exists(select 1 from private.account_deletion_jobs j where j.user_id=v_owner)
 or not coalesce(private.site_preview_publishing_release_ready(),false)
 or not coalesce(private.site_studio_schema_installation_ready(),false)
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=v_project and o.status in ('reserved','provider_unknown','created'))
 or private.test_checkout_state(v_project,v_owner,clock_timestamp()) not in ('new','trial','renewal') then return false; end if;
 perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
 if not found then return false; end if;
 update private.site_test_payment_orders o set status='requesting',updated_at=clock_timestamp() where o.id=p_order_id and o.owner_user_id=v_owner and o.project_id=v_project and o.status='pending' and o.provider_order_id is null;
 return found;
end;$fn$;
create or replace function public.complete_site_test_payment_order(p_provider_order_id text,p_provider_payment_id text,p_amount_minor integer,p_currency text)
returns table(applied boolean,order_id uuid,project_id uuid,slug text,published_at timestamptz)
language plpgsql security definer set search_path='' as $fn$
declare o private.site_test_payment_orders%rowtype; b public.site_billing_accounts%rowtype; p public.site_projects%rowtype; pub public.site_publications%rowtype; d public.site_drafts%rowtype;
 v_owner uuid; v_project uuid; v_at timestamptz; v_start timestamptz; v_end timestamptz; v_state text; v_version uuid; v_number integer;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 if p_provider_order_id is null or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' or p_provider_payment_id is null or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$' or p_amount_minor is null or p_currency is distinct from 'INR' then raise exception 'invalid_test_payment_reference' using errcode='22023'; end if;
 select x.owner_user_id,x.project_id into v_owner,v_project from private.site_test_payment_orders x where x.provider_order_id=p_provider_order_id;
 if not found or v_owner is null or v_project is null then raise exception 'test_payment_order_not_found' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 if not exists(select 1 from auth.users u where u.id=v_owner and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true') or exists(select 1 from private.account_deletion_jobs j where j.user_id=v_owner) then raise exception 'account_unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));
 select x.* into o from private.site_test_payment_orders x where x.provider_order_id=p_provider_order_id and x.owner_user_id=v_owner and x.project_id=v_project for update;
 if not found or o.amount_minor is distinct from p_amount_minor or o.currency is distinct from p_currency or o.replaced_by is not null
 or not ((o.plan_id='publish_1_month' and o.amount_minor=30000 and o.duration_days=30) or (o.plan_id='publish_3_months' and o.amount_minor=70000 and o.duration_days=90) or (o.plan_id='publish_6_months' and o.amount_minor=120000 and o.duration_days=180)) then raise exception 'test_payment_amount_or_reference_collision' using errcode='23514'; end if;
 select x.* into p from public.site_projects x where x.id=v_project and x.owner_user_id=v_owner for update;
 if not found or p.status not in ('draft','published') then raise exception 'test_payment_site_not_publishable' using errcode='42501'; end if;
 select x.* into pub from public.site_publications x where x.project_id=v_project for update;
 select x.* into b from public.site_billing_accounts x where x.project_id=v_project and x.owner_user_id=v_owner for update;
 v_at:=clock_timestamp();
 if not exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id and e.provider_payment_id=p_provider_payment_id and e.processing_status in ('received','processed') and e.event_created_at<=v_at and e.verification_source in ('webhook','checkout_api','reconciliation_api')) then raise exception 'test_payment_verified_evidence_required' using errcode='55000'; end if;
 if o.status='paid' then
  if o.provider_payment_id is distinct from p_provider_payment_id or o.verification_status is distinct from 'verified' or o.paid_at is null then raise exception 'test_payment_payment_id_collision' using errcode='23514'; end if;
  if o.finalized_version_id is not null and o.finalized_published_at is not null and b.razorpay_order_id=o.provider_order_id and b.razorpay_payment_id=o.provider_payment_id and private.test_checkout_state(v_project,v_owner,v_at)='active' and p.status='published' and pub.is_published then return query select false,o.id,v_project,p.slug,pub.published_at; return; end if;
  raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
 end if;
 if o.status<>'created' or o.verification_status<>'pending' or o.provider_payment_id is not null or o.paid_at is not null or o.checkout_verified_at is not null then raise exception 'test_payment_order_not_created' using errcode='55000'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) then raise exception 'site_publishing_entitlements_not_released' using errcode='42501'; end if;
 if exists(select 1 from private.site_test_payment_upgrade_orders x where x.project_id=v_project and x.status in ('reserved','provider_unknown','created')) then raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000'; end if;
 v_state:=private.test_checkout_state(v_project,v_owner,v_at);
 if v_state not in ('new','trial','renewal') then raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000'; end if;
 v_start:=case when v_state='trial' then greatest(v_at,b.trial_ends_at) else v_at end;
 v_end:=v_start+make_interval(days=>o.duration_days);
 if v_state='new' then
 select x.* into d from public.site_drafts x join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version) where x.project_id=v_project and x.owner_user_id=v_owner and r.is_active order by x.updated_at desc,x.id limit 1 for update of x;
 if not found then raise exception 'test_payment_registered_draft_required' using errcode='55000'; end if;
 select coalesce(max(x.version_number),0)+1 into v_number from public.site_versions x where x.project_id=v_project and x.owner_user_id=v_owner;
 insert into public.site_versions(project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(v_project,v_owner,v_number,d.package_id,d.package_version,d.schema_version,d.document) returning id into v_version;
 insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
 values(v_project,v_owner,'active',null,null,o.amount_minor,'INR','dimw-test-one-time-v1',o.plan_id,o.provider_order_id,p_provider_payment_id,v_start,v_end,v_at);
 insert into public.site_publications(project_id,owner_user_id,version_id,is_published,published_at,updated_at) values(v_project,v_owner,v_version,true,v_at,v_at);
 else
 update public.site_billing_accounts x set billing_status='active',amount_minor=o.amount_minor,currency='INR',pricing_version='dimw-test-one-time-v1',billing_plan_id=o.plan_id,razorpay_order_id=o.provider_order_id,razorpay_payment_id=p_provider_payment_id,razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null,billing_period_start=v_start,billing_period_end=v_end,grace_ends_at=null,cancel_at_period_end=false,cancellation_requested_at=null,cancelled_at=null,last_payment_at=v_at,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner;
 if not found then raise exception 'test_payment_billing_restore_conflict' using errcode='55000'; end if;
 update public.site_publications x set is_published=true,updated_at=v_at where x.project_id=v_project and x.owner_user_id=v_owner and x.version_id=pub.version_id;
 if not found then raise exception 'test_payment_publication_restore_conflict' using errcode='55000'; end if;
 end if;
 update public.site_projects x set status='published',updated_at=v_at where x.id=v_project and x.owner_user_id=v_owner;
 select x.* into pub from public.site_publications x where x.project_id=v_project and x.owner_user_id=v_owner and x.is_published;
 if not found or pub.version_id is null or pub.published_at is null then raise exception 'test_payment_final_publication_missing' using errcode='55000'; end if;
 update private.site_test_payment_orders x set status='paid',provider_payment_id=p_provider_payment_id,verification_status='verified',checkout_verified_at=v_at,paid_at=v_at,finalized_version_id=pub.version_id,finalized_published_at=pub.published_at,updated_at=v_at where x.id=o.id;
 return query select true,o.id,v_project,p.slug,pub.published_at;
end;$fn$;
revoke all on function public.claim_site_test_payment_provider_request(uuid),public.complete_site_test_payment_order(text,text,integer,text) from public,anon,authenticated;
grant execute on function public.claim_site_test_payment_provider_request(uuid),public.complete_site_test_payment_order(text,text,integer,text) to service_role;
revoke all on function private.claim_site_account_trial(uuid) from public,anon,authenticated,service_role;
commit;

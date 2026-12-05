-- Testing001 review-only; after claim and trial/renewal proposals.
-- Do not install before existing unverified records have a reconciliation decision.
begin;
do $guard$ begin
 if md5(pg_get_functiondef('private.site_project_has_preview_entitlement(uuid)'::regprocedure))<>'7b573c9028c35912bd23f075adb1c7d7'
 or md5(pg_get_functiondef('public.site_project_has_public_entitlement(uuid)'::regprocedure))<>'05a9b2e48e9ebfa4f55f82456af14b7e'
 or md5(pg_get_functiondef('public.reserve_site_test_payment_upgrade_order(uuid,text,uuid)'::regprocedure))<>'bdae1a000e6559986e237163e7364deb'
 or md5(pg_get_functiondef('public.get_my_site_publishing_entitlement(uuid)'::regprocedure))<>'41b28d10cca87651812040e7c76cad66'
 or md5(pg_get_functiondef('public.get_site_test_payment_upgrade_quote(uuid,text)'::regprocedure)) is distinct from '2cd0b9c2de24a5ba3d5722463ebc2747'
 or md5(pg_get_functiondef('public.fulfill_site_test_payment_upgrade_evidence(text)'::regprocedure)) is distinct from 'd6df88e2225b9a7dc8b000bc891e2a96'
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
CREATE OR REPLACE FUNCTION public.get_site_test_payment_upgrade_quote(p_project_id uuid, p_target_plan_id text)
 RETURNS TABLE(source_plan_id text, source_amount_minor integer, source_period_start timestamp with time zone, source_period_end timestamp with time zone, target_plan_id text, target_amount_minor integer, target_duration_days integer, unused_credit_minor bigint, amount_due_minor bigint, quote_as_of timestamp with time zone, package_id text, package_version text, schema_version integer, published_version_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_version public.site_versions%rowtype;
  v_now timestamptz;
  v_target_amount integer;
  v_target_days integer;
  v_source_days integer;
  v_expected_source_amount integer;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null then
    raise exception 'test_payment_request_required' using errcode = '22023';
  end if;
  if not coalesce(private.is_active_account_for_write(), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  if p_target_plan_id = 'publish_1_month' then
    v_target_amount := 30000; v_target_days := 30;
  elsif p_target_plan_id = 'publish_3_months' then
    v_target_amount := 70000; v_target_days := 90;
  elsif p_target_plan_id = 'publish_6_months' then
    v_target_amount := 120000; v_target_days := 180;
  else
    raise exception 'unsupported_publishing_plan' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );

  v_now := clock_timestamp();
  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner
   for share;
  if not found
     or v_billing.billing_status <> 'active'
     or v_billing.razorpay_subscription_id is not null
     or v_billing.razorpay_plan_id is not null
     or v_billing.razorpay_subscription_status is not null
     or v_billing.billing_plan_id not in (
       'publish_1_month','publish_3_months','publish_6_months'
     )
     or v_billing.billing_period_start is null
     or v_billing.billing_period_end is null
     or v_billing.last_payment_at is null
     or v_billing.razorpay_order_id is null
     or v_billing.razorpay_payment_id is null then
    raise exception 'test_payment_upgrade_source_not_eligible' using errcode = '55000';
  end if;

  v_source_days := case v_billing.billing_plan_id
    when 'publish_1_month' then 30
    when 'publish_3_months' then 90
    when 'publish_6_months' then 180
  end;
  v_expected_source_amount := case v_billing.billing_plan_id
    when 'publish_1_month' then 30000
    when 'publish_3_months' then 70000
    when 'publish_6_months' then 120000
  end;

  -- Only a verified current Test entitlement can be used for credit.
  if private.test_checkout_state(p_project_id,v_owner,v_now)<>'active'
     or v_billing.billing_period_start>v_now then
    raise exception 'test_payment_upgrade_source_not_eligible' using errcode='55000';
  end if;

  if v_billing.amount_minor is distinct from v_expected_source_amount
     or v_billing.billing_period_end
       is distinct from v_billing.billing_period_start + make_interval(days => v_source_days)
     or v_billing.billing_period_end <= v_now
     or v_target_amount <= v_billing.amount_minor then
    raise exception 'test_payment_upgrade_not_available' using errcode = '55000';
  end if;

  perform 1
    from public.site_projects project
   where project.id = p_project_id
     and project.owner_user_id = v_owner
     and project.status = 'published'
   for share;
  if not found then
    raise exception 'test_payment_upgrade_site_not_published' using errcode = '55000';
  end if;

  select p.* into v_publication
    from public.site_publications p
   where p.project_id = p_project_id
     and p.owner_user_id = v_owner
     and p.is_published = true
   for share;
  if not found then
    raise exception 'test_payment_upgrade_publication_required' using errcode = '55000';
  end if;

  select version.* into v_version
    from public.site_versions version
   where version.id = v_publication.version_id
     and version.project_id = p_project_id
     and version.owner_user_id = v_owner;
  if not found then
    raise exception 'test_payment_upgrade_template_identity_missing' using errcode = '55000';
  end if;

  return query
  select
    v_billing.billing_plan_id,
    v_billing.amount_minor,
    v_billing.billing_period_start,
    v_billing.billing_period_end,
    p_target_plan_id,
    v_target_amount,
    v_target_days,
    calculation.unused_credit_minor,
    calculation.amount_due_minor,
    v_now,
    v_version.package_id,
    v_version.package_version,
    v_version.schema_version,
    v_publication.version_id
  from private.calculate_site_upgrade_proration(
    v_billing.amount_minor::bigint,
    (extract(epoch from (v_billing.billing_period_end - v_billing.billing_period_start)))::bigint,
    greatest(0, floor(extract(epoch from (v_billing.billing_period_end - v_now)))::bigint),
    v_target_amount::bigint
  ) calculation;
end;
$function$;
CREATE OR REPLACE FUNCTION public.fulfill_site_test_payment_upgrade_evidence(p_event_id text)
 RETURNS TABLE(applied boolean, upgrade_order_id uuid, project_id uuid, billing_period_start timestamp with time zone, billing_period_end timestamp with time zone, target_plan_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_event private.site_test_payment_upgrade_webhook_events%rowtype;
  v_order private.site_test_payment_upgrade_orders%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_version public.site_versions%rowtype;
  v_owner uuid;
  v_project uuid;
  v_now timestamptz;
  v_period_end timestamptz;
begin
  if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'service role required' using errcode='42501';end if;
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128 then
    raise exception 'invalid_test_payment_upgrade_event_id' using errcode='22023';
  end if;

  select o.owner_user_id,o.project_id
    into v_owner,v_project
    from private.site_test_payment_upgrade_webhook_events e
    join private.site_test_payment_upgrade_orders o on o.id=e.upgrade_order_id
   where e.provider_event_id=btrim(p_event_id);
  if not found or v_owner is null or v_project is null then
    raise exception 'test_payment_upgrade_evidence_not_found' using errcode='P0002';
  end if;

  -- Match account-deletion, checkout, and payment lock order.
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
    join private.site_test_payment_upgrade_webhook_events e on e.upgrade_order_id=o.id
   where e.provider_event_id=btrim(p_event_id)
   for update of o;
  if not found or v_order.owner_user_id is distinct from v_owner
     or v_order.project_id is distinct from v_project then
    raise exception 'test_payment_upgrade_order_mismatch' using errcode='23514';
  end if;

  select e.* into v_event
    from private.site_test_payment_upgrade_webhook_events e
   where e.provider_event_id=btrim(p_event_id)
   for update;
  if not found or v_event.upgrade_order_id is distinct from v_order.id then
    raise exception 'test_payment_upgrade_evidence_invalid' using errcode='23514';
  end if;

  v_now:=clock_timestamp();
  if v_event.event_created_at>v_now or v_event.verification_source not in ('webhook','checkout_api','reconciliation_api') then
    raise exception 'test_payment_upgrade_evidence_invalid' using errcode='23514';end if;

  -- Idempotent replay: the exact already-finalized payment is a no-op.
  if v_order.status='paid' then
    if v_order.provider_payment_id is distinct from v_event.provider_payment_id then
      raise exception 'test_payment_upgrade_payment_id_collision' using errcode='23514';
    end if;
    -- A second verified delivery for the same already-paid order is a valid
    -- idempotent replay; mark this evidence row consumed as well.
    update private.site_test_payment_upgrade_webhook_events
       set processing_status='processed',
           processed_at=coalesce(processed_at,v_now)
     where provider_event_id=btrim(p_event_id)
       and processing_status in ('pending','retryable_failure');
    return query select false,v_order.id,v_order.project_id,
      v_order.paid_at,
      v_order.paid_at + make_interval(days=>v_order.target_duration_days),
      v_order.target_plan_id;
    return;
  end if;

  if v_order.status<>'created'
     or v_order.provider_order_id is null
     or v_order.amount_due_minor<=0
     or v_order.provider_payment_id is not null then
    raise exception 'test_payment_upgrade_order_not_created' using errcode='55000';
  end if;

  -- New-order release switches are checked at reservation time. A captured
  -- payment must still be fulfilled if an operator disables new Test Mode
  -- checkout after the provider has already captured the customer's payment.

  if not exists(select 1 from auth.users u where u.id=v_owner and (u.banned_until is null or u.banned_until<=v_now) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true')
  or exists(select 1 from private.account_deletion_jobs d where d.user_id=v_owner) then raise exception 'account_unavailable' using errcode='42501';end if;
  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id=v_order.project_id
     and b.owner_user_id=v_order.owner_user_id
   for update;
  if not found
     or v_billing.billing_status<>'active'
     or v_billing.billing_plan_id is distinct from v_order.source_plan_id
     or v_billing.amount_minor is distinct from v_order.source_amount_minor
     or v_billing.billing_period_start is distinct from v_order.source_period_start
     or v_billing.billing_period_end is distinct from v_order.source_period_end
     or v_billing.razorpay_order_id is distinct from v_order.source_razorpay_order_id
     or v_billing.razorpay_payment_id is distinct from v_order.source_razorpay_payment_id
     or v_billing.billing_period_end<=v_now
     or v_billing.billing_period_start>v_now
     or private.test_checkout_state(v_project,v_owner,v_now)<>'active' then
    raise exception 'test_payment_upgrade_source_entitlement_changed' using errcode='55000';
  end if;

  if v_billing.razorpay_subscription_id is not null
     or v_billing.razorpay_plan_id is not null
     or v_billing.razorpay_subscription_status is not null then
    raise exception 'test_payment_upgrade_source_not_one_time' using errcode='55000';
  end if;

  select p.* into v_publication
    from public.site_publications p
   where p.project_id=v_order.project_id
     and p.owner_user_id=v_order.owner_user_id
     and p.is_published=true
   for update;
  if not found then
    raise exception 'test_payment_upgrade_published_site_missing' using errcode='55000';
  end if;

  select version.* into v_version
    from public.site_versions version
   where version.id=v_publication.version_id
     and version.project_id=v_order.project_id
     and version.owner_user_id=v_order.owner_user_id;
  if not found
     or (v_version.package_id,v_version.package_version,v_version.schema_version) is distinct from (v_order.package_id,v_order.package_version,v_order.schema_version) then
    raise exception 'test_payment_upgrade_template_identity_changed' using errcode='55000';
  end if;

  -- Check event evidence is tied to this exact provider order and payment.
  if v_event.provider_payment_id is null
     or v_event.processing_status not in ('pending','retryable_failure') then
    raise exception 'test_payment_upgrade_evidence_already_consumed' using errcode='55000';
  end if;

  -- The full target duration begins at successful finalization. Old unused
  -- value was already deducted from the checkout amount; it is not added to
  -- the new period.
  v_period_end := v_now + make_interval(days=>v_order.target_duration_days);

  update public.site_billing_accounts as billing
     set billing_status='active',
         amount_minor=v_order.target_amount_minor,
         currency='INR',
         pricing_version='dimw-test-one-time-v1',
         billing_plan_id=v_order.target_plan_id,
         razorpay_order_id=v_order.provider_order_id,
         razorpay_payment_id=v_event.provider_payment_id,
         billing_period_start=v_now,
         billing_period_end=v_period_end,
         grace_ends_at=null,
         cancel_at_period_end=false,
         cancellation_requested_at=null,
         cancelled_at=null,
         last_payment_at=v_now,
         razorpay_subscription_id=null,
         razorpay_plan_id=null,
         razorpay_subscription_status=null,
         updated_at=v_now
   where billing.project_id=v_order.project_id
     and billing.owner_user_id=v_order.owner_user_id;

  update private.site_test_payment_upgrade_orders
     set status='paid',
         provider_payment_id=v_event.provider_payment_id,
         paid_at=v_now,
         updated_at=v_now
   where id=v_order.id;

  update private.site_test_payment_upgrade_webhook_events
     set processing_status='processed',
         processed_at=v_now
   where provider_event_id=btrim(p_event_id);

  return query select true,v_order.id,v_order.project_id,v_now,v_period_end,v_order.target_plan_id;
end;
$function$;
revoke all on function public.fulfill_site_test_payment_upgrade_evidence(text) from public,anon,authenticated;
grant execute on function public.fulfill_site_test_payment_upgrade_evidence(text) to service_role;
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

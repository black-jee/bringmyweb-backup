-- APPROVAL-GATED COMPONENT: server-side Test Mode upgrade quote primitives.
-- Do not apply this component separately. Install only through the reviewed atomic install package after target-environment approval.
-- This is intentionally separate from the production publishing lane and does not create provider orders.
--
-- Install together with site_test_payment_upgrade_order_proposal.sql. The
-- quote reads the source paid-order evidence from both first-purchase and
-- prior-upgrade ledgers before any proration credit is issued.

create or replace function private.calculate_site_upgrade_proration(
  p_source_amount_minor bigint,
  p_source_duration_seconds bigint,
  p_remaining_seconds bigint,
  p_target_amount_minor bigint
)
returns table(unused_credit_minor bigint, amount_due_minor bigint, remaining_seconds bigint)
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_remaining bigint;
  v_credit bigint;
begin
  if p_source_amount_minor is null or p_source_amount_minor <= 0
     or p_source_duration_seconds is null or p_source_duration_seconds <= 0
     or p_remaining_seconds is null or p_remaining_seconds < 0
     or p_target_amount_minor is null or p_target_amount_minor <= 0 then
    raise exception 'invalid_site_upgrade_proration_input' using errcode = '22023';
  end if;

  v_remaining := least(p_remaining_seconds, p_source_duration_seconds);
  -- All money is integer paise. Floor the credit; never over-credit.
  v_credit := least(
    p_target_amount_minor,
    (p_source_amount_minor * v_remaining) / p_source_duration_seconds
  );

  return query select v_credit, p_target_amount_minor - v_credit, v_remaining;
end;
$function$;

revoke all on function private.calculate_site_upgrade_proration(bigint,bigint,bigint,bigint)
  from public, anon, authenticated, service_role;

-- Authenticated, read-only quote. The caller supplies only project and target
-- plan identifiers. All source price, dates, owner and template data are read
-- from trusted database rows. A later order-creation RPC must re-run this
-- calculation under the same project advisory lock and persist the snapshot.
create or replace function public.get_site_test_payment_upgrade_quote(
  p_project_id uuid,
  p_target_plan_id text
)
returns table(
  source_plan_id text,
  source_amount_minor integer,
  source_period_start timestamptz,
  source_period_end timestamptz,
  target_plan_id text,
  target_amount_minor integer,
  target_duration_days integer,
  unused_credit_minor bigint,
  amount_due_minor bigint,
  quote_as_of timestamptz,
  package_id text,
  package_version text,
  schema_version integer,
  published_version_id uuid
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_version public.site_versions%rowtype;
  v_now timestamptz := statement_timestamp();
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

  -- A billing row alone is not sufficient proof of the source purchase.
  -- Accept the exact captured order from either the legacy one-time publishing
  -- ledger, the Test Mode first-purchase ledger plus its processed payment
  -- evidence, or a prior paid Test Mode upgrade. Test Mode first purchases do
  -- not live in site_publishing_orders, so that ledger alone is insufficient.
  if not exists (
    select 1
      from private.site_publishing_orders source_order
     where source_order.project_id = p_project_id
       and source_order.owner_user_id = v_owner
       and source_order.status = 'paid'
       and source_order.plan_id = v_billing.billing_plan_id
       and source_order.amount_minor = v_billing.amount_minor
       and source_order.currency = 'INR'
       and source_order.duration_days = v_source_days
       and source_order.provider_order_id = v_billing.razorpay_order_id
       and source_order.provider_payment_id = v_billing.razorpay_payment_id
       and source_order.paid_at is not null
       and source_order.paid_at <= v_now
  ) and not exists (
    select 1
      from private.site_test_payment_orders source_test_order
     where source_test_order.project_id = p_project_id
       and source_test_order.owner_user_id = v_owner
       and source_test_order.status = 'paid'
       and source_test_order.verification_status = 'verified'
       and source_test_order.plan_id = v_billing.billing_plan_id
       and source_test_order.amount_minor = v_billing.amount_minor
       and source_test_order.currency = 'INR'
       and source_test_order.duration_days = v_source_days
       and source_test_order.provider_order_id = v_billing.razorpay_order_id
       and source_test_order.provider_payment_id = v_billing.razorpay_payment_id
       and source_test_order.paid_at is not null
       and source_test_order.paid_at <= v_now
       and exists (
         select 1
           from private.site_test_payment_webhook_events source_evidence
          where source_evidence.order_id = source_test_order.id
            and source_evidence.provider_payment_id = source_test_order.provider_payment_id
            and source_evidence.processing_status = 'processed'
            and source_evidence.processed_at is not null
            and source_evidence.processed_at <= v_now
            and source_evidence.verification_source in ('checkout_api','webhook','reconciliation_api')
       )
  ) and not exists (
    -- A prior upgrade is also a valid source purchase for a later upgrade.
    -- The upgrade ledger records the target plan's full entitlement price,
    -- while amount_due_minor records only the prior upgrade's prorated charge.
    select 1
      from private.site_test_payment_upgrade_orders prior_upgrade
     where prior_upgrade.project_id = p_project_id
       and prior_upgrade.owner_user_id = v_owner
       and prior_upgrade.status = 'paid'
       and prior_upgrade.target_plan_id = v_billing.billing_plan_id
       and prior_upgrade.target_amount_minor = v_billing.amount_minor
       and prior_upgrade.target_duration_days = v_source_days
       and prior_upgrade.provider_order_id = v_billing.razorpay_order_id
       and prior_upgrade.provider_payment_id = v_billing.razorpay_payment_id
       and prior_upgrade.paid_at is not null
       and prior_upgrade.paid_at <= v_now
  ) then
    raise exception 'test_payment_upgrade_source_payment_evidence_missing' using errcode = '55000';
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

revoke all on function public.get_site_test_payment_upgrade_quote(uuid,text)
  from public, anon;
grant execute on function public.get_site_test_payment_upgrade_quote(uuid,text)
  to authenticated;

comment on function public.get_site_test_payment_upgrade_quote(uuid,text) is
  'Read-only Test Mode upgrade quote. Never creates an order or changes billing. Order creation must re-quote and persist immutable source/template snapshots under the project lock.';

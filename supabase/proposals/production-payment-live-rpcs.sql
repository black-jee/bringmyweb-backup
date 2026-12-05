-- PROPOSAL ONLY. Requires payment-mode-boundary and legacy guards first.
-- All live entry points are deliberately inaccessible to API roles until full release validation.
-- Retain identical owner/project/payment lock namespaces across modes.
begin;

CREATE OR REPLACE FUNCTION public.attach_site_live_publishing_provider_order(p_order_id uuid, p_provider_order_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_rows integer;
  v_owner_id uuid;
  v_project_id uuid;
begin
  if p_order_id is null
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' then
    raise exception 'invalid_provider_order_reference' using errcode = '22023';
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'live';
  if not found then
    raise exception 'publishing_order_not_attachable' using errcode = '55000';
  end if;

  -- Match the owner -> project -> order lock protocol used by evidence,
  -- recovery, checkout, fulfillment, publication and expiry.
  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  update private.site_publishing_orders o
     set provider_order_id = p_provider_order_id,
         provider_order_created_at = pg_catalog.clock_timestamp(),
         status = 'created'
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status in ('requesting', 'provider_unknown')
     and o.provider_order_id is null;
  get diagnostics v_rows = row_count;

  if v_rows = 1 then return true; end if;

  if exists (
    select 1 from private.site_publishing_orders o
     where o.id = p_order_id
     and o.payment_mode = 'live'
       and o.owner_user_id = v_owner_id
       and o.project_id = v_project_id
       and o.provider_order_id = p_provider_order_id
       and o.status in ('created', 'paid')
  ) then
    return true;
  end if;

  raise exception 'publishing_order_not_attachable' using errcode = '55000';
end;
$function$;
revoke all on function public.attach_site_live_publishing_provider_order(uuid, text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.claim_site_live_publishing_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_rows integer;
  v_owner_id uuid;
  v_project_id uuid;
begin
  if p_order_id is null then
    return false;
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'live';
  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));

  -- A deletion/suspension may have begun after checkout intent creation but
  -- before the provider request was claimed. Never open a new provider order
  -- for an account whose durable deletion job or suspension is now visible.
  if not exists (
    select 1
      from auth.users account
     where account.id = v_owner_id
       and (account.banned_until is null or account.banned_until <= pg_catalog.now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1
           from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    return false;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  update private.site_publishing_orders o
     set status = 'requesting',
         provider_request_started_at = pg_catalog.clock_timestamp()
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;
revoke all on function public.claim_site_live_publishing_provider_request(uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.complete_site_live_publishing_order(p_provider_order_id text, p_provider_payment_id text, p_amount_minor integer, p_currency text)
 RETURNS TABLE(applied boolean, project_id uuid, billing_period_end timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order private.site_publishing_orders%rowtype;
  v_period_end timestamptz;
  v_lock_project_id uuid;
  v_lock_owner_id uuid;
  v_paid_at timestamptz;
begin
  if p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_publishing_payment_reference' using errcode = '22023';
  end if;

  -- Resolve the immutable owner/project association without locking the order.
  select o.project_id, o.owner_user_id
    into v_lock_project_id, v_lock_owner_id
    from private.site_publishing_orders o
   where o.provider_order_id = p_provider_order_id
     and o.payment_mode = 'live';
  if not found then
    raise exception 'publishing_order_not_found' using errcode = 'P0002';
  end if;

  -- Account deletion takes this same owner lock before preparing its durable
  -- deletion job. A captured payment can be recorded separately, but it must
  -- never grant a new entitlement after deletion/suspension has begun.
  perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));

  if not exists (
    select 1
      from auth.users account
     where account.id = v_lock_owner_id
       and (account.banned_until is null or account.banned_until <= pg_catalog.clock_timestamp())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1
           from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_lock_project_id::text, 0)
  );

  select o.*
    into v_order
    from private.site_publishing_orders o
   where o.provider_order_id = p_provider_order_id
     and o.payment_mode = 'live'
   for update;

  if not found
     or v_order.project_id is distinct from v_lock_project_id
     or v_order.owner_user_id is distinct from v_lock_owner_id then
    raise exception 'publishing_order_not_found' using errcode = 'P0002';
  end if;

  if v_order.status = 'paid' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id
       or v_order.amount_minor <> p_amount_minor
       or v_order.currency <> p_currency then
      raise exception 'publishing_order_payment_collision' using errcode = '23514';
    end if;
    select b.billing_period_end into v_period_end
      from public.site_billing_accounts b
     where b.project_id = v_order.project_id;
    return query select false, v_order.project_id, v_period_end;
    return;
  end if;

  if v_order.status <> 'created'
     or v_order.amount_minor <> p_amount_minor
     or v_order.currency <> p_currency then
    raise exception 'publishing_order_amount_or_state_mismatch' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.site_billing_accounts b
    where b.project_id = v_order.project_id
      and b.owner_user_id = v_order.owner_user_id
      and (b.razorpay_subscription_id is not null or b.billing_status = 'legacy_review')
  ) then
    raise exception 'legacy_billing_review_required' using errcode = '55000';
  end if;

  -- Capture one timestamp only after owner/project/order locks are held.
  -- Transaction-start timestamps may predate a long lock wait.
  v_paid_at := pg_catalog.clock_timestamp();

  update private.site_publishing_orders
     set status = 'paid',
         provider_payment_id = p_provider_payment_id,
         paid_at = v_paid_at
   where id = v_order.id;

  insert into public.site_billing_accounts as billing (
    project_id, owner_user_id, billing_status,
    amount_minor, currency, pricing_version, billing_plan_id,
    razorpay_order_id, razorpay_payment_id,
    billing_period_start, billing_period_end, last_payment_at
  )
  values (
    v_order.project_id, v_order.owner_user_id, 'active',
    v_order.amount_minor, 'INR', 'dimw-one-time-v1', v_order.plan_id,
    v_order.provider_order_id, p_provider_payment_id,
    v_paid_at, v_paid_at + make_interval(days => v_order.duration_days), v_paid_at
  )
  on conflict on constraint site_billing_accounts_pkey do update
    set billing_status = 'active',
        amount_minor = excluded.amount_minor,
        currency = 'INR',
        pricing_version = 'dimw-one-time-v1',
        billing_plan_id = excluded.billing_plan_id,
        razorpay_order_id = excluded.razorpay_order_id,
        razorpay_payment_id = excluded.razorpay_payment_id,
        billing_period_start =
          greatest(
            coalesce(billing.billing_period_end, v_paid_at),
            coalesce(billing.trial_ends_at, v_paid_at),
            v_paid_at
          ),
        billing_period_end =
          greatest(
            coalesce(billing.billing_period_end, v_paid_at),
            coalesce(billing.trial_ends_at, v_paid_at),
            v_paid_at
          ) + make_interval(days => v_order.duration_days),
        grace_ends_at = null,
        cancel_at_period_end = false,
        cancellation_requested_at = null,
        cancelled_at = null,
        last_payment_at = v_paid_at,
        updated_at = v_paid_at
  where billing.owner_user_id = v_order.owner_user_id
  returning billing.billing_period_end into v_period_end;

  if v_period_end is null then
    raise exception 'publishing_entitlement_update_failed' using errcode = '55000';
  end if;

  return query select true, v_order.project_id, v_period_end;
end;
$function$;
revoke all on function public.complete_site_live_publishing_order(text, text, integer, text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_site_live_publishing_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_has_billing_row boolean := false;
  v_has_existing_order boolean := false;
  v_billing_shape_valid boolean := false;
  v_checked_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_required' using errcode = '22023';
  end if;

  if p_plan_id = 'publish_1_month' then
    v_amount := 30000; v_duration := 30;
  elsif p_plan_id = 'publish_3_months' then
    v_amount := 70000; v_duration := 90;
  elsif p_plan_id = 'publish_6_months' then
    v_amount := 120000; v_duration := 180;
  else
    raise exception 'unsupported_publishing_plan' using errcode = '22023';
  end if;

  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  -- All publication/payment/expiry writers share this project mutex. Take it
  -- before any project/publication/billing row lock to keep one global order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );

  perform 1
    from public.site_projects p
   where p.id = p_project_id
     and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Also serialize checkout intents for this project. A second tab/device can
  -- resume the existing order but cannot create another payable provider order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-publishing-order:' || p_project_id::text, 0)
  );


  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if not found then
    select o.* into v_order
      from private.site_publishing_orders o
     where o.owner_user_id = v_owner
       and o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
     order by o.created_at desc
     limit 1
     for update;
  end if;

  v_has_existing_order := found;
  if v_has_existing_order and v_order.payment_mode is distinct from 'live' then
    raise exception 'payment_mode_mismatch' using errcode = '23514';
  end if;

  -- A completed idempotent request must remain recoverable even though its
  -- own successful payment has made the billing row active.
  if v_has_existing_order and v_order.status = 'paid' then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;


  -- Classify billing only after owner, project, and checkout locks. Lock the
  -- billing row as well so a privileged mutation cannot race this decision.
  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner
   for update;
  v_has_billing_row := found;
  v_checked_at := pg_catalog.clock_timestamp();

  if v_has_billing_row then
    if v_billing.razorpay_subscription_id is not null
       or v_billing.billing_status = 'legacy_review' then
      raise exception 'legacy_billing_review_required' using errcode = '55000';
    end if;

    v_billing_shape_valid :=
      v_billing.currency = 'INR'
      and v_billing.pricing_version = 'dimw-one-time-v1'
      and (
        (v_billing.billing_plan_id = 'publish_1_month' and v_billing.amount_minor = 30000)
        or (v_billing.billing_plan_id = 'publish_3_months' and v_billing.amount_minor = 70000)
        or (v_billing.billing_plan_id = 'publish_6_months' and v_billing.amount_minor = 120000)
      )
      and nullif(pg_catalog.btrim(v_billing.razorpay_order_id), '') is not null
      and nullif(pg_catalog.btrim(v_billing.razorpay_payment_id), '') is not null
      and v_billing.last_payment_at is not null
      and v_billing.last_payment_at <= v_checked_at
      and v_billing.billing_period_start is not null
      and v_billing.billing_period_end is not null
      and v_billing.billing_period_start <= v_checked_at
      and exists (
        select 1
          from private.site_publishing_orders as paid_order
          join private.site_publishing_payment_evidence as evidence
            on evidence.order_id = paid_order.id
         where paid_order.project_id = v_billing.project_id
           and paid_order.payment_mode = 'live'
           and evidence.payment_mode = 'live'
           and paid_order.owner_user_id = v_billing.owner_user_id
           and paid_order.status = 'paid'
           and paid_order.plan_id = v_billing.billing_plan_id
           and paid_order.amount_minor = v_billing.amount_minor
           and paid_order.currency = v_billing.currency
           and paid_order.provider_order_id = v_billing.razorpay_order_id
           and paid_order.provider_payment_id = v_billing.razorpay_payment_id
           and paid_order.paid_at is not null
           and paid_order.paid_at <= v_checked_at
           and evidence.provider_order_id = paid_order.provider_order_id
           and evidence.provider_payment_id = paid_order.provider_payment_id
           and evidence.amount_minor = paid_order.amount_minor
           and evidence.currency = paid_order.currency
           and evidence.processing_status = 'processed'
           and evidence.processed_at is not null
           and evidence.event_created_at <= v_checked_at
           and evidence.processed_at <= v_checked_at
      );

    if v_billing.billing_status = 'active' then
      if not coalesce(v_billing_shape_valid, false)
         or v_billing.cancelled_at is not null then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      if v_billing.billing_period_end > v_checked_at then
        raise exception 'site_publishing_already_active' using errcode = '55000';
      end if;
      -- A structurally valid, expired one-time entitlement may renew.
    elsif v_billing.billing_status in ('paused', 'cancelled', 'completed') then
      if not coalesce(v_billing_shape_valid, false) then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      if v_billing.billing_period_end > v_checked_at then
        raise exception 'billing_record_manual_review_required' using errcode = '55000';
      end if;
      -- Historical one-time entitlement has expired; a new order is allowed.
    elsif v_billing.billing_status = 'trialing' then
      -- A trial is not paid entitlement; it may be upgraded through checkout.
      null;
    else
      raise exception 'billing_record_manual_review_required' using errcode = '55000';
    end if;
  end if;

  if v_has_existing_order then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  insert into private.site_publishing_orders (
    id, project_id, owner_user_id, plan_id, amount_minor,
    currency, duration_days, receipt, client_request_id, payment_mode
  )
  values (
    gen_random_uuid(), p_project_id, v_owner, p_plan_id, v_amount,
    'INR', v_duration,
    'dimw_' || replace(gen_random_uuid()::text, '-', ''),
    p_client_request_id, 'live'
  )
  returning * into v_order;

  return query select
    v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
    v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$;
revoke all on function public.create_site_live_publishing_order(uuid, text, uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fail_site_live_publishing_order(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_rows integer;
  v_owner_id uuid;
  v_project_id uuid;
begin
  if p_order_id is null then
    return false;
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'live';
  if not found or v_owner_id is null or v_project_id is null then
    return false;
  end if;

  -- Match the owner -> project -> order lock protocol used by checkout,
  -- evidence ingestion, fulfillment, expiry and account deletion.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner_id::text, 0)
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  update private.site_publishing_orders o
     set status = 'failed'
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status = 'requesting'
     and o.paid_at is null;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;
revoke all on function public.fail_site_live_publishing_order(uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fulfill_site_live_publishing_payment_evidence(p_event_id text)
 RETURNS TABLE(applied boolean, order_id uuid, project_id uuid, billing_period_end timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order private.site_publishing_orders%rowtype;
  v_event private.site_publishing_payment_evidence%rowtype;
  v_owner_id uuid;
  v_project_id uuid;
  v_applied boolean;
  v_result_order_id uuid;
  v_result_project_id uuid;
  v_period_end timestamptz;
begin
  if p_event_id is null or char_length(btrim(p_event_id)) not between 1 and 128 then
    raise exception 'invalid_site_publishing_payment_event_id' using errcode = '22023';
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_payment_evidence e
    join private.site_publishing_orders o on o.id = e.order_id
   where e.provider_event_id = btrim(p_event_id)
     and e.payment_mode = 'live';
  if not found then
    raise exception 'site_publishing_payment_evidence_not_found' using errcode = 'P0002';
  end if;

  -- Match ingestion and deletion: owner -> project -> order -> evidence.
  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_publishing_orders o
    join private.site_publishing_payment_evidence e on e.order_id = o.id
   where e.provider_event_id = btrim(p_event_id)
     and e.payment_mode = 'live'
   for update of o;
  if not found
     or v_order.owner_user_id is distinct from v_owner_id
     or v_order.project_id is distinct from v_project_id then
    raise exception 'publishing_payment_order_mismatch' using errcode = '23514';
  end if;

  select e.* into v_event
    from private.site_publishing_payment_evidence e
   where e.provider_event_id = btrim(p_event_id)
     and e.payment_mode = 'live'
   for update;
  if not found or v_event.order_id is distinct from v_order.id then
    raise exception 'site_publishing_payment_evidence_invalid' using errcode = '23514';
  end if;

  select result.applied, result.project_id, result.billing_period_end
    into v_applied, v_result_project_id, v_period_end
    from public.complete_site_live_publishing_order(
      v_order.provider_order_id,
      v_event.provider_payment_id,
      v_order.amount_minor,
      v_order.currency
    ) result;

  update private.site_publishing_payment_evidence
     set processing_status = 'processed',
         processed_at = coalesce(processed_at, statement_timestamp())
   where provider_event_id = btrim(p_event_id);

  return query select v_applied, v_order.id, v_result_project_id, v_period_end;
end;
$function$;
revoke all on function public.fulfill_site_live_publishing_payment_evidence(text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_site_live_publishing_order_reconciliation_context(p_order_id uuid DEFAULT NULL::uuid, p_project_id uuid DEFAULT NULL::uuid, p_client_request_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner_id uuid := auth.uid();
  v_project_id uuid;
begin
  if v_owner_id is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if p_order_id is null and (p_project_id is null or p_client_request_id is null) then
    raise exception 'publishing_order_reference_required' using errcode = '22023';
  end if;
  if p_order_id is not null and (p_project_id is not null or p_client_request_id is not null) then
    raise exception 'publishing_order_reference_ambiguous' using errcode = '22023';
  end if;

  -- Resolve the immutable project association without a row lock. Then use
  -- the same owner -> project -> order lock order as checkout and fulfillment.
  select o.project_id into v_project_id
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner_id
     and o.payment_mode = 'live'
     and (
       (p_order_id is not null and o.id = p_order_id)
       or (
         p_order_id is null
         and o.project_id = p_project_id
         and o.client_request_id = p_client_request_id
       )
     );
  if not found then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  -- A crashed provider request is ambiguous after two minutes. Never retry it
  -- automatically; transition only after the shared locks and row recheck.
  update private.site_publishing_orders o
     set status = 'provider_unknown'
   where o.owner_user_id = v_owner_id
     and o.payment_mode = 'live'
     and o.project_id = v_project_id
     and (
       (p_order_id is not null and o.id = p_order_id)
       or (
         p_order_id is null
         and o.client_request_id = p_client_request_id
       )
     )
     and o.status = 'requesting'
     and o.provider_request_started_at < pg_catalog.clock_timestamp() - interval '2 minutes';

  return query
  select o.id, o.receipt, o.amount_minor, o.currency, o.status, o.provider_order_id
    from private.site_publishing_orders o
   where o.owner_user_id = auth.uid()
     and o.payment_mode = 'live'
     and (
       (p_order_id is not null and o.id = p_order_id)
       or (
         p_order_id is null
         and o.project_id = p_project_id
         and o.client_request_id = p_client_request_id
       )
     );
end;
$function$;
revoke all on function public.get_my_site_live_publishing_order_reconciliation_context(uuid, uuid, uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_site_live_publishing_order_checkout_context(p_order_id uuid)
 RETURNS TABLE(provider_order_id text, amount_minor integer, currency text, order_status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  return query
  select o.provider_order_id, o.amount_minor, o.currency, o.status
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.owner_user_id = auth.uid()
     and o.status in ('created', 'paid')
     and o.provider_order_id is not null;
end;
$function$;
revoke all on function public.get_site_live_publishing_order_checkout_context(uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_site_live_publishing_order_reconciliation_context(p_order_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_order_id is null then
    raise exception 'publishing_order_id_required' using errcode = '22023';
  end if;

  update private.site_publishing_orders o
     set status = 'provider_unknown'
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.status = 'requesting'
     and o.provider_request_started_at < now() - interval '2 minutes';

  return query
  select o.id, o.receipt, o.amount_minor, o.currency, o.status, o.provider_order_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.status in ('provider_unknown', 'created');
end;
$function$;
revoke all on function public.get_site_live_publishing_order_reconciliation_context(uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mark_site_live_publishing_order_provider_unknown(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_rows integer;
  v_owner_id uuid;
  v_project_id uuid;
begin
  if p_order_id is null then
    return false;
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.payment_mode = 'live';
  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  update private.site_publishing_orders o
     set status = 'provider_unknown'
   where o.id = p_order_id
     and o.payment_mode = 'live'
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status in ('requesting', 'pending');
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;
revoke all on function public.mark_site_live_publishing_order_provider_unknown(uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.record_site_live_publishing_payment_evidence(p_event_id text, p_provider_order_id text, p_provider_payment_id text, p_amount_minor integer, p_currency text, p_event_created_at timestamp with time zone, p_payload_sha256 text, p_verification_source text DEFAULT 'webhook'::text)
 RETURNS TABLE(recorded boolean, duplicate_event boolean, order_id uuid, delivery_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order private.site_publishing_orders%rowtype;
  v_event private.site_publishing_payment_evidence%rowtype;
  v_lock_project_id uuid;
  v_lock_owner_id uuid;
  v_lock_order_id uuid;
  v_delivery_count integer;
  v_inserted integer := 0;
  v_duplicate boolean := false;
begin
  if p_event_id is null or char_length(btrim(p_event_id)) not between 1 and 128
     or p_event_id !~ '^[[:print:]]+$'
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null or p_amount_minor <= 0
     or p_currency is distinct from 'INR'
     or p_event_created_at is null
     or p_event_created_at > pg_catalog.statement_timestamp() + interval '5 minutes'
     or p_payload_sha256 is null
     or p_payload_sha256 !~ '^[0-9a-f]{64}$'
     or p_verification_source is null
     or p_verification_source not in ('webhook', 'checkout_api', 'reconciliation_api') then
    raise exception 'invalid_site_publishing_payment_evidence' using errcode = '22023';
  end if;

  select o.id, o.project_id, o.owner_user_id
    into v_lock_order_id, v_lock_project_id, v_lock_owner_id
    from private.site_publishing_orders o
   where o.provider_order_id = p_provider_order_id
     and o.payment_mode = 'live';
  if not found then
    raise exception 'publishing_payment_order_mismatch' using errcode = '23514';
  end if;

  -- Before deletion, use the shared owner -> project protocol so evidence
  -- ingestion serializes with account deletion and entitlement fulfillment.
  -- After anonymization, those associations are intentionally NULL: use a
  -- stable order-ID mutex instead, while retaining the payment-global mutex.
  -- This permits durable evidence capture without inventing/restoring identity.
  if v_lock_owner_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));
  end if;
  if v_lock_project_id is not null then
    perform pg_advisory_xact_lock(
      hashtextextended('site-test-payment:' || v_lock_project_id::text, 0)
    );
  else
    perform pg_advisory_xact_lock(
      hashtextextended('site-publishing-order-id:' || v_lock_order_id::text, 0)
    );
  end if;
  perform pg_advisory_xact_lock(
    hashtextextended('razorpay-payment:' || p_provider_payment_id, 0)
  );

  select o.* into v_order
    from private.site_publishing_orders o
   where o.provider_order_id = p_provider_order_id
     and o.payment_mode = 'live'
   for update;
  if not found
     or v_order.project_id is distinct from v_lock_project_id
     or v_order.owner_user_id is distinct from v_lock_owner_id
     or v_order.amount_minor is distinct from p_amount_minor
     or v_order.currency is distinct from p_currency
     or v_order.status not in ('created', 'paid') then
    raise exception 'publishing_payment_order_mismatch' using errcode = '23514';
  end if;

  if exists (
    select 1 from private.site_publishing_payment_evidence e
     where e.provider_payment_id = p_provider_payment_id
       and e.order_id <> v_order.id
  ) then
    raise exception 'publishing_payment_id_order_collision' using errcode = '23514';
  end if;

  if v_order.status = 'paid'
     and v_order.provider_payment_id is distinct from p_provider_payment_id then
    raise exception 'publishing_order_payment_collision' using errcode = '23514';
  end if;

  insert into private.site_publishing_payment_evidence (
    provider_event_id, order_id, provider_order_id, provider_payment_id,
    amount_minor, currency, event_created_at, payload_sha256, verification_source, payment_mode
  ) values (
    btrim(p_event_id), v_order.id, p_provider_order_id, p_provider_payment_id,
    p_amount_minor, p_currency, p_event_created_at, p_payload_sha256, p_verification_source, 'live'
  ) on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  select e.* into v_event
    from private.site_publishing_payment_evidence e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.provider_order_id is distinct from p_provider_order_id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.amount_minor is distinct from p_amount_minor
     or v_event.currency is distinct from p_currency
     or v_event.event_created_at is distinct from p_event_created_at
     or v_event.payload_sha256 is distinct from p_payload_sha256
     or v_event.verification_source is distinct from p_verification_source then
    raise exception 'publishing_payment_event_id_collision' using errcode = '23514';
  end if;

  if v_inserted = 0 then
    update private.site_publishing_payment_evidence as evidence
       set delivery_count = evidence.delivery_count + 1
     where evidence.provider_event_id = btrim(p_event_id);
    v_duplicate := true;
  end if;

  select e.delivery_count into v_delivery_count
    from private.site_publishing_payment_evidence e
   where e.provider_event_id = btrim(p_event_id);

  return query select true, v_duplicate, v_order.id, v_delivery_count;
end;
$function$;
revoke all on function public.record_site_live_publishing_payment_evidence(text, text, text, integer, text, timestamp with time zone, text, text) from public, anon, authenticated, service_role;

commit;

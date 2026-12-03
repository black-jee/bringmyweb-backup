-- PROPOSAL ONLY — this forward migration is part of the Site Studio one-time
-- payment package. Do not apply to Testing001 or Production until the entire
-- package is reconciled to the actual Production baseline and replay-tested.
-- Depends on 20261127050231_site_studio_one_time_publishing_orders.sql.

begin;

alter table private.site_publishing_orders
  add column if not exists client_request_id uuid,
  add column if not exists provider_request_started_at timestamptz;

-- The previous retry-safety constraint allowed a requesting row without
-- provider_request_started_at. The replacement constraint below does not.
-- Do not guess when a provider request began: stop before changing constraints
-- and route such legacy rows to manual reconciliation.
do $preflight_request_timestamp$
begin
  if exists (
    select 1
      from private.site_publishing_orders
     where status = 'requesting'
       and provider_request_started_at is null
  ) then
    raise exception 'requesting_site_publishing_orders_missing_provider_start_time_require_manual_review';
  end if;
end;
$preflight_request_timestamp$;

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_orders_status_check;
alter table private.site_publishing_orders
  add constraint site_publishing_orders_status_check
  check (status in ('pending', 'requesting', 'provider_unknown', 'created', 'paid', 'failed'));

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_order_provider_refs_check;
alter table private.site_publishing_orders
  add constraint site_publishing_order_provider_refs_check
  check (
    (status = 'pending' and provider_order_id is null and provider_payment_id is null and paid_at is null)
    or (
      status = 'requesting'
      and provider_order_id is null
      and provider_payment_id is null
      and paid_at is null
      and provider_request_started_at is not null
    )
    or (status = 'provider_unknown' and provider_payment_id is null and paid_at is null)
    or (status = 'created' and provider_order_id is not null and provider_payment_id is null and paid_at is null)
    or (status = 'paid' and provider_order_id is not null and provider_payment_id is not null and paid_at is not null)
    or (status = 'failed' and provider_payment_id is null and paid_at is null)
  );

do $preflight$
begin
  if exists (
    select 1
      from private.site_publishing_orders
     where status in ('pending', 'requesting', 'provider_unknown', 'created')
     group by owner_user_id, project_id
    having count(*) > 1
  ) then
    raise exception 'multiple_open_site_publishing_orders_require_manual_review';
  end if;
  if exists (
    select 1
      from private.site_publishing_orders
     where client_request_id is not null
     group by owner_user_id, project_id, client_request_id
    having count(*) > 1
  ) then
    raise exception 'duplicate_site_publishing_client_request_ids_require_manual_review';
  end if;
end;
$preflight$;

-- The prerequisite retry-safety migration already creates the equivalent
-- intent-unique and one-open-order indexes. Do not create duplicate indexes
-- under new names; the preflight above remains a readable migration guard.

drop function if exists public.create_site_publishing_order(uuid, text);

create or replace function public.create_site_publishing_order(
  p_project_id uuid,
  p_plan_id text,
  p_client_request_id uuid
)
returns table (
  order_id uuid,
  receipt text,
  amount_minor integer,
  currency text,
  duration_days integer,
  order_status text,
  provider_order_id text
)
language plpgsql
security definer
set search_path = ''
as $function$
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
    currency, duration_days, receipt, client_request_id
  )
  values (
    gen_random_uuid(), p_project_id, v_owner, p_plan_id, v_amount,
    'INR', v_duration,
    'dimw_' || replace(gen_random_uuid()::text, '-', ''),
    p_client_request_id
  )
  returning * into v_order;

  return query select
    v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
    v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$;

revoke all on function public.create_site_publishing_order(uuid, text, uuid)
  from public, anon;
grant execute on function public.create_site_publishing_order(uuid, text, uuid)
  to authenticated;

create or replace function public.attach_site_publishing_provider_order(
  p_order_id uuid,
  p_provider_order_id text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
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
   where o.id = p_order_id;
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
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status in ('requesting', 'provider_unknown')
     and o.provider_order_id is null;
  get diagnostics v_rows = row_count;

  if v_rows = 1 then return true; end if;

  if exists (
    select 1 from private.site_publishing_orders o
     where o.id = p_order_id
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

revoke all on function public.attach_site_publishing_provider_order(uuid, text)
  from public, anon, authenticated;
grant execute on function public.attach_site_publishing_provider_order(uuid, text)
  to service_role;


-- These two service-only state transitions were introduced by the original
-- order-ledger migration. Replace them here so no legacy order writer can
-- mutate the ledger outside the shared owner -> project lock protocol.
create or replace function public.claim_site_publishing_provider_request(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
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
   where o.id = p_order_id;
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
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.claim_site_publishing_provider_request(uuid)
  from public, anon, authenticated;
grant execute on function public.claim_site_publishing_provider_request(uuid)
  to service_role;

create or replace function public.mark_site_publishing_order_provider_unknown(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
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
   where o.id = p_order_id;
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
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status in ('requesting', 'pending');
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.mark_site_publishing_order_provider_unknown(uuid)
  from public, anon, authenticated;
grant execute on function public.mark_site_publishing_order_provider_unknown(uuid)
  to service_role;

-- A definite provider 4xx rejection occurs after the request is claimed.
-- Permit only that in-flight requesting row to become terminal failed; an
-- ambiguous provider_unknown row must never be failed/retried automatically.
create or replace function public.fail_site_publishing_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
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
   where o.id = p_order_id;
  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  update private.site_publishing_orders o
     set status = 'failed'
   where o.id = p_order_id
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status = 'requesting'
     and o.paid_at is null;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.fail_site_publishing_order(uuid)
  from public, anon, authenticated;
grant execute on function public.fail_site_publishing_order(uuid)
  to service_role;

commit;
 then
    raise exception 'invalid_provider_order_reference' using errcode = '22023';
  end if;

  select o.owner_user_id, o.project_id
    into v_owner_id, v_project_id
    from private.site_publishing_orders o
   where o.id = p_order_id;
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
     and o.owner_user_id = v_owner_id
     and o.project_id = v_project_id
     and o.status in ('requesting', 'provider_unknown')
     and o.provider_order_id is null;
  get diagnostics v_rows = row_count;

  if v_rows = 1 then return true; end if;

  if exists (
    select 1 from private.site_publishing_orders o
     where o.id = p_order_id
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

revoke all on function public.attach_site_publishing_provider_order(uuid, text)
  from public, anon, authenticated;
grant execute on function public.attach_site_publishing_provider_order(uuid, text)
  to service_role;


-- A definite provider 4xx rejection occurs after the request is claimed.
-- Permit only that in-flight requesting row to become terminal failed; an
-- ambiguous provider_unknown row must never be failed/retried automatically.
create or replace function public.fail_site_publishing_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rows integer;
begin
  update private.site_publishing_orders
     set status = 'failed'
   where id = p_order_id
     and status = 'requesting'
     and paid_at is null;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.fail_site_publishing_order(uuid)
  from public, anon, authenticated;
grant execute on function public.fail_site_publishing_order(uuid)
  to service_role;

commit;

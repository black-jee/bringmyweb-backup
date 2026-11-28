-- PROPOSAL ONLY — do not apply to Testing001 or Production yet.
-- One-time Razorpay Orders ledger for Site Studio publishing plans.
-- Validate on a disposable local Supabase stack and review legacy billing rows first.

alter table public.site_billing_accounts
  add column if not exists billing_plan_id text,
  add column if not exists razorpay_order_id text,
  add column if not exists razorpay_payment_id text;

alter table public.site_billing_accounts
  drop constraint if exists site_billing_accounts_amount_minor_check;

alter table public.site_billing_accounts
  add constraint site_billing_accounts_amount_minor_check
  check (amount_minor in (30000, 70000, 120000));

alter table public.site_billing_accounts
  add constraint site_billing_accounts_plan_id_check
  check (billing_plan_id is null or billing_plan_id in (
    'publish_1_month', 'publish_3_months', 'publish_6_months'
  ));

alter table public.site_billing_accounts
  drop constraint if exists site_billing_trial_window_check;

alter table public.site_billing_accounts
  add constraint site_billing_trial_window_check
  check (
    (
      billing_status = 'legacy_review'
      and first_published_at is null
      and trial_ends_at is null
    )
    or (
      billing_status = 'active'
      and billing_period_end is not null
      and (
        -- A paid-only account can have no trial timestamps.
        (first_published_at is null and trial_ends_at is null)
        -- A customer upgrading during/after a trial keeps the immutable
        -- original first-publication and trial-expiry timestamps.
        or (
          first_published_at is not null
          and trial_ends_at = first_published_at + interval '24 hours'
        )
      )
    )
    or (
      billing_status = 'trialing'
      and first_published_at is not null
      and trial_ends_at = first_published_at + interval '24 hours'
    )
    or (
      billing_status not in ('legacy_review', 'active', 'trialing')
      and (
        -- Paid-only accounts retain null trial timestamps through pause or
        -- cancellation; a trial-origin account keeps its immutable window.
        (first_published_at is null and trial_ends_at is null)
        or (
          first_published_at is not null
          and trial_ends_at = first_published_at + interval '24 hours'
        )
      )
    )
  );

create unique index if not exists site_billing_accounts_razorpay_order_uidx
  on public.site_billing_accounts(razorpay_order_id)
  where razorpay_order_id is not null;

create unique index if not exists site_billing_accounts_razorpay_payment_uidx
  on public.site_billing_accounts(razorpay_payment_id)
  where razorpay_payment_id is not null;

create table private.site_publishing_orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete restrict,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  plan_id text not null check (plan_id in (
    'publish_1_month', 'publish_3_months', 'publish_6_months'
  )),
  amount_minor integer not null check (amount_minor in (30000, 70000, 120000)),
  currency text not null default 'INR' check (currency = 'INR'),
  duration_days integer not null check (duration_days in (30, 90, 180)),
  receipt text not null unique,
  provider_order_id text unique,
  provider_payment_id text unique,
  status text not null default 'pending'
    check (status in ('pending', 'created', 'paid', 'failed')),
  created_at timestamptz not null default now(),
  provider_order_created_at timestamptz,
  paid_at timestamptz,
  constraint site_publishing_order_plan_amount_check check (
    (plan_id = 'publish_1_month' and amount_minor = 30000 and duration_days = 30)
    or (plan_id = 'publish_3_months' and amount_minor = 70000 and duration_days = 90)
    or (plan_id = 'publish_6_months' and amount_minor = 120000 and duration_days = 180)
  ),
  constraint site_publishing_order_provider_refs_check check (
    (status = 'pending' and provider_order_id is null and provider_payment_id is null and paid_at is null)
    or (status = 'created' and provider_order_id is not null and provider_payment_id is null and paid_at is null)
    or (status = 'paid' and provider_order_id is not null and provider_payment_id is not null and paid_at is not null)
    or (status = 'failed' and paid_at is null)
  )
);

alter table private.site_publishing_orders enable row level security;
revoke all on table private.site_publishing_orders from public, anon, authenticated, service_role;

create index site_publishing_orders_owner_idx
  on private.site_publishing_orders(owner_user_id, created_at desc);

create index site_publishing_orders_pending_idx
  on private.site_publishing_orders(created_at)
  where status in ('pending', 'created');

comment on table private.site_publishing_orders is
  'Minimal private ledger for one-time Site Studio publishing orders. Never stores card, UPI PIN, bank credentials or raw payment payloads.';

create or replace function public.create_site_publishing_order(
  p_project_id uuid,
  p_plan_id text
)
returns table (
  order_id uuid,
  receipt text,
  amount_minor integer,
  currency text,
  duration_days integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order_id uuid;
  v_receipt text;
  v_has_subscription boolean;
  v_requires_legacy_review boolean;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null then
    raise exception 'publishing_plan_required' using errcode = '22023';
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

  perform 1
    from public.site_projects p
   where p.id = p_project_id
     and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  select
    (b.razorpay_subscription_id is not null),
    (b.billing_status = 'legacy_review')
    into v_has_subscription, v_requires_legacy_review
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner;
  if coalesce(v_has_subscription, false) or coalesce(v_requires_legacy_review, false) then
    raise exception 'legacy_billing_review_required' using errcode = '55000';
  end if;

  v_order_id := gen_random_uuid();
  v_receipt := 'dimw_' || replace(v_order_id::text, '-', '');

  insert into private.site_publishing_orders (
    id, project_id, owner_user_id, plan_id, amount_minor,
    currency, duration_days, receipt
  )
  values (
    v_order_id, p_project_id, v_owner, p_plan_id, v_amount,
    'INR', v_duration, v_receipt
  );

  return query select v_order_id, v_receipt, v_amount, 'INR'::text, v_duration;
end;
$$;

revoke all on function public.create_site_publishing_order(uuid, text) from public, anon;
grant execute on function public.create_site_publishing_order(uuid, text) to authenticated;

create or replace function public.attach_site_publishing_provider_order(
  p_order_id uuid,
  p_provider_order_id text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  if p_order_id is null
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' then
    raise exception 'invalid_provider_order_reference' using errcode = '22023';
  end if;

  update private.site_publishing_orders o
     set provider_order_id = p_provider_order_id,
         provider_order_created_at = now(),
         status = 'created'
   where o.id = p_order_id
     and o.status = 'pending'
     and o.provider_order_id is null;
  get diagnostics v_rows = row_count;

  if v_rows = 1 then return true; end if;

  -- Treat a retry with the same provider order ID as success. This covers
  -- a lost RPC response after the first attach committed and prevents the
  -- Edge Function from incorrectly marking a payable order as failed.
  if exists (
    select 1 from private.site_publishing_orders o
    where o.id = p_order_id
      and o.provider_order_id = p_provider_order_id
      and o.status in ('created', 'paid')
  ) then
    return true;
  end if;

  raise exception 'publishing_order_not_attachable' using errcode = '55000';
end;
$$;

revoke all on function public.attach_site_publishing_provider_order(uuid, text) from public, anon, authenticated;
grant execute on function public.attach_site_publishing_provider_order(uuid, text) to service_role;

create or replace function public.complete_site_publishing_order(
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_minor integer,
  p_currency text
)
returns table (
  applied boolean,
  project_id uuid,
  billing_period_end timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order private.site_publishing_orders%rowtype;
  v_period_end timestamptz;
  v_billing record;
begin
  if p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_publishing_payment_reference' using errcode = '22023';
  end if;

  select o.*
    into v_order
    from private.site_publishing_orders o
   where o.provider_order_id = p_provider_order_id
   for update;

  if not found then
    raise exception 'publishing_order_not_found' using errcode = 'P0002';
  end if;

  if v_order.status = 'paid' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id
       or v_order.amount_minor <> p_amount_minor
       or v_order.currency <> p_currency then
      raise exception 'publishing_order_payment_collision' using errcode = '23514';
    end if;

    -- A paid order is a no-op on redelivery, but do not acknowledge a broken
    -- entitlement row as successfully reconciled. The billing row may point
    -- to a newer paid order for the same site, so validate its current provider
    -- references against the durable latest paid-order ledger rather than
    -- incorrectly requiring them to match this historical order.
    if v_order.paid_at is null then
      raise exception 'publishing_order_entitlement_reconciliation_required'
        using errcode = '55000';
    end if;

    select b.owner_user_id, b.billing_status, b.amount_minor, b.currency,
           b.billing_plan_id, b.billing_period_start, b.billing_period_end,
           b.last_payment_at, b.razorpay_subscription_id,
           b.razorpay_order_id, b.razorpay_payment_id
      into v_billing
      from public.site_billing_accounts b
     where b.project_id = v_order.project_id
     for update;

    if not found then
      raise exception 'publishing_order_entitlement_reconciliation_required'
        using errcode = '55000';
    end if;

    if v_billing.owner_user_id is distinct from v_order.owner_user_id
       or v_billing.billing_status not in ('active', 'grace', 'paused', 'cancelled')
       or v_billing.billing_period_start is null
       or v_billing.billing_period_end is null
       or v_billing.billing_period_end <= v_billing.billing_period_start
       or v_billing.last_payment_at is null
       or v_billing.razorpay_subscription_id is not null
       or v_billing.razorpay_order_id is null
       or v_billing.razorpay_payment_id is null
       or not exists (
         select 1
           from private.site_publishing_orders latest
          where latest.project_id = v_order.project_id
            and latest.owner_user_id = v_order.owner_user_id
            and latest.status = 'paid'
            and latest.provider_order_id = v_billing.razorpay_order_id
            and latest.provider_payment_id = v_billing.razorpay_payment_id
            and latest.amount_minor = v_billing.amount_minor
            and latest.currency = v_billing.currency
            and latest.plan_id = v_billing.billing_plan_id
            and latest.paid_at = v_billing.last_payment_at
       ) then
      raise exception 'publishing_order_entitlement_reconciliation_required'
        using errcode = '55000';
    end if;

    v_period_end := v_billing.billing_period_end;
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

  update private.site_publishing_orders
     set status = 'paid',
         provider_payment_id = p_provider_payment_id,
         paid_at = now()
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
    now(), now() + make_interval(days => v_order.duration_days), now()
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
            coalesce(billing.billing_period_end, now()),
            coalesce(billing.trial_ends_at, now()),
            now()
          ),
        billing_period_end =
          greatest(
            coalesce(billing.billing_period_end, now()),
            coalesce(billing.trial_ends_at, now()),
            now()
          ) + make_interval(days => v_order.duration_days),
        grace_ends_at = null,
        cancel_at_period_end = false,
        cancellation_requested_at = null,
        cancelled_at = null,
        last_payment_at = now(),
        updated_at = now()
  where billing.owner_user_id = v_order.owner_user_id
  returning billing.billing_period_end into v_period_end;

  if v_period_end is null then
    raise exception 'publishing_entitlement_update_failed' using errcode = '55000';
  end if;

  return query select true, v_order.project_id, v_period_end;
end;
$$;

revoke all on function public.complete_site_publishing_order(text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.complete_site_publishing_order(text, text, integer, text)
  to service_role;

create or replace function public.fail_site_publishing_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  update private.site_publishing_orders
     set status = 'failed'
   where id = p_order_id
     and status in ('pending', 'created')
     and paid_at is null;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

revoke all on function public.fail_site_publishing_order(uuid) from public, anon, authenticated;
grant execute on function public.fail_site_publishing_order(uuid) to service_role;

comment on function public.create_site_publishing_order(uuid, text) is
  'Authenticated owner creates a pending one-time publishing order. Amount and duration are derived from the server allowlist.';
comment on function public.complete_site_publishing_order(text, text, integer, text) is
  'Service-role-only idempotent payment finalizer. Call only after server-side signature verification and captured-payment confirmation.';

-- RETRY-SAFETY DELTA — included in the proposal; still inert until explicitly
-- reviewed and applied to a disposable local Supabase database.
alter table private.site_publishing_orders
  add column client_request_id uuid,
  add column provider_request_started_at timestamptz;

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_orders_status_check;
alter table private.site_publishing_orders
  add constraint site_publishing_orders_status_check
  check (status in ('pending', 'requesting', 'provider_unknown', 'created', 'paid', 'failed'));

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_order_provider_refs_check;
alter table private.site_publishing_orders
  add constraint site_publishing_order_provider_refs_check check (
    (status in ('pending', 'requesting', 'provider_unknown', 'failed')
      and provider_order_id is null and provider_payment_id is null and paid_at is null)
    or (status = 'created'
      and provider_order_id is not null and provider_payment_id is null and paid_at is null)
    or (status = 'paid'
      and provider_order_id is not null and provider_payment_id is not null and paid_at is not null)
  );

create unique index site_publishing_orders_intent_uidx
  on private.site_publishing_orders(owner_user_id, project_id, client_request_id)
  where client_request_id is not null;

create unique index site_publishing_orders_one_active_per_project_uidx
  on private.site_publishing_orders(project_id)
  where status in ('pending', 'requesting', 'provider_unknown', 'created');

drop function public.create_site_publishing_order(uuid, text);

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
as $$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_receipt text;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_id_required' using errcode = '22023';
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

  -- Serializes order intents for this project, including different browser tabs.
  perform 1
    from public.site_projects p
   where p.id = p_project_id and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if found then
    if v_order.plan_id <> p_plan_id then
      raise exception 'publishing_request_id_plan_conflict' using errcode = '23514';
    end if;
    -- A crashed Edge Function may leave a request claimed. It is ambiguous,
    -- never safe to submit a second provider order automatically.
    if v_order.status = 'requesting'
       and v_order.provider_request_started_at < now() - interval '2 minutes' then
      update private.site_publishing_orders o
         set status = 'provider_unknown'
       where o.id = v_order.id
       returning o.* into v_order;
    end if;
    return query select v_order.id, v_order.receipt, v_order.amount_minor,
      v_order.currency, v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  if exists (
    select 1 from private.site_publishing_orders o
     where o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
  ) then
    raise exception 'publishing_order_already_in_progress' using errcode = '55000';
  end if;

  if exists (
    select 1 from public.site_billing_accounts b
     where b.project_id = p_project_id and b.owner_user_id = v_owner
       and (b.razorpay_subscription_id is not null or b.billing_status = 'legacy_review')
  ) then
    raise exception 'legacy_billing_review_required' using errcode = '55000';
  end if;

  v_receipt := 'dimw_' || replace(gen_random_uuid()::text, '-', '');
  insert into private.site_publishing_orders (
    project_id, owner_user_id, plan_id, amount_minor, currency,
    duration_days, receipt, client_request_id
  )
  values (
    p_project_id, v_owner, p_plan_id, v_amount, 'INR',
    v_duration, v_receipt, p_client_request_id
  )
  returning * into v_order;

  return query select v_order.id, v_order.receipt, v_order.amount_minor,
    v_order.currency, v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$$;

revoke all on function public.create_site_publishing_order(uuid, text, uuid) from public, anon;
grant execute on function public.create_site_publishing_order(uuid, text, uuid) to authenticated;

create or replace function public.claim_site_publishing_provider_request(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  update private.site_publishing_orders
     set status = 'requesting',
         provider_request_started_at = now()
   where id = p_order_id and status = 'pending';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;
revoke all on function public.claim_site_publishing_provider_request(uuid) from public, anon, authenticated;
grant execute on function public.claim_site_publishing_provider_request(uuid) to service_role;

create or replace function public.mark_site_publishing_order_provider_unknown(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  update private.site_publishing_orders
     set status = 'provider_unknown'
   where id = p_order_id and status in ('requesting', 'pending');
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;
revoke all on function public.mark_site_publishing_order_provider_unknown(uuid) from public, anon, authenticated;
grant execute on function public.mark_site_publishing_order_provider_unknown(uuid) to service_role;

create or replace function public.attach_site_publishing_provider_order(
  p_order_id uuid,
  p_provider_order_id text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  if p_order_id is null or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' then
    raise exception 'invalid_provider_order_reference' using errcode = '22023';
  end if;

  update private.site_publishing_orders o
     set provider_order_id = p_provider_order_id,
         provider_order_created_at = now(),
         status = 'created'
   where o.id = p_order_id
     and o.status in ('requesting', 'provider_unknown')
     and o.provider_order_id is null;
  get diagnostics v_rows = row_count;
  if v_rows = 1 then return true; end if;

  if exists (
    select 1 from private.site_publishing_orders o
     where o.id = p_order_id and o.provider_order_id = p_provider_order_id
       and o.status in ('created', 'paid')
  ) then return true; end if;

  raise exception 'publishing_order_not_attachable' using errcode = '55000';
end;
$$;
revoke all on function public.attach_site_publishing_provider_order(uuid, text) from public, anon, authenticated;
grant execute on function public.attach_site_publishing_provider_order(uuid, text) to service_role;

create or replace function public.fail_site_publishing_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  -- Only a definite provider rejection may fail an order. Never fail an
  -- ambiguous request that may already exist at the payment provider.
  update private.site_publishing_orders
     set status = 'failed'
   where id = p_order_id and status = 'requesting'
     and provider_order_id is null and paid_at is null;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;
revoke all on function public.fail_site_publishing_order(uuid) from public, anon, authenticated;
grant execute on function public.fail_site_publishing_order(uuid) to service_role;

comment on column private.site_publishing_orders.client_request_id is
  'Client-generated UUID identifying one publish/plan intent; unique per owner and project.';
comment on column private.site_publishing_orders.provider_request_started_at is
  'Timestamp when the single provider-request attempt was claimed; stale claims become ambiguous, never auto-resubmitted.';

-- Server-only context lookup for the receipt reconciliation endpoint.
-- Returns only the minimal order metadata needed for a Razorpay receipt lookup.
create or replace function public.get_site_publishing_order_reconciliation_context(p_order_id uuid)
returns table (
  order_id uuid,
  receipt text,
  amount_minor integer,
  currency text,
  order_status text,
  provider_order_id text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_order_id is null then
    raise exception 'publishing_order_id_required' using errcode = '22023';
  end if;

  update private.site_publishing_orders o
     set status = 'provider_unknown'
   where o.id = p_order_id
     and o.status = 'requesting'
     and o.provider_request_started_at < now() - interval '2 minutes';

  return query
  select o.id, o.receipt, o.amount_minor, o.currency, o.status, o.provider_order_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.status in ('provider_unknown', 'created');
end;
$$;
revoke all on function public.get_site_publishing_order_reconciliation_context(uuid)
  from public, anon, authenticated;
grant execute on function public.get_site_publishing_order_reconciliation_context(uuid)
  to service_role;

comment on function public.get_site_publishing_order_reconciliation_context(uuid) is
  'Service-role-only minimal context for server-side Razorpay receipt reconciliation; never exposes owner or customer data.';


-- One-time order.paid events share the existing durable webhook ledger.
-- Keep raw bodies out of the ledger; store only event identity, payment
-- reference, timestamp and SHA-256 digest of the verified original bytes.
alter table private.razorpay_webhook_events
  drop constraint if exists razorpay_webhook_event_type_check;
alter table private.razorpay_webhook_events
  add constraint razorpay_webhook_event_type_check
  check (event_type in (
    'subscription.authenticated',
    'subscription.activated',
    'subscription.charged',
    'subscription.pending',
    'subscription.halted',
    'subscription.cancelled',
    'subscription.paused',
    'subscription.resumed',
    'subscription.updated',
    'subscription.completed',
    'payment.failed',
    'payment.captured',
    'order.paid'
  ));

create or replace function public.complete_site_publishing_order_from_webhook(
  p_event_id text,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_minor integer,
  p_currency text,
  p_event_created_at timestamptz,
  p_payload_sha256 text
)
returns table (
  applied boolean,
  duplicate_event boolean,
  project_id uuid,
  billing_period_end timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event private.razorpay_webhook_events%rowtype;
  v_inserted integer := 0;
  v_final record;
begin
  if p_event_id is null
     or char_length(btrim(p_event_id)) not between 1 and 128
     or p_event_id !~ '^[[:print:]]+$'
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null or p_amount_minor <= 0
     or p_currency is distinct from 'INR'
     or p_event_created_at is null
     or p_payload_sha256 is null
     or p_payload_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_publishing_webhook_event' using errcode = '22023';
  end if;

  insert into private.razorpay_webhook_events (
    provider_event_id,
    event_type,
    razorpay_subscription_id,
    razorpay_payment_id,
    event_created_at,
    payload_sha256,
    processing_status
  )
  values (
    btrim(p_event_id),
    'order.paid',
    null,
    btrim(p_provider_payment_id),
    p_event_created_at,
    p_payload_sha256,
    'received'
  )
  on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  -- The primary key serializes concurrent deliveries of the same provider
  -- event. A replay with altered bytes or a different payment is a collision.
  select e.* into v_event
    from private.razorpay_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found then
    raise exception 'publishing_webhook_event_unavailable' using errcode = '40001';
  end if;

  if v_event.event_type is distinct from 'order.paid'
     or v_event.razorpay_payment_id is distinct from btrim(p_provider_payment_id)
     or v_event.payload_sha256 is distinct from p_payload_sha256 then
    raise exception 'razorpay_webhook_event_id_collision' using errcode = '23514';
  end if;

  if v_event.processing_status in ('processed', 'ignored') then
    return query select false, true, null::uuid, null::timestamptz;
    return;
  end if;

  if v_event.processing_status = 'failed' then
    update private.razorpay_webhook_events
       set processing_status = 'received',
           processing_note = null,
           processed_at = null
     where provider_event_id = v_event.provider_event_id;
  end if;

  -- The entitlement update and ledger acknowledgement are one transaction.
  -- If finalization fails, this insert/update rolls back and Razorpay can retry.
  select result.* into v_final
    from public.complete_site_publishing_order(
      p_provider_order_id,
      p_provider_payment_id,
      p_amount_minor,
      p_currency
    ) result;

  if not found then
    raise exception 'publishing_payment_finalize_unavailable' using errcode = '55000';
  end if;

  update private.razorpay_webhook_events
     set processing_status = 'processed',
         processing_note = null,
         processed_at = now()
   where provider_event_id = v_event.provider_event_id;

  return query select v_final.applied, (v_inserted = 0),
                      v_final.project_id, v_final.billing_period_end;
end;
$$;

revoke all on function public.complete_site_publishing_order_from_webhook(
  text, text, text, integer, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.complete_site_publishing_order_from_webhook(
  text, text, text, integer, text, timestamptz, text
) to service_role;

comment on function public.complete_site_publishing_order_from_webhook(
  text, text, text, integer, text, timestamptz, text
) is
  'Atomically records a verified order.paid event and finalizes its captured one-time payment. Deduplicates provider event IDs and payment finalization; stores no raw webhook body.';


-- Owner-scoped lookup for the Standard Checkout callback. The browser supplies
-- only the local order UUID; the provider order ID and expected amount come
-- from this row and cannot be substituted by the client.
create or replace function public.get_site_publishing_order_checkout_context(p_order_id uuid)
returns table (
  provider_order_id text,
  amount_minor integer,
  currency text,
  order_status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  return query
  select o.provider_order_id, o.amount_minor, o.currency, o.status
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.owner_user_id = auth.uid()
     and o.status in ('created', 'paid')
     and o.provider_order_id is not null;
end;
$$;

revoke all on function public.get_site_publishing_order_checkout_context(uuid)
  from public, anon;
grant execute on function public.get_site_publishing_order_checkout_context(uuid)
  to authenticated;

comment on function public.get_site_publishing_order_checkout_context(uuid) is
  'Authenticated owner-only lookup of the server-stored provider order and expected amount for verifying a Razorpay Standard Checkout callback.';

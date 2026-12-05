-- APPROVAL-GATED INSTALL PACKAGE ONLY.

-- Apply only after explicit approval for the selected Supabase environment.

-- This transaction creates the upgrade ledger/RPCs, quote RPC, and combined payment history RPC.

-- It does not enable live Razorpay payments, deploy Edge Functions, or change provider secrets.

begin;

-- APPROVAL-GATED COMPONENT: Test Mode upgrade ledger, provider reconciliation, evidence and finalization.
-- Do not apply this component separately. Install only through the reviewed atomic install package after target-environment approval.
-- SQL functions do not contact Razorpay or charge a customer. The entitlement changes
-- only after a service-role caller records verified capture evidence and invokes the
-- transactional finalizer. No website content or publication version is changed.

create table if not exists private.site_test_payment_upgrade_orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete restrict,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  client_request_id uuid not null,
  source_plan_id text not null check (source_plan_id in ('publish_1_month','publish_3_months','publish_6_months')),
  source_amount_minor integer not null check (source_amount_minor in (30000,70000,120000)),
  source_period_start timestamptz not null,
  source_period_end timestamptz not null,
  source_razorpay_order_id text not null,
  source_razorpay_payment_id text not null,
  target_plan_id text not null check (target_plan_id in ('publish_1_month','publish_3_months','publish_6_months')),
  target_amount_minor integer not null check (target_amount_minor in (30000,70000,120000)),
  target_duration_days integer not null check (target_duration_days in (30,90,180)),
  unused_credit_minor bigint not null check (unused_credit_minor >= 0),
  amount_due_minor bigint not null check (amount_due_minor > 0),
  quote_as_of timestamptz not null,
  quote_expires_at timestamptz not null,
  package_id text not null,
  package_version text not null,
  schema_version integer not null,
  published_version_id uuid not null references public.site_versions(id) on delete restrict,
  receipt text not null unique,
  provider_order_id text unique,
  status text not null default 'reserved'
    check (status in ('reserved','provider_unknown','created','paid','failed')),
  provider_payment_id text unique,
  paid_at timestamptz,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  unique(owner_user_id,project_id,client_request_id),
  constraint site_test_upgrade_amounts_consistent check (
    amount_due_minor = target_amount_minor::bigint - unused_credit_minor
    and unused_credit_minor < target_amount_minor
    and target_amount_minor > source_amount_minor
    and (
      (source_plan_id='publish_1_month' and source_amount_minor=30000)
      or (source_plan_id='publish_3_months' and source_amount_minor=70000)
      or (source_plan_id='publish_6_months' and source_amount_minor=120000)
    )
    and (
      (target_plan_id='publish_1_month' and target_amount_minor=30000 and target_duration_days=30)
      or (target_plan_id='publish_3_months' and target_amount_minor=70000 and target_duration_days=90)
      or (target_plan_id='publish_6_months' and target_amount_minor=120000 and target_duration_days=180)
    )
  ),
  constraint site_test_upgrade_period_consistent check (
    source_period_end > source_period_start
    and quote_expires_at > quote_as_of
  ),
  constraint site_test_upgrade_paid_evidence check (
    (status='paid' and provider_order_id is not null and provider_payment_id is not null and paid_at is not null)
    or (status<>'paid' and paid_at is null)
  )
);

create unique index if not exists site_test_payment_one_open_upgrade_uidx
  on private.site_test_payment_upgrade_orders(owner_user_id,project_id)
  where status in ('reserved','provider_unknown','created');

alter table private.site_test_payment_upgrade_orders enable row level security;
revoke all on table private.site_test_payment_upgrade_orders from public,anon,authenticated,service_role;
comment on table private.site_test_payment_upgrade_orders is
  'Approval-gated Test Mode upgrade reservation ledger. Immutable pricing/source/template snapshot; no entitlement is granted until separately verified finalization.';

create or replace function public.reserve_site_test_payment_upgrade_order(
  p_project_id uuid,
  p_target_plan_id text,
  p_client_request_id uuid
)
returns table(
  upgrade_order_id uuid,
  receipt text,
  target_plan_id text,
  amount_minor bigint,
  currency text,
  duration_days integer,
  order_status text,
  provider_order_id text,
  quote_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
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

revoke all on function public.reserve_site_test_payment_upgrade_order(uuid,text,uuid)
  from public,anon;
grant execute on function public.reserve_site_test_payment_upgrade_order(uuid,text,uuid)
  to authenticated;

comment on function public.reserve_site_test_payment_upgrade_order(uuid,text,uuid) is
  'Approval-gated reservation. Requotes server-side under project lock and snapshots source payment, target price, credit and published template. Does not call Razorpay or grant an entitlement.';


-- Trusted Edge Function records the provider order only after validating the
-- Razorpay response against the immutable local quote.
create or replace function public.record_site_test_payment_upgrade_provider_order(
  p_upgrade_order_id uuid,
  p_provider_order_id text,
  p_amount_minor bigint,
  p_currency text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order private.site_test_payment_upgrade_orders%rowtype;
begin
  if p_upgrade_order_id is null
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null or p_currency is distinct from 'INR' then
    raise exception 'invalid_test_payment_upgrade_provider_order' using errcode='22023';
  end if;

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found then
    raise exception 'test_payment_upgrade_order_not_found' using errcode='P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_order.owner_user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_order.project_id::text,0));

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id
   for update;
  if not found
     or v_order.amount_due_minor is distinct from p_amount_minor
     or v_order.quote_expires_at <= statement_timestamp() then
    raise exception 'test_payment_upgrade_quote_expired_or_mismatched' using errcode='23514';
  end if;

  if v_order.status='created' and v_order.provider_order_id=p_provider_order_id then
    return true;
  end if;
  if v_order.status <> 'reserved' or v_order.provider_order_id is not null then
    raise exception 'test_payment_upgrade_order_state_conflict' using errcode='55000';
  end if;

  update private.site_test_payment_upgrade_orders
     set provider_order_id=p_provider_order_id,
         status='created',
         updated_at=statement_timestamp()
   where id=v_order.id;
  return true;
end;
$function$;

revoke all on function public.record_site_test_payment_upgrade_provider_order(uuid,text,bigint,text)
  from public,anon,authenticated;
grant execute on function public.record_site_test_payment_upgrade_provider_order(uuid,text,bigint,text)
  to service_role;

-- Owner-scoped reconciliation context. This exposes no secret or payment credential.
create or replace function public.get_site_test_payment_upgrade_reconciliation_context(
  p_upgrade_order_id uuid
)
returns table(
  upgrade_order_id uuid,
  receipt text,
  amount_minor bigint,
  currency text,
  order_status text,
  provider_order_id text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  return query
  select o.id,o.receipt,o.amount_due_minor,'INR'::text,o.status,o.provider_order_id
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id and o.owner_user_id=v_owner
     and o.status in ('reserved','provider_unknown','created','paid');
end;
$function$;

revoke all on function public.get_site_test_payment_upgrade_reconciliation_context(uuid)
  from public,anon;
grant execute on function public.get_site_test_payment_upgrade_reconciliation_context(uuid)
  to authenticated;
-- Attach only a provider order independently found by exact receipt and amount.
-- This recovers a timed-out create call without creating a second Razorpay order.
create or replace function public.reconcile_site_test_payment_upgrade_provider_order(
  p_upgrade_order_id uuid,
  p_provider_order_id text,
  p_receipt text,
  p_amount_minor bigint,
  p_currency text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order private.site_test_payment_upgrade_orders%rowtype;
begin
  if p_upgrade_order_id is null
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_receipt is null or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_test_payment_upgrade_reconciliation' using errcode='22023';
  end if;

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found then
    raise exception 'test_payment_upgrade_order_not_found' using errcode='P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_order.owner_user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_order.project_id::text,0));

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id
   for update;

  if v_order.receipt is distinct from p_receipt
     or v_order.amount_due_minor is distinct from p_amount_minor then
    raise exception 'test_payment_upgrade_provider_order_mismatch' using errcode='23514';
  end if;

  if v_order.status='created' and v_order.provider_order_id=p_provider_order_id then
    return true;
  end if;
  if v_order.status not in ('reserved','provider_unknown')
     or (v_order.provider_order_id is not null and v_order.provider_order_id<>p_provider_order_id) then
    raise exception 'test_payment_upgrade_reconciliation_state_conflict' using errcode='55000';
  end if;

  update private.site_test_payment_upgrade_orders
     set provider_order_id=p_provider_order_id,status='created',updated_at=statement_timestamp()
   where id=v_order.id;
  return true;
end;
$function$;

revoke all on function public.reconcile_site_test_payment_upgrade_provider_order(uuid,text,text,bigint,text)
  from public,anon,authenticated;
grant execute on function public.reconcile_site_test_payment_upgrade_provider_order(uuid,text,text,bigint,text)
  to service_role;


-- Only a definitive provider-side 4xx rejection may retire an order
-- reservation. Timeouts, 408, 409 and 429 remain unknown/retryable.
create or replace function public.fail_site_test_payment_upgrade_provider_rejected(
  p_upgrade_order_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order private.site_test_payment_upgrade_orders%rowtype;
begin
  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found then return false; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_order.owner_user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_order.project_id::text,0));

  update private.site_test_payment_upgrade_orders
     set status='failed',updated_at=statement_timestamp()
   where id=p_upgrade_order_id
     and status='reserved'
     and provider_order_id is null;
  return found;
end;
$function$;

revoke all on function public.fail_site_test_payment_upgrade_provider_rejected(uuid)
  from public,anon,authenticated;
grant execute on function public.fail_site_test_payment_upgrade_provider_rejected(uuid)
  to service_role;


-- A network timeout while creating the provider order is not proof of failure.
-- Mark the reservation unknown so it cannot be replaced until provider lookup.
create or replace function public.mark_site_test_payment_upgrade_provider_unknown(
  p_upgrade_order_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order private.site_test_payment_upgrade_orders%rowtype;
begin
  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found then return false; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_order.owner_user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_order.project_id::text,0));

  update private.site_test_payment_upgrade_orders
     set status='provider_unknown',updated_at=statement_timestamp()
   where id=p_upgrade_order_id
     and status='reserved'
     and provider_order_id is null;
  return found;
end;
$function$;

revoke all on function public.mark_site_test_payment_upgrade_provider_unknown(uuid)
  from public,anon,authenticated;
grant execute on function public.mark_site_test_payment_upgrade_provider_unknown(uuid)
  to service_role;


-- Separate evidence table is intentional: the existing evidence table has a
-- foreign key to the first-purchase ledger and must not be weakened or repurposed.
create table if not exists private.site_test_payment_upgrade_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique,
  upgrade_order_id uuid not null references private.site_test_payment_upgrade_orders(id) on delete restrict,
  provider_payment_id text not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  event_created_at timestamptz not null,
  verification_source text not null check (
    verification_source in ('webhook','checkout_api','reconciliation_api')
  ),
  delivery_count integer not null default 1 check (delivery_count >= 1),
  processing_status text not null default 'pending'
    check (processing_status in ('pending','processed','retryable_failure')),
  processed_at timestamptz,
  created_at timestamptz not null default statement_timestamp(),
  check ((processing_status='processed')=(processed_at is not null))
);

alter table private.site_test_payment_upgrade_webhook_events enable row level security;
revoke all on table private.site_test_payment_upgrade_webhook_events from public,anon,authenticated,service_role;

-- Resolve only an already-attached provider order for the upgrade webhook.
-- Unknown provider-order creation remains retryable; the webhook is not discarded.
create or replace function public.get_site_test_payment_upgrade_webhook_context(
  p_provider_order_id text
)
returns table(upgrade_order_id uuid, amount_minor bigint, currency text)
language sql
security definer
set search_path = ''
as $function$
  select o.id,o.amount_due_minor,'INR'::text
    from private.site_test_payment_upgrade_orders o
   where o.provider_order_id=p_provider_order_id
     and o.status in ('created','paid')
   limit 1
$function$;

revoke all on function public.get_site_test_payment_upgrade_webhook_context(text)
  from public,anon,authenticated;
grant execute on function public.get_site_test_payment_upgrade_webhook_context(text)
  to service_role;


create or replace function public.record_site_test_payment_upgrade_evidence(
  p_upgrade_order_id uuid,
  p_event_id text,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_minor bigint,
  p_currency text,
  p_event_created_at timestamptz,
  p_payload_sha256 text,
  p_verification_source text default 'checkout_api'
)
returns table(recorded boolean, duplicate_event boolean, upgrade_order_id uuid, duplicate_count integer)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order private.site_test_payment_upgrade_orders%rowtype;
  v_event private.site_test_payment_upgrade_webhook_events%rowtype;
  v_inserted integer := 0;
  v_duplicate boolean := false;
begin
  if p_upgrade_order_id is null
     or p_event_id is null or length(btrim(p_event_id)) not between 1 and 128
     or p_provider_order_id is null or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null or p_amount_minor <= 0
     or p_currency is distinct from 'INR'
     or p_event_created_at is null
     or p_payload_sha256 is null or p_payload_sha256 !~ '^[0-9a-f]{64}$'
     or p_verification_source not in ('webhook','checkout_api','reconciliation_api') then
    raise exception 'invalid_test_payment_upgrade_evidence' using errcode='22023';
  end if;

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found
     or v_order.provider_order_id is distinct from p_provider_order_id
     or v_order.amount_due_minor is distinct from p_amount_minor
     or v_order.status not in ('created','paid') then
    raise exception 'test_payment_upgrade_evidence_order_mismatch' using errcode='23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_order.owner_user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_order.project_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('razorpay-payment:'||p_provider_payment_id,0));

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id
   for update;
  if not found or v_order.provider_order_id is distinct from p_provider_order_id
     or v_order.amount_due_minor is distinct from p_amount_minor then
    raise exception 'test_payment_upgrade_evidence_order_mismatch' using errcode='23514';
  end if;

  if exists (
    select 1 from private.site_test_payment_upgrade_webhook_events e
     where e.provider_payment_id=p_provider_payment_id
       and e.upgrade_order_id<>v_order.id
  ) then
    raise exception 'test_payment_upgrade_payment_collision' using errcode='23514';
  end if;

  insert into private.site_test_payment_upgrade_webhook_events(
    provider_event_id,upgrade_order_id,provider_payment_id,payload_sha256,
    event_created_at,verification_source
  ) values (
    btrim(p_event_id),v_order.id,p_provider_payment_id,p_payload_sha256,
    p_event_created_at,p_verification_source
  ) on conflict(provider_event_id) do nothing;
  get diagnostics v_inserted=row_count;

  select e.* into v_event
    from private.site_test_payment_upgrade_webhook_events e
   where e.provider_event_id=btrim(p_event_id)
   for update;
  if not found or v_event.upgrade_order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.event_created_at is distinct from p_event_created_at
     or v_event.verification_source is distinct from p_verification_source
     or (p_verification_source='webhook' and v_event.payload_sha256 is distinct from p_payload_sha256) then
    raise exception 'test_payment_upgrade_event_collision' using errcode='23514';
  end if;

  if v_inserted=0 then
    update private.site_test_payment_upgrade_webhook_events
       set delivery_count=delivery_count+1
     where provider_event_id=btrim(p_event_id);
    v_duplicate:=true;
  end if;

  return query
  select true,v_duplicate,v_order.id,e.delivery_count
    from private.site_test_payment_upgrade_webhook_events e
   where e.provider_event_id=btrim(p_event_id);
end;
$function$;

revoke all on function public.record_site_test_payment_upgrade_evidence(uuid,text,text,text,bigint,text,timestamptz,text,text)
  from public,anon,authenticated;
grant execute on function public.record_site_test_payment_upgrade_evidence(uuid,text,text,text,bigint,text,timestamptz,text,text)
  to service_role;


create or replace function public.get_site_test_payment_upgrade_checkout_context(
  p_upgrade_order_id uuid
)
returns table(
  upgrade_order_id uuid,
  provider_order_id text,
  amount_minor bigint,
  currency text,
  order_status text,
  target_plan_id text,
  duration_days integer,
  quote_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  return query
  select o.id,o.provider_order_id,o.amount_due_minor,'INR'::text,o.status,
         o.target_plan_id,o.target_duration_days,o.quote_expires_at
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id
     and o.owner_user_id=v_owner
     and o.provider_order_id is not null
     and o.status in ('created','paid');
end;
$function$;

revoke all on function public.get_site_test_payment_upgrade_checkout_context(uuid)
  from public,anon;
grant execute on function public.get_site_test_payment_upgrade_checkout_context(uuid)
  to authenticated;


-- Finalize a captured upgrade without changing website content. The same
-- website/template package must remain published, but a customer may save or
-- republish a newer content version while checkout is open. Evidence was
-- recorded separately, so a failed finalizer can be retried without charging.
create or replace function public.fulfill_site_test_payment_upgrade_evidence(
  p_event_id text
)
returns table(
  applied boolean,
  upgrade_order_id uuid,
  project_id uuid,
  billing_period_start timestamptz,
  billing_period_end timestamptz,
  target_plan_id text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_event private.site_test_payment_upgrade_webhook_events%rowtype;
  v_order private.site_test_payment_upgrade_orders%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_version public.site_versions%rowtype;
  v_owner uuid;
  v_project uuid;
  v_now timestamptz := statement_timestamp();
  v_period_end timestamptz;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128 then
    raise exception 'invalid_test_payment_upgrade_event_id' using errcode='22023';
  end if;

  select o.owner_user_id,o.project_id
    into v_owner,v_project
    from private.site_test_payment_upgrade_webhook_events e
    join private.site_test_payment_upgrade_orders o on o.id=e.upgrade_order_id
   where e.provider_event_id=btrim(p_event_id);
  if not found then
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
     or v_billing.billing_period_end<=v_now then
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
     or v_version.package_id is distinct from v_order.package_id then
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

revoke all on function public.fulfill_site_test_payment_upgrade_evidence(text)
  from public,anon,authenticated;
grant execute on function public.fulfill_site_test_payment_upgrade_evidence(text)
  to service_role;

comment on function public.fulfill_site_test_payment_upgrade_evidence(text) is
  'Approval-gated Test Mode upgrade finalizer. Requires committed Razorpay capture evidence, exact unchanged source entitlement and same published template; grants full target duration from finalization time without republishing or changing website data. Idempotent on the same captured payment.';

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

-- APPROVAL-GATED COMPONENT — owner-scoped customer payment history for first launch.
-- Do not apply this component separately. Install only through the reviewed atomic install package after target-environment approval.
-- This function reads the one-time publishing ledger and the separate upgrade ledger.
-- Install it together with the proposal that creates private.site_test_payment_upgrade_orders.
-- It does not mutate orders, billing accounts, entitlements, or provider state.

create or replace function public.get_my_site_publishing_payment_history(
  p_project_id uuid default null,
  p_limit integer default 50
)
returns table (
  project_id uuid,
  order_id uuid,
  order_kind text,
  plan_id text,
  amount_minor integer,
  currency text,
  duration_days integer,
  order_status text,
  customer_payment_status text,
  receipt_reference text,
  provider_order_reference_masked text,
  provider_payment_reference_masked text,
  order_created_at timestamptz,
  provider_order_created_at timestamptz,
  paid_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;

  if p_project_id is not null and not exists (
    select 1
      from public.site_projects p
     where p.id = p_project_id
       and p.owner_user_id = v_owner
  ) then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  return query
  select history.project_id,history.order_id,history.order_kind,history.plan_id,history.amount_minor,
         history.currency,history.duration_days,history.order_status,
         history.customer_payment_status,history.receipt_reference,
         history.provider_order_reference_masked,history.provider_payment_reference_masked,
         history.order_created_at,history.provider_order_created_at,history.paid_at
    from (
      select
        o.project_id,
        o.id as order_id,
        'publishing'::text as order_kind,
        o.plan_id,
        o.amount_minor,
        o.currency,
        o.duration_days,
        o.status as order_status,
        case
          when o.status = 'paid' then 'paid'
          when o.status = 'failed' then 'failed'
          when o.status = 'provider_unknown' then 'checking_payment'
          when o.status = 'reserved' then 'preparing'
          when o.status = 'created' then 'awaiting_payment'
          else 'processing'
        end as customer_payment_status,
        left(o.receipt, 8) || '…' || right(o.receipt, 4) as receipt_reference,
        case when o.provider_order_id is null then null
          else left(o.provider_order_id, 7) || '…' || right(o.provider_order_id, 4)
        end as provider_order_reference_masked,
        case when o.provider_payment_id is null then null
          else left(o.provider_payment_id, 6) || '…' || right(o.provider_payment_id, 4)
        end as provider_payment_reference_masked,
        o.created_at as order_created_at,
        o.provider_order_created_at,
        o.paid_at
      from private.site_publishing_orders o
      join public.site_projects p
        on p.id = o.project_id
       and p.owner_user_id = v_owner
      where o.owner_user_id = v_owner
        and (p_project_id is null or o.project_id = p_project_id)

      union all

      select
        o.project_id,
        o.id as order_id,
        'publishing'::text as order_kind,
        o.plan_id,
        o.amount_minor,
        o.currency,
        o.duration_days,
        o.status as order_status,
        case
          when o.status = 'paid' and o.verification_status = 'verified' then 'paid'
          when o.status = 'paid' then 'checking_payment'
          when o.status = 'failed' then 'failed'
          when o.status = 'provider_unknown' then 'checking_payment'
          when o.status = 'reserved' then 'preparing'
          when o.status = 'created' then 'awaiting_payment'
          else 'processing'
        end as customer_payment_status,
        left(o.receipt, 8) || '…' || right(o.receipt, 4) as receipt_reference,
        case when o.provider_order_id is null then null
          else left(o.provider_order_id, 7) || '…' || right(o.provider_order_id, 4)
        end as provider_order_reference_masked,
        case when o.provider_payment_id is null then null
          else left(o.provider_payment_id, 6) || '…' || right(o.provider_payment_id, 4)
        end as provider_payment_reference_masked,
        o.created_at as order_created_at,
        o.provider_order_created_at,
        o.paid_at
      from private.site_test_payment_orders o
      join public.site_projects p
        on p.id = o.project_id
       and p.owner_user_id = v_owner
      where o.owner_user_id = v_owner
        and (p_project_id is null or o.project_id = p_project_id)
        and not exists (select 1 from private.site_publishing_orders legacy
          where legacy.owner_user_id = v_owner and legacy.project_id = o.project_id
            and (legacy.id = o.id or (o.provider_order_id is not null and legacy.provider_order_id = o.provider_order_id)))

      union all

      select
        o.project_id,
        o.id as order_id,
        'upgrade'::text as order_kind,
        o.target_plan_id as plan_id,
        o.amount_due_minor::integer as amount_minor,
        'INR'::text as currency,
        o.target_duration_days as duration_days,
        o.status as order_status,
        case
          when o.status = 'paid' then 'paid'
          when o.status = 'failed' then 'failed'
          when o.status = 'provider_unknown' then 'checking_payment'
          when o.status = 'reserved' then 'preparing'
          when o.status = 'created' then 'awaiting_payment'
          else 'processing'
        end as customer_payment_status,
        left(o.receipt, 8) || '…' || right(o.receipt, 4) as receipt_reference,
        case when o.provider_order_id is null then null
          else left(o.provider_order_id, 7) || '…' || right(o.provider_order_id, 4)
        end as provider_order_reference_masked,
        case when o.provider_payment_id is null then null
          else left(o.provider_payment_id, 6) || '…' || right(o.provider_payment_id, 4)
        end as provider_payment_reference_masked,
        o.created_at as order_created_at,
        null::timestamptz as provider_order_created_at,
        o.paid_at
      from private.site_test_payment_upgrade_orders o
      join public.site_projects p
        on p.id = o.project_id
       and p.owner_user_id = v_owner
      where o.owner_user_id = v_owner
        and (p_project_id is null or o.project_id = p_project_id)
    ) history
   order by history.order_created_at desc,history.receipt_reference desc
   limit v_limit;
end;
$function$;

revoke all on function public.get_my_site_publishing_payment_history(uuid, integer)
  from public, anon;
grant execute on function public.get_my_site_publishing_payment_history(uuid, integer)
  to authenticated;

comment on function public.get_my_site_publishing_payment_history(uuid, integer) is
  'Authenticated owner-scoped read of one-time publishing orders. Includes publishing and upgrade orders, reports the actual amount charged for an upgrade, returns masked provider references, and exposes no secrets or raw payment payloads; does not create an invoice or change payment state.';

commit;


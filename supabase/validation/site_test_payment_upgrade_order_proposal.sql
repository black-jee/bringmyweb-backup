-- PROPOSAL ONLY: immutable Test Mode upgrade-order reservation.
-- This file is not a migration and must not be applied to Testing001 or Production.
-- It reserves a quote snapshot only; it does not contact Razorpay, charge, publish,
-- or mutate the current entitlement. Provider-order reconciliation and finalization
-- are separate follow-up stages.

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
    check (status in ('reserved','provider_unknown','created','paid','failed','abandoned')),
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
  'Proposal-only Test Mode upgrade reservation ledger. Immutable pricing/source/template snapshot; no entitlement is granted until separately verified finalization.';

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
  if not coalesce(private.is_active_account_for_write(),false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;
  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton=true and settings.enabled=true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));

  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
      v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
      v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
    return;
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
  'Proposal-only reservation. Requotes server-side under project lock and snapshots source payment, target price, credit and published template. Does not call Razorpay or grant an entitlement.';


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
     and o.status in ('reserved','provider_unknown','created');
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
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}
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


-- Finalize a captured upgrade without republishing the site. The publication
-- remains the same immutable website/template; only its billing entitlement is
-- upgraded. Evidence was recorded in a separate committed transaction, so a
-- failed finalizer can be retried without charging again.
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
    update private.site_test_payment_upgrade_webhook_events
       set processing_status='processed',
           processed_at=coalesce(processed_at,v_order.paid_at)
     where provider_event_id=btrim(p_event_id);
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

  if not exists (
    select 1 from private.site_test_payment_lane_settings s
     where s.singleton=true and s.enabled=true
  ) or not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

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
  if not found or v_publication.version_id is distinct from v_order.published_version_id then
    raise exception 'test_payment_upgrade_published_site_changed' using errcode='55000';
  end if;

  select version.* into v_version
    from public.site_versions version
   where version.id=v_order.published_version_id
     and version.project_id=v_order.project_id
     and version.owner_user_id=v_order.owner_user_id;
  if not found
     or v_version.package_id is distinct from v_order.package_id
     or v_version.package_version is distinct from v_order.package_version
     or v_version.schema_version is distinct from v_order.schema_version then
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

  update public.site_billing_accounts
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
   where project_id=v_order.project_id
     and owner_user_id=v_order.owner_user_id;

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
  'Proposal-only Test Mode upgrade finalizer. Requires committed Razorpay capture evidence, exact unchanged source entitlement and same published template; grants full target duration from finalization time without republishing or changing website data. Idempotent on the same captured payment.';

     or p_receipt is null or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_test_payment_upgrade_reconciliation' using errcode='22023';
  end if;

  select o.* into v_order from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found then raise exception 'test_payment_upgrade_order_not_found' using errcode='P0002'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_order.owner_user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_order.project_id::text,0));

  select o.* into v_order from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id for update;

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
  unique(upgrade_order_id,provider_payment_id),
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


-- Finalize a captured upgrade without republishing the site. The publication
-- remains the same immutable website/template; only its billing entitlement is
-- upgraded. Evidence was recorded in a separate committed transaction, so a
-- failed finalizer can be retried without charging again.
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

  if not exists (
    select 1 from private.site_test_payment_lane_settings s
     where s.singleton=true and s.enabled=true
  ) or not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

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
  if not found or v_publication.version_id is distinct from v_order.published_version_id then
    raise exception 'test_payment_upgrade_published_site_changed' using errcode='55000';
  end if;

  select version.* into v_version
    from public.site_versions version
   where version.id=v_order.published_version_id
     and version.project_id=v_order.project_id
     and version.owner_user_id=v_order.owner_user_id;
  if not found
     or v_version.package_id is distinct from v_order.package_id
     or v_version.package_version is distinct from v_order.package_version
     or v_version.schema_version is distinct from v_order.schema_version then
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

  update public.site_billing_accounts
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
   where project_id=v_order.project_id
     and owner_user_id=v_order.owner_user_id;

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
  'Proposal-only Test Mode upgrade finalizer. Requires committed Razorpay capture evidence, exact unchanged source entitlement and same published template; grants full target duration from finalization time without republishing or changing website data. Idempotent on the same captured payment.';

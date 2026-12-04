-- PROPOSAL ONLY — private payment-evidence ledger and service-role RPCs.
-- This module depends on the reviewed one-time order ledger and Production
-- billing-constraint parity. Do not install independently or before the full
-- package has passed disposable PostgreSQL 17 replay and concurrency tests.

begin;

create table private.site_publishing_payment_evidence (
  provider_event_id text primary key,
  order_id uuid not null
    references private.site_publishing_orders(id) on delete restrict,
  provider_order_id text not null,
  provider_payment_id text not null,
  amount_minor integer not null,
  currency text not null,
  event_created_at timestamptz not null,
  payload_sha256 text not null,
  verification_source text not null,
  delivery_count integer not null default 1,
  processing_status text not null default 'received',
  received_at timestamptz not null default statement_timestamp(),
  processed_at timestamptz,
  constraint site_publishing_payment_evidence_event_id_check
    check (char_length(provider_event_id) between 1 and 128 and provider_event_id ~ '^[[:print:]]+$'),
  constraint site_publishing_payment_evidence_order_id_check
    check (provider_order_id ~ '^order_[A-Za-z0-9_-]{1,120}$'),
  constraint site_publishing_payment_evidence_payment_id_check
    check (provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'),
  constraint site_publishing_payment_evidence_amount_check
    check (amount_minor > 0),
  constraint site_publishing_payment_evidence_currency_check
    check (currency = 'INR'),
  constraint site_publishing_payment_evidence_hash_check
    check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  constraint site_publishing_payment_evidence_source_check
    check (verification_source in ('webhook', 'checkout_api', 'reconciliation_api')),
  constraint site_publishing_payment_evidence_delivery_count_check
    check (delivery_count > 0),
  constraint site_publishing_payment_evidence_status_check
    check (processing_status in ('received', 'processed')),
  constraint site_publishing_payment_evidence_processed_at_check
    check (
      (processing_status = 'processed' and processed_at is not null)
      or (processing_status = 'received' and processed_at is null)
    )
);

-- Private schema isolation is not a substitute for RLS; keep this evidence
-- table protected even if a future API exposure or grant is introduced.
alter table private.site_publishing_payment_evidence enable row level security;

create index site_publishing_payment_evidence_order_idx
  on private.site_publishing_payment_evidence(order_id, received_at desc);
create index site_publishing_payment_evidence_payment_idx
  on private.site_publishing_payment_evidence(provider_payment_id);

revoke all on table private.site_publishing_payment_evidence
  from public, anon, authenticated, service_role;

-- Replace the finalizer with the same owner -> project -> order lock hierarchy
-- used by account deletion and Test Mode publication. Captured provider
-- evidence is persisted by the separate RPC below even when this gate rejects
-- entitlement fulfillment.
create or replace function public.complete_site_publishing_order(
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_minor integer,
  p_currency text
) returns table(
  applied boolean,
  project_id uuid,
  billing_period_end timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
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
   where o.provider_order_id = p_provider_order_id;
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

revoke all on function public.complete_site_publishing_order(text,text,integer,text)
  from public, anon, authenticated;
grant execute on function public.complete_site_publishing_order(text,text,integer,text)
  to service_role;

create or replace function public.record_site_publishing_payment_evidence(
  p_event_id text,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_minor integer,
  p_currency text,
  p_event_created_at timestamptz,
  p_payload_sha256 text,
  p_verification_source text default 'webhook'
) returns table(
  recorded boolean,
  duplicate_event boolean,
  order_id uuid,
  delivery_count integer
)
language plpgsql
security definer
set search_path = ''
as $function$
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
   where o.provider_order_id = p_provider_order_id;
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
    amount_minor, currency, event_created_at, payload_sha256, verification_source
  ) values (
    btrim(p_event_id), v_order.id, p_provider_order_id, p_provider_payment_id,
    p_amount_minor, p_currency, p_event_created_at, p_payload_sha256, p_verification_source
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

revoke all on function public.record_site_publishing_payment_evidence(
  text,text,text,integer,text,timestamptz,text,text
) from public, anon, authenticated;
grant execute on function public.record_site_publishing_payment_evidence(
  text,text,text,integer,text,timestamptz,text,text
) to service_role;

create or replace function public.fulfill_site_publishing_payment_evidence(
  p_event_id text
) returns table(
  applied boolean,
  order_id uuid,
  project_id uuid,
  billing_period_end timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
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
   where e.provider_event_id = btrim(p_event_id);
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
   for update of o;
  if not found
     or v_order.owner_user_id is distinct from v_owner_id
     or v_order.project_id is distinct from v_project_id then
    raise exception 'publishing_payment_order_mismatch' using errcode = '23514';
  end if;

  select e.* into v_event
    from private.site_publishing_payment_evidence e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found or v_event.order_id is distinct from v_order.id then
    raise exception 'site_publishing_payment_evidence_invalid' using errcode = '23514';
  end if;

  select result.applied, result.project_id, result.billing_period_end
    into v_applied, v_result_project_id, v_period_end
    from public.complete_site_publishing_order(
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

revoke all on function public.fulfill_site_publishing_payment_evidence(text)
  from public, anon, authenticated;
grant execute on function public.fulfill_site_publishing_payment_evidence(text)
  to service_role;

comment on table private.site_publishing_payment_evidence is
  'Durable provider capture evidence for one-time Site Studio publishing orders. Evidence is independent of account entitlement fulfillment and retained with its historical order.';

comment on function public.record_site_publishing_payment_evidence(
  text,text,text,integer,text,timestamptz,text,text
) is
  'Service-role only. Persists independently verified Razorpay order payment evidence without requiring an active account; does not grant billing entitlement.';

comment on function public.fulfill_site_publishing_payment_evidence(text) is
  'Service-role only. Attempts entitlement fulfillment from previously persisted evidence; the canonical finalizer blocks deleted, suspended or deletion-pending accounts.';

commit;

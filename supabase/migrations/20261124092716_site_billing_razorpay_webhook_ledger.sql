create table private.razorpay_webhook_events (
  provider_event_id text primary key,
  event_type text not null,
  razorpay_subscription_id text,
  razorpay_payment_id text,
  event_created_at timestamptz not null,
  payload_sha256 text not null,
  signature_verified_at timestamptz not null default now(),
  processing_status text not null default 'received',
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint razorpay_webhook_event_id_check
    check (char_length(provider_event_id) between 1 and 128 and provider_event_id ~ '^[[:print:]]+$'),
  constraint razorpay_webhook_event_type_check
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
      'payment.captured'
    )),
  constraint razorpay_webhook_payload_hash_check
    check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  constraint razorpay_webhook_processing_status_check
    check (processing_status in ('received', 'processed', 'ignored', 'failed')),
  constraint razorpay_webhook_processed_at_check
    check ((processing_status = 'processed' and processed_at is not null)
      or (processing_status <> 'processed' and processed_at is null))
);

alter table private.razorpay_webhook_events enable row level security;

revoke all on table private.razorpay_webhook_events
  from public, anon, authenticated, service_role;

comment on table private.razorpay_webhook_events is
  'Private, minimal Razorpay webhook idempotency ledger. Raw webhook bodies and payment details are not stored.';

comment on column private.razorpay_webhook_events.payload_sha256 is
  'SHA-256 digest of the exact raw request bytes whose Razorpay HMAC signature was verified.';

create index razorpay_webhook_events_subscription_order_idx
  on private.razorpay_webhook_events(razorpay_subscription_id, event_created_at)
  where razorpay_subscription_id is not null;

create index razorpay_webhook_events_pending_idx
  on private.razorpay_webhook_events(created_at)
  where processing_status = 'received';

create or replace function public.record_razorpay_webhook_event(
  p_event_id text,
  p_event_type text,
  p_subscription_id text,
  p_payment_id text,
  p_event_created_at timestamptz,
  p_payload_sha256 text
)
returns table (
  inserted boolean,
  duplicate boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
  v_existing_event_type text;
  v_existing_payload_sha256 text;
begin
  if p_event_id is null
     or char_length(btrim(p_event_id)) not between 1 and 128
     or p_event_id !~ '^[[:print:]]+$'
     or p_event_type is null
     or p_event_type not in (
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
       'payment.captured'
     )
     or p_event_created_at is null
     or p_payload_sha256 is null
     or p_payload_sha256 !~ '^[0-9a-f]{64}$'
     or (p_subscription_id is not null and char_length(p_subscription_id) > 128)
     or (p_payment_id is not null and char_length(p_payment_id) > 128) then
    raise exception 'invalid_razorpay_webhook_event'
      using errcode = '22023';
  end if;

  insert into private.razorpay_webhook_events (
    provider_event_id,
    event_type,
    razorpay_subscription_id,
    razorpay_payment_id,
    event_created_at,
    payload_sha256
  )
  values (
    btrim(p_event_id),
    p_event_type,
    nullif(btrim(p_subscription_id), ''),
    nullif(btrim(p_payment_id), ''),
    p_event_created_at,
    p_payload_sha256
  )
  on conflict (provider_event_id) do nothing;

  get diagnostics v_rows = row_count;
  if v_rows = 1 then
    return query select true, false;
    return;
  end if;

  select e.event_type, e.payload_sha256
    into v_existing_event_type, v_existing_payload_sha256
  from private.razorpay_webhook_events e
  where e.provider_event_id = btrim(p_event_id);

  if not found then
    raise exception 'razorpay_webhook_event_conflict_unresolved'
      using errcode = '40001';
  end if;

  if v_existing_event_type is distinct from p_event_type
     or v_existing_payload_sha256 is distinct from p_payload_sha256 then
    raise exception 'razorpay_webhook_event_id_collision'
      using errcode = '23514';
  end if;

  return query select false, true;
end;
$$;

revoke all on function public.record_razorpay_webhook_event(text, text, text, text, timestamptz, text)
  from public, anon, authenticated;
grant execute on function public.record_razorpay_webhook_event(text, text, text, text, timestamptz, text)
  to service_role;

comment on function public.record_razorpay_webhook_event(text, text, text, text, timestamptz, text) is
  'Service-role-only idempotent insert for a Razorpay webhook after the Edge Function verifies the raw-body HMAC signature. Stores no raw payload.';

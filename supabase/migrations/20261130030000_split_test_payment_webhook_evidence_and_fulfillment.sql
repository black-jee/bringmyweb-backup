begin;

-- A captured Razorpay payment can belong to only one webhook order record.
-- This also closes the race between two different event IDs claiming one payment.
alter table private.site_test_payment_webhook_events
  add column if not exists verification_source text not null default 'webhook'
  check (verification_source in ('webhook', 'checkout_api', 'reconciliation_api'));

-- Serialize claims for one provider payment across all event sources, then
-- reject cross-order reuse while allowing webhook + checkout/reconciliation
-- evidence for the same order/payment pair.


-- Split the trusted webhook path into durable evidence ingestion and a
-- separately retryable fulfillment operation. Evidence ingestion deliberately
-- does not reject a deletion-pending account; the owner/project locks serialize
-- it with deletion preparation and every supported payment writer.

create or replace function public.record_site_test_payment_webhook_evidence(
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
  duplicate_count integer
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order private.site_test_payment_orders%rowtype;
  v_event private.site_test_payment_webhook_events%rowtype;
  v_project_id uuid;
  v_owner_id uuid;
  v_inserted integer := 0;
  v_duplicate boolean := false;
  v_duplicate_count integer;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null or p_amount_minor <= 0
     or p_currency is distinct from 'INR'
     or p_event_created_at is null
     or p_payload_sha256 is null
     or p_payload_sha256 !~ '^[0-9a-f]{64}
    raise exception 'invalid_test_payment_webhook_evidence' using errcode = '22023';
  end if;

  select o.project_id, o.owner_user_id
    into v_project_id, v_owner_id
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id;
  if not found then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  -- Match account-deletion and checkout lock order. Unlike fulfillment, this
  -- phase does not require an active account or absence of a deletion job.
  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );
  perform pg_advisory_xact_lock(
    hashtextextended('razorpay-payment:' || p_provider_payment_id, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found
     or v_order.project_id is distinct from v_project_id
     or v_order.owner_user_id is distinct from v_owner_id
     or v_order.amount_minor is distinct from p_amount_minor
     or v_order.currency is distinct from p_currency then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  if v_order.status = 'paid'
     and v_order.provider_payment_id is distinct from p_provider_payment_id then
    raise exception 'test_payment_webhook_payment_id_collision' using errcode = '23514';
  end if;

  if exists (
    select 1
      from private.site_test_payment_webhook_events existing
     where existing.provider_payment_id = p_provider_payment_id
       and existing.order_id <> v_order.id
  ) then
    raise exception 'test_payment_webhook_payment_order_collision' using errcode = '23514';
  end if;

  insert into private.site_test_payment_webhook_events (
    provider_event_id, order_id, provider_payment_id, payload_sha256, event_created_at, verification_source
  ) values (
    btrim(p_event_id), v_order.id, p_provider_payment_id, p_payload_sha256, p_event_created_at, p_verification_source
  ) on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.payload_sha256 is distinct from p_payload_sha256
     or v_event.event_created_at is distinct from p_event_created_at
     or v_event.verification_source is distinct from p_verification_source then
    raise exception 'test_payment_webhook_event_id_collision' using errcode = '23514';
  end if;

  if v_inserted = 0 then
    update private.site_test_payment_webhook_events
       set delivery_count = delivery_count + 1
     where provider_event_id = btrim(p_event_id);
    update private.site_test_payment_orders
       set duplicate_event_count = duplicate_event_count + 1,
           updated_at = statement_timestamp()
     where id = v_order.id;
    v_duplicate := true;
  end if;

  select o.duplicate_event_count into v_duplicate_count
    from private.site_test_payment_orders o
   where o.id = v_order.id;

  return query select true, v_duplicate, v_order.id, v_duplicate_count;
end;
$function$;

revoke all on function public.record_site_test_payment_webhook_evidence(
  text, text, text, integer, text, timestamptz, text, text
) from public, anon, authenticated;
grant execute on function public.record_site_test_payment_webhook_evidence(
  text, text, text, integer, text, timestamptz, text, text
) to service_role;

comment on function public.record_site_test_payment_webhook_evidence(
  text, text, text, integer, text, timestamptz, text, text
) is
  'Service-role only. Persists independently verified Razorpay payment evidence from webhook, checkout API, or reconciliation under owner/project/payment locks without requiring an active account; does not grant entitlements or publish a site.';

create or replace function public.fulfill_site_test_payment_webhook_evidence(
  p_event_id text
) returns table(
  applied boolean,
  order_id uuid,
  project_id uuid,
  slug text,
  published_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_event private.site_test_payment_webhook_events%rowtype;
  v_order private.site_test_payment_orders%rowtype;
  v_project_id uuid;
  v_owner_id uuid;
  v_applied boolean;
  v_order_id uuid;
  v_result_project_id uuid;
  v_slug text;
  v_published_at timestamptz;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128 then
    raise exception 'invalid_test_payment_webhook_event_id' using errcode = '22023';
  end if;

  select o.project_id, o.owner_user_id
    into v_project_id, v_owner_id
    from private.site_test_payment_webhook_events e
    join private.site_test_payment_orders o on o.id = e.order_id
   where e.provider_event_id = btrim(p_event_id);
  if not found then
    raise exception 'test_payment_webhook_evidence_not_found' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
    join private.site_test_payment_webhook_events e on e.order_id = o.id
   where e.provider_event_id = btrim(p_event_id)
   for update of o;
  if not found
     or v_order.project_id is distinct from v_project_id
     or v_order.owner_user_id is distinct from v_owner_id then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.processing_status not in ('received', 'processed', 'failed') then
    raise exception 'test_payment_webhook_evidence_invalid' using errcode = '23514';
  end if;

  select result.applied, result.order_id, result.project_id, result.slug, result.published_at
    into v_applied, v_order_id, v_result_project_id, v_slug, v_published_at
    from public.complete_site_test_payment_order(
      v_order.provider_order_id,
      v_event.provider_payment_id,
      v_order.amount_minor,
      v_order.currency
    ) result;

  update private.site_test_payment_orders
     set webhook_status = 'processed',
         webhook_received_at = coalesce(webhook_received_at, statement_timestamp()),
         webhook_processed_at = coalesce(webhook_processed_at, statement_timestamp()),
         updated_at = statement_timestamp()
   where id = v_order.id;

  update private.site_test_payment_webhook_events
     set processing_status = 'processed',
         processed_at = coalesce(processed_at, statement_timestamp())
   where provider_event_id = btrim(p_event_id);

  return query select v_applied, v_order_id, v_result_project_id, v_slug, v_published_at;
end;
$function$;

revoke all on function public.fulfill_site_test_payment_webhook_evidence(text)
  from public, anon, authenticated;
grant execute on function public.fulfill_site_test_payment_webhook_evidence(text)
  to service_role;

comment on function public.fulfill_site_test_payment_webhook_evidence(text) is
  'Service-role only. Attempts publication entitlement fulfillment from previously persisted provider evidence; active-account, deletion, release and payment checks remain in the canonical payment finalizer. Evidence remains committed if fulfillment is withheld or fails.';

commit;

     or p_verification_source not in ('webhook', 'checkout_api', 'reconciliation_api') then
    raise exception 'invalid_test_payment_webhook_evidence' using errcode = '22023';
  end if;

  select o.project_id, o.owner_user_id
    into v_project_id, v_owner_id
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id;
  if not found then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  -- Match account-deletion and checkout lock order. Unlike fulfillment, this
  -- phase does not require an active account or absence of a deletion job.
  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id = p_provider_order_id
   for update;
  if not found
     or v_order.project_id is distinct from v_project_id
     or v_order.owner_user_id is distinct from v_owner_id
     or v_order.amount_minor is distinct from p_amount_minor
     or v_order.currency is distinct from p_currency then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  if v_order.status = 'paid'
     and v_order.provider_payment_id is distinct from p_provider_payment_id then
    raise exception 'test_payment_webhook_payment_id_collision' using errcode = '23514';
  end if;

  if exists (
    select 1
      from private.site_test_payment_webhook_events existing
     where existing.provider_payment_id = p_provider_payment_id
       and existing.order_id <> v_order.id
  ) then
    raise exception 'test_payment_webhook_payment_order_collision' using errcode = '23514';
  end if;

  insert into private.site_test_payment_webhook_events (
    provider_event_id, order_id, provider_payment_id, payload_sha256, event_created_at
  ) values (
    btrim(p_event_id), v_order.id, p_provider_payment_id, p_payload_sha256, p_event_created_at
  ) on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.payload_sha256 is distinct from p_payload_sha256
     or v_event.event_created_at is distinct from p_event_created_at then
    raise exception 'test_payment_webhook_event_id_collision' using errcode = '23514';
  end if;

  if v_inserted = 0 then
    update private.site_test_payment_webhook_events
       set delivery_count = delivery_count + 1
     where provider_event_id = btrim(p_event_id);
    update private.site_test_payment_orders
       set duplicate_event_count = duplicate_event_count + 1,
           updated_at = statement_timestamp()
     where id = v_order.id;
    v_duplicate := true;
  end if;

  select o.duplicate_event_count into v_duplicate_count
    from private.site_test_payment_orders o
   where o.id = v_order.id;

  return query select true, v_duplicate, v_order.id, v_duplicate_count;
end;
$function$;

revoke all on function public.record_site_test_payment_webhook_evidence(
  text, text, text, integer, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.record_site_test_payment_webhook_evidence(
  text, text, text, integer, text, timestamptz, text
) to service_role;

comment on function public.record_site_test_payment_webhook_evidence(
  text, text, text, integer, text, timestamptz, text
) is
  'Service-role only. Persists signature-verified Razorpay order.paid evidence under owner/project locks without requiring an active account; does not grant entitlements or publish a site.';

create or replace function public.fulfill_site_test_payment_webhook_evidence(
  p_event_id text
) returns table(
  applied boolean,
  order_id uuid,
  project_id uuid,
  slug text,
  published_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_event private.site_test_payment_webhook_events%rowtype;
  v_order private.site_test_payment_orders%rowtype;
  v_project_id uuid;
  v_owner_id uuid;
  v_applied boolean;
  v_order_id uuid;
  v_result_project_id uuid;
  v_slug text;
  v_published_at timestamptz;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128 then
    raise exception 'invalid_test_payment_webhook_event_id' using errcode = '22023';
  end if;

  select o.project_id, o.owner_user_id
    into v_project_id, v_owner_id
    from private.site_test_payment_webhook_events e
    join private.site_test_payment_orders o on o.id = e.order_id
   where e.provider_event_id = btrim(p_event_id);
  if not found then
    raise exception 'test_payment_webhook_evidence_not_found' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
    join private.site_test_payment_webhook_events e on e.order_id = o.id
   where e.provider_event_id = btrim(p_event_id)
   for update of o;
  if not found
     or v_order.project_id is distinct from v_project_id
     or v_order.owner_user_id is distinct from v_owner_id then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.processing_status not in ('received', 'processed', 'failed') then
    raise exception 'test_payment_webhook_evidence_invalid' using errcode = '23514';
  end if;

  select result.applied, result.order_id, result.project_id, result.slug, result.published_at
    into v_applied, v_order_id, v_result_project_id, v_slug, v_published_at
    from public.complete_site_test_payment_order(
      v_order.provider_order_id,
      v_event.provider_payment_id,
      v_order.amount_minor,
      v_order.currency
    ) result;

  update private.site_test_payment_orders
     set webhook_status = 'processed',
         webhook_received_at = coalesce(webhook_received_at, statement_timestamp()),
         webhook_processed_at = coalesce(webhook_processed_at, statement_timestamp()),
         updated_at = statement_timestamp()
   where id = v_order.id;

  update private.site_test_payment_webhook_events
     set processing_status = 'processed',
         processed_at = coalesce(processed_at, statement_timestamp())
   where provider_event_id = btrim(p_event_id);

  return query select v_applied, v_order_id, v_result_project_id, v_slug, v_published_at;
end;
$function$;

revoke all on function public.fulfill_site_test_payment_webhook_evidence(text)
  from public, anon, authenticated;
grant execute on function public.fulfill_site_test_payment_webhook_evidence(text)
  to service_role;

comment on function public.fulfill_site_test_payment_webhook_evidence(text) is
  'Service-role only. Attempts publication entitlement fulfillment from previously persisted provider evidence; active-account, deletion, release and payment checks remain in the canonical payment finalizer. Evidence remains committed if fulfillment is withheld or fails.';

commit;

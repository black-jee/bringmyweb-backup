begin;

-- Provider API payment snapshots can gain mutable settlement/refund metadata
-- after capture. The Edge Functions hash only the canonical immutable capture
-- identity, but older evidence rows may contain a hash of the entire snapshot.
-- For checkout/reconciliation retries, retain the first digest and accept a
-- repeat only when every immutable payment/order/amount/currency/time/source
-- field still matches. Signed webhook deliveries remain hash-strict.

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
     or p_payload_sha256 !~ '^[0-9a-f]{64}$'
     or p_verification_source is null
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

  -- Use the same owner -> project lock order as deletion and checkout writers.
  -- The final payment lock serializes provider-payment identity across owners.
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

  if exists (
    select 1
      from private.site_test_payment_webhook_events existing
     where existing.provider_payment_id = p_provider_payment_id
       and existing.order_id <> v_order.id
  ) then
    raise exception 'test_payment_webhook_payment_order_collision' using errcode = '23514';
  end if;

  if v_order.status = 'paid'
     and v_order.provider_payment_id is distinct from p_provider_payment_id then
    raise exception 'test_payment_webhook_payment_id_collision' using errcode = '23514';
  end if;

  insert into private.site_test_payment_webhook_events (
    provider_event_id,
    order_id,
    provider_payment_id,
    payload_sha256,
    event_created_at,
    verification_source
  ) values (
    btrim(p_event_id),
    v_order.id,
    p_provider_payment_id,
    p_payload_sha256,
    p_event_created_at,
    p_verification_source
  ) on conflict (provider_event_id) do nothing;
  get diagnostics v_inserted = row_count;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found
     or v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or (p_verification_source = 'webhook' and v_event.payload_sha256 is distinct from p_payload_sha256)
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
  text,text,text,integer,text,timestamptz,text,text
) from public, anon, authenticated;
grant execute on function public.record_site_test_payment_webhook_evidence(
  text,text,text,integer,text,timestamptz,text,text
) to service_role;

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
     or p_payload_sha256 is null
     or p_payload_sha256 !~ '^[0-9a-f]{64}$'
     or p_verification_source is null
     or p_verification_source not in ('webhook', 'checkout_api', 'reconciliation_api') then
    raise exception 'invalid_site_publishing_payment_evidence' using errcode = '22023';
  end if;

  select o.project_id, o.owner_user_id
    into v_lock_project_id, v_lock_owner_id
    from private.site_publishing_orders o
   where o.provider_order_id = p_provider_order_id;
  if not found then
    raise exception 'publishing_payment_order_mismatch' using errcode = '23514';
  end if;

  -- This path deliberately does not check Auth presence, account suspension or
  -- deletion jobs: verified capture evidence must survive account deletion.
  perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_lock_project_id::text, 0)
  );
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
     or (p_verification_source = 'webhook' and v_event.payload_sha256 is distinct from p_payload_sha256)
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

do $verify$
declare
  v_test text := pg_get_functiondef('public.record_site_test_payment_webhook_evidence(text,text,text,integer,text,timestamptz,text,text)'::regprocedure);
  v_publish text := pg_get_functiondef('public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)'::regprocedure);
begin
  if position('p_verification_source = ''webhook'' and v_event.payload_sha256 is distinct from p_payload_sha256' in v_test)=0
     or position('p_verification_source = ''webhook'' and v_event.payload_sha256 is distinct from p_payload_sha256' in v_publish)=0
     or position('v_event.event_created_at is distinct from p_event_created_at' in v_test)=0
     or position('v_event.event_created_at is distinct from p_event_created_at' in v_publish)=0
     or position('v_event.provider_payment_id is distinct from p_provider_payment_id' in v_test)=0
     or position('v_event.provider_payment_id is distinct from p_provider_payment_id' in v_publish)=0
     or not has_function_privilege('service_role','public.record_site_test_payment_webhook_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
     or not has_function_privilege('service_role','public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.record_site_test_payment_webhook_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
     or has_function_privilege('anon','public.record_site_test_payment_webhook_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
     or has_function_privilege('anon','public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE') then
    raise exception 'payment_evidence_retry_contract_or_acl_invalid';
  end if;
end;
$verify$;

commit;

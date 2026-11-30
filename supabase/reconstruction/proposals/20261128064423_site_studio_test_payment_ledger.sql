-- PROPOSAL ONLY — isolated Razorpay Test Mode ledger for Site Studio.
-- Do not apply to Testing001 or Production until reviewed and validated.
-- This ledger NEVER writes site_billing_accounts, site_publications, site_projects,
-- or any public entitlement. Test payments are evidence for QA only.
--
-- Enablement requires BOTH the server env DIMW_TEST_PAYMENT_LANE_ENABLED=true
-- and this singleton row's enabled=true with one explicit disposable fixture.
-- Keep enabled=false until the authorized adult account holder has configured
-- Razorpay Test credentials and webhook secret in Testing001.

create table private.site_test_payment_lane_settings (
  singleton boolean primary key default true check (singleton is true),
  enabled boolean not null default false,
  fixture_project_id uuid references public.site_projects(id) on delete restrict,
  fixture_owner_user_id uuid references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  constraint site_test_payment_fixture_pair_check check (
    (fixture_project_id is null and fixture_owner_user_id is null)
    or (fixture_project_id is not null and fixture_owner_user_id is not null)
  )
);
insert into private.site_test_payment_lane_settings(singleton, enabled)
values (true, false)
on conflict (singleton) do nothing;
alter table private.site_test_payment_lane_settings enable row level security;
revoke all on table private.site_test_payment_lane_settings from public, anon, authenticated, service_role;

-- Defense in depth: while the disposable test fixture is allowlisted, even a
-- mistaken publish RPC call cannot create a public publication row.
create or replace function private.block_test_fixture_publication()
returns trigger language plpgsql security definer set search_path = ''
as $trigger$
begin
  if new.is_published is true and exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton=true and settings.enabled=true
       and settings.fixture_project_id=new.project_id
  ) then
    raise exception 'test_payment_fixture_publication_blocked' using errcode='55000';
  end if;
  return new;
end;
$trigger$;
revoke all on function private.block_test_fixture_publication() from public,anon,authenticated,service_role;
drop trigger if exists site_test_payment_fixture_publication_guard on public.site_publications;
create trigger site_test_payment_fixture_publication_guard
before insert or update on public.site_publications
for each row execute function private.block_test_fixture_publication();

create table private.site_test_payment_orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.site_projects(id) on delete restrict,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  client_request_id uuid not null,
  plan_id text not null check (plan_id in ('publish_1_month','publish_3_months','publish_6_months')),
  amount_minor integer not null check (amount_minor in (30000,70000,120000)),
  currency text not null default 'INR' check (currency = 'INR'),
  duration_days integer not null check (duration_days in (30,90,180)),
  receipt text not null unique,
  provider_order_id text unique,
  provider_payment_id text unique,
  status text not null default 'pending'
    check (status in ('pending','requesting','provider_unknown','created','paid','failed')),
  verification_status text not null default 'not_started'
    check (verification_status in ('not_started','pending','verified','failed')),
  webhook_status text not null default 'not_received'
    check (webhook_status in ('not_received','received','processed','failed')),
  duplicate_event_count integer not null default 0 check (duplicate_event_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  provider_order_created_at timestamptz,
  checkout_verified_at timestamptz,
  webhook_received_at timestamptz,
  webhook_processed_at timestamptz,
  paid_at timestamptz,
  unique(owner_user_id, project_id, client_request_id),
  constraint site_test_payment_plan_amount_check check (
    (plan_id='publish_1_month' and amount_minor=30000 and duration_days=30)
    or (plan_id='publish_3_months' and amount_minor=70000 and duration_days=90)
    or (plan_id='publish_6_months' and amount_minor=120000 and duration_days=180)
  ),
  constraint site_test_payment_provider_refs_check check (
    (status in ('pending','requesting','provider_unknown','failed') and paid_at is null)
    or (status in ('created','paid') and provider_order_id is not null)
  ),
  constraint site_test_payment_paid_evidence_check check (
    (status='paid' and provider_payment_id is not null and paid_at is not null
      and verification_status='verified')
    or (status<>'paid' and paid_at is null)
  )
);
create unique index site_test_payment_one_open_intent_uidx
  on private.site_test_payment_orders(owner_user_id,project_id)
  where status in ('pending','requesting','provider_unknown','created');
create index site_test_payment_orders_owner_idx
  on private.site_test_payment_orders(owner_user_id,project_id,created_at desc);
alter table private.site_test_payment_orders enable row level security;
revoke all on table private.site_test_payment_orders from public,anon,authenticated,service_role;
comment on table private.site_test_payment_orders is
  'QA-only Razorpay Test Mode ledger. Never grants paid entitlement or public publishing.';

create table private.site_test_payment_webhook_events (
  provider_event_id text primary key,
  order_id uuid not null references private.site_test_payment_orders(id) on delete restrict,
  provider_payment_id text not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  event_created_at timestamptz not null,
  delivery_count integer not null default 1 check (delivery_count > 0),
  processing_status text not null default 'received'
    check (processing_status in ('received','processed','failed')),
  duplicate_of_event_id text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
alter table private.site_test_payment_webhook_events enable row level security;
revoke all on table private.site_test_payment_webhook_events from public,anon,authenticated,service_role;

create or replace function public.create_site_test_payment_order(
  p_project_id uuid, p_plan_id text, p_client_request_id uuid
) returns table(
  order_id uuid, receipt text, amount_minor integer, currency text,
  duration_days integer, order_status text, provider_order_id text
)
language plpgsql security definer set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_days integer;
  v_row private.site_test_payment_orders%rowtype;
  v_settings private.site_test_payment_lane_settings%rowtype;
begin
  if v_owner is null then raise exception 'site_authentication_required' using errcode='28000'; end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_request_required' using errcode='22023';
  end if;
  select * into v_settings from private.site_test_payment_lane_settings where singleton=true;
  if not coalesce(v_settings.enabled,false)
     or v_settings.fixture_project_id is distinct from p_project_id
     or v_settings.fixture_owner_user_id is distinct from v_owner then
    raise exception 'test_payment_fixture_not_enabled' using errcode='42501';
  end if;
  if p_plan_id='publish_1_month' then v_amount:=30000; v_days:=30;
  elsif p_plan_id='publish_3_months' then v_amount:=70000; v_days:=90;
  elsif p_plan_id='publish_6_months' then v_amount:=120000; v_days:=180;
  else raise exception 'unsupported_publishing_plan' using errcode='22023'; end if;

  perform 1 from public.site_projects p
   where p.id=p_project_id and p.owner_user_id=v_owner and p.status='draft'
   for update;
  if not found then raise exception 'test_payment_fixture_must_be_unpublished_draft' using errcode='42501'; end if;
  if exists(select 1 from public.site_publications p where p.project_id=p_project_id and p.is_published=true)
     or exists(select 1 from public.site_billing_accounts b where b.project_id=p_project_id) then
    raise exception 'test_payment_fixture_has_billing_or_publication_history' using errcode='55000';
  end if;

  select o.* into v_row from private.site_test_payment_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id for update;
  if found then
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;
  if exists(select 1 from private.site_test_payment_orders o
    where o.owner_user_id=v_owner and o.project_id=p_project_id
      and o.status in ('pending','requesting','provider_unknown','created')) then
    raise exception 'test_payment_order_already_in_progress' using errcode='55000';
  end if;

  insert into private.site_test_payment_orders(
    project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,p_plan_id,v_amount,'INR',v_days,
    'test_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_row;
  return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
    v_row.duration_days,v_row.status,v_row.provider_order_id;
end;
$$;
revoke all on function public.create_site_test_payment_order(uuid,text,uuid) from public,anon;
grant execute on function public.create_site_test_payment_order(uuid,text,uuid) to authenticated;

create or replace function public.claim_site_test_payment_provider_request(p_order_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update private.site_test_payment_orders
     set status='requesting',updated_at=now()
   where id=p_order_id and status='pending';
  return found;
end;
$$;
revoke all on function public.claim_site_test_payment_provider_request(uuid) from public,anon,authenticated;
grant execute on function public.claim_site_test_payment_provider_request(uuid) to service_role;

create or replace function public.attach_site_test_payment_provider_order(p_order_id uuid,p_provider_order_id text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if p_provider_order_id is null or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' then
    raise exception 'invalid_test_provider_order_id' using errcode='22023';
  end if;
  update private.site_test_payment_orders
     set provider_order_id=p_provider_order_id,status='created',
         verification_status='pending',
         provider_order_created_at=coalesce(provider_order_created_at,now()),updated_at=now()
   where id=p_order_id
     and status in ('requesting','provider_unknown')
     and (provider_order_id is null or provider_order_id=p_provider_order_id);
  if found then return true; end if;
  return exists(select 1 from private.site_test_payment_orders
    where id=p_order_id and status='created' and provider_order_id=p_provider_order_id);
end;
$$;
revoke all on function public.attach_site_test_payment_provider_order(uuid,text) from public,anon,authenticated;
grant execute on function public.attach_site_test_payment_provider_order(uuid,text) to service_role;

create or replace function public.mark_site_test_payment_order_provider_unknown(p_order_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update private.site_test_payment_orders set status='provider_unknown',updated_at=now()
   where id=p_order_id and status='requesting';
  return found;
end;
$$;
revoke all on function public.mark_site_test_payment_order_provider_unknown(uuid) from public,anon,authenticated;
grant execute on function public.mark_site_test_payment_order_provider_unknown(uuid) to service_role;

create or replace function public.fail_site_test_payment_order(p_order_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update private.site_test_payment_orders set status='failed',verification_status='failed',updated_at=now()
   where id=p_order_id and status in ('pending','requesting');
  return found;
end;
$$;
revoke all on function public.fail_site_test_payment_order(uuid) from public,anon,authenticated;
grant execute on function public.fail_site_test_payment_order(uuid) to service_role;

create or replace function public.get_site_test_payment_checkout_context(p_order_id uuid)
returns table(provider_order_id text,amount_minor integer,currency text,order_status text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode='42501'; end if;
  return query select o.provider_order_id,o.amount_minor,o.currency,o.status
    from private.site_test_payment_orders o
   where o.id=p_order_id and o.owner_user_id=auth.uid()
     and o.status in ('created','paid') and o.provider_order_id is not null;
end;
$$;
revoke all on function public.get_site_test_payment_checkout_context(uuid) from public,anon;
grant execute on function public.get_site_test_payment_checkout_context(uuid) to authenticated;


create or replace function public.get_site_test_payment_order_reconciliation_context(p_order_id uuid)
returns table(receipt text,provider_order_id text,amount_minor integer,currency text,order_status text)
language plpgsql stable security definer set search_path = ''
as $reconcile$
begin
  return query select o.receipt,o.provider_order_id,o.amount_minor,o.currency,o.status
    from private.site_test_payment_orders o
   where o.id=p_order_id and o.status in ('requesting','provider_unknown','created')
   limit 1;
end;
$reconcile$;
revoke all on function public.get_site_test_payment_order_reconciliation_context(uuid)
  from public,anon,authenticated;
grant execute on function public.get_site_test_payment_order_reconciliation_context(uuid)
  to service_role;

create or replace function public.complete_site_test_payment_order(
  p_provider_order_id text,p_provider_payment_id text,p_amount_minor integer,p_currency text
) returns table(applied boolean,order_id uuid)
language plpgsql security definer set search_path = ''
as $$
declare v_order private.site_test_payment_orders%rowtype;
begin
  select * into v_order from private.site_test_payment_orders
   where provider_order_id=p_provider_order_id for update;
  if not found then raise exception 'test_payment_order_not_found' using errcode='P0002'; end if;
  if p_provider_payment_id is null or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is distinct from v_order.amount_minor
     or p_currency is distinct from v_order.currency then
    raise exception 'test_payment_amount_or_reference_collision' using errcode='23514';
  end if;
  if v_order.status='paid' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id then
      raise exception 'test_payment_payment_id_collision' using errcode='23514';
    end if;
    return query select false,v_order.id; return;
  end if;
  if v_order.status<>'created' then raise exception 'test_payment_order_not_created' using errcode='55000'; end if;
  update private.site_test_payment_orders
     set status='paid',provider_payment_id=p_provider_payment_id,
         verification_status='verified',checkout_verified_at=coalesce(checkout_verified_at,now()),
         paid_at=coalesce(paid_at,now()),updated_at=now()
   where id=v_order.id;
  -- Deliberately no write to site_billing_accounts or any publication table.
  return query select true,v_order.id;
end;
$$;
revoke all on function public.complete_site_test_payment_order(text,text,integer,text)
  from public,anon,authenticated;
grant execute on function public.complete_site_test_payment_order(text,text,integer,text)
  to service_role;

create or replace function public.complete_site_test_payment_from_webhook(
  p_event_id text,p_provider_order_id text,p_provider_payment_id text,
  p_amount_minor integer,p_currency text,p_event_created_at timestamptz,p_payload_sha256 text
) returns table(applied boolean,duplicate_event boolean,order_id uuid,duplicate_count integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_order private.site_test_payment_orders%rowtype;
  v_event private.site_test_payment_webhook_events%rowtype;
  v_inserted integer:=0;
  v_duplicate boolean:=false;
  v_applied boolean:=false;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128
     or p_provider_order_id is null or p_provider_payment_id is null
     or p_amount_minor is null or p_currency is distinct from 'INR'
     or p_event_created_at is null or p_payload_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_test_payment_webhook' using errcode='22023';
  end if;
  select * into v_order from private.site_test_payment_orders
   where provider_order_id=p_provider_order_id for update;
  if not found or v_order.amount_minor<>p_amount_minor then
    raise exception 'test_payment_webhook_order_mismatch' using errcode='23514';
  end if;

  insert into private.site_test_payment_webhook_events(
    provider_event_id,order_id,provider_payment_id,payload_sha256,event_created_at
  ) values (btrim(p_event_id),v_order.id,p_provider_payment_id,p_payload_sha256,p_event_created_at)
  on conflict(provider_event_id) do nothing;
  get diagnostics v_inserted=row_count;
  select * into v_event from private.site_test_payment_webhook_events
   where provider_event_id=btrim(p_event_id) for update;
  if v_event.order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.payload_sha256 is distinct from p_payload_sha256 then
    raise exception 'test_payment_webhook_event_id_collision' using errcode='23514';
  end if;

  if v_inserted=0 then
    update private.site_test_payment_webhook_events
       set delivery_count=delivery_count+1
     where provider_event_id=btrim(p_event_id);
    update private.site_test_payment_orders
       set duplicate_event_count=duplicate_event_count+1,updated_at=now()
     where id=v_order.id;
    v_duplicate:=true;
  end if;

  if v_order.status='paid' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id then
      raise exception 'test_payment_duplicate_payment_collision' using errcode='23514';
    end if;
  else
    if v_order.status<>'created' then raise exception 'test_payment_order_not_created' using errcode='55000'; end if;
    update private.site_test_payment_orders
       set status='paid',provider_payment_id=p_provider_payment_id,
           verification_status='verified',webhook_status='processed',
           webhook_received_at=coalesce(webhook_received_at,now()),
           webhook_processed_at=coalesce(webhook_processed_at,now()),
           paid_at=coalesce(paid_at,now()),updated_at=now()
     where id=v_order.id;
    v_applied:=true;
  end if;
  -- Record webhook timing even when the browser callback finalized the payment first.
  update private.site_test_payment_orders
     set webhook_status='processed',
         webhook_received_at=coalesce(webhook_received_at,now()),
         webhook_processed_at=coalesce(webhook_processed_at,now()),
         updated_at=now()
   where id=v_order.id;
  update private.site_test_payment_webhook_events
     set processing_status='processed',processed_at=coalesce(processed_at,now())
   where provider_event_id=btrim(p_event_id);
  select duplicate_event_count into v_order.duplicate_event_count
    from private.site_test_payment_orders where id=v_order.id;
  return query select v_applied,v_duplicate,v_order.id,v_order.duplicate_event_count;
end;
$$;
revoke all on function public.complete_site_test_payment_from_webhook(text,text,text,integer,text,timestamptz,text)
  from public,anon,authenticated;
grant execute on function public.complete_site_test_payment_from_webhook(text,text,text,integer,text,timestamptz,text)
  to service_role;

create or replace function public.get_my_site_test_payment_transactions(p_project_id uuid)
returns table(
  transaction_id uuid,plan_id text,amount_minor integer,currency text,
  order_id text,payment_id text,order_status text,verification_status text,
  webhook_status text,created_at timestamptz,provider_order_created_at timestamptz,
  checkout_verified_at timestamptz,webhook_received_at timestamptz,
  webhook_processed_at timestamptz,paid_at timestamptz,duplicate_event_count integer
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode='42501'; end if;
  if not exists(select 1 from public.site_projects p
    where p.id=p_project_id and p.owner_user_id=auth.uid()) then
    raise exception 'site_operation_not_authorized' using errcode='42501';
  end if;
  return query
  select o.id,o.plan_id,o.amount_minor,o.currency,o.provider_order_id,o.provider_payment_id,
    o.status,o.verification_status,o.webhook_status,o.created_at,o.provider_order_created_at,
    o.checkout_verified_at,o.webhook_received_at,o.webhook_processed_at,o.paid_at,o.duplicate_event_count
  from private.site_test_payment_orders o
  where o.project_id=p_project_id and o.owner_user_id=auth.uid()
  order by o.created_at desc limit 50;
end;
$$;
revoke all on function public.get_my_site_test_payment_transactions(uuid) from public,anon;
grant execute on function public.get_my_site_test_payment_transactions(uuid) to authenticated;

comment on function public.complete_site_test_payment_order(text,text,integer,text) is
  'Records verified Razorpay Test Mode capture in QA-only ledger. Does not grant any publishing entitlement.';
comment on function public.complete_site_test_payment_from_webhook(text,text,text,integer,text,timestamptz,text) is
  'Idempotently records signed Test Mode order.paid events in the isolated QA ledger; never grants publishing access.';

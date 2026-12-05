-- Disposable PostgreSQL 17 fixture: no application data or credentials.
-- Run in a fresh database with psql -X -v ON_ERROR_STOP=1 -f this_file.
create schema auth;
create schema private;
do $roles$
begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
end;
$roles$;
create table auth.users(id uuid primary key,banned_until timestamptz,raw_app_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table private.account_deletion_jobs(user_id uuid primary key);
create function private.is_active_account_for_write() returns boolean language sql as $$ select auth.uid() is not null $$;
create table public.site_projects(id uuid primary key,owner_user_id uuid not null);
create table private.site_publishing_orders(
 id uuid primary key default gen_random_uuid(),project_id uuid,owner_user_id uuid,plan_id text not null,
 amount_minor integer not null,currency text not null default 'INR',duration_days integer not null,receipt text unique not null,
 provider_order_id text unique,provider_payment_id text unique,status text not null default 'pending',
 created_at timestamptz not null default now(),provider_order_created_at timestamptz,paid_at timestamptz,
 client_request_id uuid,provider_request_started_at timestamptz
);
create table private.site_publishing_payment_evidence(
 provider_event_id text primary key,order_id uuid not null references private.site_publishing_orders(id),
 provider_order_id text not null,provider_payment_id text not null,amount_minor integer not null,currency text not null,
 event_created_at timestamptz not null,payload_sha256 text not null,verification_source text not null,
 delivery_count integer not null default 1,processing_status text not null default 'received',
 received_at timestamptz not null default statement_timestamp(),processed_at timestamptz
);
create table public.site_billing_accounts(
 project_id uuid primary key,owner_user_id uuid not null,billing_status text not null,
 amount_minor integer not null,currency text not null,pricing_version text not null,billing_plan_id text,
 razorpay_order_id text,razorpay_payment_id text,razorpay_subscription_id text,trial_ends_at timestamptz,
 billing_period_start timestamptz,billing_period_end timestamptz,grace_ends_at timestamptz,
 cancel_at_period_end boolean not null default false,cancellation_requested_at timestamptz,cancelled_at timestamptz,
 last_payment_at timestamptz,updated_at timestamptz default now()
);
\ir production-payment-mode-boundary.sql
\ir production-payment-legacy-mode-guards.sql
\ir production-payment-live-rpcs.sql
begin;
do $fixture$
declare
 owner_id constant uuid := '11111111-1111-4111-8111-111111111111';
 test_project constant uuid := '22222222-2222-4222-8222-222222222222';
 live_project constant uuid := '33333333-3333-4333-8333-333333333333';
 test_order uuid;
 live_order uuid;
 test_event text := 'evt_test_fixture';
 live_event text := 'evt_live_fixture';
 expiry timestamptz;
 replay_expiry timestamptz;
 event_at timestamptz := now();
begin
 if exists (
   select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname like '%site_live_publishing%'
   and (has_function_privilege('anon',p.oid,'execute')
     or has_function_privilege('authenticated',p.oid,'execute')
     or has_function_privilege('service_role',p.oid,'execute'))
 ) then raise exception 'live RPC API grant unexpectedly open'; end if;
 insert into auth.users(id) values(owner_id);
 insert into public.site_projects values(test_project,owner_id),(live_project,owner_id);
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 select order_id into strict test_order from public.create_site_publishing_order(test_project,'publish_1_month','44444444-4444-4444-8444-444444444444');
 select order_id into strict live_order from public.create_site_live_publishing_order(live_project,'publish_3_months','55555555-5555-4555-8555-555555555555');
 if (select payment_mode from private.site_publishing_orders where id=test_order) is distinct from 'test'
 or (select payment_mode from private.site_publishing_orders where id=live_order) is distinct from 'live' then
   raise exception 'order mode not persisted';
 end if;
 if public.claim_site_publishing_provider_request(live_order) is distinct from false
 or public.claim_site_live_publishing_provider_request(test_order) is distinct from false then
   raise exception 'cross-mode provider claim accepted';
 end if;
 if public.claim_site_publishing_provider_request(test_order) is distinct from true
 or public.claim_site_live_publishing_provider_request(live_order) is distinct from true then
   raise exception 'correct-mode provider claim rejected';
 end if;
 perform public.attach_site_publishing_provider_order(test_order,'order_test_fixture');
 perform public.attach_site_live_publishing_provider_order(live_order,'order_live_fixture');
 if exists(select 1 from public.get_site_publishing_order_checkout_context(live_order))
 or exists(select 1 from public.get_site_live_publishing_order_checkout_context(test_order)) then
   raise exception 'cross-mode checkout context leaked';
 end if;
 begin
   perform public.record_site_publishing_payment_evidence(live_event,'order_live_fixture','pay_live_fixture',70000,'INR',event_at,repeat('a',64),'webhook');
   raise exception 'legacy ingestion accepted live order';
 exception when check_violation then null;
 end;
 begin
   perform public.record_site_live_publishing_payment_evidence(test_event,'order_test_fixture','pay_test_fixture',30000,'INR',event_at,repeat('b',64),'webhook');
   raise exception 'live ingestion accepted test order';
 exception when check_violation then null;
 end;
 perform public.record_site_publishing_payment_evidence(test_event,'order_test_fixture','pay_test_fixture',30000,'INR',event_at,repeat('b',64),'webhook');
 perform public.record_site_live_publishing_payment_evidence(live_event,'order_live_fixture','pay_live_fixture',70000,'INR',event_at,repeat('a',64),'webhook');
 begin
   perform public.fulfill_site_publishing_payment_evidence(live_event);
   raise exception 'legacy fulfillment accepted live evidence';
 exception when no_data_found then null;
 end;
 begin
   perform public.fulfill_site_live_publishing_payment_evidence(test_event);
   raise exception 'live fulfillment accepted test evidence';
 exception when no_data_found then null;
 end;
 select billing_period_end into strict expiry from public.fulfill_site_live_publishing_payment_evidence(live_event);
 select billing_period_end into strict replay_expiry from public.fulfill_site_live_publishing_payment_evidence(live_event);
 if expiry is null or expiry is distinct from replay_expiry then raise exception 'duplicate fulfillment extended entitlement'; end if;
 if (select payment_mode from private.site_publishing_payment_evidence where provider_event_id=live_event) is distinct from 'live' then raise exception 'live evidence provenance lost'; end if;
 if exists(select 1 from public.site_billing_accounts where project_id=test_project) then raise exception 'test order fulfilled unexpectedly'; end if;
end;
$fixture$;
rollback;

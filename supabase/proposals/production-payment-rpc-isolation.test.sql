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
create table public.site_projects(id uuid primary key,owner_user_id uuid not null,status text not null default 'published');
create table public.site_versions(id uuid primary key,project_id uuid not null references public.site_projects(id),owner_user_id uuid not null,package_id text not null,package_version text not null,schema_version integer not null);
create table public.site_publications(project_id uuid primary key,owner_user_id uuid not null,is_published boolean not null,version_id uuid not null references public.site_versions(id));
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
 razorpay_order_id text,razorpay_payment_id text,razorpay_subscription_id text,razorpay_plan_id text,razorpay_subscription_status text,trial_ends_at timestamptz,
 billing_period_start timestamptz,billing_period_end timestamptz,grace_ends_at timestamptz,
 cancel_at_period_end boolean not null default false,cancellation_requested_at timestamptz,cancelled_at timestamptz,
 last_payment_at timestamptz,updated_at timestamptz default now()
);
\ir production-payment-mode-boundary.sql
\ir production-payment-legacy-mode-guards.sql
\ir production-payment-live-rpcs.sql
\ir production-payment-live-upgrades.sql
create table private.site_asset_release_settings(singleton boolean primary key,public_enforcement_enabled boolean not null default false,private_asset_delivery_enabled boolean not null default false);
insert into private.site_asset_release_settings(singleton) values(true);
\ir production-payment-live-history-refund-review.sql
\ir production-payment-live-upgrade-claim.sql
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
 insert into public.site_projects(id,owner_user_id) values(test_project,owner_id),(live_project,owner_id);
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
commit;

-- Separate statements ensure the quote timestamp follows first-purchase fulfillment.
begin;
do $upgrade$
declare
 owner_id constant uuid := '11111111-1111-4111-8111-111111111111';
 test_project constant uuid := '22222222-2222-4222-8222-222222222222';
 live_project constant uuid := '33333333-3333-4333-8333-333333333333';
 fixture_version_id constant uuid := '66666666-6666-4666-8666-666666666666';
 request_id constant uuid := '77777777-7777-4777-8777-777777777777';
 quote record;
 reservation record;
 result record;
 replay record;
begin
 if exists (
   select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname like '%site_live_payment_upgrade%'
   and (has_function_privilege('anon',p.oid,'execute')
     or has_function_privilege('authenticated',p.oid,'execute')
     or has_function_privilege('service_role',p.oid,'execute'))
 ) then raise exception 'live upgrade API grant unexpectedly open'; end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 insert into public.site_versions values(fixture_version_id,live_project,owner_id,'fixture_template','1.0.0',1);
 insert into public.site_publications values(live_project,owner_id,true,fixture_version_id);
 select * into strict quote from public.get_site_live_payment_upgrade_quote(live_project,'publish_6_months');
 if quote.amount_due_minor <> 120000-quote.unused_credit_minor
 or quote.unused_credit_minor<=0 or quote.unused_credit_minor>70000 then raise exception 'invalid proration'; end if;
 begin
   perform public.reserve_site_live_payment_upgrade_order(live_project,'publish_6_months',request_id);
   raise exception 'disabled release gate accepted upgrade';
 exception when insufficient_privilege then null;
 end;
 -- Disposable test database only: activate this switch inside rollback.
 update private.site_live_upgrade_release_settings set enabled=true;
 select * into strict reservation from public.reserve_site_live_payment_upgrade_order(live_project,'publish_6_months',request_id);
 if reservation.amount_minor is distinct from quote.amount_due_minor then raise exception 'reservation quote mismatch'; end if;
 if public.claim_site_live_payment_upgrade_provider_request(reservation.upgrade_order_id) is distinct from false then
   raise exception 'closed checkout gate permitted provider request';
 end if;
 update private.site_live_checkout_release_settings set enabled=true;
 if public.claim_site_live_payment_upgrade_provider_request(reservation.upgrade_order_id) is distinct from false then
   raise exception 'closed asset release gates permitted provider request';
 end if;
 update private.site_asset_release_settings set public_enforcement_enabled=true,private_asset_delivery_enabled=true;
 begin
   perform public.record_site_live_payment_upgrade_provider_order(reservation.upgrade_order_id,'order_live_upgrade_fixture',reservation.amount_minor,'INR');
   raise exception 'unclaimed order attached';
 exception when sqlstate '55000' then null;
 end;
 insert into private.account_deletion_jobs values(owner_id);
 if public.claim_site_live_payment_upgrade_provider_request(reservation.upgrade_order_id) is distinct from false then
   raise exception 'deletion-pending account claimed provider request';
 end if;
 delete from private.account_deletion_jobs where user_id=owner_id;
 if public.claim_site_live_payment_upgrade_provider_request(reservation.upgrade_order_id) is distinct from true then
   raise exception 'valid claim denied';
 end if;
 if public.claim_site_live_payment_upgrade_provider_request(reservation.upgrade_order_id) is distinct from false then
   raise exception 'duplicate provider claim accepted';
 end if;
 perform public.record_site_live_payment_upgrade_provider_order(reservation.upgrade_order_id,'order_live_upgrade_fixture',reservation.amount_minor,'INR');
 perform public.record_site_live_payment_upgrade_evidence(reservation.upgrade_order_id,'evt_live_upgrade_fixture','order_live_upgrade_fixture','pay_live_upgrade_fixture',reservation.amount_minor,'INR',statement_timestamp(),repeat('c',64),'webhook');
 update private.site_live_upgrade_release_settings set enabled=false;
 insert into private.account_deletion_jobs values(owner_id);
 begin
   perform public.fulfill_site_live_payment_upgrade_evidence('evt_live_upgrade_fixture');
   raise exception 'deletion-pending account received upgrade';
 exception when insufficient_privilege then null;
 end;
 delete from private.account_deletion_jobs where user_id=owner_id;
 select * into strict result from public.fulfill_site_live_payment_upgrade_evidence('evt_live_upgrade_fixture');
 select * into strict replay from public.fulfill_site_live_payment_upgrade_evidence('evt_live_upgrade_fixture');
 if result.applied is distinct from true or replay.applied is distinct from false
 or result.billing_period_end is distinct from replay.billing_period_end then raise exception 'upgrade replay incorrect'; end if;
 if (select billing_plan_id from public.site_billing_accounts where project_id=live_project) is distinct from 'publish_6_months'
 or (select version_id from public.site_publications where project_id=live_project) is distinct from fixture_version_id then raise exception 'upgrade changed wrong entitlement or publication'; end if;
 -- Both ledgers must show the exact actual charge, not the full upgrade list price.
 if (select count(*) from public.get_my_site_live_payment_history(live_project,50))<>2
 or not exists(select 1 from public.get_my_site_live_payment_history(live_project,50) h where h.order_kind='upgrade' and h.amount_minor=reservation.amount_minor and h.customer_payment_status='paid') then
   raise exception 'combined live billing history is incorrect';
 end if;
end;
$upgrade$;
do $refund$
declare
 owner_id constant uuid:='11111111-1111-4111-8111-111111111111';
 stranger_id constant uuid:='88888888-8888-4888-8888-888888888888';
 live_project constant uuid:='33333333-3333-4333-8333-333333333333';
 live_order uuid;
 test_order uuid;
 upgrade_order uuid;
 review_id uuid;
 repeated_id uuid;
begin
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 select id into strict live_order from private.site_publishing_orders where payment_mode='live';
 select id into strict test_order from private.site_publishing_orders where payment_mode='test';
 select id into strict upgrade_order from private.site_live_payment_upgrade_orders;
 if exists(select 1 from public.get_my_site_live_payment_history(null,100) h where h.order_id=test_order) then
   raise exception 'test order leaked to live history';
 end if;
 select public.request_my_site_live_refund_review(live_order,'publishing','Fixture: investigate this charge') into review_id;
 select public.request_my_site_live_refund_review(live_order,'publishing','Fixture: duplicate request') into repeated_id;
 if review_id is null or review_id is distinct from repeated_id then raise exception 'refund review is not idempotent'; end if;
 perform public.request_my_site_live_refund_review(upgrade_order,'upgrade','Fixture: review upgrade charge');
 if (select count(*) from public.get_my_site_live_refund_reviews(array[live_order,upgrade_order]))<>2 then
   raise exception 'refund review history incorrect';
 end if;
 begin
   perform public.request_my_site_live_refund_review(test_order,'publishing','Fixture: reject test charge');
   raise exception 'test order accepted by live review';
 exception when insufficient_privilege then null;
 end;
 perform set_config('request.jwt.claim.sub',stranger_id::text,true);
 if exists(select 1 from public.get_my_site_live_payment_history(null,100))
 or exists(select 1 from public.get_my_site_live_refund_reviews(array[live_order,upgrade_order])) then
   raise exception 'cross-owner data exposed';
 end if;
 begin
   perform public.request_my_site_live_refund_review(live_order,'publishing','Fixture: unauthorized request');
   raise exception 'cross-owner refund review accepted';
 exception when insufficient_privilege then null;
 end;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('get_my_site_live_payment_history','request_my_site_live_refund_review','get_my_site_live_refund_reviews')
 and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute') or has_function_privilege('service_role',p.oid,'execute'))) then
   raise exception 'live billing API unexpectedly open';
 end if;
end;
$refund$;
rollback;
-- A test purchase with genuine processed test evidence is not live credit.
select * from public.fulfill_site_publishing_payment_evidence('evt_test_fixture');
do $crossmode$
begin
 perform set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
 begin
   perform public.get_site_live_payment_upgrade_quote('22222222-2222-4222-8222-222222222222','publish_6_months');
   raise exception 'test purchase accepted for live upgrade';
 exception when sqlstate '55000' then
   if sqlerrm <> 'live_payment_upgrade_source_payment_evidence_missing' then raise; end if;
 end;
end;
$crossmode$;

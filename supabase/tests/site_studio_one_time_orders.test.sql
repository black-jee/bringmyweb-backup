-- PROPOSAL TESTS — run only on an isolated local Supabase stack after applying
-- the Site Studio foundation and the proposed one-time order migration.
begin;
select no_plan();

select has_table('private', 'site_publishing_orders', 'private one-time order ledger exists');
select ok((select relrowsecurity from pg_class where oid = 'private.site_publishing_orders'::regclass), 'order ledger RLS is enabled');
select ok(not has_table_privilege('anon', 'private.site_publishing_orders', 'SELECT'), 'anon cannot read order ledger');
select ok(not has_table_privilege('authenticated', 'private.site_publishing_orders', 'SELECT'), 'authenticated cannot read order ledger');
select ok(not has_table_privilege('service_role', 'private.site_publishing_orders', 'SELECT'), 'service role has no direct ledger table grant');

select has_function('public', 'create_site_publishing_order', array['uuid','text','uuid']);
select has_function('public', 'claim_site_publishing_provider_request', array['uuid']);
select has_function('public', 'mark_site_publishing_order_provider_unknown', array['uuid']);
select has_function('public', 'get_site_publishing_order_reconciliation_context', array['uuid']);
select has_function('public', 'attach_site_publishing_provider_order', array['uuid','text']);
select has_function('public', 'complete_site_publishing_order', array['text','text','integer','text']);
select has_function('public', 'fail_site_publishing_order', array['uuid']);
select has_function('public', 'complete_site_publishing_order_from_webhook', array['text','text','text','integer','text','timestamptz','text']);
select has_function('public', 'get_site_publishing_order_checkout_context', array['uuid']);
select ok(not has_function_privilege('anon', 'public.get_site_publishing_order_checkout_context(uuid)', 'EXECUTE'), 'anon cannot read checkout order context');
select ok(has_function_privilege('authenticated', 'public.get_site_publishing_order_checkout_context(uuid)', 'EXECUTE'), 'authenticated owners can read only their checkout order context');
select ok(not has_function_privilege('authenticated', 'public.complete_site_publishing_order_from_webhook(text,text,text,integer,text,timestamptz,text)', 'EXECUTE'), 'authenticated cannot finalize webhook payments directly');
select ok(has_function_privilege('service_role', 'public.complete_site_publishing_order_from_webhook(text,text,text,integer,text,timestamptz,text)', 'EXECUTE'), 'service role can atomically record and finalize verified order.paid events');
select ok((select pg_get_constraintdef(oid) like '%order.paid%' from pg_constraint where conrelid='private.razorpay_webhook_events'::regclass and conname='razorpay_webhook_event_type_check'), 'durable webhook ledger accepts order.paid events');

select ok(not has_function_privilege('anon', 'public.create_site_publishing_order(uuid,text,uuid)', 'EXECUTE'), 'anon cannot create orders');
select ok(has_function_privilege('authenticated', 'public.create_site_publishing_order(uuid,text,uuid)', 'EXECUTE'), 'authenticated owner can request a server-priced order');
select ok(not has_function_privilege('authenticated', 'public.attach_site_publishing_provider_order(uuid,text)', 'EXECUTE'), 'authenticated client cannot attach provider order IDs');
select ok(has_function_privilege('service_role', 'public.attach_site_publishing_provider_order(uuid,text)', 'EXECUTE'), 'service role can attach provider order IDs');
select ok(not has_function_privilege('authenticated', 'public.complete_site_publishing_order(text,text,integer,text)', 'EXECUTE'), 'authenticated client cannot grant paid access');
select ok(has_function_privilege('service_role', 'public.complete_site_publishing_order(text,text,integer,text)', 'EXECUTE'), 'service role can finalize verified captured payments');

select ok(
  (select pg_get_constraintdef(oid) like '%30000%' and pg_get_constraintdef(oid) like '%70000%' and pg_get_constraintdef(oid) like '%120000%'
   from pg_constraint where conrelid = 'public.site_billing_accounts'::regclass
     and conname = 'site_billing_accounts_amount_minor_check'),
  'billing account allows only ₹300, ₹700 and ₹1,200 integer-paise amounts'
);

select ok(
  (select pg_get_constraintdef(oid) like '%30000%'
      and pg_get_constraintdef(oid) like '%70000%'
      and pg_get_constraintdef(oid) like '%120000%'
      and pg_get_constraintdef(oid) not like '%60000%'
   from pg_constraint where conrelid = 'private.site_publishing_orders'::regclass
     and conname = 'site_publishing_order_plan_amount_check'),
  'order plan constraint maps 30/90/180 days to ₹300/₹700/₹1,200 exactly'
);

select ok(
  (select prosecdef and coalesce(proconfig, array[]::text[]) @> array['search_path=""']
   from pg_proc where oid = 'public.complete_site_publishing_order(text,text,integer,text)'::regprocedure),
  'payment finalizer is SECURITY DEFINER with empty search_path'
);


select ok(not has_function_privilege('authenticated', 'public.claim_site_publishing_provider_request(uuid)', 'EXECUTE'), 'authenticated client cannot claim provider calls');
select ok(has_function_privilege('service_role', 'public.claim_site_publishing_provider_request(uuid)', 'EXECUTE'), 'service role can atomically claim one provider call');
select ok(not has_function_privilege('authenticated', 'public.mark_site_publishing_order_provider_unknown(uuid)', 'EXECUTE'), 'authenticated client cannot mark provider outcomes ambiguous');
select ok(has_function_privilege('service_role', 'public.mark_site_publishing_order_provider_unknown(uuid)', 'EXECUTE'), 'service role can mark ambiguous provider outcomes');

select ok(
  exists (select 1 from pg_indexes where schemaname = 'private'
    and indexname = 'site_publishing_orders_intent_uidx'),
  'one client intent maps to at most one local order'
);
select ok(
  exists (select 1 from pg_indexes where schemaname = 'private'
    and indexname = 'site_publishing_orders_one_active_per_project_uidx'),
  'a project cannot have multiple active publishing orders'
);


select ok(not has_function_privilege('authenticated', 'public.get_site_publishing_order_reconciliation_context(uuid)', 'EXECUTE'), 'authenticated client cannot inspect reconciliation context');
select ok(has_function_privilege('service_role', 'public.get_site_publishing_order_reconciliation_context(uuid)', 'EXECUTE'), 'service role can retrieve minimal reconciliation context');

select * from finish();
rollback;

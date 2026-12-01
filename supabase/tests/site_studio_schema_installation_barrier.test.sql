-- Fail-closed schema-installation gate for Site Studio payment-order creation.
-- This test is intentionally independent of Preview and public entitlement gates.
begin;
select no_plan();

select has_table('private', 'site_studio_schema_installation_state',
  'private schema-installation state exists');
select is(
  (select ready from private.site_studio_schema_installation_state where singleton = true),
  false,
  'schema installation defaults to not ready'
);
select is(
  private.site_studio_schema_installation_ready(),
  false,
  'schema readiness predicate fails closed before verification'
);

select has_trigger('private', 'site_publishing_orders',
  'site_publishing_order_schema_readiness',
  'publishing order creation is protected by the readiness trigger');
select has_trigger('private', 'site_test_payment_orders',
  'site_test_payment_order_schema_readiness',
  'Test Mode order creation is protected by the readiness trigger');

select ok(
  (select prosecdef
       and coalesce(proconfig, array[]::text[]) @> array['search_path=""']
     from pg_proc
    where oid = 'private.site_studio_schema_installation_ready()'::regprocedure),
  'readiness predicate is SECURITY DEFINER with an empty search_path'
);
select ok(
  not has_function_privilege('anon', 'private.site_studio_schema_installation_ready()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.site_studio_schema_installation_ready()', 'EXECUTE')
  and not has_function_privilege('service_role', 'private.site_studio_schema_installation_ready()', 'EXECUTE'),
  'application roles cannot directly invoke the private readiness predicate'
);
select ok(
  not has_function_privilege('anon', 'private.guard_site_studio_payment_order_creation()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.guard_site_studio_payment_order_creation()', 'EXECUTE')
  and not has_function_privilege('service_role', 'private.guard_site_studio_payment_order_creation()', 'EXECUTE'),
  'application roles cannot directly invoke the trigger function'
);

select * from finish();
rollback;

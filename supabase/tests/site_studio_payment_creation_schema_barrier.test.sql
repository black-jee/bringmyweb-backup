-- Isolated Supabase/pgTAP contract tests for the independent schema barrier.
begin;
select no_plan();

select has_table('private','site_studio_schema_installation_state',
  'schema installation state is stored in private schema');
select ok((select not ready and verified_at is null
  from private.site_studio_schema_installation_state where singleton=true),
  'new installation state defaults to not ready');
select ok(not has_table_privilege('anon','private.site_studio_schema_installation_state','SELECT'),
  'anon cannot inspect schema installation state');
select ok(not has_table_privilege('authenticated','private.site_studio_schema_installation_state','SELECT'),
  'authenticated cannot inspect schema installation state');
select ok(not has_table_privilege('service_role','private.site_studio_schema_installation_state','UPDATE'),
  'service role cannot self-assert schema readiness');

select has_function('private','site_studio_schema_installation_ready',array[]::text[]);
select ok(not private.site_studio_schema_installation_ready(),
  'schema readiness fails closed before explicit verification');
select ok(not has_function_privilege('anon','private.site_studio_schema_installation_ready()','EXECUTE'),
  'anon cannot call internal schema readiness predicate');
select ok(not has_function_privilege('authenticated','private.site_studio_schema_installation_ready()','EXECUTE'),
  'authenticated cannot call internal schema readiness predicate');
select ok(not has_function_privilege('service_role','private.site_studio_schema_installation_ready()','EXECUTE'),
  'service role cannot call or expose internal schema readiness predicate');

select ok(exists(select 1 from pg_trigger
  where tgrelid='private.site_publishing_orders'::regclass
    and tgname='site_publishing_order_schema_readiness' and not tgisinternal),
  'live publishing order insertion has a schema readiness trigger');
select ok(exists(select 1 from pg_trigger
  where tgrelid='private.site_test_payment_orders'::regclass
    and tgname='site_test_payment_order_schema_readiness' and not tgisinternal),
  'test payment order insertion has a schema readiness trigger');

select ok((select prosecdef and coalesce(proconfig,array[]::text[]) @> array['search_path=""']
  from pg_proc where oid='private.site_studio_schema_installation_ready()'::regprocedure),
  'schema readiness predicate is SECURITY DEFINER with empty search_path');

select * from finish();
rollback;

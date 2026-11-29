-- Explicit role/privilege matrix for Site Studio payment, deletion and budget internals.
begin;
select no_plan();

select ok(not has_table_privilege('anon','private.site_account_trial_claims','SELECT')
  and not has_table_privilege('authenticated','private.site_account_trial_claims','SELECT')
  and not has_table_privilege('service_role','private.site_account_trial_claims','SELECT'),
  'trial claim history is not directly readable by API roles');

select ok(not has_table_privilege('anon','private.site_publishing_orders','SELECT')
  and not has_table_privilege('authenticated','private.site_publishing_orders','SELECT')
  and not has_table_privilege('service_role','private.site_publishing_orders','SELECT'),
  'publishing order ledger is accessible only through narrow RPCs');

select ok(not has_table_privilege('anon','private.site_test_payment_orders','SELECT')
  and not has_table_privilege('authenticated','private.site_test_payment_orders','SELECT')
  and not has_table_privilege('service_role','private.site_test_payment_orders','SELECT'),
  'Test Mode order ledger is accessible only through narrow RPCs');

select ok(not has_table_privilege('anon','private.site_test_payment_webhook_events','SELECT')
  and not has_table_privilege('authenticated','private.site_test_payment_webhook_events','SELECT')
  and not has_table_privilege('service_role','private.site_test_payment_webhook_events','SELECT'),
  'Test Mode webhook evidence is not directly readable by API roles');

select ok(not has_table_privilege('anon','private.site_publishing_payment_evidence','SELECT')
  and not has_table_privilege('authenticated','private.site_publishing_payment_evidence','SELECT')
  and not has_table_privilege('service_role','private.site_publishing_payment_evidence','SELECT'),
  'publishing payment evidence is not directly readable by API roles');

select ok(not has_table_privilege('anon','private.account_deletion_jobs','SELECT')
  and not has_table_privilege('authenticated','private.account_deletion_jobs','SELECT')
  and not has_table_privilege('service_role','private.account_deletion_jobs','SELECT'),
  'account-deletion manifests remain private even from service_role direct table access');

select ok(not has_table_privilege('anon','private.site_public_asset_budget_windows','SELECT')
  and not has_table_privilege('authenticated','private.site_public_asset_budget_windows','SELECT')
  and not has_table_privilege('service_role','private.site_public_asset_budget_windows','SELECT'),
  'public asset abuse counters are private and RPC-only');

select ok(
  has_function_privilege('service_role','public.record_site_test_payment_webhook_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.record_site_test_payment_webhook_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.record_site_test_payment_webhook_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE'),
  'only service_role can record independently verified Test Mode payment evidence'
);

select ok(
  has_function_privilege('service_role','public.fulfill_site_test_payment_webhook_evidence(text)','EXECUTE')
  and not has_function_privilege('anon','public.fulfill_site_test_payment_webhook_evidence(text)','EXECUTE')
  and not has_function_privilege('authenticated','public.fulfill_site_test_payment_webhook_evidence(text)','EXECUTE'),
  'only service_role can fulfill recorded Test Mode payment evidence'
);

select ok(
  has_function_privilege('service_role','public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)','EXECUTE'),
  'only service_role can record independently verified publishing payment evidence'
);

select ok(
  has_function_privilege('service_role','public.fulfill_site_publishing_payment_evidence(text)','EXECUTE')
  and not has_function_privilege('anon','public.fulfill_site_publishing_payment_evidence(text)','EXECUTE')
  and not has_function_privilege('authenticated','public.fulfill_site_publishing_payment_evidence(text)','EXECUTE'),
  'only service_role can fulfill recorded publishing payment evidence'
);

select ok(
  has_function_privilege('service_role','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','EXECUTE')
  and not has_function_privilege('anon','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','EXECUTE')
  and not has_function_privilege('authenticated','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','EXECUTE'),
  'only trusted asset delivery can reserve request budget'
);

select ok(
  has_function_privilege('service_role','public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)','EXECUTE')
  and not has_function_privilege('anon','public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)','EXECUTE')
  and not has_function_privilege('authenticated','public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)','EXECUTE'),
  'only trusted asset delivery can reserve byte budget'
);

select ok(
  has_function_privilege('service_role','public.prepare_account_deletion(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.prepare_account_deletion(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.prepare_account_deletion(uuid)','EXECUTE'),
  'only service_role can start account deletion'
);

select ok(
  has_function_privilege('authenticated','private.is_active_account_for_write()','EXECUTE')
  and not has_function_privilege('anon','private.is_active_account_for_write()','EXECUTE'),
  'only authenticated owners can evaluate their serialized write guard'
);

select ok(
  (select prosecdef and coalesce(proconfig,array[]::text[]) @> array['search_path=""']
   from pg_proc where oid='private.is_active_account_for_write()'::regprocedure),
  'write guard is SECURITY DEFINER with an empty search_path'
);

select * from finish();
rollback;

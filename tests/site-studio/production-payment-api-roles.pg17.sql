-- Test only. NEVER apply to a hosted project. Grants are rolled back.
begin;
do $guard$
begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;
end;$guard$;
create temporary table fixture_role_contract(sig text primary key,expected_role text,scope text not null);
insert into fixture_role_contract values
('public.create_site_live_publishing_order(uuid,text,uuid)','authenticated','customer'),
('public.get_my_site_live_publishing_order_reconciliation_context(uuid,uuid,uuid)','authenticated','customer'),
('public.get_site_live_publishing_order_checkout_context(uuid)','authenticated','customer'),
('public.get_site_live_payment_upgrade_quote(uuid,text)','authenticated','customer'),
('public.reserve_site_live_payment_upgrade_order(uuid,text,uuid)','authenticated','customer'),
('public.get_site_live_payment_upgrade_reconciliation_context(uuid)','authenticated','customer'),
('public.get_site_live_payment_upgrade_checkout_context(uuid)','authenticated','customer'),
('public.get_my_site_live_payment_history(uuid,integer)','authenticated','customer'),
('public.request_my_site_live_refund_review(uuid,text,text)','authenticated','customer'),
('public.get_my_site_live_refund_reviews(uuid[])','authenticated','customer'),
('public.start_site_free_trial(uuid,bigint)','authenticated','customer'),
('public.get_my_site_publishing_entitlement(uuid)','authenticated','customer'),
('public.list_site_live_refund_reviews(text,integer,timestamptz,uuid)','authenticated','operator_aal2'),
('public.transition_site_live_refund_review(uuid,text,text)','authenticated','operator_aal2'),
('public.attach_site_live_publishing_provider_order(uuid,text)','service_role','edge_only'),
('public.claim_site_live_publishing_provider_request(uuid)','service_role','edge_only'),
('public.fulfill_site_live_publishing_payment_evidence(text)','service_role','edge_only'),
('public.get_site_live_publishing_order_reconciliation_context(uuid)','service_role','edge_only'),
('public.mark_site_live_publishing_order_provider_unknown(uuid)','service_role','edge_only'),
('public.record_site_live_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)','service_role','edge_only'),
('public.record_site_live_payment_upgrade_provider_order(uuid,text,bigint,text)','service_role','edge_only'),
('public.reconcile_site_live_payment_upgrade_provider_order(uuid,text,text,bigint,text)','service_role','edge_only'),
('public.get_site_live_payment_upgrade_webhook_context(text)','service_role','edge_only'),
('public.record_site_live_payment_upgrade_evidence(uuid,text,text,text,bigint,text,timestamptz,text,text)','service_role','edge_only'),
('public.fulfill_site_live_payment_upgrade_evidence(text)','service_role','edge_only'),
('public.claim_site_live_payment_upgrade_provider_request(uuid)','service_role','edge_only'),
('public.complete_site_live_publishing_order(text,text,integer,text)',null,'internal_or_retired'),
('public.fail_site_live_payment_upgrade_provider_rejected(uuid)',null,'internal_or_retired'),
('public.mark_site_live_payment_upgrade_provider_unknown(uuid)',null,'internal_or_retired'),
('public.fail_site_live_publishing_order(uuid)',null,'blocked_until_base_handler_hardened');
do $preflight$
declare x record; role_name text; table_name text;
begin
 if (select count(*) from fixture_role_contract)<>30 then raise exception 'role inventory incomplete';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (p.proname like '%site_live_%' or p.proname in ('start_site_free_trial','get_my_site_publishing_entitlement')))<>30 then raise exception 'unexpected live RPC inventory';end if;
 for x in select * from fixture_role_contract loop
  if to_regprocedure(x.sig) is null then raise exception 'missing RPC %',x.sig;end if;
  if not exists(select 1 from pg_proc p where p.oid=to_regprocedure(x.sig) and p.prosecdef and exists(select 1 from unnest(p.proconfig) c where c in ('search_path=""','search_path='))) then raise exception 'unsafe RPC search path or definer %',x.sig;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,x.sig,'execute') then raise exception 'unreleased RPC % callable by %',x.sig,role_name;end if;
  end loop;
 end loop;
 -- Direct payment table access must not replace scoped API calls.
 foreach table_name in array array['private.site_publishing_orders','private.site_publishing_payment_evidence','private.site_live_payment_upgrade_orders','private.site_live_payment_upgrade_webhook_events','private.site_live_payment_refund_reviews','private.site_live_refund_review_events','private.site_account_trial_claims','private.site_live_checkout_release_settings','private.site_live_upgrade_release_settings','private.site_live_refund_operator_settings','private.site_production_trial_release_settings'] loop
  if not exists(select 1 from pg_class c where c.oid=to_regclass(table_name) and c.relrowsecurity) then raise exception 'RLS missing %',table_name;end if;
  foreach role_name in array array['anon','authenticated'] loop
   if has_table_privilege(role_name,table_name,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'direct table access % %',role_name,table_name;end if;
  end loop;
 end loop;
 if (select enabled from private.site_production_trial_release_settings where singleton)
 or (select enabled from private.site_live_checkout_release_settings where singleton)
 or (select enabled from private.site_live_upgrade_release_settings where singleton)
 or (select enabled from private.site_live_refund_operator_settings where singleton) then raise exception 'release defaults unsafe';end if;
 -- This temporary matrix tests intended post-approval grants, not activation.
 for x in select * from fixture_role_contract where expected_role is not null loop
  execute format('grant execute on function %s to %I',x.sig,x.expected_role);
 end loop;
 for x in select * from fixture_role_contract loop
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,x.sig,'execute') is distinct from coalesce(x.expected_role=role_name,false) then raise exception 'grant matrix mismatch % %',role_name,x.sig;end if;
  end loop;
 end loop;
end;$preflight$;
insert into auth.users(id,email,raw_user_meta_data) values
 ('11111111-1111-4111-8111-111111111111','api-owner@example.invalid','{}'),
 ('22222222-2222-4222-8222-222222222222','api-stranger@example.invalid','{}');
insert into public.site_projects(id,owner_user_id,name,slug) values
 ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','API fixture','api-fixture-1234abcd');
insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values
 ('44444444-4444-4444-8444-444444444444','33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','tpl_dimw_universal_business_v1','1.0.0',1,'{}');

set local role anon;
do $anon$
begin
 begin perform public.get_my_site_publishing_entitlement('33333333-3333-4333-8333-333333333333');raise exception 'anonymous status RPC allowed';exception when insufficient_privilege then null;end;
 begin perform public.create_site_live_publishing_order('33333333-3333-4333-8333-333333333333','publish_1_month','55555555-5555-4555-8555-555555555555');raise exception 'anonymous checkout allowed';exception when insufficient_privilege then null;end;
 begin perform 1 from private.site_publishing_orders;raise exception 'anonymous ledger read allowed';exception when insufficient_privilege then null;end;
end;$anon$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"role":"authenticated","aal":"aal1"}',true);
do $customer$
declare e record;
begin
 select * into strict e from public.get_my_site_publishing_entitlement('33333333-3333-4333-8333-333333333333');
 if e.entitlement_status<>'unavailable' then raise exception 'disabled access reported active';end if;
 begin perform public.start_site_free_trial('44444444-4444-4444-8444-444444444444',1);raise exception 'disabled trial allowed';exception when insufficient_privilege then null;end;
 begin perform public.claim_site_live_publishing_provider_request('55555555-5555-4555-8555-555555555555');raise exception 'customer service claim allowed';exception when insufficient_privilege then null;end;
 begin perform public.prepare_account_deletion('11111111-1111-4111-8111-111111111111');raise exception 'customer direct deletion prep allowed';exception when insufficient_privilege then null;end;
 begin perform 1 from private.site_live_payment_refund_reviews;raise exception 'customer ledger read allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
 begin perform public.get_my_site_publishing_entitlement('33333333-3333-4333-8333-333333333333');raise exception 'cross-account access allowed';exception when insufficient_privilege then null;end;
end;$customer$;
reset role;
set local role service_role;
do $service$
begin
 if public.claim_site_live_publishing_provider_request('55555555-5555-4555-8555-555555555555') is distinct from false then raise exception 'nonexistent claim accepted';end if;
 begin perform public.complete_site_live_publishing_order('order_fixture','pay_fixture',30000,'INR');raise exception 'direct fulfillment allowed';exception when insufficient_privilege then null;end;
 begin perform public.fail_site_live_publishing_order('55555555-5555-4555-8555-555555555555');raise exception 'unconfirmed provider failure allowed';exception when insufficient_privilege then null;end;
end;$service$;
reset role;
rollback;
select 'PASS: 30 RPCs, 90 closed-role checks, 90 intended-role checks, 11 RLS tables, actual role invocation, all test grants rolled back' as result;

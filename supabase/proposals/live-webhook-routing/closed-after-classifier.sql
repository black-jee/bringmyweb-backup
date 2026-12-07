-- READ ONLY. Run only after independently verifying Production project gttcbcmwibafbvkebhhh.
-- A passing check proves the current CLOSED state, not permission to activate.
with expected(signature,reviewed_role,scope) as (values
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
 ('public.get_site_live_payment_upgrade_webhook_context(text)',null,'retired_webhook'),
 ('public.classify_site_live_paid_order(text)','service_role','edge_only'),
 ('public.record_site_live_payment_upgrade_evidence(uuid,text,text,text,bigint,text,timestamptz,text,text)','service_role','edge_only'),
 ('public.fulfill_site_live_payment_upgrade_evidence(text)','service_role','edge_only'),
 ('public.claim_site_live_payment_upgrade_provider_request(uuid)','service_role','edge_only'),
 ('public.complete_site_live_publishing_order(text,text,integer,text)',null,'internal_or_retired'),
 ('public.fail_site_live_payment_upgrade_provider_rejected(uuid)',null,'internal_or_retired'),
 ('public.mark_site_live_payment_upgrade_provider_unknown(uuid)',null,'internal_or_retired'),
 ('public.fail_site_live_publishing_order(uuid)',null,'retired_provider_rejection')
), protected_table(name) as (values
 ('private.site_publishing_orders'),('private.site_publishing_payment_evidence'),
 ('private.site_live_payment_upgrade_orders'),('private.site_live_payment_upgrade_webhook_events'),
 ('private.site_live_payment_refund_reviews'),('private.site_live_refund_review_events'),
 ('private.site_account_trial_claims'),('private.site_live_checkout_release_settings'),
 ('private.site_live_upgrade_release_settings'),('private.site_live_refund_operator_settings'),
 ('private.site_production_trial_release_settings')
), required_schema(name) as (values ('pg_catalog'),('public'),('private'),('auth'),('extensions')),
 gates(name,enabled) as (
 select 'checkout',enabled from private.site_live_checkout_release_settings where singleton
 union all select 'upgrade',enabled from private.site_live_upgrade_release_settings where singleton
 union all select 'trial',enabled from private.site_production_trial_release_settings where singleton
 union all select 'refund_operator',enabled from private.site_live_refund_operator_settings where singleton
 union all select 'public_asset_enforcement',public_enforcement_enabled from private.site_asset_release_settings where singleton
 union all select 'private_asset_delivery',private_asset_delivery_enabled from private.site_asset_release_settings where singleton
 union all select 'preview_publishing',preview_publishing_enabled from private.site_asset_release_settings where singleton
 union all select 'enquiries',enquiries_enabled from private.site_public_submission_release_settings where singleton
 union all select 'forms',forms_enabled from private.site_public_submission_release_settings where singleton
 union all select 'reviews',reviews_enabled from private.site_public_submission_release_settings where singleton
), checks as (
 select 'rpc:'||e.signature as check_name,coalesce(p.prosecdef
 and exists(select 1 from unnest(p.proconfig) s where s in ('search_path=""','search_path=','search_path=pg_catalog, public, private, auth, extensions'))
 and not has_function_privilege('anon',p.oid,'EXECUTE')
 and not has_function_privilege('authenticated',p.oid,'EXECUTE')
 and not has_function_privilege('service_role',p.oid,'EXECUTE'),false) as passed
 from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature)
 union all
 select 'inventory:exact_rpc_count',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (p.proname like '%site_live_%' or p.proname in ('start_site_free_trial','get_my_site_publishing_entitlement')))=31
 union all
 select 'table:'||e.name,coalesce(c.relrowsecurity
 and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 and not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 and not exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped
 and (has_column_privilege('anon',c.oid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES') or has_column_privilege('authenticated',c.oid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES'))),false)
 from protected_table e left join pg_class c on c.oid=to_regclass(e.name)
 union all
 select 'schema:'||e.name,coalesce(not has_schema_privilege('anon',n.oid,'CREATE')
 and not has_schema_privilege('authenticated',n.oid,'CREATE')
 and not has_schema_privilege('service_role',n.oid,'CREATE'),false)
 from required_schema e left join pg_namespace n on n.nspname=e.name
 union all select 'gate:'||name,enabled is false from gates
 union all select 'inventory:gate_count',(select count(*) from gates)=10
 union all select 'mode:no_test_orders',not exists(select 1 from private.site_publishing_orders where payment_mode is distinct from 'live')
 union all select 'mode:no_test_evidence',not exists(select 1 from private.site_publishing_payment_evidence where payment_mode is distinct from 'live')
)
select check_name,passed from checks order by check_name;

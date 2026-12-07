-- Disposable fixture only: exact assembled release already applied.
begin;
do $guard$ begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;
 if (select enabled from private.site_live_checkout_release_settings where singleton)
 or (select enabled from private.site_live_upgrade_release_settings where singleton)
 or (select enabled from private.site_production_trial_release_settings where singleton)
 or (select enabled from private.site_live_refund_operator_settings where singleton)
 or (select public_enforcement_enabled or private_asset_delivery_enabled or preview_publishing_enabled from private.site_asset_release_settings where singleton)
 or (select enquiries_enabled or forms_enabled or reviews_enabled from private.site_public_submission_release_settings where singleton) then raise exception 'release gate changed';end if;
end $guard$;
insert into auth.users(id,email) values ('11111111-1111-4111-8111-111111111111','grant-owner@example.invalid'),('22222222-2222-4222-8222-222222222222','grant-other@example.invalid');
insert into public.site_projects(id,owner_user_id,name,slug) values ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','Grant fixture','grant-1234abcd');
insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values ('44444444-4444-4444-8444-444444444444','33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','tpl_dimw_universal_business_v1','1.0.0',1,'{}');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"role":"authenticated","aal":"aal1"}',true);
do $customer$ declare e record;begin
 select * into strict e from public.get_my_site_publishing_entitlement('33333333-3333-4333-8333-333333333333');
 if e.entitlement_status<>'unavailable' then raise exception 'disabled entitlement not unavailable';end if;
 begin perform public.start_site_free_trial('44444444-4444-4444-8444-444444444444',1);raise exception 'disabled trial accepted';exception when insufficient_privilege then null;end;
 begin perform public.claim_site_live_publishing_provider_request('55555555-5555-4555-8555-555555555555');raise exception 'service role claim accepted';exception when insufficient_privilege then null;end;
 begin perform public.list_site_live_refund_reviews(null,1,null,null);raise exception 'operator RPC granted';exception when insufficient_privilege then null;end;
 begin perform 1 from private.site_publishing_payment_evidence;raise exception 'raw ledger granted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
 begin perform public.get_my_site_publishing_entitlement('33333333-3333-4333-8333-333333333333');raise exception 'foreign entitlement read';exception when insufficient_privilege then null;end;
end $customer$;
reset role;
set local role service_role;
do $service$ begin
 if public.claim_site_live_publishing_provider_request('55555555-5555-4555-8555-555555555555') is distinct from false then raise exception 'unknown order claimed';end if;
 begin perform public.complete_site_live_publishing_order('order_fixture','pay_fixture',30000,'INR');raise exception 'legacy fulfillment granted';exception when insufficient_privilege then null;end;
end $service$;
reset role;
rollback;
select 'PASS: exact package role invocation, closed flags, cross-owner rejection, no operator or raw financial access';

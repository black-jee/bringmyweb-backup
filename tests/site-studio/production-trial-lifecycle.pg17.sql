-- Disposable full-baseline replay only. All data synthetic, all changes rolled back.
begin;
do $test$
declare
 owner_id constant uuid:='11111111-1111-4111-8111-111111111111';
 stranger_id constant uuid:='99999999-9999-4999-8999-999999999999';
 p constant uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 p2 constant uuid:='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 d constant uuid:='22222222-2222-4222-8222-222222222222';
 d2 constant uuid:='33333333-3333-4333-8333-333333333333';
 e record; first_pub record; second_pub record; exp timestamptz;
 o record; result record;
begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then
  raise exception 'not disposable PG17'; end if;
 if exists(select 1 from pg_roles r where r.rolname in ('anon','authenticated','service_role') and
  (has_function_privilege(r.rolname,'public.start_site_free_trial(uuid,bigint)','execute') or has_function_privilege(r.rolname,'public.get_my_site_publishing_entitlement(uuid)','execute'))) then
  raise exception 'new API grants open'; end if;
 if (select enabled from private.site_production_trial_release_settings where singleton) or
 (select enabled from private.site_live_checkout_release_settings where singleton) then raise exception 'release defaults unsafe'; end if;
 insert into auth.users(id,email,raw_user_meta_data) values(owner_id,'trial@example.invalid','{}'),(stranger_id,'stranger@example.invalid','{}');
 insert into public.site_projects(id,owner_user_id,name,slug) values(p,owner_id,'Trial fixture','trial-fixture-1234abcd'),(p2,owner_id,'Second fixture','second-fixture-1234abcd');
 insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values
 (d,p,owner_id,'tpl_dimw_universal_business_v1','1.0.0',1,'{}'),(d2,p2,owner_id,'tpl_dimw_universal_business_v1','1.0.0',1,'{}');
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 begin perform public.start_site_free_trial(d,1); raise exception 'closed trial accepted'; exception when insufficient_privilege then null; end;
 update private.site_asset_release_settings set public_enforcement_enabled=true,private_asset_delivery_enabled=true where singleton;
 update private.site_production_trial_release_settings set enabled=true where singleton;
 select * into strict e from public.get_my_site_publishing_entitlement(p);
 if e.entitlement_status<>'eligible' then raise exception 'eligible trial expected'; end if;
 begin perform public.start_site_free_trial(d,null); raise exception 'null revision accepted'; exception when serialization_failure then null; end;
 select * into strict first_pub from public.start_site_free_trial(d,1);
 select b.trial_ends_at into strict exp from public.site_billing_accounts b where b.project_id=p and b.amount_minor=0;
 if not private.site_project_has_active_trial(p,owner_id,exp-interval '1 microsecond') or private.site_project_has_active_trial(p,owner_id,exp) then raise exception 'trial expiry boundary broken'; end if;
 if not private.site_project_has_public_entitlement_at(p,clock_timestamp()) then raise exception 'published trial missing'; end if;
 select * into strict second_pub from public.publish_site_version(d,1);
 if second_pub.version_number<>first_pub.version_number+1 or (select trial_ends_at from public.site_billing_accounts where project_id=p)<>exp then raise exception 'republish reset trial'; end if;
 begin perform public.start_site_free_trial(d2,1); raise exception 'second trial accepted'; exception when sqlstate '55000' then null; end;
 begin update public.site_billing_accounts set trial_ends_at=trial_ends_at+interval '1 hour' where project_id=p; raise exception 'trial timestamp change accepted'; exception when check_violation then null; end;
 begin update public.site_drafts set package_id='tpl_leadflow_digital_agency_v1' where id=d; raise exception 'template reassignment accepted'; exception when check_violation then null; end;
 perform set_config('request.jwt.claim.sub',stranger_id::text,true);
 begin perform public.get_my_site_publishing_entitlement(p); raise exception 'cross-owner entitlement disclosed'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 begin perform public.create_site_live_publishing_order(p,'publish_1_month','44444444-4444-4444-8444-444444444444'); raise exception 'disabled checkout accepted'; exception when insufficient_privilege then null; end;
 update private.site_live_checkout_release_settings set enabled=true where singleton;
 select * into strict o from public.create_site_live_publishing_order(p,'publish_1_month','44444444-4444-4444-8444-444444444444');
 if public.claim_site_live_publishing_provider_request(o.order_id) is distinct from true or public.claim_site_live_publishing_provider_request(o.order_id) is distinct from false then raise exception 'base claim not atomic'; end if;
 perform public.attach_site_live_publishing_provider_order(o.order_id,'order_trial_fixture');
 perform public.record_site_live_publishing_payment_evidence('evt_trial_fixture','order_trial_fixture','pay_trial_fixture',30000,'INR',clock_timestamp(),repeat('a',64),'checkout_api');
 select * into strict result from public.fulfill_site_live_publishing_payment_evidence('evt_trial_fixture');
 if (select billing_period_start from public.site_billing_accounts where project_id=p)<>exp
 or (select billing_period_end from public.site_billing_accounts where project_id=p)<>exp+interval '30 days'
 or not private.site_project_has_active_trial(p,owner_id,clock_timestamp())
 then raise exception 'trial to paid continuity lost'; end if;
 -- Statement timestamps in a DO block precede the payment's wall-clock finalization;
 -- use explicit checked time for the proof, not the earlier statement snapshot.
 if not private.site_billing_has_live_period_proof(p,owner_id,clock_timestamp()) then raise exception 'Live proof missing'; end if;
 if private.live_checkout_state(p,owner_id,exp+interval '30 days')<>'renewal' then raise exception 'expired paid renewal denied'; end if;
 update private.site_asset_release_settings set public_enforcement_enabled=false where singleton;
 if private.site_project_has_public_entitlement_at(p,clock_timestamp()) then raise exception 'closed public gate bypassed'; end if;
end;
$test$;
rollback;
select 'PASS: production trial lifecycle, explicit release gates, no reset, template lock, trial conversion and renewal classification' as result;

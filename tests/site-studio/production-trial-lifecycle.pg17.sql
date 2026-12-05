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
 o record; result record; review uuid; upg uuid; before_money jsonb; after_money jsonb; paid_end timestamptz;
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
 -- A paid period deferred until the trial expires is not available for proration.
 begin perform public.get_site_live_payment_upgrade_quote(p,'publish_3_months');raise exception 'future-start upgrade quote allowed';exception when sqlstate '55000' then if sqlerrm<>'live_payment_upgrade_source_not_eligible' then raise;end if;end;
 -- Customer requests manual investigation of the captured payment, never an automatic refund.
 review:=public.request_my_site_live_refund_review(o.order_id,'publishing','Synthetic payment investigation');
 if public.request_my_site_live_refund_review(o.order_id,'publishing','Duplicate review request')<>review then raise exception 'review request not idempotent';end if;
 select billing_period_end into paid_end from public.site_billing_accounts where project_id=p;
 update public.profiles set platform_role='owner' where id=stranger_id;
 perform set_config('request.jwt.claim.sub',stranger_id::text,true);
 perform set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
 begin perform public.list_site_live_refund_reviews();raise exception 'disabled support allowed';exception when sqlstate '55000' then if sqlerrm<>'support_feature_disabled' then raise;end if;end;
 update private.site_customer_support_settings set enabled=true;
 begin perform public.list_site_live_refund_reviews();raise exception 'disabled operator allowed';exception when insufficient_privilege then null;end;
 update private.site_live_refund_operator_settings set enabled=true;
 perform set_config('request.jwt.claims','{"role":"authenticated","aal":"aal1"}',true);
 begin perform public.list_site_live_refund_reviews();raise exception 'aal1 allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true);
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 begin perform public.list_site_live_refund_reviews();raise exception 'member allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',stranger_id::text,true);
 if (select count(*) from public.list_site_live_refund_reviews('requested',10,null,null))<>1 then raise exception 'queue missing';end if;
 if public.transition_site_live_refund_review(review,'requested','under_review')<>'under_review' then raise exception 'transition failed';end if;
 begin perform public.transition_site_live_refund_review(review,'requested','under_review');raise exception 'stale transition accepted';exception when serialization_failure then null;end;
 if public.transition_site_live_refund_review(review,'under_review','resolved')<>'resolved' then raise exception 'closure failed';end if;
 if (select count(*) from private.site_live_refund_review_events where review_id=review)<>2 or (select billing_period_end from public.site_billing_accounts where project_id=p)<>paid_end then raise exception 'review mutated entitlement or audit missing';end if;
 if exists(select 1 from pg_roles r where r.rolname in ('anon','authenticated','service_role') and (has_function_privilege(r.rolname,'public.list_site_live_refund_reviews(text,integer,timestamptz,uuid)','execute') or has_function_privilege(r.rolname,'public.transition_site_live_refund_review(uuid,text,text)','execute'))) then raise exception 'operator grants not closed';end if;
 insert into private.site_live_payment_upgrade_orders(project_id,owner_user_id,client_request_id,source_plan_id,source_amount_minor,source_period_start,source_period_end,source_razorpay_order_id,source_razorpay_payment_id,target_plan_id,target_amount_minor,target_duration_days,unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,package_id,package_version,schema_version,published_version_id,receipt)
 values(p,owner_id,'55555555-5555-4555-8555-555555555555','publish_1_month',30000,exp,exp+interval '30 days','order_trial_fixture','pay_trial_fixture','publish_3_months',70000,90,29000,41000,now(),now()+interval '10 minutes','tpl_dimw_universal_business_v1','1.0.0',1,second_pub.version_id,'upg_retention_fixture') returning id into upg;
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 begin perform public.prepare_account_deletion(owner_id);raise exception 'open upgrade deletion allowed';exception when sqlstate '55000' then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 begin delete from auth.users where id=owner_id;raise exception 'direct open upgrade deletion allowed';exception when sqlstate '55000' then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 update private.site_live_payment_upgrade_orders set status='paid',provider_order_id='order_upgrade_fixture',provider_payment_id='pay_upgrade_fixture',paid_at=clock_timestamp() where id=upg;
 select to_jsonb(x)-array['owner_user_id','project_id','published_version_id'] into before_money from private.site_live_payment_upgrade_orders x where id=upg;
 update private.site_asset_release_settings set public_enforcement_enabled=false where singleton;
 if private.site_project_has_public_entitlement_at(p,clock_timestamp()) then raise exception 'closed public gate bypassed'; end if;
 perform public.prepare_account_deletion(owner_id);
 delete from auth.users where id=owner_id;
 select to_jsonb(x)-array['owner_user_id','project_id','published_version_id'] into after_money from private.site_live_payment_upgrade_orders x where id=upg;
 if before_money is distinct from after_money or not exists(select 1 from private.site_live_payment_upgrade_orders x where x.id=upg and x.owner_user_id is null and x.project_id is null and x.published_version_id is null) then raise exception 'upgrade financial retention failed';end if;
 if not exists(select 1 from private.site_publishing_orders x where x.id=o.order_id and x.owner_user_id is null and x.project_id is null and x.provider_payment_id='pay_trial_fixture') then raise exception 'base retention failed';end if;
 if not exists(select 1 from private.site_publishing_payment_evidence x where x.order_id=o.order_id and x.processing_status='processed') then raise exception 'payment evidence lost';end if;
 if not exists(select 1 from private.site_live_payment_refund_reviews x where x.id=review and x.owner_user_id is null and x.project_id is null and x.status='resolved' and x.reason='[Account deleted; customer text removed]') then raise exception 'review retention/redaction failed';end if;
 if (select count(*) from private.site_live_refund_review_events where review_id=review)<>2 then raise exception 'review audit lost';end if;
 begin update private.site_live_payment_upgrade_orders set owner_user_id=stranger_id where id=upg;raise exception 'reattachment accepted';exception when check_violation then if sqlerrm<>'financial_association_immutable' then raise;end if;end;
end;
$test$;
rollback;
select 'PASS: production trial lifecycle, explicit release gates, no reset, template lock, trial conversion, renewal classification, manual review authorization and financial retention' as result;

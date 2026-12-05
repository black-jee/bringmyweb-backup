\set ON_ERROR_STOP on
do $guard$ begin if current_database()<>'test_trial_renewal_fixture' or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;end;$guard$;
begin;
do $test$
declare u constant uuid:='11111111-1111-4111-8111-111111111111';u2 constant uuid:='22222222-2222-4222-8222-222222222222';p constant uuid:='33333333-3333-4333-8333-333333333333';v constant uuid:='44444444-4444-4444-8444-444444444444';o uuid;upg uuid;legacy uuid;before_financial jsonb;after_financial jsonb;
begin
 insert into auth.users(id,raw_app_meta_data) values(u,'{}'),(u2,'{}');
 insert into public.site_package_releases(package_id,package_version,schema_version) values('tpl_serene_studio_v1','1.0.0',1);
 insert into public.site_projects(id,owner_user_id,name,slug) values(p,u,'Retention fixture','retention-fixture-1234abcd');
 insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(v,p,u,1,'tpl_serene_studio_v1','1.0.0',1,'{}');
 insert into private.site_account_trial_claims(owner_user_id,claimed_project_id,claimed_at,trial_ends_at) values(u,p,now(),now()+interval '24 hours');
 insert into private.site_test_payment_orders(project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(p,u,'55555555-5555-4555-8555-555555555555','publish_1_month',30000,30,'test_retention_fixture') returning id into o;
 begin delete from auth.users where id=u;raise exception 'unresolved base deleted';exception when sqlstate '55000' then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 update private.site_test_payment_orders set status='created',provider_order_id='order_retention',verification_status='pending' where id=o;
 update private.site_test_payment_orders set status='paid',provider_order_id='order_retention',provider_payment_id='pay_retention',verification_status='verified',webhook_status='processed',paid_at=now(),finalized_version_id=v,finalized_published_at=now() where id=o;
 insert into private.site_test_payment_webhook_events(provider_event_id,order_id,provider_payment_id,payload_sha256,event_created_at,verification_source,processing_status,processed_at) values('evt_retention_fixture',o,'pay_retention',repeat('a',64),now(),'webhook','processed',now());
 insert into private.site_publishing_orders(project_id,owner_user_id,plan_id,amount_minor,duration_days,receipt,status,provider_order_id,provider_payment_id,paid_at) values(p,u,'publish_1_month',30000,30,'legacy_retention_fixture','paid','order_legacy_retention','pay_legacy_retention',now()) returning id into legacy;
 insert into private.site_test_payment_upgrade_orders(project_id,owner_user_id,client_request_id,source_plan_id,source_amount_minor,source_period_start,source_period_end,source_razorpay_order_id,source_razorpay_payment_id,target_plan_id,target_amount_minor,target_duration_days,unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,package_id,package_version,schema_version,published_version_id,receipt)
 values(p,u,'77777777-7777-4777-8777-777777777777','publish_1_month',30000,now()-interval '1 day',now()+interval '29 days','order_retention','pay_retention','publish_3_months',70000,90,29000,41000,now(),now()+interval '10 minutes','tpl_serene_studio_v1','1.0.0',1,v,'upg_retention_fixture') returning id into upg;
 begin delete from auth.users where id=u;raise exception 'unresolved upgrade deleted';exception when sqlstate '55000' then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 update private.site_test_payment_upgrade_orders set status='paid',provider_order_id='order_upgrade_retention',provider_payment_id='pay_upgrade_retention',paid_at=now() where id=upg;
 insert into private.site_test_payment_upgrade_webhook_events(provider_event_id,upgrade_order_id,provider_payment_id,payload_sha256,event_created_at,verification_source,processing_status,processed_at) values('evt_upgrade_retention',upg,'pay_upgrade_retention',repeat('b',64),now(),'webhook','processed',now());
 begin update private.site_test_payment_orders set finalized_version_id='55555555-5555-4555-8555-555555555555' where id=o;raise exception 'version reassignment permitted';exception when check_violation then if sqlerrm<>'financial_association_immutable' then raise;end if;end;
 begin update private.site_test_payment_orders set owner_user_id=u2 where id=o;raise exception 'owner transfer permitted';exception when check_violation then if sqlerrm<>'financial_association_immutable' then raise;end if;end;
 begin update private.site_test_payment_orders set owner_user_id=null,receipt='rewritten' where id=o;raise exception 'receipt rewrite permitted';exception when check_violation then if sqlerrm<>'financial_facts_must_survive_detachment' then raise;end if;end;
 select to_jsonb(x)-array['owner_user_id','project_id','finalized_version_id'] into before_financial from private.site_test_payment_orders x where id=o;
 delete from public.site_projects where id=p;
 if not exists(select 1 from private.site_account_trial_claims where owner_user_id=u and claimed_project_id is null) then raise exception 'trial claim lost after site deletion';end if;
 delete from auth.users where id=u;
 select to_jsonb(x)-array['owner_user_id','project_id','finalized_version_id'] into after_financial from private.site_test_payment_orders x where id=o;
 if before_financial is distinct from after_financial or not exists(select 1 from private.site_test_payment_orders where id=o and owner_user_id is null and project_id is null and finalized_version_id is null and finalized_published_at is not null) then raise exception 'base financial retention failed';end if;
 if not exists(select 1 from private.site_test_payment_upgrade_orders where id=upg and owner_user_id is null and project_id is null and published_version_id is null and provider_payment_id='pay_upgrade_retention' and amount_due_minor=41000) then raise exception 'upgrade retention failed';end if;
 if not exists(select 1 from private.site_publishing_orders where id=legacy and owner_user_id is null and project_id is null and provider_payment_id='pay_legacy_retention') then raise exception 'legacy retention failed';end if;
 if not exists(select 1 from private.site_test_payment_webhook_events where order_id=o and processing_status='processed') or not exists(select 1 from private.site_test_payment_upgrade_webhook_events where upgrade_order_id=upg and processing_status='processed') then raise exception 'webhook evidence lost';end if;
 if exists(select 1 from private.site_account_trial_claims where owner_user_id=u) then raise exception 'deleted account claim retained';end if;
 begin update private.site_test_payment_orders set owner_user_id=u2 where id=o;raise exception 'detached ledger reattached';exception when check_violation then if sqlerrm<>'financial_association_immutable' then raise;end if;end;
end;$test$;
rollback;
select 'PASS: terminal Test/legacy/upgrade financial retention, preserved capture evidence, unresolved deletion denial and trial claim preservation' as result;

\set ON_ERROR_STOP on
do $guard$ begin if current_database()<>'test_trial_renewal_fixture' or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;end;$guard$;
begin;
do $test$
declare
 u constant uuid:='11111111-1111-4111-8111-111111111111';
 u2 constant uuid:='22222222-2222-4222-8222-222222222222';
 p constant uuid:='33333333-3333-4333-8333-333333333333';
 v constant uuid:='44444444-4444-4444-8444-444444444444';
 o uuid; st text;
begin
 insert into auth.users(id,raw_app_meta_data) values(u,'{}'),(u2,'{}');
 insert into public.profiles values(u,'member'),(u2,'owner');
 insert into public.site_package_releases(package_id,package_version,schema_version) values('tpl_serene_studio_v1','1.0.0',1);
 insert into public.site_projects(id,owner_user_id,name,slug) values(p,u,'Deletion fixture','deletion-fixture-1234abcd');
 insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values(v,p,u,1,'tpl_serene_studio_v1','1.0.0',1,'{}');
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 insert into private.site_test_payment_orders(project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(p,u,'55555555-5555-4555-8555-555555555555','publish_1_month',30000,30,'test_deletion_fixture') returning id into o;
 foreach st in array array['pending','requesting','provider_unknown','created'] loop
   update private.site_test_payment_orders set status=st,provider_order_id=case when st='created' then 'order_deletion_fixture' else null end where id=o;
   begin perform public.prepare_account_deletion(u);raise exception 'open base order allowed deletion';exception when sqlstate '55000' then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
   begin insert into private.account_deletion_jobs(user_id) values(u);raise exception 'direct job bypass';exception when sqlstate '55000' then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 end loop;
 if exists(select 1 from private.account_deletion_jobs where user_id=u) then raise exception 'cleanup started';end if;
 update private.site_test_payment_orders set status='failed',provider_order_id=null where id=o;
 insert into private.site_publishing_orders(project_id,owner_user_id,plan_id,amount_minor,duration_days,receipt,client_request_id) values(p,u,'publish_1_month',30000,30,'legacy_deletion_fixture','66666666-6666-4666-8666-666666666666');
 begin perform public.prepare_account_deletion(u);raise exception 'legacy payment bypass';exception when sqlstate '55000' then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 update private.site_publishing_orders set status='failed' where owner_user_id=u;
 insert into private.site_test_payment_upgrade_orders(project_id,owner_user_id,client_request_id,source_plan_id,source_amount_minor,source_period_start,source_period_end,source_razorpay_order_id,source_razorpay_payment_id,target_plan_id,target_amount_minor,target_duration_days,unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,package_id,package_version,schema_version,published_version_id,receipt)
 values(p,u,'77777777-7777-4777-8777-777777777777','publish_1_month',30000,now()-interval '1 day',now()+interval '29 days','order_source','pay_source','publish_3_months',70000,90,29000,41000,now(),now()+interval '10 minutes','tpl_serene_studio_v1','1.0.0',1,v,'upg_deletion_fixture');
 foreach st in array array['reserved','provider_unknown','created'] loop
   update private.site_test_payment_upgrade_orders set status=st,provider_order_id=case when st='created' then 'order_upgrade_fixture' else null end where owner_user_id=u;
   begin perform public.prepare_account_deletion(u);raise exception 'upgrade payment bypass';exception when sqlstate '55000' then if sqlerrm<>'site_payment_resolution_required_before_deletion' then raise;end if;end;
 end loop;
 update private.site_test_payment_upgrade_orders set status='failed',provider_order_id=null where owner_user_id=u;
 begin perform public.prepare_account_deletion(u2);raise exception 'owner deletion protection bypass';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"role":"authenticated"}',true);
 begin perform public.prepare_account_deletion(u);raise exception 'non-service deletion bypass';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 perform public.prepare_account_deletion(u);
 if not exists(select 1 from private.account_deletion_jobs where user_id=u) or (select count(*) from private.site_test_payment_orders where owner_user_id=u)<>1 or (select count(*) from private.site_test_payment_upgrade_orders where owner_user_id=u)<>1 then raise exception 'safe preparation or financial retention failed';end if;
 if has_function_privilege('authenticated','public.prepare_account_deletion(uuid)','execute') or has_function_privilege('anon','private.site_test_account_has_unresolved_payment(uuid)','execute') then raise exception 'deletion ACL bypass';end if;
end;$test$;
rollback;
select 'PASS: Test deletion barrier for base, legacy and upgrade orders; owner and service-only protection; safe preparation preserves ledgers' as result;

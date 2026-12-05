\set ON_ERROR_STOP on
-- Only disposable CI. This row is deliberately missing payment evidence.
do $guard$ begin
 if current_database()<>'test_visibility_guard_fixture' or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;
end;$guard$;
begin;
insert into auth.users(id,raw_app_meta_data) values('11111111-1111-4111-8111-111111111111','{}');
insert into public.site_package_releases(package_id,package_version,schema_version) values('tpl_serene_studio_v1','1.0.0',1);
insert into public.site_projects(id,owner_user_id,name,slug) values('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','Unmatched synthetic fixture','unmatched-fixture-1234abcd');
insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version,document) values('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','tpl_serene_studio_v1','1.0.0',1,'{}');
insert into private.site_test_payment_lane_settings(singleton,enabled) values(true,true);
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',1,'tpl_serene_studio_v1','1.0.0',1,'{}');
insert into public.site_publications(project_id,owner_user_id,version_id) values('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444');
update public.site_projects set status='published' where id='22222222-2222-4222-8222-222222222222';
update public.site_billing_accounts set billing_status='active',pricing_version='dimw-test-one-time-v1',billing_plan_id='publish_1_month',amount_minor=30000,razorpay_order_id='order_missing_fixture',razorpay_payment_id='pay_missing_fixture',last_payment_at=clock_timestamp(),billing_period_start=clock_timestamp(),billing_period_end=clock_timestamp()+interval '30 days' where project_id='22222222-2222-4222-8222-222222222222';
do $test$ begin
 if not private.site_project_has_preview_entitlement('22222222-2222-4222-8222-222222222222') or not public.site_project_has_public_entitlement('22222222-2222-4222-8222-222222222222') then raise exception 'preexisting visibility missing';end if;
 if exists(select 1 from private.site_test_payment_orders) then raise exception 'unexpected captured evidence';end if;
end;$test$;
commit;

-- Real upgrade lifecycle in disposable PG17; no provider calls.
begin;
do $test$
declare
 u constant uuid:='11111111-1111-4111-8111-111111111111';
 p constant uuid:='22222222-2222-4222-8222-222222222222';
 d constant uuid:='33333333-3333-4333-8333-333333333333';
 q record; o record; a record; rr record; route record; v uuid; saved_paid timestamptz; captured_at timestamptz; previous_end timestamptz;
begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;
 insert into auth.users(id,email,raw_user_meta_data) values(u,'upgrade-fixture@example.invalid','{}');
 insert into public.site_projects(id,owner_user_id,name,slug) values(p,u,'Upgrade fixture','upgrade-fixture-1234abcd');
 insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values(d,p,u,'tpl_dimw_universal_business_v1','1.0.0',1,'{}');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims','{"role":"authenticated"}',true);
 update private.site_asset_release_settings set public_enforcement_enabled=true,private_asset_delivery_enabled=true where singleton;
 update private.site_live_checkout_release_settings set enabled=true where singleton;
 update private.site_live_upgrade_release_settings set enabled=true where singleton;
 select * into strict o from public.create_site_live_publishing_order(p,'publish_1_month','44444444-4444-4444-8444-444444444444');
 if public.claim_site_live_publishing_provider_request(o.order_id) is distinct from true then raise exception 'base claim denied';end if;
 perform public.attach_site_live_publishing_provider_order(o.order_id,'order_upgrade_base_fixture');
 select * into strict route from public.classify_site_live_paid_order('order_upgrade_base_fixture');
 if route.lane<>'base' or route.internal_order_id<>o.order_id or route.amount_minor<>30000 or route.currency<>'INR' then raise exception 'base classification mismatch';end if;
 perform public.record_site_live_publishing_payment_evidence('evt_upgrade_base_fixture','order_upgrade_base_fixture','pay_upgrade_base_fixture',30000,'INR',clock_timestamp(),repeat('a',64),'webhook');
 select * into strict rr from public.fulfill_site_live_publishing_payment_evidence('evt_upgrade_base_fixture');
 if not rr.applied or not private.site_project_has_paid_publishing_entitlement(p,u,clock_timestamp()) then raise exception 'base entitlement not granted';end if;
 -- Production grants paid access first; the owner then publishes the saved draft.
 perform public.publish_site_version(d,1);
 select version_id into strict v from public.site_publications where project_id=p;
 select last_payment_at,billing_period_end into strict saved_paid,previous_end from public.site_billing_accounts where project_id=p;
 -- A shape-valid row with a mismatched capture timestamp is not eligible.
 update public.site_billing_accounts set last_payment_at=saved_paid-interval '1 second' where project_id=p;
 begin perform public.get_site_live_payment_upgrade_quote(p,'publish_3_months');raise exception 'unverified quote allowed';exception when sqlstate '55000' then if sqlerrm<>'live_payment_upgrade_source_not_eligible' then raise;end if;end;
 update public.site_billing_accounts set last_payment_at=saved_paid where project_id=p;
 select * into strict q from public.get_site_live_payment_upgrade_quote(p,'publish_3_months');
 if q.amount_due_minor+q.unused_credit_minor<>70000 or q.unused_credit_minor not between 0 and 30000 or q.quote_as_of<saved_paid then raise exception 'invalid credit';end if;
 update private.site_live_checkout_release_settings set enabled=false where singleton;
 begin perform public.reserve_site_live_payment_upgrade_order(p,'publish_3_months','55555555-5555-4555-8555-555555555555');raise exception 'global gate bypass';exception when insufficient_privilege then null;end;
 update private.site_live_checkout_release_settings set enabled=true where singleton;
 select * into strict a from public.reserve_site_live_payment_upgrade_order(p,'publish_3_months','55555555-5555-4555-8555-555555555555');
 if public.claim_site_live_payment_upgrade_provider_request(a.upgrade_order_id) is distinct from true or public.claim_site_live_payment_upgrade_provider_request(a.upgrade_order_id) is distinct from false then raise exception 'upgrade claim not atomic';end if;
 perform public.record_site_live_payment_upgrade_provider_order(a.upgrade_order_id,'order_upgrade_integrity_fixture',a.amount_minor,'INR');
 select * into strict route from public.classify_site_live_paid_order('order_upgrade_integrity_fixture');
 if route.lane<>'upgrade' or route.internal_order_id<>a.upgrade_order_id or route.amount_minor<>a.amount_minor or route.currency<>'INR' then raise exception 'upgrade classification mismatch';end if;
 if exists(select 1 from public.classify_site_live_paid_order('order_unknown_fixture')) then raise exception 'unknown order classified';end if;
 captured_at:=clock_timestamp();
 perform public.record_site_live_payment_upgrade_evidence(a.upgrade_order_id,'evt_upgrade_integrity_fixture','order_upgrade_integrity_fixture','pay_upgrade_integrity_fixture',a.amount_minor,'INR',captured_at,repeat('b',64),'webhook');
 -- A committed event does not justify an upgrade against altered financial facts.
 update public.site_billing_accounts set last_payment_at=saved_paid-interval '1 second' where project_id=p;
 begin perform public.fulfill_site_live_payment_upgrade_evidence('evt_upgrade_integrity_fixture');raise exception 'unverified finalization allowed';exception when sqlstate '55000' then if sqlerrm<>'live_payment_upgrade_source_entitlement_changed' then raise;end if;end;
 if (select billing_period_end from public.site_billing_accounts where project_id=p)<>previous_end or (select processing_status from private.site_live_payment_upgrade_webhook_events where provider_event_id='evt_upgrade_integrity_fixture')<>'pending' then raise exception 'failed capture modified billing or evidence';end if;
 update public.site_billing_accounts set last_payment_at=saved_paid where project_id=p;
 update private.site_live_payment_upgrade_orders set package_version='mismatched-fixture' where id=a.upgrade_order_id;
 begin perform public.fulfill_site_live_payment_upgrade_evidence('evt_upgrade_integrity_fixture');raise exception 'template version mismatch allowed';exception when sqlstate '55000' then if sqlerrm<>'live_payment_upgrade_template_identity_changed' then raise;end if;end;
 update private.site_live_payment_upgrade_orders set package_version=q.package_version where id=a.upgrade_order_id;
 -- A captured valid payment is still fulfilled even if new checkout is disabled.
 update private.site_live_checkout_release_settings set enabled=false where singleton;
 select * into strict rr from public.fulfill_site_live_payment_upgrade_evidence('evt_upgrade_integrity_fixture');
 if not rr.applied or rr.billing_period_start<captured_at or rr.billing_period_end-rr.billing_period_start<>interval '90 days' or (select version_id from public.site_publications where project_id=p)<>v then raise exception 'upgrade finalization failed';end if;
 select * into strict rr from public.fulfill_site_live_payment_upgrade_evidence('evt_upgrade_integrity_fixture');
 if rr.applied or not private.site_project_has_paid_publishing_entitlement(p,u,clock_timestamp()) then raise exception 'upgrade replay or proof failed';end if;
 if (select count(*) from public.classify_site_live_paid_order('order_upgrade_integrity_fixture'))<>1 then raise exception 'paid upgrade route lost';end if;
end;$test$;
rollback;
select 'PASS: unified classifier actual base and upgrade lifecycle, strict source proof, release gate, durable claim, exact template, capture recovery and idempotency' as result;

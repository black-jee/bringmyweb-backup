-- Tested only in BEGIN/ROLLBACK against Testing001. Synthetic capture evidence, no provider calls.
-- For SkillBridge, swap the two template identifiers throughout the fixture.
create temp table finance_v2_fixture(actor uuid,project uuid,draft uuid,draft_revision bigint,plan uuid,second_plan uuid,order1 uuid,order2 uuid);
create temp table finance_v2_order_checks(label text primary key,ok boolean);
do $$declare owner_id uuid; partner uuid; candidate record; d record; actor uuid; outsider uuid; chosen boolean:=false; plan uuid; second_plan uuid; wrong_plan uuid; req uuid:=gen_random_uuid(); q jsonb; o jsonb; replay jsonb; amount integer; changed jsonb; second jsonb; claim jsonb; cap jsonb; receipt text; ts timestamptz;
begin
 select id into strict owner_id from public.profiles where platform_role='owner';
 for candidate in select sd.id,sd.owner_user_id,sd.project_id,sd.package_id,sd.revision from public.site_drafts sd join public.site_projects p on p.id=sd.project_id and p.owner_user_id=sd.owner_user_id join auth.users u on u.id=sd.owner_user_id join public.site_package_releases pr on (pr.package_id,pr.package_version,pr.schema_version)=(sd.package_id,sd.package_version,sd.schema_version) where sd.package_id='tpl_biostudio_v1' and pr.is_active and p.status='draft' and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) and not private.finance_v2_prior_acquisition(u.id,null) and not exists(select 1 from private.bmw_affiliate_attributions a where a.referred_user_id=u.id) and private.test_checkout_state(p.id,u.id,clock_timestamp())='new' and private.site_legal_public_access_allowed(p.id) and private.site_legal_action_allowed(u.id,p.id,sd.id,sd.revision) order by sd.id loop
  begin perform private.commercial_test_assert_new_intent(candidate.owner_user_id,candidate.project_id,null);d:=candidate;chosen:=true;exit;exception when sqlstate '55000' then null;end;
 end loop;
 if not chosen then raise exception 'no eligible rehearsal draft';end if;
 actor:=d.owner_user_id;
 select a.id into strict partner from private.bmw_affiliates a join auth.users u on u.id=a.owner_user_id where a.status='active' and a.owner_user_id<>actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) order by a.id limit 1;
 insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at) values(actor,partner,clock_timestamp()-interval '1 hour',clock_timestamp()+interval '1 day');

 select u.id into strict outsider from auth.users u where u.id<>actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id) order by u.id limit 1;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 plan:=(public.finance_v2_owner_save_plan(null,0,'tpl_biostudio_v1','45 day acceptance',45,30000,25000,1500,true,'Rollback test only')->>'id')::uuid;
 second_plan:=(public.finance_v2_owner_save_plan(null,0,'tpl_biostudio_v1','60 day acceptance',60,35000,null,1500,true,'Rollback test only')->>'id')::uuid;
 wrong_plan:=(public.finance_v2_owner_save_plan(null,0,'tpl_skillbridge_education_v1','45 day acceptance',45,30000,null,1500,true,'Rollback test only')->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',actor::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
 q:=public.finance_v2_review_plan(d.id,plan,1);
 amount:=(q->>'amount_minor')::int;
 if q->>'days'<>'45' or q->>'currency'<>'INR' or q->>'payment_enabled'<>'false' or q->>'price_reason'<>'first_purchase' or amount<>25000 then raise exception 'price review mismatch';end if;
 insert into finance_v2_order_checks values('account-specific first purchase quote',true);
 begin perform public.finance_v2_review_plan(d.id,wrong_plan,1);raise exception 'template mismatch accepted';exception when serialization_failure then null;end;
 insert into finance_v2_order_checks values('different template plan rejected',true);
 begin perform public.finance_v2_reserve_order(d.id,plan,2,amount,d.revision,req);raise exception 'closed gate bypass';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_checkout_closed' then raise;end if;end;
 insert into finance_v2_order_checks values('closed payment gate denies new order',true);
 update private.finance_v2_checkout_release set enabled=true,provider_ready=true,fulfillment_ready=true,cutover_ready=true,pilot_account_id=actor,pilot_until=clock_timestamp()+interval '1 hour';
 if not private.finance_v2_pilot_allowed(actor) or private.finance_v2_pilot_allowed(outsider) then raise exception 'pilot account fence incorrect';end if;
 insert into finance_v2_order_checks values('pilot enabled only for designated account',true);
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 changed:=public.finance_v2_owner_save_plan(plan,1,d.package_id,'45 day acceptance',45,32000,27000,2500,true,'Rollback price change before reservation');
 if changed->>'revision'<>'2' then raise exception 'plan update failed';end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
 begin perform public.finance_v2_reserve_order(d.id,plan,1,25000,d.revision,req);raise exception 'stale price accepted';exception when serialization_failure then null;end;
 q:=public.finance_v2_review_plan(d.id,plan,2);
 if q->>'amount_minor'<>'27000' or q->>'regular_minor'<>'32000' then raise exception 'new price not reflected';end if;
 amount:=27000;
 insert into finance_v2_order_checks values('owner price edit updates quote and rejects stale reservation',true);
 begin perform public.finance_v2_reserve_order(d.id,plan,2,1,d.revision,req);raise exception 'tampered amount accepted';exception when serialization_failure then null;end;
 insert into finance_v2_order_checks values('client supplied amount cannot lower price',true);
 begin perform public.finance_v2_reserve_order(d.id,plan,2,amount,d.revision+1,req);raise exception 'stale draft accepted';exception when serialization_failure then null;when sqlstate '55000' then if sqlerrm<>'finance_v2_site_not_payable' then raise;end if;end;
 insert into finance_v2_order_checks values('changed draft rejected',true);
 o:=public.finance_v2_reserve_order(d.id,plan,2,amount,d.revision,req);
 if o->>'amount_minor'<>'27000' or o->>'days'<>'45' or o->>'payment_mode'<>'test' or o->>'status'<>'reserved' then raise exception 'snapshot mismatch';end if;
 insert into finance_v2_order_checks values('immutable order snapshot created',true);
 perform set_config('request.jwt.claim.sub',owner_id::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','aal','aal2')::text,true);
 changed:=public.finance_v2_owner_save_plan(plan,2,d.package_id,'45 day acceptance',45,40000,30000,0,true,'Rollback price change after reservation');
 if changed->>'revision'<>'3' then raise exception 'post reservation price update failed';end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
 replay:=public.finance_v2_reserve_order(d.id,plan,2,27000,d.revision,req);
 if replay is distinct from o then raise exception 'frozen order repriced';end if;
 insert into finance_v2_order_checks values('owner price edit cannot reprice existing reservation',true);



 update private.finance_v2_checkout_release set provider_ready=true;
 claim:=public.finance_v2_claim_provider((o->>'id')::uuid,actor);
 if claim->>'amount_minor'<>'27000' then raise exception 'provider claim repriced';end if;
 insert into finance_v2_order_checks values('provider receives frozen reserved price',true);
 update private.finance_v2_checkout_release set fulfillment_ready=false;
 if not public.finance_v2_attach_provider((o->>'id')::uuid,'order_fixture_fv2_1',claim->>'receipt',amount,'INR') then raise exception 'attach failed';end if;
 insert into finance_v2_fixture values(actor,d.project_id,d.id,d.revision,plan,second_plan,(o->>'id')::uuid,null);
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 begin perform public.finance_v2_fulfill((o->>'id')::uuid);raise exception 'closed fulfillment bypass';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_fulfillment_closed' then raise;end if;end;
 insert into finance_v2_order_checks values('fulfillment remains closed by default',true);
 update private.finance_v2_checkout_release set fulfillment_ready=true;
 begin perform public.finance_v2_fulfill((o->>'id')::uuid);raise exception 'no evidence bypass';exception when sqlstate '55000' then if sqlerrm<>'finance_v2_verified_capture_required' then raise;end if;end;
 insert into finance_v2_order_checks values('no publication without captured evidence',true);
 perform public.finance_v2_record_capture((o->>'id')::uuid,'order_fixture_fv2_1','pay_fixture_fv2_1',amount,'INR',clock_timestamp(),repeat('a',64));
 -- A rollback-only multi-statement SQL request shares statement_timestamp.
 -- Model a previous committed capture before the separate fulfillment request.
 update private.finance_v2_captures set recorded_at=statement_timestamp() where order_id=(o->>'id')::uuid;
end $$;
do $$declare x record; result jsonb; s private.finance_v2_settlements%rowtype;
begin
 select * into strict x from finance_v2_fixture;
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 result:=public.finance_v2_fulfill(x.order1);
 if result->>'applied'<>'true' then raise exception 'initial settlement failed';end if;
 select * into strict s from private.finance_v2_settlements where order_id=x.order1;
 if s.expires_at<>s.starts_at+interval '1080 hours' or not private.site_project_has_preview_entitlement(x.project) then raise exception 'first publication entitlement mismatch';end if;
 insert into finance_v2_order_checks values('first capture publishes exact purchased validity',true);
 if public.finance_v2_fulfill(x.order1)->>'applied'<>'false' then raise exception 'duplicate applied';end if;
 insert into finance_v2_order_checks values('settlement replay does not extend validity',true);
 begin update public.site_billing_accounts set amount_minor=1 where project_id=x.project;raise exception 'wrong billing accepted';exception when check_violation then null;end;
 insert into finance_v2_order_checks values('billing mirror cannot diverge from evidence',true);
end $$;
do $$declare x record; q jsonb; o jsonb; claim jsonb;
begin
 select * into strict x from finance_v2_fixture;
 perform set_config('request.jwt.claim.sub',x.actor::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',x.actor,'role','authenticated','aal','aal1')::text,true);
 q:=public.finance_v2_review_plan(x.draft,x.plan,3);
 if q->>'amount_minor'<>'40000' or q->>'price_reason'<>'regular' then raise exception 'first offer repeated';end if;
 insert into finance_v2_order_checks values('verified V2 purchase consumes first purchase eligibility',true);
 o:=public.finance_v2_reserve_order(x.draft,x.second_plan,1,35000,x.draft_revision,gen_random_uuid());
 claim:=public.finance_v2_claim_provider((o->>'id')::uuid,x.actor);
 if not public.finance_v2_attach_provider((o->>'id')::uuid,'order_fixture_fv2_2',claim->>'receipt',35000,'INR') then raise exception 'renewal attach failed';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 perform public.finance_v2_record_capture((o->>'id')::uuid,'order_fixture_fv2_2','pay_fixture_fv2_2',35000,'INR',clock_timestamp(),repeat('b',64));
 update private.finance_v2_captures set recorded_at=statement_timestamp() where order_id=(o->>'id')::uuid;
 update finance_v2_fixture set order2=(o->>'id')::uuid;
end $$;
do $$declare x record; result jsonb; first_s private.finance_v2_settlements%rowtype; second_s private.finance_v2_settlements%rowtype;
begin
 select * into strict x from finance_v2_fixture;
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 result:=public.finance_v2_fulfill(x.order2);
 select * into strict first_s from private.finance_v2_settlements where order_id=x.order1;
 select * into strict second_s from private.finance_v2_settlements where order_id=x.order2;
 if result->>'applied'<>'true' or second_s.starts_at<>first_s.expires_at or second_s.expires_at<>first_s.expires_at+interval '1440 hours' or second_s.prior_order_id<>first_s.order_id or second_s.coverage_starts_at<>first_s.coverage_starts_at or not private.site_project_has_preview_entitlement(x.project) then raise exception 'renewal coverage mismatch';end if;
 insert into finance_v2_order_checks values('renewal adds 60 days after existing 45 days',true);
 if public.finance_v2_fulfill(x.order1)->>'applied'<>'false' or public.finance_v2_fulfill(x.order2)->>'applied'<>'false' then raise exception 'renewal replay applied';end if;
 if (select billing_period_end from public.site_billing_accounts where project_id=x.project)<>second_s.expires_at then raise exception 'replay changed expiry';end if;
 insert into finance_v2_order_checks values('old and current settlement replay preserves latest expiry',true);
end $$;
do $$declare x record;begin
 select * into strict x from finance_v2_fixture;
 if (select count(*) from private.finance_v2_affiliate_snapshots where order_id in (x.order1,x.order2))<>2 then raise exception 'reservation did not freeze attribution';end if;
 if (select count(*) from private.finance_v2_first_acquisitions where account_id=x.actor and order_id=x.order1)<>1 then raise exception 'first acquisition missing or repeated';end if;
 if not exists(select 1 from private.finance_v2_affiliate_snapshots where order_id=x.order2 and eligibility='prior_purchase' and rate_bps=0) then raise exception 'renewal affiliate rate incorrect';end if;
 insert into finance_v2_order_checks values('real reservation and capture pipeline integrates first-purchase accounting',true);
end $$;
do $$declare x record; own uuid; r jsonb; row_data jsonb;begin
 select * into strict x from finance_v2_fixture;
 select id into strict own from public.profiles where platform_role='owner';
 perform set_config('request.jwt.claim.sub',own::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal2')::text,true);
 r:=public.finance_v2_owner_commission_review_queue(100,0);
 select j into strict row_data from jsonb_array_elements(r) j where j->>'order_id'=x.order1::text;
 if row_data->>'status'<>'cost_review_required' or row_data->>'rate_bps'<>'2500' or row_data->>'payable'<>'false' or row_data->>'captured_minor'<>'27000' then raise exception 'review queue incorrect';end if;
 insert into finance_v2_order_checks values('settled referred acquisition enters review queue once',true);
 r:=public.finance_v2_owner_review_commission_cost(x.order1,0,3000,600,'fixture invoice 001','Rollback accounting verification');
 if r->>'net_base_minor'<>'23400' or r->>'commission_minor'<>'5850' or r->>'payable'<>'false' then raise exception 'net amount incorrect';end if;
 insert into finance_v2_order_checks values('net commission subtracts sales tax and total gateway cost once',true);
 begin perform public.finance_v2_owner_review_commission_cost(x.order1,0,3000,600,'fixture invoice 001','Rollback stale revision');raise exception 'stale revision accepted';exception when serialization_failure then null;end;
 begin perform public.finance_v2_owner_review_commission_cost(x.order1,1,27000,1,'fixture invoice 001','Rollback excess cost');raise exception 'excess cost accepted';exception when check_violation then null;end;
 insert into finance_v2_order_checks values('stale revision and impossible deductions rejected',true);
 r:=public.finance_v2_owner_review_commission_cost(x.order1,1,3001,600,'fixture invoice 002','Rollback cost correction');
 if r->>'commission_minor'<>'5849' or r->>'revision'<>'2' then raise exception 'round down or revision failure';end if;
 insert into finance_v2_order_checks values('cost correction preserves revision history and rounds down paise',true);
 begin perform public.finance_v2_owner_review_commission_cost(x.order2,0,0,0,'fixture invoice 003','Rollback renewal attempt');raise exception 'renewal credited';exception when no_data_found then null;end;
 insert into finance_v2_order_checks values('renewal cannot create second commission',true);
 perform set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 perform public.finance_v2_record_provider_review(x.order1,'pay_fixture_fv2_1','refund_status_unconfirmed',repeat('d',64));
 perform set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal2')::text,true);
 begin perform public.finance_v2_owner_review_commission_cost(x.order1,2,0,0,'fixture invoice 004','Rollback review hold');raise exception 'hold bypass';exception when sqlstate '55000' then null;end;
 select j into strict row_data from jsonb_array_elements(public.finance_v2_owner_commission_review_queue(100,0)) j where j->>'order_id'=x.order1::text;
 if row_data->>'status'<>'financial_review' or row_data->>'payable'<>'false' then raise exception 'queue hold missing';end if;
 insert into finance_v2_order_checks values('adverse provider review blocks cost approval and payout',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal1')::text,true);
 begin perform public.finance_v2_owner_commission_review_queue(100,0);raise exception 'MFA bypass';exception when insufficient_privilege then null;end;
 insert into finance_v2_order_checks values('commission queue requires owner MFA',true);
end $$;
select * from finance_v2_order_checks order by label;
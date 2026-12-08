begin;
do $$
declare a uuid:='10000000-0000-0000-0000-000000000001'; b uuid:='10000000-0000-0000-0000-000000000002'; c uuid:='10000000-0000-0000-0000-000000000003'; o uuid:='20000000-0000-0000-0000-000000000001'; partner uuid; code text; commission uuid; x uuid;
begin
 insert into auth.users(id) values(a),(b),(c);
 perform set_config('fixture.uid',a::text,true);
 begin perform private.bmw_affiliate_register(); raise exception 'disabled registration accepted'; exception when insufficient_privilege then null; end;
 update private.bmw_affiliate_program_settings set enabled=true,operator_enabled=true,accrual_enabled=true;
 partner:=private.bmw_affiliate_register();
 if partner is distinct from private.bmw_affiliate_register() then raise exception 'registration not idempotent';end if;
 select referral_code into code from private.bmw_affiliates where id=partner;
 perform set_config('fixture.owner','yes',true);
 perform private.bmw_affiliate_transition_account(partner,'pending','active','fixture approval');
 if private.bmw_affiliate_attribute(code) then raise exception 'self referral accepted';end if;
 perform set_config('fixture.uid',b::text,true);
 perform set_config('fixture.owner','no',true);
 if not private.bmw_affiliate_attribute(code) then raise exception 'valid attribution rejected';end if;
 if private.bmw_affiliate_attribute(code) then raise exception 'duplicate attribution accepted';end if;
 insert into private.site_publishing_orders(id,owner_user_id,payment_mode,status,paid_at,currency,provider_order_id,provider_payment_id,amount_minor) values(o,b,'test','paid',now(),'INR','order_fixture','pay_fixture',30000);
 if private.bmw_affiliate_record_verified_order(o) is not null then raise exception 'test commission accepted';end if;
 update private.site_publishing_orders set payment_mode='live' where id=o;
 if private.bmw_affiliate_record_verified_order(o) is not null then raise exception 'unverified commission accepted';end if;
 insert into private.site_publishing_payment_evidence(order_id,payment_mode,provider_order_id,provider_payment_id,amount_minor,currency,processing_status,processed_at) values(o,'live','order_fixture','pay_fixture',30000,'INR','processed',now());
 update private.bmw_affiliate_program_settings set accrual_enabled=false;
 if private.bmw_affiliate_record_verified_order(o) is not null then raise exception 'closed accrual accepted';end if;
 update private.bmw_affiliate_program_settings set accrual_enabled=true;
 insert into private.site_live_payment_upgrade_orders values(gen_random_uuid(),b,'paid',now()-interval '1 day');
 if private.bmw_affiliate_record_verified_order(o) is not null then raise exception 'historical upgrade commission accepted';end if;
 delete from private.site_live_payment_upgrade_orders where owner_user_id=b;
 commission:=private.bmw_affiliate_record_verified_order(o);
 if commission is null then raise exception 'verified commission missing';end if;
 if commission is distinct from private.bmw_affiliate_record_verified_order(o) then raise exception 'commission retry mismatch';end if;
 if not exists(select 1 from private.bmw_affiliate_reconcile_order_batch(null,null,1) r where r.order_id=o and r.commission_id=commission) then raise exception 'batch reconciliation failed';end if;
 if exists(select 1 from private.bmw_affiliate_reconcile_order_batch(now(),o,1)) then raise exception 'batch cursor repeated order';end if;
 begin perform private.bmw_affiliate_reconcile_order_batch(null,null,51);raise exception 'unbounded batch accepted';exception when invalid_parameter_value then null;end;
 if not exists(select 1 from private.bmw_affiliate_commissions where id=commission and commission_minor=6000 and status='held') then raise exception 'commission incorrect';end if;
 begin perform private.bmw_affiliate_owner_queue();raise exception 'nonowner admitted';exception when insufficient_privilege then null;end;
 perform set_config('fixture.uid',a::text,true);
 begin perform private.bmw_affiliate_request_withdrawal();raise exception 'disabled withdrawal accepted';exception when insufficient_privilege then null;end;
 if not exists(select 1 from private.bmw_affiliate_dashboard() where held_minor=6000 and not withdrawals_enabled) then raise exception 'dashboard mismatch';end if;
 if private.bmw_affiliate_record_verified_clearance('pay_fixture','order_fixture',30000,now(),repeat('b',64)) then raise exception 'closed clearance accepted';end if;
 update private.bmw_affiliate_program_settings set provider_clearance_enabled=true;
 if private.bmw_affiliate_record_verified_clearance('pay_fixture','order_other',30000,now(),repeat('b',64)) then raise exception 'wrong provider order accepted';end if;
 if not private.bmw_affiliate_record_verified_clearance('pay_fixture','order_fixture',30000,now(),repeat('b',64)) then raise exception 'verified candidate clearance missing';end if;
 update private.bmw_affiliate_program_settings set provider_clearance_enabled=false;
 if not private.bmw_affiliate_block_payment_clearance('pay_fixture') then raise exception 'clearance block returned false';end if;
 if exists(select 1 from private.bmw_affiliate_payment_clearance where commission_id=commission and clear) then raise exception 'uncertain provider state did not revoke clearance';end if;
 if private.bmw_affiliate_block_payment_clearance('pay_unknown') then raise exception 'unknown payment was accepted';end if;
 update private.bmw_affiliate_program_settings set provider_clearance_enabled=true;
 if private.bmw_affiliate_record_verified_clearance('pay_fixture','order_fixture',30000,now(),repeat('c',64)) then raise exception 'stale scan restored blocked clearance';end if;
 update private.bmw_affiliate_program_settings set provider_clearance_enabled=false;
 update private.bmw_affiliate_payment_clearance set clear=true where commission_id=commission;
 x:=private.bmw_affiliate_record_verified_adjustment('pay_fixture','evt_fixture','rfnd_fixture','refund',1000,'INR','live',repeat('a',64),now());
 if x is null or x is distinct from private.bmw_affiliate_record_verified_adjustment('pay_fixture','evt_fixture','rfnd_fixture','refund',1000,'INR','live',repeat('a',64),now()) then raise exception 'adjustment retry mismatch';end if;
 if exists(select 1 from private.bmw_affiliate_payment_clearance where commission_id=commission and clear) then raise exception 'refund clearance not revoked';end if;
 begin perform private.bmw_affiliate_record_verified_adjustment('pay_fixture','evt_fixture','rfnd_fixture','refund',2000,'INR','live',repeat('a',64),now());raise exception 'adjustment conflict accepted';exception when check_violation then null;end;
 begin perform private.bmw_affiliate_record_verified_adjustment('pay_fixture','evt_test','rfnd_test','refund',1000,'INR','test',repeat('a',64),now());raise exception 'test adjustment accepted';exception when invalid_parameter_value then null;end;
 if not exists(select 1 from private.bmw_affiliate_commissions where id=commission and status='reversed') then raise exception 'refund reversal missing';end if;
 x:=private.bmw_affiliate_record_verified_adjustment('pay_fixture','dispute:disp_fixture','disp_fixture','chargeback',2000,'INR','live',repeat('d',64),now());
 if x is null or x is distinct from private.bmw_affiliate_record_verified_adjustment('pay_fixture','dispute:disp_fixture','disp_fixture','chargeback',2000,'INR','live',repeat('d',64),now()) then raise exception 'chargeback retry mismatch';end if;
 if (select count(*) from private.bmw_affiliate_payment_adjustments where commission_id=commission and kind='chargeback')<>1 then raise exception 'chargeback audit mismatch';end if;
end $$;
do $$begin
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname like 'bmw_affiliate_%' and c.relkind='r' and (not c.relrowsecurity or has_table_privilege('authenticated',c.oid,'SELECT') or has_table_privilege('anon',c.oid,'INSERT'))) then raise exception 'affiliate table exposure';end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname like 'bmw_affiliate_%' and (has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('service_role',p.oid,'EXECUTE'))) then raise exception 'affiliate routine exposure';end if;
end$$;
-- Simulated mature commissions and independently recorded transfer; no real money.
do $fixture$
declare a uuid:=gen_random_uuid(); b uuid; partner uuid; code text; cid uuid; pid uuid; adj uuid; x_dummy uuid; i integer;
begin
 insert into auth.users(id) values(a);
 perform set_config('fixture.uid',a::text,true);
 perform set_config('fixture.owner','yes',true);
 partner:=private.bmw_affiliate_register();
 perform private.bmw_affiliate_transition_account(partner,'pending','active','fixture approval');
 select referral_code into code from private.bmw_affiliates where id=partner;
 update private.bmw_affiliate_program_settings set withdrawals_enabled=true;
 for i in 1..3 loop
 b:=gen_random_uuid();
 insert into auth.users(id) values(b);
 perform set_config('fixture.uid',b::text,true);
 if not private.bmw_affiliate_attribute(code) then raise exception 'fixture attribution failed';end if;
 update private.bmw_affiliate_attributions set attributed_at=now()-interval '20 days',expires_at=now()+interval '10 days' where referred_user_id=b;
 insert into private.bmw_affiliate_commissions(affiliate_id,referred_user_id,provider_payment_id,payment_mode,currency,eligible_amount_minor,captured_at,eligible_after)
 values(partner,b,'pay_payout_fixture_'||i,'live','INR',120000,now()-interval '19 days',now()-interval '4 days') returning id into cid;
 perform set_config('fixture.uid',a::text,true);
 if not exists(select 1 from public.bmw_affiliate_owner_commissions() where commission_id=cid and not can_approve) then raise exception 'uncleared review status missing';end if;
 if public.bmw_affiliate_owner_approve_commission(cid) then raise exception 'approval without clearance';end if;
 insert into private.bmw_affiliate_payment_clearance values(cid,now(),'pay_payout_fixture_'||i,repeat('b',64),true);
 if not exists(select 1 from public.bmw_affiliate_owner_commissions() where commission_id=cid and can_approve) then raise exception 'cleared review status missing';end if;
 if not public.bmw_affiliate_owner_approve_commission(cid) then raise exception 'clear commission approval failed';end if;
 end loop;
 if not exists(select 1 from private.bmw_affiliate_withdrawal_status() where available_minor=72000 and not request_enabled and not destination_verified and minimum_minor=50000) then raise exception 'unverified destination status mismatch';end if;
 begin perform private.bmw_affiliate_request_withdrawal();raise exception 'unverified withdrawal accepted';exception when check_violation then null;end;
 x_dummy:=private.bmw_affiliate_record_verified_destination(partner,'fixture-destination-001','***@fixture',repeat('e',64),now());
 if not exists(select 1 from private.bmw_affiliate_withdrawal_status() where available_minor=72000 and request_enabled and destination_verified and destination_label='***@fixture' and minimum_minor=50000) then raise exception 'verified withdrawable balance mismatch';end if;
 pid:=private.bmw_affiliate_request_withdrawal();
 if not exists(select 1 from private.bmw_affiliate_withdrawal_status() where open_request_id=pid and not request_enabled and available_minor=0) then raise exception 'reserved balance incorrectly available';end if;
 if pid is distinct from private.bmw_affiliate_request_withdrawal() then raise exception 'withdrawal retry mismatch';end if;
 if not exists(select 1 from private.bmw_affiliate_payouts where id=pid and amount_minor=72000) then raise exception 'payout total incorrect';end if;
 perform private.bmw_affiliate_review_payout(pid,'requested','cancelled');
 if exists(select 1 from private.bmw_affiliate_payout_reservations where payout_id=pid) then raise exception 'reservation not released';end if;
 pid:=private.bmw_affiliate_request_withdrawal();
 -- Destination binding cannot be fabricated by an application role.
 -- A verified destination cannot be replaced while an open request exists.
 begin perform private.bmw_affiliate_record_verified_destination(partner,'fixture-provider-001','***@fixture',repeat('e',64),now());raise exception 'destination changed during open payout';exception when check_violation then null;end;
 -- Initial destination was verified before requesting; replacement remains forbidden.
 if private.bmw_affiliate_bind_payout_destination(pid) is distinct from private.bmw_affiliate_bind_payout_destination(pid) then raise exception 'destination binding retry mismatch';end if;
 update private.bmw_affiliate_verified_destinations set revoked_at=now() where affiliate_id=partner;
 insert into private.bmw_affiliate_verified_destinations(affiliate_id,provider_reference,masked_label,verification_sha256,verified_at)
 values(partner,'fixture-destination-002','***@fixture',repeat('f',64),now());
 begin perform private.bmw_affiliate_bind_payout_destination(pid);raise exception 'revoked destination silently replaced';exception when check_violation then null;end;
 begin perform private.bmw_affiliate_review_payout(pid,'requested','reviewing');raise exception 'review with revoked destination accepted';exception when check_violation then null;end;
 perform private.bmw_affiliate_review_payout(pid,'requested','cancelled');
 x_dummy:=private.bmw_affiliate_record_verified_destination(partner,'fixture-provider-003','***@verified',repeat('9',64),now());
 if x_dummy is null then raise exception 'verified destination missing';end if;
 if x_dummy is distinct from private.bmw_affiliate_record_verified_destination(partner,'fixture-provider-003','***@verified',repeat('9',64),now()) then raise exception 'destination retry mismatch';end if;
 if (select count(*) from private.bmw_affiliate_verified_destinations where affiliate_id=partner and revoked_at is null)<>1 then raise exception 'multiple active destinations';end if;
 pid:=private.bmw_affiliate_request_withdrawal();
 if public.bmw_affiliate_owner_review_payout(pid,'requested','reviewing')<>'reviewing' then raise exception 'review wrapper failed';end if;
 if private.bmw_affiliate_worker_payout_context(pid)->>'fundAccountId' is distinct from 'fixture-provider-003' or (private.bmw_affiliate_worker_payout_context(pid)->>'amountMinor')::bigint<>72000 then raise exception 'payout worker context mismatch';end if;
 begin perform public.bmw_affiliate_owner_settle_payout(pid);raise exception 'settlement without evidence accepted';exception when check_violation then null;end;
 insert into private.bmw_affiliate_payment_adjustments(commission_id,provider_event_id,provider_adjustment_id,kind,amount_minor,currency,payment_mode,payload_sha256,occurred_at)
 values(cid,'evt_late_fixture','rfnd_late_fixture','refund',120000,'INR','live',repeat('c',64),now()) returning id into adj;
 perform private.bmw_affiliate_apply_recorded_adjustment(adj);
 insert into private.bmw_affiliate_transfer_evidence(payout_id,bank_reference,amount_minor,currency,destination_verified,destination_id,evidence_sha256,transferred_at,verified_at)
 select pid,'BANK-FIXTURE-0001',72000,'INR',true,id,repeat('d',64),now(),now() from private.bmw_affiliate_verified_destinations where affiliate_id=partner and revoked_at is not null order by verified_at,id limit 1;
 begin perform private.bmw_affiliate_settle_recorded_transfer(pid);raise exception 'wrong transfer destination accepted';exception when check_violation then null;end;
 delete from private.bmw_affiliate_transfer_evidence where payout_id=pid;
 if not private.bmw_affiliate_record_verified_transfer(pid,(select destination_id from private.bmw_affiliate_payout_destinations where payout_id=pid),'BANK-FIXTURE-0001',72000,repeat('d',64),now()) then raise exception 'trusted transfer ingestion failed';end if;
 if not private.bmw_affiliate_record_verified_transfer(pid,(select destination_id from private.bmw_affiliate_payout_destinations where payout_id=pid),'BANK-FIXTURE-0001',72000,repeat('d',64),now()) then raise exception 'trusted transfer retry failed';end if;
 begin perform private.bmw_affiliate_record_verified_transfer(pid,(select destination_id from private.bmw_affiliate_payout_destinations where payout_id=pid),'BANK-FIXTURE-0002',72000,repeat('d',64),now());raise exception 'transfer evidence overwritten';exception when check_violation then null;end;
 if not public.bmw_affiliate_owner_settle_payout(pid) or not public.bmw_affiliate_owner_settle_payout(pid) then raise exception 'settlement retry failed';end if;
 if not exists(select 1 from private.bmw_affiliate_recovery_debts where commission_id=cid and amount_minor=24000) then raise exception 'late refund recovery missing';end if;
 if (select count(*) from private.bmw_affiliate_payout_events where payout_id=pid and next_status='paid')<>1 then raise exception 'duplicate settlement audit';end if;
end $fixture$;
-- Manual UPI lane: independently segregated fixture; no real transfer.
do $manual$
declare a uuid:=gen_random_uuid();b uuid;partner uuid;req uuid;pid uuid;cid uuid;i integer;t timestamptz:=now();prepared jsonb;queue jsonb;
begin
 insert into auth.users(id) values(a);
 perform set_config('fixture.uid',a::text,true);
 perform set_config('fixture.owner','yes',true);
 partner:=private.bmw_affiliate_register();
 perform private.bmw_affiliate_transition_account(partner,'pending','active','manual fixture approval');
 update private.bmw_affiliate_program_settings set manual_payout_enabled=true,withdrawals_enabled=true;
 req:=public.bmw_affiliate_submit_manual_destination('fixturemanual@bank',true);
 if req is distinct from public.bmw_affiliate_submit_manual_destination('fixturemanual@bank',true) then raise exception 'manual submission retry mismatch';end if;
 perform set_config('fixture.aal','aal1',true);
 begin perform public.bmw_affiliate_owner_review_manual_destination(req,true,true);raise exception 'AAL1 review accepted';exception when insufficient_privilege then null;end;
 perform set_config('fixture.aal','aal2',true);
 if public.bmw_affiliate_owner_review_manual_destination(req,true,true)<>'approved' then raise exception 'manual destination review failed';end if;
 for i in 1..3 loop
 b:=gen_random_uuid();insert into auth.users(id) values(b);
 insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at) values(b,partner,now()-interval '20 days',now()+interval '10 days');
 insert into private.bmw_affiliate_commissions(affiliate_id,referred_user_id,provider_payment_id,payment_mode,currency,eligible_amount_minor,captured_at,eligible_after,status) values(partner,b,'pay_manual_fixture_'||i,'live','INR',120000,now()-interval '19 days',now()-interval '4 days','approved') returning id into cid;
 insert into private.bmw_affiliate_payment_clearance values(cid,now(),'pay_manual_fixture_'||i,repeat('a',64),true);
 end loop;
 pid:=private.bmw_affiliate_request_withdrawal();
 queue:=public.bmw_affiliate_owner_manual_queue();
 if (queue->>'pending_count')::integer<1 or not exists(select 1 from jsonb_array_elements(queue->'requests') r where r->>'payout_id'=pid::text and (r->>'clearance_ready')::boolean and (r->>'amount_minor')::bigint=72000) then raise exception 'manual payable queue mismatch';end if;
 perform private.bmw_affiliate_review_payout(pid,'requested','reviewing');
 if private.bmw_affiliate_worker_payout_context(pid) is not null then raise exception 'manual payout leaked to provider context';end if;
 prepared:=public.bmw_affiliate_owner_prepare_manual_transfer(pid);
 if prepared->>'vpa'<>'fixturemanual@bank' or (prepared->>'amount_minor')::bigint<>72000 or (prepared->>'already_prepared')::boolean then raise exception 'manual preparation mismatch';end if;
 if not (public.bmw_affiliate_owner_prepare_manual_transfer(pid)->>'already_prepared')::boolean then raise exception 'manual duplicate preparation not disclosed';end if;
 begin perform public.bmw_affiliate_owner_confirm_manual_transfer(pid,'MANUALFIXTURE001',71000,t,true);raise exception 'wrong amount accepted';exception when check_violation then null;end;
 if not public.bmw_affiliate_owner_confirm_manual_transfer(pid,'MANUALFIXTURE001',72000,t,true) or not public.bmw_affiliate_owner_confirm_manual_transfer(pid,'MANUALFIXTURE001',72000,t,true) then raise exception 'manual payment retry failed';end if;
 if not exists(select 1 from private.bmw_affiliate_payouts where id=pid and status='paid' and bank_reference='MANUALFIXTURE001') or (select count(*) from private.bmw_affiliate_manual_transfers where payout_id=pid)<>1 or exists(select 1 from private.bmw_affiliate_transfer_evidence where payout_id=pid) then raise exception 'manual evidence isolation failed';end if;
 if not exists(select 1 from public.bmw_affiliate_customer_payout_history() where payout_id=pid and payout_status='paid' and evidence_source='owner_manual') then raise exception 'customer payout history missing';end if;
 perform set_config('fixture.uid',b::text,true);perform set_config('fixture.owner','no',true);
 if exists(select 1 from public.bmw_affiliate_customer_payout_history()) then raise exception 'cross-account history leak';end if;
 begin perform public.bmw_affiliate_owner_manual_queue();raise exception 'nonowner queue allowed';exception when insufficient_privilege then null;end;
end $manual$;
-- All draft API wrappers must remain uncallable by application roles.
do $api$
declare n integer;
begin
 select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and p.proname like 'bmw_affiliate_%';
 if n<>20 then raise exception 'affiliate public API count mismatch: %',n;end if;
 if exists(select 1 from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and p.proname like 'bmw_affiliate_%' and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('service_role',p.oid,'EXECUTE'))) then raise exception 'affiliate public wrapper exposed';end if;
end $api$;
-- Hosted owner helper may check role only. Explicit JWT assurance must still deny AAL1.
select set_config('fixture.owner','yes',true);
select set_config('fixture.aal','aal1',true);
do $aal$
begin
 begin perform private.bmw_affiliate_require_operator();raise exception 'AAL1 owner allowed';exception when insufficient_privilege then null;end;
end $aal$;
select set_config('fixture.aal','aal2',true);
-- Exercise future customer grants only inside this disposable rollback fixture.
grant execute on function public.bmw_affiliate_register(),public.bmw_affiliate_attribute(text),public.bmw_affiliate_dashboard() to authenticated;
grant execute on function public.bmw_affiliate_owner_applications(integer,timestamptz,uuid) to authenticated;
insert into auth.users(id) values('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
select set_config('fixture.uid','10000000-0000-4000-8000-000000000001',true);
select set_config('fixture.owner','no',true);
set local role authenticated;
do $customer$
begin
 if exists(select 1 from public.bmw_affiliate_dashboard()) then raise exception 'new customer dashboard not empty';end if;
 if public.bmw_affiliate_register() is null then raise exception 'customer registration failed';end if;
 if not exists(select 1 from public.bmw_affiliate_dashboard() where affiliate_status='pending' and referral_code is null) then raise exception 'pending account not isolated';end if;
 begin perform public.bmw_affiliate_owner_applications();raise exception 'nonowner API permitted';exception when insufficient_privilege then null;end;
end $customer$;
select set_config('fixture.uid','10000000-0000-4000-8000-000000000002',true);
do $other$
begin
 if exists(select 1 from public.bmw_affiliate_dashboard()) then raise exception 'cross-account dashboard leak';end if;
end $other$;
reset role;
rollback;

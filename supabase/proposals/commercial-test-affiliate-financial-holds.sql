-- Review-only Test Mode candidate. Install after payout simulation, verified
-- refund and dispute proposals. No actual payout grants or transfers.
begin;

-- Incoming evidence writers already acquire the customer account/project locks.
-- Acquire the same affiliate lock as payout reservation and completion before
-- making ordinary-payment evidence visible. Payout writers must not acquire
-- customer account/project locks while holding this affiliate lock.
create function private.commercial_test_lock_affiliate_evidence()
returns trigger language plpgsql security definer set search_path='' as $$
declare purchase uuid; partner uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then
  raise exception 'commercial_requires_read_committed';
 end if;
 if tg_table_name='commercial_test_dispute_events' then
  if new.lane<>'ordinary' then return new; end if;
  purchase:=new.purchase_id;
 else
  purchase:=new.order_id;
 end if;
 for partner in
  select s.affiliate_id from private.commercial_test_affiliate_snapshots s where s.order_id=purchase and s.affiliate_id is not null
  union
  select c.affiliate_id from private.commercial_test_commission_simulations c where c.order_id=purchase
  order by 1
 loop
  perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||partner::text,0));
 end loop;
 return new;
end $$;
revoke all on function private.commercial_test_lock_affiliate_evidence() from public,anon,authenticated,service_role;
create trigger commercial_affiliate_refund_lock before insert on private.commercial_test_verified_refunds
 for each row execute function private.commercial_test_lock_affiliate_evidence();
create trigger commercial_affiliate_dispute_lock before insert on private.commercial_test_dispute_events
 for each row execute function private.commercial_test_lock_affiliate_evidence();

-- Verified provider refunds, not synthetic adjustments, determine gross review
-- accounting. Require exact correspondence to the simulation adjustment ledger
-- before any new simulated payout; never double-count the same refund.
create or replace view private.commercial_test_commission_simulation_balances with (security_invoker=true) as
 select c.order_id,c.affiliate_id,c.captured_minor,c.rate_bps,
 coalesce(r.refunded_minor,0)::bigint refunded_minor,
 c.captured_minor::bigint*c.rate_bps/10000 original_minor,
 (c.captured_minor-coalesce(r.refunded_minor,0))*c.rate_bps/10000 net_minor,
 c.captured_minor::bigint*c.rate_bps/10000-(c.captured_minor-coalesce(r.refunded_minor,0))*c.rate_bps/10000 reversed_minor,
 coalesce(r.refund_count,0)::bigint refund_count,
 coalesce(v.candidate_status='basis_and_refund_validation_required' and v.amount_minor=c.captured_minor and v.rate_bps=c.rate_bps and v.payable=false and v.gross_simulated_commission_minor=c.captured_minor::bigint*c.rate_bps/10000,false)
 and coalesce(r.refunded_minor,0) between 0 and c.captured_minor
 and not exists(select 1 from private.commercial_test_dispute_events d where d.lane='ordinary' and d.purchase_id=c.order_id)
 and not exists(
  select 1 from private.commercial_test_verified_refunds f
  where f.order_id=c.order_id and not exists(
   select 1 from private.commercial_test_refund_simulations a where a.adjustment_id=f.refund_id and a.order_id=f.order_id and a.provider_payment_id=f.provider_payment_id and a.amount_minor=f.amount_minor))
 and not exists(
  select 1 from private.commercial_test_refund_simulations a
  where a.order_id=c.order_id and not exists(
   select 1 from private.commercial_test_verified_refunds f where f.refund_id=a.adjustment_id and f.order_id=a.order_id and f.provider_payment_id=a.provider_payment_id and f.amount_minor=a.amount_minor))
 as evidence_clear
 from private.commercial_test_commission_simulations c
 left join private.commercial_test_affiliate_candidates v on v.order_id=c.order_id and v.affiliate_id=c.affiliate_id
 left join lateral (select sum(f.amount_minor) refunded_minor,count(*) refund_count from private.commercial_test_verified_refunds f where f.order_id=c.order_id) r on true;
revoke all on private.commercial_test_commission_simulation_balances from public,anon,authenticated,service_role;

-- Independent backstop at the financial state transition. Preserve rejection,
-- historical payout records and idempotent replay of existing completed payouts.
create function private.commercial_test_guard_payout_financial_hold()
returns trigger language plpgsql security definer set search_path='' as $$
declare b record;
begin
 if tg_op='UPDATE' and new.status not in ('recorded_simulated','reviewing') then return new; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-simulation:'||new.affiliate_id::text,0));
 select * into strict b from private.commercial_test_simulation_balance(new.affiliate_id);
 if b.review_required then raise exception 'commercial_affiliate_financial_review_required';end if;
 if tg_op='INSERT' then
  if new.status<>'requested' or (new.amount_minor,new.commission_count,new.refund_count,new.net_at_request,new.already_recorded_minor)
   is distinct from (b.available_minor,b.commission_count,b.refund_count,b.net_minor,b.recorded_minor)
  then raise exception 'commercial_affiliate_payout_snapshot_changed';end if;
 elsif new.status='recorded_simulated' then
  if (new.commission_count,new.refund_count,new.net_at_request,new.already_recorded_minor,new.amount_minor)
   is distinct from (b.commission_count,b.refund_count,b.net_minor,b.recorded_minor,b.reserved_minor)
  then raise exception 'commercial_affiliate_payout_snapshot_changed';end if;
 end if;
 return new;
end $$;
revoke all on function private.commercial_test_guard_payout_financial_hold() from public,anon,authenticated,service_role;
create trigger commercial_affiliate_payout_financial_hold before insert or update on private.commercial_test_payout_simulations
 for each row execute function private.commercial_test_guard_payout_financial_hold();
commit;

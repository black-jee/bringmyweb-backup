-- Phase 2B: private net withdrawal settlement core. Testing001 proposal only.
-- DO NOT INSTALL OR EXPOSE: old payout APIs must be retired atomically with the
-- future unified withdrawal workflow. This module records simulated receipts only.
-- It deliberately does not introduce a second public withdrawal entry point.
begin;
create table private.finance_v2_net_withdrawal_receipts(
 id uuid primary key,
 affiliate_id uuid not null,
 gross_minor bigint not null check(gross_minor>0),
 recovery_minor bigint not null check(recovery_minor>=0),
 cash_minor bigint not null check(cash_minor>=50000),
 evidence_token text not null check(evidence_token~'^[a-f0-9]{32}$'),
 reference text not null unique check(reference~'^SIM-NET-[A-Z0-9-]{8,70}$'),
 recorded_by uuid not null,
 recorded_at timestamptz not null default clock_timestamp(),
 check(cash_minor=gross_minor-recovery_minor)
);
create table private.finance_v2_net_withdrawal_items(
 receipt_id uuid not null references private.finance_v2_net_withdrawal_receipts(id),
 order_id uuid primary key references private.finance_v2_orders(id),
 cost_revision integer not null,
 gross_minor bigint not null check(gross_minor>0),
 foreign key(order_id,cost_revision) references private.finance_v2_commission_cost_reviews(order_id,revision)
);
alter table private.finance_v2_net_withdrawal_receipts enable row level security;
alter table private.finance_v2_net_withdrawal_items enable row level security;
revoke all on private.finance_v2_net_withdrawal_receipts,private.finance_v2_net_withdrawal_items from public,anon,authenticated,service_role;
create trigger finance_v2_net_receipt_immutable before update or delete on private.finance_v2_net_withdrawal_receipts for each row execute function private.finance_v2_refund_commission_immutable();
create trigger finance_v2_net_item_immutable before update or delete on private.finance_v2_net_withdrawal_items for each row execute function private.finance_v2_refund_commission_immutable();

-- Conservation rule: gross recovery = all historical cash actually recorded,
-- less current corrected commission on already consumed earnings. An offset
-- is not another cash payment. Recomputing from immutable receipts prevents
-- repeatedly deducting a debt which has already been recovered.
-- Candidate eligibility retains the existing hold, MFA/risk and cost rules.
-- Reconciled partial refunds use corrected earnings only if existing risk,
-- account-review, destination and maturity gates also allow the order.
create function private.finance_v2_net_withdrawal_quote(p_affiliate uuid,p_accounts uuid[])
returns jsonb language sql stable set search_path='' as $f$
 with acquired as (
  select a.order_id,a.account_id,private.finance_v2_refund_commission_position(a.order_id) position
  from private.finance_v2_first_acquisitions a
  where a.affiliate_id=p_affiliate and a.eligibility='referred' and a.account_id=any(p_accounts)
 ), consumed as (
  select a.*,p.amount_minor old_cash,n.receipt_id
  from acquired a
  left join private.finance_v2_test_payout_receipts p on p.order_id=a.order_id
  left join private.finance_v2_net_withdrawal_items n on n.order_id=a.order_id
  where p.order_id is not null or n.order_id is not null
 ), history as (
  select coalesce(sum(old_cash),0)::bigint+(select coalesce(sum(r.cash_minor),0)::bigint from private.finance_v2_net_withdrawal_receipts r where r.affiliate_id=p_affiliate) cash,
   coalesce(sum((position->>'corrected_minor')::bigint),0)::bigint corrected,
   coalesce(bool_or(position is null or position->>'corrected_minor' is null or (old_cash is not null and receipt_id is not null) or private.finance_v2_refund_request_hold(order_id)),false) blocked,
   coalesce(jsonb_agg(jsonb_build_object('order_id',order_id,'position',position,'old_cash',old_cash,'receipt_id',receipt_id) order by order_id),'[]'::jsonb) evidence
  from consumed
 ), candidates as (
  select x.order_id,x.account_id,x.cost_revision,(a.position->>'corrected_minor')::bigint amount_minor
  from private.finance_v2_withdrawable_test_items(p_affiliate) x
  join acquired a on a.order_id=x.order_id and a.account_id=x.account_id
  where not private.finance_v2_refund_request_hold(x.order_id)
   and (a.position->>'review_required')::boolean is false
   and (a.position->>'corrected_minor')::bigint between 1 and x.amount_minor
   and not exists(select 1 from private.finance_v2_net_withdrawal_items i where i.order_id=x.order_id)
 ), totals as (
  select coalesce(sum(amount_minor),0)::bigint gross,
   coalesce(jsonb_agg(to_jsonb(c) order by order_id),'[]'::jsonb) items
  from candidates c
 ), facts as (
  select h.cash,h.corrected,t.gross,greatest(0,h.cash-h.corrected) recovery,
    greatest(0,h.corrected-h.cash) credit,
    h.blocked or exists(select 1 from acquired a where (a.position->>'refunded_minor')::bigint>0 and (a.position->>'corrected_minor' is null or (a.position->>'review_required')::boolean is distinct from false)) or exists(select 1 from private.finance_v2_withdrawal_requests w where w.affiliate_id=p_affiliate and w.status in ('requested','approved')) as blocked,
    h.evidence,t.items
  from history h cross join totals t
 )
 select jsonb_build_object('affiliate_id',p_affiliate,'gross_minor',gross,'recovery_due_minor',recovery,
 'credit_review_minor',credit,'net_minor',greatest(0,gross-recovery),'review_required',blocked or credit>0,
 'eligible',not blocked and credit=0 and gross-recovery>=50000,
 'items',items,'token',md5(jsonb_build_array(p_affiliate,cash,corrected,gross,recovery,credit,blocked,evidence,items)::text))
 from facts
$f$;

-- Private simulation receipt only. Same affiliate -> customer lock order as
-- existing payout operations. All known referred customer accounts are locked,
-- not only the new earnings: refunds of already-paid orders change net recovery.
-- The exact quote must be revalidated at recording. No provider/bank action.
create function private.finance_v2_record_net_withdrawal_simulation(p_affiliate uuid,p_receipt uuid,p_token text,p_expected_cash bigint,p_reference text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=private.finance_v2_require_owner(); accounts uuid[]; customer uuid; q jsonb; r private.finance_v2_net_withdrawal_receipts%rowtype; n integer;
begin
 if p_affiliate is null or p_receipt is null or p_token is null or p_token!~'^[a-f0-9]{32}$' or p_expected_cash is null or p_expected_cash<50000 or p_reference is null or p_reference!~'^SIM-NET-[A-Z0-9-]{8,70}$' then raise exception 'net_withdrawal_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||p_affiliate::text,0));
 select * into r from private.finance_v2_net_withdrawal_receipts where id=p_receipt;
 if found then
  if (r.affiliate_id,r.evidence_token,r.cash_minor,r.reference) is distinct from (p_affiliate,p_token,p_expected_cash,p_reference) then raise exception 'net_withdrawal_receipt_conflict';end if;
  return jsonb_build_object('id',r.id,'cash_minor',r.cash_minor,'recovery_minor',r.recovery_minor,'duplicate',true,'simulation',true,'payable',false);
 end if;
 select array_agg(distinct a.account_id order by a.account_id) into accounts from private.finance_v2_first_acquisitions a where a.affiliate_id=p_affiliate and a.eligibility='referred';
 if accounts is null or cardinality(accounts)>1000 then raise exception 'net_withdrawal_scope_review';end if;
 foreach customer in array accounts loop
  perform pg_advisory_xact_lock(hashtextextended(customer::text,0));
 end loop;
 if accounts is distinct from (select array_agg(distinct a.account_id order by a.account_id) from private.finance_v2_first_acquisitions a where a.affiliate_id=p_affiliate and a.eligibility='referred') then raise exception 'net_withdrawal_scope_changed';end if;
 q:=private.finance_v2_net_withdrawal_quote(p_affiliate,accounts);
 if q->>'token' is distinct from p_token or (q->>'eligible')::boolean is distinct from true or (q->>'net_minor')::bigint is distinct from p_expected_cash then raise exception 'net_withdrawal_quote_changed';end if;
 if exists(select 1 from private.finance_v2_test_payout_receipts where reference=p_reference) or exists(select 1 from private.bmw_test_affiliate_payouts where reference=p_reference) or exists(select 1 from private.bmw_affiliate_payouts where bank_reference=p_reference) then raise exception 'net_withdrawal_reference_collision';end if;
 insert into private.finance_v2_net_withdrawal_receipts(id,affiliate_id,gross_minor,recovery_minor,cash_minor,evidence_token,reference,recorded_by)
 values(p_receipt,p_affiliate,(q->>'gross_minor')::bigint,(q->>'recovery_due_minor')::bigint,p_expected_cash,p_token,p_reference,actor) returning * into r;
 insert into private.finance_v2_net_withdrawal_items(receipt_id,order_id,cost_revision,gross_minor)
 select r.id,x.order_id,x.cost_revision,x.amount_minor from jsonb_to_recordset(q->'items') x(order_id uuid,account_id uuid,cost_revision integer,amount_minor bigint);
 get diagnostics n=row_count;
 if n<1 or (select sum(gross_minor) from private.finance_v2_net_withdrawal_items where receipt_id=r.id) is distinct from r.gross_minor then raise exception 'net_withdrawal_items_changed';end if;
 return jsonb_build_object('id',r.id,'cash_minor',r.cash_minor,'recovery_minor',r.recovery_minor,'duplicate',false,'simulation',true,'payable',false);
end $f$;
revoke all on function private.finance_v2_net_withdrawal_quote(uuid,uuid[]),private.finance_v2_record_net_withdrawal_simulation(uuid,uuid,text,bigint,text) from public,anon,authenticated,service_role;
commit;

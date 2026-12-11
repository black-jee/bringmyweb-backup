-- Phase 2A: verified refund commission adjustments. Testing001 proposal only.
-- No payout integration, debt netting, provider writes or deployment is authorized.
-- Activate only together with refund-specific holds, replacement withdrawal ledger,
-- independent refund evidence reconciliation and account-deletion retention.
begin;
create table private.finance_v2_refund_commission_adjustments(
 order_id uuid not null references private.finance_v2_orders(id),
 revision integer not null check(revision>0),
 cost_revision integer not null check(cost_revision>0),
 refunded_minor bigint not null check(refunded_minor>0),
 captured_minor integer not null check(captured_minor>0),
 retained_tax_minor integer not null check(retained_tax_minor>=0),
 retained_gateway_minor integer not null check(retained_gateway_minor>=0),
 rate_bps integer not null check(rate_bps between 0 and 5000),
 original_commission_minor bigint not null check(original_commission_minor>=0),
 corrected_commission_minor bigint not null check(corrected_commission_minor between 0 and original_commission_minor),
 evidence_reference text not null check(char_length(evidence_reference) between 5 and 180),
 reason text not null check(char_length(reason) between 8 and 1000),
 reviewed_by uuid not null,
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision),
 foreign key(order_id,cost_revision) references private.finance_v2_commission_cost_reviews(order_id,revision),
 check(refunded_minor<=captured_minor),
 check(retained_tax_minor::bigint+retained_gateway_minor<=captured_minor),
 check(corrected_commission_minor=least(original_commission_minor,greatest(0::bigint,captured_minor::bigint-refunded_minor-retained_tax_minor-retained_gateway_minor)*rate_bps/10000))
);
alter table private.finance_v2_refund_commission_adjustments enable row level security;
revoke all on private.finance_v2_refund_commission_adjustments from public,anon,authenticated,service_role;
create function private.finance_v2_refund_commission_immutable()
returns trigger language plpgsql set search_path='' as $f$
begin raise exception 'refund_commission_history_immutable' using errcode='55000';end $f$;
create trigger finance_v2_refund_commission_immutable before update or delete on private.finance_v2_refund_commission_adjustments for each row execute function private.finance_v2_refund_commission_immutable();

-- Record cumulative verified refund totals, not a delta per notification.
-- Partial refund retained tax/fees require accounting evidence. Never accept a
-- commission rate, original amount, or claimed refund total as authoritative input.
create function private.finance_v2_reconcile_refund_commission(p_order uuid,p_expected_revision integer,p_expected_cost_revision integer,p_expected_refunded bigint,p_retained_tax integer,p_retained_gateway integer,p_reference text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=private.finance_v2_require_owner(); o private.finance_v2_orders%rowtype; a private.finance_v2_first_acquisitions%rowtype; c private.finance_v2_commission_cost_reviews%rowtype; r private.finance_v2_refund_commission_adjustments%rowtype; total bigint; corrected bigint; prev integer; ref text:=btrim(coalesce(p_reference,'')); why text:=btrim(coalesce(p_reason,''));
begin
 if p_order is null or p_expected_revision is null or p_expected_revision<0 or p_expected_cost_revision is null or p_expected_cost_revision<1 or p_expected_refunded is null or p_expected_refunded<=0 or p_retained_tax is null or p_retained_tax<0 or p_retained_gateway is null or p_retained_gateway<0 or char_length(ref) not between 5 and 180 or char_length(why) not between 8 and 1000 then raise exception 'refund_commission_invalid';end if;
 select * into strict o from private.finance_v2_orders where id=p_order and payment_mode='test' and currency='INR';
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict a from private.finance_v2_first_acquisitions where order_id=o.id and account_id=o.account_id and eligibility='referred' and affiliate_id is not null;
 select * into strict c from private.finance_v2_commission_cost_reviews where order_id=o.id order by revision desc limit 1;
 if c.revision is distinct from p_expected_cost_revision or c.captured_minor is distinct from a.captured_minor or a.captured_minor is distinct from o.amount_minor or c.rate_bps is distinct from a.rate_bps or c.commission_minor is null then raise exception 'refund_commission_cost_changed';end if;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=o.id;
 if total<>p_expected_refunded or total>o.amount_minor then raise exception 'refund_commission_evidence_changed';end if;
 if p_retained_tax::bigint+p_retained_gateway>o.amount_minor then raise exception 'refund_commission_cost_invalid';end if;
 select * into r from private.finance_v2_refund_commission_adjustments where order_id=o.id order by revision desc limit 1;
 prev:=coalesce(r.revision,0);
 if prev>0 and r.refunded_minor>total then raise exception 'refund_commission_evidence_regressed';end if;
 if prev>0 and (r.cost_revision,r.refunded_minor,r.retained_tax_minor,r.retained_gateway_minor,r.evidence_reference,r.reason) is not distinct from (c.revision,total,p_retained_tax,p_retained_gateway,ref,why) and p_expected_revision in (prev,prev-1) then
  return jsonb_build_object('order_id',o.id,'revision',prev,'corrected_minor',r.corrected_commission_minor,'reversal_minor',r.original_commission_minor-r.corrected_commission_minor,'duplicate',true);
 end if;
 if prev<>p_expected_revision then raise exception 'refund_commission_revision_changed';end if;
 corrected:=least(c.commission_minor,greatest(0::bigint,o.amount_minor::bigint-total-p_retained_tax-p_retained_gateway)*a.rate_bps/10000);
 insert into private.finance_v2_refund_commission_adjustments(order_id,revision,cost_revision,refunded_minor,captured_minor,retained_tax_minor,retained_gateway_minor,rate_bps,original_commission_minor,corrected_commission_minor,evidence_reference,reason,reviewed_by)
 values(o.id,prev+1,c.revision,total,o.amount_minor,p_retained_tax,p_retained_gateway,a.rate_bps,c.commission_minor,corrected,ref,why,actor);
 return jsonb_build_object('order_id',o.id,'revision',prev+1,'corrected_minor',corrected,'reversal_minor',c.commission_minor-corrected,'duplicate',false);
end $f$;

-- Gross overpayment only. This deliberately does not expose a net withdrawable
-- balance. Future offsets must be reserved and recorded once, atomically.
-- NULL corrected_minor means unreconciled evidence, never zero or eligible.
create function private.finance_v2_refund_commission_position(p_order uuid)
returns jsonb language sql stable set search_path='' as $f$
 select jsonb_build_object('order_id',o.id,'refunded_minor',f.total,'original_minor',c.commission_minor,
 'corrected_minor',case when f.total=0 then c.commission_minor when r.refunded_minor=f.total and r.cost_revision=c.revision then r.corrected_commission_minor else null end,
 'paid_minor',coalesce(p.amount_minor,0),
 'gross_recovery_minor',case when c.commission_minor is null then null when f.total=0 then greatest(0,coalesce(p.amount_minor,0)-c.commission_minor) when r.refunded_minor=f.total and r.cost_revision=c.revision then greatest(0,coalesce(p.amount_minor,0)-r.corrected_commission_minor) else null end,
 'review_required',private.finance_v2_refund_request_hold(o.id) or c.revision is null or (f.total>0 and (r.refunded_minor is distinct from f.total or r.cost_revision is distinct from c.revision)))
 from private.finance_v2_orders o
 join private.finance_v2_first_acquisitions a on a.order_id=o.id and a.eligibility='referred'
 cross join lateral(select coalesce(sum(amount_minor),0) total from private.finance_v2_refunds where order_id=o.id) f
 left join lateral(select * from private.finance_v2_commission_cost_reviews where order_id=o.id order by revision desc limit 1)c on true
 left join lateral(select * from private.finance_v2_refund_commission_adjustments where order_id=o.id order by revision desc limit 1)r on true
 left join private.finance_v2_test_payout_receipts p on p.order_id=o.id
 where o.id=p_order and o.payment_mode='test'
$f$;
revoke all on function private.finance_v2_refund_commission_immutable(),private.finance_v2_reconcile_refund_commission(uuid,integer,integer,bigint,integer,integer,text,text),private.finance_v2_refund_commission_position(uuid) from public,anon,authenticated,service_role;
commit;

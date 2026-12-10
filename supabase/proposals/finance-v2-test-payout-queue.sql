-- Owner-only read model and revision-bound simulation recording.
-- No changes to customer orders, money movement or existing ledger entries.
create function public.finance_v2_owner_record_test_payout(p_order uuid,p_approval_revision integer,p_expected_minor bigint,p_reference text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); account_id uuid; rev integer;
begin
 select a.account_id into strict account_id from private.finance_v2_first_acquisitions a where a.order_id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(account_id::text,0));
 select max(a.approval_revision) into rev from private.finance_v2_test_payout_approvals a where a.order_id=p_order;
 if rev is null or rev is distinct from p_approval_revision then raise exception 'finance_v2_stale_approval' using errcode='40001';end if;
 return public.finance_v2_owner_record_test_payout(p_order,p_expected_minor,p_reference);
end $$;
revoke all on function public.finance_v2_owner_record_test_payout(uuid,bigint,text) from public,anon,authenticated,service_role;
revoke all on function public.finance_v2_owner_record_test_payout(uuid,integer,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_record_test_payout(uuid,integer,bigint,text) to authenticated;

create function public.finance_v2_owner_test_payout_queue(p_limit integer,p_offset integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.finance_v2_require_owner(); rows jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'finance_v2_invalid_page' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.capture_at desc,q.order_id),'[]'::jsonb) into rows from (
 select a.order_id,a.capture_at,b.referral_code,c.revision cost_revision,c.commission_minor amount_minor,
 v.approval_revision,v.approved_at,v.amount_minor approved_minor,r.reference,r.recorded_at,
 case when r.order_id is not null and private.finance_v2_account_payment_review(a.account_id) then 'recorded_review_required'
 when r.order_id is not null then 'simulation_recorded'
 when private.finance_v2_account_payment_review(a.account_id) then 'financial_review'
 when s.order_id is null then 'fulfillment_pending'
 when c.order_id is null then 'cost_review_required'
 when c.commission_minor=0 then 'zero_amount'
 when b.status<>'active' or d.affiliate_id is null or (v.order_id is not null and z.order_id is null and v.test_destination is distinct from d.vpa) then 'destination_review'
 when v.order_id is not null and z.order_id is null then 'simulation_approved'
 when z.order_id is not null then 'simulation_cancelled'
 else 'awaiting_simulation_approval' end status,
 true simulation,false payable
 from private.finance_v2_first_acquisitions a join private.bmw_affiliates b on b.id=a.affiliate_id
 left join private.finance_v2_settlements s on s.order_id=a.order_id
 left join lateral(select cr.* from private.finance_v2_commission_cost_reviews cr where cr.order_id=a.order_id order by revision desc limit 1)c on true
 left join lateral(select ap.* from private.finance_v2_test_payout_approvals ap where ap.order_id=a.order_id order by approval_revision desc limit 1)v on true
 left join private.finance_v2_test_payout_cancellations z on (z.order_id,z.approval_revision)=(v.order_id,v.approval_revision)
 left join private.finance_v2_test_payout_receipts r on r.order_id=a.order_id
 left join private.bmw_test_affiliate_destinations d on d.affiliate_id=a.affiliate_id and d.status='approved'
 where a.eligibility='referred' and a.rate_bps>0 order by a.capture_at desc,a.order_id limit p_limit offset p_offset
 ) q;
 return rows;
end $$;
revoke all on function public.finance_v2_owner_test_payout_queue(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_test_payout_queue(integer,integer) to authenticated;

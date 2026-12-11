-- Refund-aware read-only affiliate history. Existing old earnings remain archived.
begin;
create function public.finance_v2_my_refund_affiliate_history()
returns jsonb language plpgsql security definer set search_path='' as $f$
declare a uuid; q jsonb; metrics jsonb; earnings jsonb;
begin
 perform private.finance_v2_require_refund_release();
 a:=private.bmw_test_affiliate_my_active();
 q:=private.finance_v2_locked_net_quote(a);
 -- Only reuse non-financial counts/rates and the immutable historical withdrawal
 -- records; never expose the old gross eligible/pending balance as payable.
 metrics:=public.finance_v2_my_affiliate_overview();
 with source as (
 select f.order_id,f.capture_at,f.rate_bps,private.finance_v2_refund_commission_position(f.order_id) pos,
 exists(select 1 from private.finance_v2_net_withdrawal_items n where n.order_id=f.order_id) net_consumed,
 exists(select 1 from private.finance_v2_test_payout_receipts p where p.order_id=f.order_id) old_consumed,
 exists(select 1 from private.finance_v2_settlements s where s.order_id=f.order_id) settled,
 exists(select 1 from jsonb_array_elements(q->'items') i where i->>'order_id'=f.order_id::text) candidate,
 private.finance_v2_account_payment_review(f.account_id) account_review,
 private.finance_v2_affiliate_risk_required(f.order_id) risk_review
 from private.finance_v2_first_acquisitions f
 where f.affiliate_id=a and f.eligibility='referred' and f.rate_bps>0
 order by f.capture_at desc,f.order_id limit 101
 ), numbered as (
 select *,row_number() over(order by capture_at desc,order_id) rn from source
 ), projected as (
 select order_id,capture_at,rate_bps,rn,
 (pos->>'original_minor')::bigint original_minor,(pos->>'corrected_minor')::bigint corrected_minor,(pos->>'refunded_minor')::bigint refunded_minor,
 case when (pos->>'review_required')::boolean is true or account_review or risk_review then 'review_required'
 when net_consumed or old_consumed then 'simulation_recorded'
 when not settled then 'publishing_pending'
 when (pos->>'corrected_minor')::bigint=0 then 'no_remaining_commission'
 when candidate then 'eligible_component'
 when not coalesce(private.finance_v2_commission_hold_until(order_id)<=statement_timestamp(),false) then 'holding_period'
 else 'review_required' end status from numbered
 )
 select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(p)-'rn' order by capture_at desc,order_id) filter(where rn<=100),'[]'::jsonb),'has_more',coalesce(bool_or(rn=101),false)) into earnings from projected p;
 return jsonb_build_object('mode','test','payable',false,'referrals',metrics->'referrals','paid_referrals',metrics->'paid_referrals','standard_rate_min',metrics->'standard_rate_min','standard_rate_max',metrics->'standard_rate_max','personal_rate',metrics->'personal_rate','earlier_requests',metrics->'requests')||earnings;
end $f$;
revoke all on function public.finance_v2_my_refund_affiliate_history() from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_my_refund_affiliate_history() to authenticated;
commit;

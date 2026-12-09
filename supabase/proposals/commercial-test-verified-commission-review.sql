-- TESTING001 proposal after verified refunds and affiliate candidate ledger.
-- Review-only gross basis. Never feeds legacy withdrawal or payout commands.
-- Holds are provisional; provider disputes, fees and payout reconciliation
-- still must be resolved before actual commission eligibility is activated.
create view private.commercial_test_verified_commission_review with (security_invoker=true) as
 select c.order_id,c.affiliate_id,c.paid_at,c.amount_minor,c.rate_bps,
 r.refunded_minor,r.remaining_minor,r.refund_count,
 c.gross_simulated_commission_minor,
 case when c.candidate_status='basis_and_refund_validation_required'
 and c.gross_simulated_commission_minor=(c.amount_minor::bigint*c.rate_bps/10000)
 and r.captured_minor=c.amount_minor and r.remaining_minor between 0 and c.amount_minor
 then r.remaining_minor*c.rate_bps/10000 end as net_review_minor,
 c.paid_at+interval '360 hours' as proposed_hold_until,
 case when c.candidate_status is distinct from 'basis_and_refund_validation_required' or c.gross_simulated_commission_minor is distinct from (c.amount_minor::bigint*c.rate_bps/10000) or r.captured_minor is distinct from c.amount_minor or r.remaining_minor is null or r.remaining_minor not between 0 and c.amount_minor then 'evidence_review'
 when r.remaining_minor=0 then 'fully_refunded'
 when c.paid_at+interval '360 hours'>statement_timestamp() then 'proposed_hold'
 else 'payout_policy_review' end as review_status,
 false as payable
 from private.commercial_test_affiliate_candidates c
 left join private.commercial_test_verified_refund_totals r on r.order_id=c.order_id;
revoke all on private.commercial_test_verified_commission_review from public,anon,authenticated,service_role;

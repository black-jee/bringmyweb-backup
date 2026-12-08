-- Closed read-only payout context for independent transfer verification.
begin;
create function private.bmw_affiliate_worker_payout_context(p_payout_id uuid)
returns jsonb language sql stable security definer set search_path='' as $fn$
 select pg_catalog.jsonb_build_object('payoutId',p.id,'destinationId',d.destination_id,'fundAccountId',v.provider_reference,'amountMinor',p.amount_minor,'boundAt',d.bound_at)
 from private.bmw_affiliate_payouts p
 join private.bmw_affiliate_payout_destinations d on d.payout_id=p.id and d.affiliate_id=p.affiliate_id
 join private.bmw_affiliate_verified_destinations v on v.id=d.destination_id and v.affiliate_id=p.affiliate_id
 where p.id=p_payout_id and p.status in ('reviewing','paid') and v.verification_source='provider'
$fn$;
revoke all on function private.bmw_affiliate_worker_payout_context(uuid) from public,anon,authenticated,service_role;
commit;

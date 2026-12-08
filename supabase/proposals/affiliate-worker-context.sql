-- Closed worker context; no customer information, no raw payment payloads.
begin;
create function private.bmw_affiliate_worker_payment_context(p_payment_id text)
returns jsonb language sql stable security definer set search_path='' as $fn$
 select pg_catalog.jsonb_build_object('paymentId',c.provider_payment_id,'orderId',o.provider_order_id,'amountMinor',c.eligible_amount_minor,'mode','live')
 from private.bmw_affiliate_commissions c join private.site_publishing_orders o on o.id=c.publishing_order_id
 where c.provider_payment_id=p_payment_id and c.payment_mode='live' and o.payment_mode='live' and o.status='paid' and o.provider_payment_id=c.provider_payment_id and o.amount_minor=c.eligible_amount_minor and o.currency='INR'
$fn$;
revoke all on function private.bmw_affiliate_worker_payment_context(text) from public,anon,authenticated,service_role;
commit;

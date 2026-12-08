-- Closed worker context; no customer information, no raw payment payloads.
begin;
create function private.bmw_affiliate_worker_payment_context(p_payment_id text)
returns jsonb language sql stable security definer set search_path='' as $fn$
 select pg_catalog.jsonb_build_object('paymentId',c.provider_payment_id,'orderId',o.provider_order_id,'amountMinor',c.eligible_amount_minor,'mode','live')
 from private.bmw_affiliate_commissions c join private.site_publishing_orders o on o.id=c.publishing_order_id
 where c.provider_payment_id=p_payment_id and c.payment_mode='live' and o.payment_mode='live' and o.status='paid' and o.provider_payment_id=c.provider_payment_id and o.amount_minor=c.eligible_amount_minor and o.currency='INR'
$fn$;
revoke all on function private.bmw_affiliate_worker_payment_context(text) from public,anon,authenticated,service_role;
-- Bounded deterministic payment batches, including paid commissions for late adjustments.
create function private.bmw_affiliate_worker_payment_batch(p_after text default null,p_limit integer default 10)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
begin
 if p_limit is null or p_limit not between 1 and 20 or (p_after is not null and p_after !~ '^pay_[A-Za-z0-9_-]{1,120}$') then raise exception 'affiliate_worker_cursor_invalid' using errcode='22023';end if;
 return (select coalesce(pg_catalog.jsonb_agg(q.provider_payment_id order by q.provider_payment_id),'[]'::jsonb) from (
 select c.provider_payment_id from private.bmw_affiliate_commissions c
 where c.payment_mode='live' and c.status in ('held','approved','paid') and c.publishing_order_id is not null and (p_after is null or c.provider_payment_id>p_after)
 order by c.provider_payment_id limit p_limit) q);
end $fn$;
revoke all on function private.bmw_affiliate_worker_payment_batch(text,integer) from public,anon,authenticated,service_role;
commit;

-- REVIEW ONLY: do not install before approval and isolated PG17 validation.
begin;
create function public.classify_site_live_paid_order(p_provider_order_id text)
returns table(lane text, internal_order_id uuid, amount_minor bigint, currency text)
language sql stable security definer set search_path = ''
as $$
 select 'base'::text,b.id,b.amount_minor::bigint,b.currency
 from private.site_publishing_orders b where b.payment_mode='live' and b.provider_order_id=p_provider_order_id
 union all
 select 'upgrade'::text,u.id,u.amount_due_minor,'INR'::text
 from private.site_live_payment_upgrade_orders u where u.provider_order_id=p_provider_order_id
$$;
revoke all on function public.classify_site_live_paid_order(text) from public,anon,authenticated,service_role;
commit;

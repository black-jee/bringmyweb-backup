-- Allow an authenticated owner to reconcile only their own saved Test Mode order.
-- Provider lookups and finalization still run with server-side service credentials.
begin;

create or replace function public.get_my_site_test_payment_reconciliation_context(p_order_id uuid)
returns table (
  receipt text,
  provider_order_id text,
  amount_minor integer,
  currency text,
  order_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode='42501';
  end if;
  if p_order_id is null then
    raise exception 'test_payment_order_required' using errcode='22023';
  end if;

  return query
    select o.receipt,o.provider_order_id,o.amount_minor,o.currency,o.status
      from private.site_test_payment_orders o
     where o.id=p_order_id
       and o.owner_user_id=auth.uid()
       and o.status in ('requesting','provider_unknown','created','paid')
     limit 1;

  if not found then
    raise exception 'test_payment_order_not_available' using errcode='42501';
  end if;
end;
$$;

revoke all on function public.get_my_site_test_payment_reconciliation_context(uuid)
  from public,anon;
grant execute on function public.get_my_site_test_payment_reconciliation_context(uuid)
  to authenticated;

comment on function public.get_my_site_test_payment_reconciliation_context(uuid) is
  'Returns only provider reconciliation fields for a Test Mode order owned by the authenticated user. Provider API calls remain server-side.';

commit;

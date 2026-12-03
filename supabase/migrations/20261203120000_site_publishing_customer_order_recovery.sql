-- PROPOSAL ONLY — requires the reviewed one-time order and payment-evidence
-- migrations to be adapted and validated against the actual Production baseline.
-- Do not apply independently or to Production before the complete package gate.
begin;

create or replace function public.get_my_site_publishing_order_reconciliation_context(
  p_order_id uuid
)
returns table (
  order_id uuid,
  receipt text,
  amount_minor integer,
  currency text,
  order_status text,
  provider_order_id text
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if p_order_id is null then
    raise exception 'publishing_order_id_required' using errcode = '22023';
  end if;

  -- A crashed provider request is ambiguous after two minutes. The client
  -- may inspect/reconcile it, but must never cause a second order creation.
  update private.site_publishing_orders o
     set status = 'provider_unknown'
   where o.id = p_order_id
     and o.owner_user_id = auth.uid()
     and o.status = 'requesting'
     and o.provider_request_started_at < now() - interval '2 minutes';

  return query
  select o.id, o.receipt, o.amount_minor, o.currency, o.status, o.provider_order_id
    from private.site_publishing_orders o
   where o.id = p_order_id
     and o.owner_user_id = auth.uid();
end;
$function$;

revoke all on function public.get_my_site_publishing_order_reconciliation_context(uuid)
  from public, anon;
grant execute on function public.get_my_site_publishing_order_reconciliation_context(uuid)
  to authenticated;

comment on function public.get_my_site_publishing_order_reconciliation_context(uuid) is
  'Authenticated owner-only lookup for customer recovery of an existing one-time Site Studio order. Returns only its immutable order metadata; never creates a new order or grants entitlement.';

commit;

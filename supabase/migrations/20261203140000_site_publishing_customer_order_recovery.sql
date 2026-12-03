-- PROPOSAL ONLY — requires the reviewed one-time order and payment-evidence
-- migrations to be adapted and validated against the actual Production baseline.
-- Do not apply independently or to Production before the complete package gate.
begin;

drop function if exists public.get_my_site_publishing_order_reconciliation_context(uuid, uuid, uuid);

create or replace function public.get_my_site_publishing_order_reconciliation_context(
  p_order_id uuid default null,
  p_project_id uuid default null,
  p_client_request_id uuid default null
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
  if p_order_id is null and (p_project_id is null or p_client_request_id is null) then
    raise exception 'publishing_order_reference_required' using errcode = '22023';
  end if;
  if p_order_id is not null and (p_project_id is not null or p_client_request_id is not null) then
    raise exception 'publishing_order_reference_ambiguous' using errcode = '22023';
  end if;

  -- A crashed provider request is ambiguous after two minutes. Match either
  -- the opaque order UUID or the owner's project + idempotency UUID.
  update private.site_publishing_orders o
     set status = 'provider_unknown'
   where o.owner_user_id = auth.uid()
     and (
       (p_order_id is not null and o.id = p_order_id)
       or (
         p_order_id is null
         and o.project_id = p_project_id
         and o.client_request_id = p_client_request_id
       )
     )
     and o.status = 'requesting'
     and o.provider_request_started_at < now() - interval '2 minutes';

  return query
  select o.id, o.receipt, o.amount_minor, o.currency, o.status, o.provider_order_id
    from private.site_publishing_orders o
   where o.owner_user_id = auth.uid()
     and (
       (p_order_id is not null and o.id = p_order_id)
       or (
         p_order_id is null
         and o.project_id = p_project_id
         and o.client_request_id = p_client_request_id
       )
     );
end;
$function$;

revoke all on function public.get_my_site_publishing_order_reconciliation_context(uuid, uuid, uuid)
  from public, anon;
grant execute on function public.get_my_site_publishing_order_reconciliation_context(uuid, uuid, uuid)
  to authenticated;

comment on function public.get_my_site_publishing_order_reconciliation_context(uuid, uuid, uuid) is
  'Authenticated owner-only lookup for customer recovery of an existing one-time Site Studio order. Returns only its immutable order metadata; never creates a new order or grants entitlement.';

commit;

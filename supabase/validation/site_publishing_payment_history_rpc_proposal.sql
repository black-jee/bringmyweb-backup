-- PROPOSAL ONLY — owner-scoped customer payment history for first launch.
-- Do not apply to Testing001 or Production without explicit approval.
-- This function reads the existing private one-time order ledger only.
-- It does not mutate orders, billing accounts, entitlements, or provider state.

create or replace function public.get_my_site_publishing_payment_history(
  p_project_id uuid default null,
  p_limit integer default 50
)
returns table (
  project_id uuid,
  plan_id text,
  amount_minor integer,
  currency text,
  duration_days integer,
  order_status text,
  customer_payment_status text,
  receipt_reference text,
  provider_order_reference_masked text,
  provider_payment_reference_masked text,
  order_created_at timestamptz,
  provider_order_created_at timestamptz,
  paid_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;

  if p_project_id is not null and not exists (
    select 1
      from public.site_projects p
     where p.id = p_project_id
       and p.owner_user_id = v_owner
  ) then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  return query
  select
    o.project_id,
    o.plan_id,
    o.amount_minor,
    o.currency,
    o.duration_days,
    o.status,
    case
      when o.status = 'paid' then 'paid'
      when o.status = 'failed' then 'failed'
      else 'processing'
    end,
    left(o.receipt, 8) || '…' || right(o.receipt, 4),
    case when o.provider_order_id is null then null
      else left(o.provider_order_id, 7) || '…' || right(o.provider_order_id, 4)
    end,
    case when o.provider_payment_id is null then null
      else left(o.provider_payment_id, 6) || '…' || right(o.provider_payment_id, 4)
    end,
    o.created_at,
    o.provider_order_created_at,
    o.paid_at
  from private.site_publishing_orders o
  join public.site_projects p
    on p.id = o.project_id
   and p.owner_user_id = v_owner
  where o.owner_user_id = v_owner
    and (p_project_id is null or o.project_id = p_project_id)
  order by o.created_at desc, o.id desc
  limit v_limit;
end;
$function$;

revoke all on function public.get_my_site_publishing_payment_history(uuid, integer)
  from public, anon;
grant execute on function public.get_my_site_publishing_payment_history(uuid, integer)
  to authenticated;

comment on function public.get_my_site_publishing_payment_history(uuid, integer) is
  'Proposal-only authenticated owner-scoped read of one-time publishing orders. Returns masked provider references and no secrets or raw payment payloads; does not create an invoice or change payment state.';

-- APPROVAL-GATED COMPONENT — owner-scoped customer payment history for first launch.
-- Do not apply this component separately. Install only through the reviewed atomic install package after target-environment approval.
-- This function reads the one-time publishing ledger and the separate upgrade ledger.
-- Install it together with the proposal that creates private.site_test_payment_upgrade_orders.
-- It does not mutate orders, billing accounts, entitlements, or provider state.

create or replace function public.get_my_site_publishing_payment_history(
  p_project_id uuid default null,
  p_limit integer default 50
)
returns table (
  project_id uuid,
  order_id uuid,
  order_kind text,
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
  select history.project_id,history.order_id,history.order_kind,history.plan_id,history.amount_minor,
         history.currency,history.duration_days,history.order_status,
         history.customer_payment_status,history.receipt_reference,
         history.provider_order_reference_masked,history.provider_payment_reference_masked,
         history.order_created_at,history.provider_order_created_at,history.paid_at
    from (
      select
        o.project_id,
        o.id as order_id,
        'publishing'::text as order_kind,
        o.plan_id,
        o.amount_minor,
        o.currency,
        o.duration_days,
        o.status as order_status,
        case
          when o.status = 'paid' then 'paid'
          when o.status = 'failed' then 'failed'
          when o.status = 'provider_unknown' then 'checking_payment'
          when o.status = 'reserved' then 'preparing'
          when o.status = 'created' then 'awaiting_payment'
          else 'processing'
        end as customer_payment_status,
        left(o.receipt, 8) || '…' || right(o.receipt, 4) as receipt_reference,
        case when o.provider_order_id is null then null
          else left(o.provider_order_id, 7) || '…' || right(o.provider_order_id, 4)
        end as provider_order_reference_masked,
        case when o.provider_payment_id is null then null
          else left(o.provider_payment_id, 6) || '…' || right(o.provider_payment_id, 4)
        end as provider_payment_reference_masked,
        o.created_at as order_created_at,
        o.provider_order_created_at,
        o.paid_at
      from private.site_publishing_orders o
      join public.site_projects p
        on p.id = o.project_id
       and p.owner_user_id = v_owner
      where o.owner_user_id = v_owner
        and (p_project_id is null or o.project_id = p_project_id)

      union all

      select
        o.project_id,
        o.id as order_id,
        'publishing'::text as order_kind,
        o.plan_id,
        o.amount_minor,
        o.currency,
        o.duration_days,
        o.status as order_status,
        case
          when o.status = 'paid' and o.verification_status = 'verified' then 'paid'
          when o.status = 'paid' then 'checking_payment'
          when o.status = 'failed' then 'failed'
          when o.status = 'provider_unknown' then 'checking_payment'
          when o.status = 'reserved' then 'preparing'
          when o.status = 'created' then 'awaiting_payment'
          else 'processing'
        end as customer_payment_status,
        left(o.receipt, 8) || '…' || right(o.receipt, 4) as receipt_reference,
        case when o.provider_order_id is null then null
          else left(o.provider_order_id, 7) || '…' || right(o.provider_order_id, 4)
        end as provider_order_reference_masked,
        case when o.provider_payment_id is null then null
          else left(o.provider_payment_id, 6) || '…' || right(o.provider_payment_id, 4)
        end as provider_payment_reference_masked,
        o.created_at as order_created_at,
        o.provider_order_created_at,
        o.paid_at
      from private.site_test_payment_orders o
      join public.site_projects p
        on p.id = o.project_id
       and p.owner_user_id = v_owner
      where o.owner_user_id = v_owner
        and (p_project_id is null or o.project_id = p_project_id)
        and not exists (select 1 from private.site_publishing_orders legacy
          where legacy.owner_user_id = v_owner and legacy.project_id = o.project_id
            and (legacy.id = o.id or (o.provider_order_id is not null and legacy.provider_order_id = o.provider_order_id)))

      union all

      select
        o.project_id,
        o.id as order_id,
        'upgrade'::text as order_kind,
        o.target_plan_id as plan_id,
        o.amount_due_minor::integer as amount_minor,
        'INR'::text as currency,
        o.target_duration_days as duration_days,
        o.status as order_status,
        case
          when o.status = 'paid' then 'paid'
          when o.status = 'failed' then 'failed'
          when o.status = 'provider_unknown' then 'checking_payment'
          when o.status = 'reserved' then 'preparing'
          when o.status = 'created' then 'awaiting_payment'
          else 'processing'
        end as customer_payment_status,
        left(o.receipt, 8) || '…' || right(o.receipt, 4) as receipt_reference,
        case when o.provider_order_id is null then null
          else left(o.provider_order_id, 7) || '…' || right(o.provider_order_id, 4)
        end as provider_order_reference_masked,
        case when o.provider_payment_id is null then null
          else left(o.provider_payment_id, 6) || '…' || right(o.provider_payment_id, 4)
        end as provider_payment_reference_masked,
        o.created_at as order_created_at,
        null::timestamptz as provider_order_created_at,
        o.paid_at
      from private.site_test_payment_upgrade_orders o
      join public.site_projects p
        on p.id = o.project_id
       and p.owner_user_id = v_owner
      where o.owner_user_id = v_owner
        and (p_project_id is null or o.project_id = p_project_id)
    ) history
   order by history.order_created_at desc,history.receipt_reference desc
   limit v_limit;
end;
$function$;

revoke all on function public.get_my_site_publishing_payment_history(uuid, integer)
  from public, anon;
grant execute on function public.get_my_site_publishing_payment_history(uuid, integer)
  to authenticated;

comment on function public.get_my_site_publishing_payment_history(uuid, integer) is
  'Authenticated owner-scoped read of one-time publishing orders. Includes publishing and upgrade orders, reports the actual amount charged for an upgrade, returns masked provider references, and exposes no secrets or raw payment payloads; does not create an invoice or change payment state.';

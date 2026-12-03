-- PROPOSAL ONLY — this forward migration is part of the Site Studio one-time
-- payment package. Do not apply to Testing001 or Production until the entire
-- package is reconciled to the actual Production baseline and replay-tested.
-- Depends on 20261127050231_site_studio_one_time_publishing_orders.sql.

begin;

alter table private.site_publishing_orders
  add column if not exists client_request_id uuid,
  add column if not exists provider_request_started_at timestamptz;

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_orders_status_check;
alter table private.site_publishing_orders
  add constraint site_publishing_orders_status_check
  check (status in ('pending', 'requesting', 'provider_unknown', 'created', 'paid', 'failed'));

alter table private.site_publishing_orders
  drop constraint if exists site_publishing_order_provider_refs_check;
alter table private.site_publishing_orders
  add constraint site_publishing_order_provider_refs_check
  check (
    (status = 'pending' and provider_order_id is null and provider_payment_id is null and paid_at is null)
    or (
      status = 'requesting'
      and provider_order_id is null
      and provider_payment_id is null
      and paid_at is null
      and provider_request_started_at is not null
    )
    or (status = 'provider_unknown' and provider_payment_id is null and paid_at is null)
    or (status = 'created' and provider_order_id is not null and provider_payment_id is null and paid_at is null)
    or (status = 'paid' and provider_order_id is not null and provider_payment_id is not null and paid_at is not null)
    or (status = 'failed' and provider_payment_id is null and paid_at is null)
  );

do $preflight$
begin
  if exists (
    select 1
      from private.site_publishing_orders
     where status in ('pending', 'requesting', 'provider_unknown', 'created')
     group by owner_user_id, project_id
    having count(*) > 1
  ) then
    raise exception 'multiple_open_site_publishing_orders_require_manual_review';
  end if;
  if exists (
    select 1
      from private.site_publishing_orders
     where client_request_id is not null
     group by owner_user_id, project_id, client_request_id
    having count(*) > 1
  ) then
    raise exception 'duplicate_site_publishing_client_request_ids_require_manual_review';
  end if;
end;
$preflight$;

create unique index if not exists site_publishing_orders_client_request_uidx
  on private.site_publishing_orders(owner_user_id, project_id, client_request_id)
  where client_request_id is not null;

create unique index if not exists site_publishing_orders_one_open_per_project_uidx
  on private.site_publishing_orders(owner_user_id, project_id)
  where status in ('pending', 'requesting', 'provider_unknown', 'created');

drop function if exists public.create_site_publishing_order(uuid, text);

create or replace function public.create_site_publishing_order(
  p_project_id uuid,
  p_plan_id text,
  p_client_request_id uuid
)
returns table (
  order_id uuid,
  receipt text,
  amount_minor integer,
  currency text,
  duration_days integer,
  order_status text,
  provider_order_id text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_duration integer;
  v_order private.site_publishing_orders%rowtype;
  v_has_subscription boolean;
  v_requires_legacy_review boolean;
  v_has_active_paid_access boolean;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null or p_plan_id is null or p_client_request_id is null then
    raise exception 'publishing_plan_and_request_required' using errcode = '22023';
  end if;

  if p_plan_id = 'publish_1_month' then
    v_amount := 30000; v_duration := 30;
  elsif p_plan_id = 'publish_3_months' then
    v_amount := 70000; v_duration := 90;
  elsif p_plan_id = 'publish_6_months' then
    v_amount := 120000; v_duration := 180;
  else
    raise exception 'unsupported_publishing_plan' using errcode = '22023';
  end if;

  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  perform 1
    from public.site_projects p
   where p.id = p_project_id
     and p.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  -- Serialize all checkout intents for this project. A second tab/device can
  -- resume the existing order but cannot create another payable provider order.
  perform pg_advisory_xact_lock(
    hashtextextended('site-publishing-order:' || p_project_id::text, 0)
  );

  select
    (b.razorpay_subscription_id is not null),
    (b.billing_status = 'legacy_review'),
    (
      b.billing_status = 'active'
      and coalesce(b.billing_period_end, '-infinity'::timestamptz) > now()
    )
    into v_has_subscription, v_requires_legacy_review, v_has_active_paid_access
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner;

  if coalesce(v_has_subscription, false) or coalesce(v_requires_legacy_review, false) then
    raise exception 'legacy_billing_review_required' using errcode = '55000';
  end if;
  if coalesce(v_has_active_paid_access, false) then
    raise exception 'site_publishing_already_active' using errcode = '55000';
  end if;

  select o.* into v_order
    from private.site_publishing_orders o
   where o.owner_user_id = v_owner
     and o.project_id = p_project_id
     and o.client_request_id = p_client_request_id
   for update;

  if not found then
    select o.* into v_order
      from private.site_publishing_orders o
     where o.owner_user_id = v_owner
       and o.project_id = p_project_id
       and o.status in ('pending', 'requesting', 'provider_unknown', 'created')
     order by o.created_at desc
     limit 1
     for update;
  end if;

  if found then
    if v_order.plan_id is distinct from p_plan_id then
      raise exception 'publishing_order_plan_change_blocked' using errcode = '55000';
    end if;
    return query select
      v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
      v_order.duration_days, v_order.status, v_order.provider_order_id;
    return;
  end if;

  insert into private.site_publishing_orders (
    id, project_id, owner_user_id, plan_id, amount_minor,
    currency, duration_days, receipt, client_request_id
  )
  values (
    gen_random_uuid(), p_project_id, v_owner, p_plan_id, v_amount,
    'INR', v_duration,
    'dimw_' || replace(gen_random_uuid()::text, '-', ''),
    p_client_request_id
  )
  returning * into v_order;

  return query select
    v_order.id, v_order.receipt, v_order.amount_minor, v_order.currency,
    v_order.duration_days, v_order.status, v_order.provider_order_id;
end;
$function$;

revoke all on function public.create_site_publishing_order(uuid, text, uuid)
  from public, anon;
grant execute on function public.create_site_publishing_order(uuid, text, uuid)
  to authenticated;

create or replace function public.attach_site_publishing_provider_order(
  p_order_id uuid,
  p_provider_order_id text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rows integer;
begin
  if p_order_id is null
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' then
    raise exception 'invalid_provider_order_reference' using errcode = '22023';
  end if;

  update private.site_publishing_orders o
     set provider_order_id = p_provider_order_id,
         provider_order_created_at = now(),
         status = 'created'
   where o.id = p_order_id
     and o.status in ('requesting', 'provider_unknown')
     and o.provider_order_id is null;
  get diagnostics v_rows = row_count;

  if v_rows = 1 then return true; end if;

  if exists (
    select 1 from private.site_publishing_orders o
     where o.id = p_order_id
       and o.provider_order_id = p_provider_order_id
       and o.status in ('created', 'paid')
  ) then
    return true;
  end if;

  raise exception 'publishing_order_not_attachable' using errcode = '55000';
end;
$function$;

revoke all on function public.attach_site_publishing_provider_order(uuid, text)
  from public, anon, authenticated;
grant execute on function public.attach_site_publishing_provider_order(uuid, text)
  to service_role;


-- A definite provider 4xx rejection occurs after the request is claimed.
-- Permit only that in-flight requesting row to become terminal failed; an
-- ambiguous provider_unknown row must never be failed/retried automatically.
create or replace function public.fail_site_publishing_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rows integer;
begin
  update private.site_publishing_orders
     set status = 'failed'
   where id = p_order_id
     and status in ('pending', 'requesting', 'created')
     and paid_at is null;
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.fail_site_publishing_order(uuid)
  from public, anon, authenticated;
grant execute on function public.fail_site_publishing_order(uuid)
  to service_role;

commit;

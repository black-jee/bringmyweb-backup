-- Repair the paid-order recovery path without creating another payable order.
-- A legacy row can be marked paid/verified before its entitlement/publication
-- transaction was completed. Keep that row blocked from new checkout and make
-- it visible only to the trusted reconciliation endpoint.
begin;

create or replace function public.create_site_test_payment_order(
  p_project_id uuid, p_plan_id text, p_client_request_id uuid
) returns table(
  order_id uuid, receipt text, amount_minor integer, currency text,
  duration_days integer, order_status text, provider_order_id text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_days integer;
  v_row private.site_test_payment_orders%rowtype;
  v_settings private.site_test_payment_lane_settings%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_request_required' using errcode='22023';
  end if;

  select * into v_settings
    from private.site_test_payment_lane_settings
   where singleton=true;
  if not found or not coalesce(v_settings.enabled,false) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  if p_plan_id='publish_1_month' then
    v_amount:=30000; v_days:=30;
  elsif p_plan_id='publish_3_months' then
    v_amount:=70000; v_days:=90;
  elsif p_plan_id='publish_6_months' then
    v_amount:=120000; v_days:=180;
  else
    raise exception 'unsupported_publishing_plan' using errcode='22023';
  end if;

  perform 1
    from public.site_projects p
   where p.id=p_project_id and p.owner_user_id=v_owner and p.status='draft'
   for update;
  if not found then
    raise exception 'test_payment_site_not_available' using errcode='42501';
  end if;

  perform 1
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id=d.package_id
     and r.package_version=d.package_version
     and r.schema_version=d.schema_version
   where d.project_id=p_project_id
   for share of d;
  if not found then
    raise exception 'test_payment_template_not_registered' using errcode='42501';
  end if;

  if exists (
    select 1 from public.site_publications p
     where p.project_id=p_project_id and p.is_published=true
  ) or exists (
    select 1 from public.site_billing_accounts b
     where b.project_id=p_project_id
  ) then
    raise exception 'test_payment_site_has_billing_or_publication_history'
      using errcode='55000';
  end if;

  -- A paid ledger row is never a reason to create another order. It must first
  -- pass the trusted provider re-fetch + exact-payment reconciliation path.
  if exists (
    select 1 from private.site_test_payment_orders o
     where o.owner_user_id=v_owner and o.project_id=p_project_id
       and o.status='paid'
  ) then
    raise exception 'test_payment_paid_order_reconciliation_required'
      using errcode='55000';
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.status in ('pending','requesting','provider_unknown','created')
   order by o.created_at desc
   limit 1
   for update;
  if found then
    if v_row.plan_id <> p_plan_id then
      raise exception 'test_payment_order_plan_change_blocked' using errcode='55000';
    end if;
    if v_row.status in ('requesting','provider_unknown') then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    if v_row.status='created' and v_row.provider_order_id is null then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  insert into private.site_test_payment_orders(
    project_id,owner_user_id,client_request_id,plan_id,amount_minor,
    currency,duration_days,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,p_plan_id,v_amount,
    'INR',v_days,'test_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_row;

  return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
    v_row.duration_days,v_row.status,v_row.provider_order_id;
end;
$$;

create or replace function public.attach_site_test_payment_provider_order(
  p_order_id uuid, p_provider_order_id text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$' then
    raise exception 'invalid_test_provider_order_id' using errcode='22023';
  end if;

  update private.site_test_payment_orders
     set provider_order_id=p_provider_order_id,
         status='created',
         verification_status='pending',
         provider_order_created_at=coalesce(provider_order_created_at,now()),
         updated_at=now()
   where id=p_order_id
     and status in ('requesting','provider_unknown')
     and (provider_order_id is null or provider_order_id=p_provider_order_id);
  if found then return true; end if;

  -- Reconciliation of a legacy paid/verified row may confirm the same provider
  -- order, but must never downgrade its paid status or change its reference.
  return exists(
    select 1 from private.site_test_payment_orders
     where id=p_order_id
       and status in ('created','paid')
       and provider_order_id=p_provider_order_id
  );
end;
$$;

create or replace function public.get_site_test_payment_order_reconciliation_context(
  p_order_id uuid
) returns table(
  receipt text, provider_order_id text, amount_minor integer,
  currency text, order_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return query
    select o.receipt,o.provider_order_id,o.amount_minor,o.currency,o.status
      from private.site_test_payment_orders o
     where o.id=p_order_id
       and o.status in ('requesting','provider_unknown','created','paid')
     limit 1;
end;
$$;

revoke all on function public.create_site_test_payment_order(uuid,text,uuid)
  from public,anon;
grant execute on function public.create_site_test_payment_order(uuid,text,uuid)
  to authenticated;

revoke all on function public.attach_site_test_payment_provider_order(uuid,text)
  from public,anon,authenticated;
grant execute on function public.attach_site_test_payment_provider_order(uuid,text)
  to service_role;

revoke all on function public.get_site_test_payment_order_reconciliation_context(uuid)
  from public,anon,authenticated;
grant execute on function public.get_site_test_payment_order_reconciliation_context(uuid)
  to service_role;

comment on function public.create_site_test_payment_order(uuid,text,uuid) is
  'Creates or reuses one isolated Test Mode order for an eligible owner draft. Existing paid ledger rows are blocked until trusted reconciliation completes.';
comment on function public.attach_site_test_payment_provider_order(uuid,text) is
  'Attaches provider order references idempotently; a paid row can only confirm its existing identical provider order without changing paid status.';
comment on function public.get_site_test_payment_order_reconciliation_context(uuid) is
  'Returns only the internal order context needed by service-role reconciliation, including legacy paid/verified rows pending publication repair.';

commit;

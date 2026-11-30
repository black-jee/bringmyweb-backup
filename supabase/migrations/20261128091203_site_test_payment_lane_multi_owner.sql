-- Expand the isolated Testing001 Razorpay Test Mode lane from one fixture
-- to every authenticated owner's eligible registered-template draft.
--
-- This remains QA evidence only. It never writes paid billing entitlements or
-- publication rows. The existing global enable flag and server-side
-- DIMW_TEST_PAYMENT_LANE_ENABLED + RAZORPAY_MODE=test checks remain required.
-- The legacy fixture binding is retained only for its publication safety guard;
-- it no longer controls which owners/projects may create Test Mode orders.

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

  -- Lock the project so concurrent checkout attempts for the same site
  -- serialize. Ownership is always derived from auth.uid(), never the client.
  perform 1
    from public.site_projects p
   where p.id=p_project_id
     and p.owner_user_id=v_owner
     and p.status='draft'
   for update;

  if not found then
    raise exception 'test_payment_site_not_available' using errcode='42501';
  end if;

  -- Existing drafts remain eligible across every registered package/version,
  -- including registered releases that are no longer active for new creation.
  -- The exact saved draft package/version/schema must have a registry record.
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

  -- Idempotent retry: the same owner/site/request ID returns its original row.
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

  -- A site can have only one unresolved Test Mode order at a time.
  if exists (
    select 1 from private.site_test_payment_orders o
     where o.owner_user_id=v_owner
       and o.project_id=p_project_id
       and o.status in ('pending','requesting','provider_unknown','created')
  ) then
    raise exception 'test_payment_order_already_in_progress' using errcode='55000';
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

revoke all on function public.create_site_test_payment_order(uuid,text,uuid)
  from public,anon;
grant execute on function public.create_site_test_payment_order(uuid,text,uuid)
  to authenticated;

comment on function public.create_site_test_payment_order(uuid,text,uuid) is
  'Creates an isolated Razorpay Test Mode order intent for the authenticated owner of an unpublished draft using any registered Site Studio template. Never grants publishing entitlement.';

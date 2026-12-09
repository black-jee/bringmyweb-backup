-- TESTING001 ONLY. Apply after commercial-test-unified-catalogue and all its
-- prerequisite proposals. Monthly has its own SKU, revision and release gate.
-- Keep ordinary ₹500 floor, Flex 1–30-day calculation, legacy and exceptional
-- constraints intact. No provider, frontend or release activation in this file.
create table private.commercial_test_monthly_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_monthly_release values(true,false);
alter table private.commercial_test_monthly_release enable row level security;
revoke all on private.commercial_test_monthly_release from public,anon,authenticated,service_role;

alter table private.commercial_test_monthly_catalogue add unique(package_id,revision,amount_minor);
alter table private.commercial_test_quotes
 drop constraint commercial_quote_regular_catalog_fk,
 drop column regular_days,drop column regular_revision,
 add column regular_days integer generated always as (case when flex_daily_minor is null and price_reason<>'monthly' then days end) stored,
 add column regular_revision integer generated always as (case when flex_daily_minor is null and price_reason<>'monthly' then revision end) stored,
 add column monthly_revision integer generated always as (case when price_reason='monthly' then revision end) stored,
 add constraint commercial_quote_regular_catalog_fk foreign key(package_id,regular_days,regular_revision) references private.commercial_price_revisions(package_id,days,revision),
 add constraint commercial_quote_monthly_catalog_fk foreign key(package_id,monthly_revision,due_minor) references private.commercial_test_monthly_catalogue(package_id,revision,amount_minor);
alter table private.commercial_test_quotes drop constraint commercial_quote_exact_kind,
 add constraint commercial_quote_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and exception_discount_bps is null and days in (90,365) and due_minor>=50000)
 or (price_reason='flex' and exception_discount_bps is null and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and days between 1 and 30 and due_minor=days*flex_daily_minor and renewal_minor=due_minor and offer_id is null)
 or (price_reason='exceptional' and flex_daily_minor is null and days in (90,365) and exception_discount_bps is not null and exception_discount_bps between 1 and 9000 and renewal_minor between 50000 and 10000000 and due_minor=ceil(renewal_minor::numeric*(10000-exception_discount_bps)/10000))
 or (price_reason='monthly' and days=30 and flex_daily_minor is null and exception_discount_bps is null and offer_id is null and due_minor=renewal_minor and due_minor between 1000 and 10000000));
alter table private.commercial_test_order_terms
 add column monthly_revision integer generated always as (case when price_reason='monthly' then revision end) stored,
 add constraint commercial_terms_monthly_catalog_fk foreign key(package_id,monthly_revision,amount_minor) references private.commercial_test_monthly_catalogue(package_id,revision,amount_minor),
 drop constraint commercial_terms_exact_kind,
 add constraint commercial_terms_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and exception_discount_bps is null and amount_minor between 50000 and 10000000 and renewal_minor>=amount_minor and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)))
 or (price_reason='flex' and exception_discount_bps is null and plan_id='commercial_test_flex' and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and duration_days between 1 and 30 and amount_minor=duration_days*flex_daily_minor and renewal_minor=amount_minor and offer_id is null)
 or (price_reason='exceptional' and flex_daily_minor is null and exception_discount_bps is not null and exception_discount_bps between 1 and 9000 and renewal_minor between 50000 and 10000000 and amount_minor=ceil(renewal_minor::numeric*(10000-exception_discount_bps)/10000) and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)))
 or (price_reason='monthly' and plan_id='commercial_test_monthly' and duration_days=30 and flex_daily_minor is null and exception_discount_bps is null and offer_id is null and amount_minor=renewal_minor and amount_minor between 1000 and 10000000));
alter table private.site_test_payment_orders drop constraint site_test_order_exact_price_contract,
 add constraint site_test_order_exact_price_contract check(
 (commercial_terms_id is null and ((plan_id='publish_1_month' and amount_minor=30000 and duration_days=30)
 or (plan_id='publish_3_months' and amount_minor=70000 and duration_days=90)
 or (plan_id='publish_6_months' and amount_minor=120000 and duration_days=180)))
 or (commercial_terms_id=id and commercial_terms_id is not null and plan_id in ('commercial_test_90d','commercial_test_365d','commercial_test_flex','commercial_test_monthly')));
alter table public.site_billing_accounts drop constraint site_billing_accounts_amount_minor_check,
 add constraint site_billing_accounts_amount_minor_check check(
 (pricing_version<>'bmw-commercial-test-v1' and amount_minor in (30000,70000,120000))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id in ('commercial_test_90d','commercial_test_365d') and amount_minor between 5000 and 10000000)
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_flex' and amount_minor between 1000 and 300000)
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_monthly' and amount_minor between 1000 and 10000000));
alter table public.site_billing_accounts drop constraint site_billing_accounts_plan_id_check,
 add constraint site_billing_accounts_plan_id_check check(
 (pricing_version<>'bmw-commercial-test-v1' and (billing_plan_id is null or billing_plan_id in ('publish_1_month','publish_3_months','publish_6_months')))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id is not null and billing_plan_id in ('commercial_test_90d','commercial_test_365d','commercial_test_flex'))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_monthly'));

create function private.commercial_test_review_monthly(p_draft uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d record; m private.commercial_test_monthly_catalogue%rowtype;
begin
 if auth.uid() is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 select x.project_id,x.package_id into strict d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=auth.uid()
 where x.id=p_draft and x.owner_user_id=auth.uid() and p.status in ('draft','published');
 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=auth.uid() and (b.project_id,b.package_id) is distinct from (d.project_id,d.package_id)) then raise exception 'access_account_already_bound';end if;
 select * into strict m from private.commercial_test_monthly_catalogue where package_id=d.package_id order by revision desc limit 1;
 return jsonb_build_object('review_only',true,'currency','INR','days',30,'revision',m.revision,'due_minor',m.amount_minor,'renewal_minor',m.amount_minor,'price_reason','monthly');
end $$;
revoke all on function private.commercial_test_review_monthly(uuid) from public,anon,authenticated,service_role;

create function public.commercial_test_prepare_monthly_quote(p_draft uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); d record; price jsonb; saved private.commercial_test_quotes%rowtype; started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege;end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 perform 1 from private.commercial_test_monthly_release where singleton and enabled for share;
 if not found then raise exception 'monthly_checkout_unavailable' using errcode='55000';end if;
 select x.project_id,x.package_id into strict d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=actor
 where x.id=p_draft and x.owner_user_id=actor and p.status in ('draft','published');
 perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||d.package_id,0));
 started:=clock_timestamp();price:=private.commercial_test_review_monthly(p_draft);
 select * into saved from private.commercial_test_quotes where account_id=actor and draft_id=p_draft and project_id=d.project_id and package_id=d.package_id
 and price_reason='monthly' and days=30 and revision=(price->>'revision')::int and due_minor=(price->>'due_minor')::int and expires_at>started order by created_at desc limit 1;
 if not found then
 insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,due_minor,renewal_minor,price_reason,created_at,expires_at)
 values(actor,d.project_id,p_draft,d.package_id,30,(price->>'revision')::int,(price->>'due_minor')::int,(price->>'renewal_minor')::int,'monthly',started,started+interval '15 minutes') returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'currency','INR','days',30,'revision',saved.revision,'due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason','monthly','expires_at',saved.expires_at);
end $$;
revoke all on function public.commercial_test_prepare_monthly_quote(uuid) from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_prepare_monthly_quote(uuid) to authenticated;

create function private.commercial_test_guard_monthly_terms()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.price_reason<>'monthly' then return new;end if;
 if not exists(select 1 from private.commercial_test_quotes q join private.commercial_test_reservations r on r.quote_id=q.id
 where q.id=new.quote_id and r.id=new.reservation_id and r.account_id=new.account_id and r.request_id=new.request_id and r.status='reserved'
 and (q.account_id,q.project_id,q.draft_id,q.package_id,q.days,q.revision,q.due_minor,q.renewal_minor,q.price_reason)
 is not distinct from (new.account_id,new.project_id,new.draft_id,new.package_id,new.duration_days,new.revision,new.amount_minor,new.renewal_minor,new.price_reason)) then raise exception 'monthly_frozen_quote_mismatch';end if;
 return new;
end $$;
create trigger commercial_test_guard_monthly_terms before insert on private.commercial_test_order_terms for each row execute function private.commercial_test_guard_monthly_terms();
revoke all on function private.commercial_test_guard_monthly_terms() from public,anon,authenticated,service_role;

create function private.commercial_test_guard_monthly_release()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.plan_id='commercial_test_monthly' and (tg_op='INSERT' or (old.status='pending' and new.status='requesting')) then
 perform 1 from private.commercial_test_monthly_release where singleton and enabled for share;
 if not found then raise exception 'monthly_checkout_unavailable' using errcode='55000';end if;
 end if;
 return new;
end $$;
create trigger commercial_test_guard_monthly_release before insert or update of status on private.site_test_payment_orders for each row execute function private.commercial_test_guard_monthly_release();
revoke all on function private.commercial_test_guard_monthly_release() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.commercial_test_reserve_quote(p_quote uuid, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid();
  snapshot private.commercial_test_quotes%rowtype;
  reservation private.commercial_test_reservations%rowtype;
  current_quote jsonb;
begin
  if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
  if p_request is null or p_quote is null then raise exception 'Missing quote or request'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
  update private.commercial_test_reservations set status='expired'
    where account_id=actor and status='reserved' and expires_at<=clock_timestamp();
  select * into strict snapshot from private.commercial_test_quotes where id=p_quote and account_id=actor;
  select * into reservation from private.commercial_test_reservations where account_id=actor and request_id=p_request;
  if found then
    if reservation.quote_id<>p_quote then raise exception 'Request already used for a different quote'; end if;
  else
    if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=actor
       and o.status in ('pending','requesting','provider_unknown','created')) or
       exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=actor
       and o.status in ('reserved','provider_unknown','created')) then
       raise exception 'commercial_existing_order_requires_resolution';
    end if;
    if snapshot.expires_at<=clock_timestamp() then raise exception 'Refresh the expired quote'; end if;
    current_quote:=case when snapshot.price_reason='monthly' then public.commercial_test_prepare_monthly_quote(snapshot.draft_id) else public.commercial_test_prepare_quote(snapshot.draft_id,snapshot.days) end;
    if (current_quote->>'quote_id')::uuid<>p_quote then raise exception 'Refresh the changed quote'; end if;
    select * into reservation from private.commercial_test_reservations where account_id=actor and status='reserved';
    if found then
      if reservation.quote_id<>p_quote then raise exception 'Release the existing reservation first'; end if;
      -- A second request key must never alias a cancelled and later recreated reservation.
      if reservation.request_id<>p_request then raise exception 'An existing reservation already holds this quote'; end if;
    else
      insert into private.commercial_test_reservations(account_id,quote_id,request_id,status,expires_at)
        values(actor,p_quote,p_request,'reserved',snapshot.expires_at) returning * into reservation;
    end if;
  end if;
  return jsonb_build_object('id',reservation.id,'quote_id',p_quote,'status',reservation.status,'expires_at',reservation.expires_at);
end $function$;
create or replace function private.commercial_test_accept_reservation(p_reservation uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 r private.commercial_test_reservations%rowtype;
 q private.commercial_test_quotes%rowtype;
 t private.commercial_test_order_terms%rowtype;
 o private.site_test_payment_orders%rowtype;
 current_price jsonb;
 current_offer uuid;
 accepted_at timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into strict r from private.commercial_test_reservations where id=p_reservation and account_id=actor and quote_id=p_quote for update;
 select * into t from private.commercial_test_order_terms where reservation_id=r.id and account_id=actor;
 if found then
   select * into strict o from private.site_test_payment_orders where id=t.order_id;
   return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
 end if;
 select * into strict q from private.commercial_test_quotes where id=r.quote_id and account_id=actor;
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||q.project_id::text,0));
 if r.status<>'reserved' or r.expires_at<=clock_timestamp() or q.expires_at<=clock_timestamp() then raise exception 'commercial_reservation_expired_or_released'; end if;
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise insufficient_privilege; end if;
 perform 1 from private.site_test_payment_lane_settings where singleton and enabled for share;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_projects where id=q.project_id and owner_user_id=actor and status in ('draft','published') for update;
 if not found then raise insufficient_privilege; end if;
 perform 1 from public.site_drafts d join public.site_package_releases pr
 on (pr.package_id,pr.package_version,pr.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.id=q.draft_id and d.project_id=q.project_id and d.owner_user_id=actor and d.package_id=q.package_id and pr.is_active for share of d,pr;
 if not found then raise insufficient_privilege; end if;
 if not coalesce(private.commercial_test_checkout_state_allowed(q.project_id,actor,clock_timestamp(),true),false)
 or not private.site_legal_public_access_allowed(q.project_id)
 or not private.site_legal_action_allowed(actor,q.project_id,null,null) then raise exception 'commercial_site_not_payable'; end if;
 if exists(select 1 from private.site_test_payment_orders where owner_user_id=actor and status in ('pending','requesting','provider_unknown','created'))
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=actor and status in ('reserved','provider_unknown','created')) then raise exception 'commercial_existing_order_requires_resolution'; end if;
 -- Serialize with existing owner catalogue and offer replacement RPCs.
 if q.price_reason='monthly' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-monthly-price:'||q.package_id,0));
 elsif q.price_reason='flex' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||q.package_id,0));
 else
   perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=case when q.price_reason='monthly' then private.commercial_test_review_monthly(q.draft_id) else public.commercial_test_review_my_price(q.draft_id,q.days) end;
 accepted_at:=clock_timestamp();
 if r.expires_at<=accepted_at or q.expires_at<=accepted_at
 or (current_price->>'revision')::int is distinct from q.revision
 or (current_price->>'due_minor')::int is distinct from q.due_minor
 or (current_price->>'renewal_minor')::int is distinct from q.renewal_minor
 or (current_price->>'daily_minor')::int is distinct from q.flex_daily_minor
 or (current_price->>'discount_bps')::int is distinct from q.exception_discount_bps
 or current_price->>'price_reason' is distinct from q.price_reason then raise exception 'commercial_quote_changed'; end if;
 if q.price_reason='exceptional' then
   if (current_price->>'exception_offer_id')::uuid is distinct from q.offer_id then raise exception 'commercial_offer_changed';end if;
 elsif q.price_reason='personal' then
   select f.id into current_offer from private.commercial_test_private_offers f
    where f.customer_id=actor and f.package_id=q.package_id and f.days=q.days and f.revision=q.revision
      and f.final_minor=q.due_minor and f.revoked_at is null and f.expires_at>accepted_at
      and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
    order by f.created_at desc,f.id limit 1;
   if current_offer is distinct from q.offer_id then raise exception 'commercial_offer_changed'; end if;
 end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at,flex_daily_minor,exception_discount_bps)
 values(gen_random_uuid(),r.id,q.id,r.request_id,actor,q.project_id,q.draft_id,q.package_id,q.revision,
 case when q.price_reason='monthly' then 'commercial_test_monthly' when q.price_reason='flex' then 'commercial_test_flex' when q.days=90 then 'commercial_test_90d' when q.days=365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at,q.flex_daily_minor,q.exception_discount_bps) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;;
create or replace function public.commercial_test_my_checkout_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r jsonb; q private.commercial_test_quotes%rowtype; enabled_now boolean;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 select exists(select 1 from private.commercial_test_checkout_release where singleton and enabled)
   and exists(select 1 from private.site_test_payment_lane_settings where singleton and enabled)
   and coalesce(private.site_preview_publishing_release_ready(),false)
   and coalesce(private.site_studio_schema_installation_ready(),false) into enabled_now;
 r:=public.commercial_test_my_reservation();
 if r is not null then
   select * into strict q from private.commercial_test_quotes x where x.id=(r->>'quote_id')::uuid and x.account_id=actor;
   if not exists(select 1 from public.site_projects p where p.id=q.project_id and p.owner_user_id=actor) then
     raise exception 'commercial_reservation_site_unavailable' using errcode='42501';
   end if;
   r:=r||jsonb_build_object('project_id',q.project_id,'draft_id',q.draft_id,'currency','INR',
      'renewal_minor',q.renewal_minor,'price_reason',q.price_reason,'flex_daily_minor',q.flex_daily_minor,'exception_discount_bps',q.exception_discount_bps);
   if r->>'status'='submitted' and exists(
     select 1 from private.site_test_payment_webhook_events e where e.order_id=(r->>'order_id')::uuid
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed')) then
     r:=r||jsonb_build_object('order_status','captured_pending_fulfillment','can_cancel',false,'reconciliation_required',true);
   end if;
 end if;
 return jsonb_build_object('enabled',enabled_now,'flex_enabled',enabled_now and exists(select 1 from private.commercial_test_flex_release where singleton and enabled),'exception_enabled',enabled_now and exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled),'monthly_enabled',enabled_now and exists(select 1 from private.commercial_test_monthly_release where singleton and enabled),'reservation',r);
end $$;

-- Exceptional discounts reuse the existing commercial order and hold ledger.
-- Install after Flex integration and the private exception policy. Release closed.
create table private.commercial_test_exception_checkout_release(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into private.commercial_test_exception_checkout_release values(true,false);
alter table private.commercial_test_exception_checkout_release enable row level security;
revoke all on private.commercial_test_exception_checkout_release from public,anon,authenticated,service_role;
alter table private.commercial_test_quotes
 drop constraint commercial_quote_exact_kind,drop constraint commercial_test_quotes_check2,
 add column exception_discount_bps integer,
 add constraint commercial_quote_offer_identity check((price_reason in ('personal','exceptional'))=(offer_id is not null)),
 add constraint commercial_quote_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and exception_discount_bps is null and days in (90,365) and due_minor>=50000)
 or (price_reason='flex' and exception_discount_bps is null and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and days between 1 and 30 and due_minor=days*flex_daily_minor and renewal_minor=due_minor and offer_id is null)
 or (price_reason='exceptional' and flex_daily_minor is null and days in (90,365) and exception_discount_bps is not null and exception_discount_bps between 1 and 9000 and renewal_minor between 50000 and 10000000 and due_minor=ceil(renewal_minor::numeric*(10000-exception_discount_bps)/10000)));
alter table private.commercial_test_order_terms
 drop constraint commercial_terms_exact_kind,drop constraint commercial_test_order_terms_check,
 add column exception_discount_bps integer,
 add constraint commercial_terms_offer_identity check((price_reason in ('personal','exceptional'))=(offer_id is not null)),
 add constraint commercial_terms_exact_kind check(
 (price_reason in ('personal','introductory','standard') and flex_daily_minor is null and exception_discount_bps is null and amount_minor between 50000 and 10000000 and renewal_minor>=amount_minor and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365)))
 or (price_reason='flex' and exception_discount_bps is null and plan_id='commercial_test_flex' and flex_daily_minor is not null and flex_daily_minor between 1000 and 10000 and duration_days between 1 and 30 and amount_minor=duration_days*flex_daily_minor and renewal_minor=amount_minor and offer_id is null)
 or (price_reason='exceptional' and flex_daily_minor is null and exception_discount_bps is not null and exception_discount_bps between 1 and 9000 and renewal_minor between 50000 and 10000000 and amount_minor=ceil(renewal_minor::numeric*(10000-exception_discount_bps)/10000) and ((plan_id='commercial_test_90d' and duration_days=90) or (plan_id='commercial_test_365d' and duration_days=365))));
-- Billing amounts below the ordinary floor must still match the immutable term
-- and settlement enforced by commercial_test_guard_billing.
alter table public.site_billing_accounts drop constraint site_billing_accounts_amount_minor_check,
 add constraint site_billing_accounts_amount_minor_check check(
 (pricing_version<>'bmw-commercial-test-v1' and amount_minor in (30000,70000,120000))
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id in ('commercial_test_90d','commercial_test_365d') and amount_minor between 5000 and 10000000)
 or (pricing_version='bmw-commercial-test-v1' and billing_plan_id='commercial_test_flex' and amount_minor between 1000 and 300000));
create function private.commercial_test_guard_exception_terms()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.price_reason<>'exceptional' then return new;end if;
 if not exists(select 1 from private.commercial_test_quotes q join private.commercial_test_reservations r on r.quote_id=q.id
 where q.id=new.quote_id and r.id=new.reservation_id and r.account_id=new.account_id and r.request_id=new.request_id and r.status='reserved'
 and (q.account_id,q.project_id,q.draft_id,q.package_id,q.days,q.revision,q.due_minor,q.renewal_minor,q.price_reason,q.offer_id,q.exception_discount_bps)
 is not distinct from (new.account_id,new.project_id,new.draft_id,new.package_id,new.duration_days,new.revision,new.amount_minor,new.renewal_minor,new.price_reason,new.offer_id,new.exception_discount_bps))
 then raise exception 'exception_frozen_quote_mismatch';end if;
 return new;
end $$;
create trigger commercial_test_guard_exception_terms before insert on private.commercial_test_order_terms for each row execute function private.commercial_test_guard_exception_terms();
revoke all on function private.commercial_test_guard_exception_terms() from public,anon,authenticated,service_role;
create function private.commercial_test_guard_exception_release()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.commercial_terms_id is not null and (tg_op='INSERT' or (old.status='pending' and new.status='requesting')) and exists(select 1 from private.commercial_test_order_terms t where t.order_id=new.id and t.price_reason='exceptional') then
 perform 1 from private.commercial_test_exception_checkout_release where singleton and enabled for share;
 if not found then raise exception 'exception_checkout_unavailable' using errcode='55000';end if;
 end if;
 return new;
end $$;
create trigger commercial_test_guard_exception_release before insert or update of status on private.site_test_payment_orders for each row execute function private.commercial_test_guard_exception_release();
revoke all on function private.commercial_test_guard_exception_release() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.commercial_test_review_my_price(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare package text; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text; exceptional private.commercial_test_exception_offers%rowtype; flex private.commercial_test_flex_prices%rowtype;
begin
 if not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 if p_days between 1 and 30 then
   select * into strict flex from private.commercial_test_flex_prices f where f.package_id=package order by f.revision desc limit 1;
   return jsonb_build_object('review_only',true,'currency','INR','days',p_days,'revision',flex.revision,
     'due_minor',p_days*flex.daily_minor,'renewal_minor',p_days*flex.daily_minor,'price_reason','flex','daily_minor',flex.daily_minor);
 end if;
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
 if exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled) then
 select e.* into exceptional from private.commercial_test_exception_offers e where e.customer_id=auth.uid() and e.package_id=package and e.days=p_days and e.revision=price.revision and e.standard_minor=price.standard_minor and e.created_at<=statement_timestamp() and (e.expires_at is null or e.expires_at>statement_timestamp()) and e.final_minor<due
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id)
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=e.id and h.state in ('held','redeemed')) order by e.final_minor,e.created_at desc,e.id limit 1;
 if found then return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,'due_minor',exceptional.final_minor,'renewal_minor',price.standard_minor,'price_reason','exceptional','exception_offer_id',exceptional.id,'discount_bps',exceptional.discount_bps); end if;
 end if;
 return jsonb_build_object('review_only',true,'currency','INR','days',price.days,'revision',price.revision,
  'due_minor',due,'renewal_minor',price.standard_minor,'price_reason',reason);
end $function$;
CREATE OR REPLACE FUNCTION public.commercial_test_prepare_quote(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid := auth.uid();
 terms record;
 saved private.commercial_test_quotes%rowtype;
 started timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 started := clock_timestamp();
 select d.project_id,d.package_id,q.value as price,coalesce(o.id,e.id) as offer_id,coalesce(o.expires_at,e.expires_at) as offer_expiry into strict terms
 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=actor
 cross join lateral (select public.commercial_test_review_my_price(d.id,p_days) as value) q
 left join lateral (
   select f.id,f.expires_at from private.commercial_test_private_offers f
   where (q.value->>'price_reason')='personal' and f.customer_id=actor and f.package_id=d.package_id
     and f.days=p_days and f.revision=(q.value->>'revision')::integer
     and f.final_minor=(q.value->>'due_minor')::integer and f.revoked_at is null and f.expires_at>started
     and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
   order by f.created_at desc,f.id limit 1
 ) o on true
 left join private.commercial_test_exception_offers e on e.id=(q.value->>'exception_offer_id')::uuid and e.customer_id=actor
 where d.id=p_draft and d.owner_user_id=actor;
 if terms.price->>'price_reason' in ('personal','exceptional') and terms.offer_id is null then
   raise exception 'Offer changed. Refresh the price.';
 end if;
 select * into saved from private.commercial_test_quotes
 where account_id=actor and draft_id=p_draft and project_id=terms.project_id and package_id=terms.package_id
   and days=p_days and revision=(terms.price->>'revision')::integer and expires_at>started
   and price_reason=terms.price->>'price_reason' and due_minor=(terms.price->>'due_minor')::int
   and offer_id is not distinct from terms.offer_id
   and flex_daily_minor is not distinct from (terms.price->>'daily_minor')::int
   and exception_discount_bps is not distinct from (terms.price->>'discount_bps')::int
 order by created_at desc limit 1;
 if not found then
   insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,
     due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at,flex_daily_minor,exception_discount_bps)
   values(actor,terms.project_id,p_draft,terms.package_id,p_days,(terms.price->>'revision')::int,
     (terms.price->>'due_minor')::int,(terms.price->>'renewal_minor')::int,terms.price->>'price_reason',
     terms.offer_id,started,least(started+interval '15 minutes',terms.offer_expiry),(terms.price->>'daily_minor')::int,(terms.price->>'discount_bps')::int)
   returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'days',saved.days,'revision',saved.revision,
   'currency','INR','due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason',saved.price_reason,
   'expires_at',saved.expires_at,'flex_daily_minor',saved.flex_daily_minor,'exception_discount_bps',saved.exception_discount_bps);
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
 if q.price_reason='flex' then
   perform pg_advisory_xact_lock(hashtextextended('commercial-flex-price:'||q.package_id,0));
 else
   perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=public.commercial_test_review_my_price(q.draft_id,q.days);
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
 case when q.price_reason='flex' then 'commercial_test_flex' when q.days=90 then 'commercial_test_90d' when q.days=365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at,q.flex_daily_minor,q.exception_discount_bps) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;;

create or replace function private.commercial_test_hold_offer()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.offer_id is null then return new; end if;
 if new.price_reason='exceptional' then
 perform 1 from private.commercial_test_exception_offers e where e.id=new.offer_id and e.customer_id=new.account_id and e.package_id=new.package_id and e.days=new.duration_days and e.revision=new.revision and e.standard_minor=new.renewal_minor and e.final_minor=new.amount_minor and e.discount_bps=new.exception_discount_bps and e.created_at<=new.frozen_at and (e.expires_at is null or e.expires_at>new.frozen_at) and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='offer' and r.exception_id=e.id);
 else
 perform 1 from private.commercial_test_private_offers f where f.id=new.offer_id
 and f.customer_id=new.account_id and f.package_id=new.package_id and f.days=new.duration_days
 and f.revision=new.revision and f.final_minor=new.amount_minor and f.revoked_at is null
 and f.created_at<=new.frozen_at and f.expires_at>new.frozen_at for share;
 end if;
 if not found then raise exception 'commercial_offer_changed'; end if;
 insert into private.commercial_test_offer_holds(order_id,offer_id,state,held_at)
 values(new.order_id,new.offer_id,'held',new.frozen_at);
 return new;
end $$;
create or replace function public.commercial_test_submit_reservation(p_quote uuid,p_reservation uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t jsonb; o private.site_test_payment_orders%rowtype; result_status text;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then
   raise exception 'account_unavailable' using errcode='42501';
 end if;
 if p_quote is null or p_reservation is null then raise exception 'commercial_request_invalid' using errcode='22023'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'commercial_requires_read_committed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform 1 from private.commercial_test_checkout_release where singleton and enabled for share;
 if not found then raise exception 'commercial_quote_checkout_unavailable' using errcode='55000'; end if;
 -- Existing conversion checks the quote/reservation relationship, current ownership,
 -- legal and release gates, frozen server price, and exact project/draft identity.
 t:=private.commercial_test_accept_reservation(p_reservation,p_quote);
 select * into strict o from private.site_test_payment_orders x
 where x.id=(t->>'order_id')::uuid and x.commercial_terms_id=x.id and x.owner_user_id=actor and x.project_id=(t->>'project_id')::uuid;
 if not exists(select 1 from public.site_projects p where p.id=o.project_id and p.owner_user_id=actor) then
   raise exception 'site_operation_not_authorized' using errcode='42501';
 end if;
 result_status:=o.status;
 -- A durable capture must be recovered, never treated as an invitation to pay again.
 if o.status<>'paid' and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id
    and e.verification_source in ('webhook','checkout_api','reconciliation_api')
    and e.processing_status in ('received','processed')) then
   result_status:='captured_pending_fulfillment';
 end if;
 return jsonb_build_object('order_id',o.id,'quote_id',p_quote,'reservation_id',p_reservation,
   'project_id',o.project_id,'plan_id',o.plan_id,'amount_minor',o.amount_minor,'currency',o.currency,
   'duration_days',o.duration_days,'receipt',o.receipt,'payment_mode','test',
   'exception_discount_bps',(t->>'exception_discount_bps')::int,'renewal_minor',(t->>'renewal_minor')::int,'price_reason',t->>'price_reason','flex_daily_minor',(t->>'flex_daily_minor')::int,'order_status',result_status,'provider_order_id',o.provider_order_id);
end $$;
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
 return jsonb_build_object('enabled',enabled_now,'flex_enabled',enabled_now and exists(select 1 from private.commercial_test_flex_release where singleton and enabled),'exception_enabled',enabled_now and exists(select 1 from private.commercial_test_exception_checkout_release where singleton and enabled),'reservation',r);
end $$;

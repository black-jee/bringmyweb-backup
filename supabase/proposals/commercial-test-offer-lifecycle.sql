-- Test-only offer lifecycle. Apply after the order terms and fulfillment proposals.
-- No live offer or customer data may be present in the new terms table at installation.
-- BEGIN INSTALLED DEFINITION GUARD
do $$
begin
 if md5(pg_get_functiondef('public.commercial_test_cancel_reservation(uuid)'::regprocedure)) is distinct from '4acf02bf64a3cbfbff1cae63c0c361ec'
 or md5(pg_get_functiondef('public.commercial_test_my_reservation()'::regprocedure)) is distinct from 'd28efb7270c6fa303540349070ea229e'
 or md5(pg_get_functiondef('public.commercial_test_prepare_quote(uuid,integer)'::regprocedure)) is distinct from '6cc490e9b847dd803e8a71c2876e5068'
 or md5(pg_get_functiondef('public.commercial_test_reserve_quote(uuid,uuid)'::regprocedure)) is distinct from 'dab303f5a8cec2ef1951e405419127cb'
 or md5(pg_get_functiondef('public.commercial_test_review_my_price(uuid,integer)'::regprocedure)) is distinct from '6c0807b9c76402d15c54a6c285be4db6'
 then raise exception 'commercial_offer_lifecycle_baseline_changed'; end if;
end $$;
-- END INSTALLED DEFINITION GUARD
do $$ begin
 if exists(select 1 from private.commercial_test_order_terms) then
   raise exception 'commercial_offer_lifecycle_requires_empty_terms';
 end if;
end $$;
-- A frozen order remains immutable even when a safely cancelled checkout releases its offer.
alter table private.commercial_test_order_terms drop constraint commercial_test_order_terms_offer_id_key;
create table private.commercial_test_offer_holds (
 order_id uuid primary key references private.commercial_test_order_terms(order_id),
 offer_id uuid not null,
 state text not null check(state in ('held','released','redeemed')),
 held_at timestamptz not null,
 resolved_at timestamptz,
 check((state='held')=(resolved_at is null)),
 check(resolved_at is null or resolved_at>=held_at)
);
create unique index commercial_test_one_active_offer_hold on private.commercial_test_offer_holds(offer_id)
 where state in ('held','redeemed');
alter table private.commercial_test_offer_holds enable row level security;
revoke all on private.commercial_test_offer_holds from public,anon,authenticated,service_role;

create function private.commercial_test_hold_offer()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.offer_id is null then return new; end if;
 perform 1 from private.commercial_test_private_offers f where f.id=new.offer_id
 and f.customer_id=new.account_id and f.package_id=new.package_id and f.days=new.duration_days
 and f.revision=new.revision and f.final_minor=new.amount_minor and f.revoked_at is null
 and f.created_at<=new.frozen_at and f.expires_at>new.frozen_at for share;
 if not found then raise exception 'commercial_offer_changed'; end if;
 insert into private.commercial_test_offer_holds(order_id,offer_id,state,held_at)
 values(new.order_id,new.offer_id,'held',new.frozen_at);
 return new;
end $$;
create trigger commercial_test_hold_offer after insert on private.commercial_test_order_terms
 for each row execute function private.commercial_test_hold_offer();
revoke all on function private.commercial_test_hold_offer() from public,anon,authenticated,service_role;

-- Do not use an ordinary legacy failure/replacement path once a provider request may exist.
create function private.commercial_test_guard_order_lifecycle()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.commercial_terms_id is null then
   if tg_op='DELETE' then return old; end if;
   return new;
 end if;
 if tg_op='DELETE' then raise exception 'commercial_order_retained'; end if;
 if new.replaced_by is distinct from old.replaced_by then raise exception 'commercial_order_replacement_requires_reconciliation'; end if;
 if old.provider_order_id is not null and new.provider_order_id is distinct from old.provider_order_id
 or old.provider_payment_id is not null and new.provider_payment_id is distinct from old.provider_payment_id
 or old.paid_at is not null and new.paid_at is distinct from old.paid_at then raise exception 'commercial_provider_identity_immutable'; end if;
 if new.status=old.status then return new; end if;
 if old.status='pending' and new.status='failed' then
   if old.provider_order_id is not null or new.provider_order_id is not null
      or old.provider_payment_id is not null or new.provider_payment_id is not null
      or old.provider_order_created_at is not null or new.provider_order_created_at is not null
      or old.checkout_verified_at is not null or new.checkout_verified_at is not null
      or old.paid_at is not null or new.paid_at is not null
      or exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=old.id)
   then raise exception 'commercial_order_requires_reconciliation'; end if;
   return new;
 end if;
 if (old.status='pending' and new.status='requesting')
 or (old.status='requesting' and new.status in ('provider_unknown','created'))
 or (old.status='provider_unknown' and new.status='created') then return new; end if;
 if old.status='created' and new.status='paid' and exists(
   select 1 from private.commercial_test_settlements s where s.order_id=new.id
    and s.provider_order_id=new.provider_order_id and s.provider_payment_id=new.provider_payment_id
    and s.paid_at=new.paid_at)
 and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=new.id
    and e.provider_payment_id=new.provider_payment_id and e.processing_status in ('received','processed')
    and e.verification_source in ('webhook','checkout_api','reconciliation_api'))
 then return new; end if;
 raise exception 'commercial_order_requires_reconciliation';
end $$;
create trigger commercial_test_guard_order_lifecycle before update or delete on private.site_test_payment_orders
 for each row execute function private.commercial_test_guard_order_lifecycle();
revoke all on function private.commercial_test_guard_order_lifecycle() from public,anon,authenticated,service_role;

create function private.commercial_test_resolve_offer_hold()
returns trigger language plpgsql security definer set search_path='' as $$
declare t private.commercial_test_order_terms%rowtype;
begin
 if new.commercial_terms_id is null or old.status=new.status then return new; end if;
 select * into strict t from private.commercial_test_order_terms ct where ct.order_id=new.id;
 if new.status in ('failed','paid') and t.offer_id is not null then
   update private.commercial_test_offer_holds h set state=case new.status when 'paid' then 'redeemed' else 'released' end,
     resolved_at=clock_timestamp() where h.order_id=new.id and h.offer_id=t.offer_id and h.state='held';
   if not found then raise exception 'commercial_offer_hold_missing'; end if;
 end if;
 if new.status='failed' then
   update private.commercial_test_reservations r set status='cancelled'
      where r.id=t.reservation_id and r.account_id=t.account_id and r.status='submitted';
   if not found then raise exception 'commercial_submitted_reservation_missing'; end if;
 end if;
 return new;
end $$;
create trigger commercial_test_resolve_offer_hold after update of status on private.site_test_payment_orders
 for each row execute function private.commercial_test_resolve_offer_hold();
revoke all on function private.commercial_test_resolve_offer_hold() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.commercial_test_review_my_price(p_draft uuid, p_days integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare package text; price private.commercial_price_revisions%rowtype; first_purchase boolean; due int; personal int; reason text;
begin
 if not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 select d.package_id into strict package from public.site_drafts d join public.site_projects p on p.id=d.project_id
 where d.id=p_draft and d.owner_user_id=auth.uid() and p.owner_user_id=auth.uid();
 select * into strict price from private.commercial_price_revisions where package_id=package and days=p_days order by revision desc limit 1;
 select not exists(select 1 from private.commercial_test_acquisitions where account_id=auth.uid()) into first_purchase;
 due:=case when first_purchase then price.first_minor else price.standard_minor end;
 reason:=case when due<price.standard_minor then 'introductory' else 'standard' end;
 select min(f.final_minor) into personal from private.commercial_test_private_offers f where f.customer_id=auth.uid()
 and f.package_id=package and f.days=p_days and f.revision=price.revision and f.revoked_at is null and f.expires_at>statement_timestamp()
 and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'));
 if personal<due then due:=personal; reason:='personal'; end if;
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
 select d.project_id,d.package_id,q.value as price,o.id as offer_id,o.expires_at as offer_expiry into strict terms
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
 where d.id=p_draft and d.owner_user_id=actor;
 if terms.price->>'price_reason'='personal' and terms.offer_id is null then
   raise exception 'Offer changed. Refresh the price.';
 end if;
 select * into saved from private.commercial_test_quotes
 where account_id=actor and draft_id=p_draft and project_id=terms.project_id and package_id=terms.package_id
   and days=p_days and revision=(terms.price->>'revision')::integer and expires_at>started
   and price_reason=terms.price->>'price_reason' and due_minor=(terms.price->>'due_minor')::int
   and offer_id is not distinct from terms.offer_id
 order by created_at desc limit 1;
 if not found then
   insert into private.commercial_test_quotes(account_id,project_id,draft_id,package_id,days,revision,
     due_minor,renewal_minor,price_reason,offer_id,created_at,expires_at)
   values(actor,terms.project_id,p_draft,terms.package_id,p_days,(terms.price->>'revision')::int,
     (terms.price->>'due_minor')::int,(terms.price->>'renewal_minor')::int,terms.price->>'price_reason',
     terms.offer_id,started,least(started+interval '15 minutes',terms.offer_expiry))
   returning * into saved;
 end if;
 return jsonb_build_object('quote_id',saved.id,'review_only',true,'days',saved.days,'revision',saved.revision,
   'currency','INR','due_minor',saved.due_minor,'renewal_minor',saved.renewal_minor,'price_reason',saved.price_reason,
   'expires_at',saved.expires_at);
end $function$;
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
    current_quote:=public.commercial_test_prepare_quote(snapshot.draft_id,snapshot.days);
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
 perform pg_advisory_xact_lock(hashtextextended('commercial-price:'||q.package_id||':'||q.days::text,0));
 perform pg_advisory_xact_lock(hashtextextended(actor::text||q.package_id||q.days::text,0));
 -- Revocation updates the offer row directly, so lock every candidate before rechecking.
 perform 1 from private.commercial_test_private_offers where customer_id=actor and package_id=q.package_id and days=q.days for share;
 current_price:=public.commercial_test_review_my_price(q.draft_id,q.days);
 accepted_at:=clock_timestamp();
 if r.expires_at<=accepted_at or q.expires_at<=accepted_at
 or (current_price->>'revision')::int is distinct from q.revision
 or (current_price->>'due_minor')::int is distinct from q.due_minor
 or (current_price->>'renewal_minor')::int is distinct from q.renewal_minor
 or current_price->>'price_reason' is distinct from q.price_reason then raise exception 'commercial_quote_changed'; end if;
 if q.price_reason='personal' then
   select f.id into current_offer from private.commercial_test_private_offers f
    where f.customer_id=actor and f.package_id=q.package_id and f.days=q.days and f.revision=q.revision
      and f.final_minor=q.due_minor and f.revoked_at is null and f.expires_at>accepted_at
      and not exists(select 1 from private.commercial_test_offer_holds h where h.offer_id=f.id and h.state in ('held','redeemed'))
    order by f.created_at desc,f.id limit 1;
   if current_offer is distinct from q.offer_id then raise exception 'commercial_offer_changed'; end if;
 end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,offer_id,frozen_at)
 values(gen_random_uuid(),r.id,q.id,r.request_id,actor,q.project_id,q.draft_id,q.package_id,q.revision,
 case q.days when 90 then 'commercial_test_90d' when 365 then 'commercial_test_365d' end,
 q.days,q.due_minor,q.renewal_minor,'INR','test',q.price_reason,q.offer_id,accepted_at) returning * into t;
 insert into private.site_test_payment_orders(id,commercial_terms_id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,duration_days,receipt)
 values(t.order_id,t.order_id,t.project_id,t.account_id,t.request_id,t.plan_id,t.amount_minor,t.currency,t.duration_days,'test_'||replace(gen_random_uuid()::text,'-','')) returning * into o;
 update private.commercial_test_reservations set status='submitted' where id=r.id;
 return to_jsonb(t)||jsonb_build_object('receipt',o.receipt,'order_status',o.status,'provider_order_id',o.provider_order_id);
end $$;;

create or replace function public.commercial_test_cancel_reservation(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r private.commercial_test_reservations%rowtype; t private.commercial_test_order_terms%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended('commercial-test-quote:'||actor::text,0));
 select * into r from private.commercial_test_reservations where id=p_id and account_id=actor for update;
 if not found then return false; end if;
 if r.status in ('cancelled','expired') then return true; end if;
 if r.status='reserved' then
   update private.commercial_test_reservations set status='cancelled' where id=r.id;
   return true;
 end if;
 select * into strict t from private.commercial_test_order_terms ct where ct.reservation_id=r.id and ct.account_id=actor;
 -- Existing cancellation RPC accepts only never-claimed pending orders; trigger releases the offer atomically.
 return public.cancel_my_unclaimed_test_order(t.order_id,t.project_id);
end $$;

create or replace function public.commercial_test_my_reservation()
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); result jsonb;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then return null; end if;
 -- A submitted payment remains recoverable after quote expiry.
 select jsonb_build_object('id',r.id,'quote_id',q.id,'days',q.days,'due_minor',q.due_minor,
 'expires_at',r.expires_at,'status',r.status,'order_id',o.id,'order_status',o.status,
 'can_cancel',o.status='pending' and o.provider_order_id is null and o.provider_payment_id is null,
 'reconciliation_required',o.status in ('requesting','provider_unknown','created'))
 into result from private.commercial_test_reservations r
 join private.commercial_test_quotes q on q.id=r.quote_id
 join private.commercial_test_order_terms t on t.reservation_id=r.id and t.account_id=actor
 join private.site_test_payment_orders o on o.id=t.order_id and o.owner_user_id=actor
 where r.account_id=actor and r.status='submitted' and o.status in ('pending','requesting','provider_unknown','created')
 order by r.created_at desc limit 1;
 if found then return result; end if;
 select jsonb_build_object('id',r.id,'quote_id',q.id,'days',q.days,'due_minor',q.due_minor,
 'expires_at',r.expires_at,'status',r.status,'can_cancel',true,'reconciliation_required',false)
 into result from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
 where r.account_id=actor and r.status='reserved' and r.expires_at>clock_timestamp();
 return result;
end $$;

-- Existing RPC privileges remain unchanged by CREATE OR REPLACE; assert explicit scope on installation.
revoke all on function public.commercial_test_review_my_price(uuid,integer),public.commercial_test_prepare_quote(uuid,integer),
 public.commercial_test_reserve_quote(uuid,uuid),public.commercial_test_cancel_reservation(uuid),public.commercial_test_my_reservation()
 from public,anon,authenticated,service_role;
grant execute on function public.commercial_test_review_my_price(uuid,integer),public.commercial_test_prepare_quote(uuid,integer),
 public.commercial_test_reserve_quote(uuid,uuid),public.commercial_test_cancel_reservation(uuid),public.commercial_test_my_reservation() to authenticated;
revoke all on function private.commercial_test_accept_reservation(uuid,uuid) from public,anon,authenticated,service_role;

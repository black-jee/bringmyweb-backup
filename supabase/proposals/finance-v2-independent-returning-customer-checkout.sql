-- REVIEW ONLY: candidate for Testing001, never install directly in Production.
-- Must follow finance-v2-site-scoped-checkout-read-model.sql because that proposal
-- asserts the original guard hash. Keep one V2 reserved order per account.
-- No legacy order status changes; no new refund, payment or entitlement mutation.
begin;
do $$ begin
 if md5(pg_get_functiondef('private.finance_v2_assert_paid_intent(uuid,uuid,uuid)'::regprocedure)) is distinct from '9c48814805d128d93991ea3f72e9ddc0' then raise exception 'paid intent baseline changed';end if;
 if md5(pg_get_functiondef('private.finance_v2_price(uuid,uuid,uuid,integer)'::regprocedure)) is distinct from '6c738cb62f6f4c096430011ecbb5d951' then raise exception 'pricing baseline changed';end if;
 if md5(pg_get_functiondef('private.finance_v2_prior_acquisition(uuid,uuid)'::regprocedure)) is distinct from 'bad2555a977144e2efb2b0426f536edf' then raise exception 'acquisition baseline changed';end if;
end $$;
CREATE OR REPLACE FUNCTION private.finance_v2_assert_paid_intent(p_owner uuid, p_project uuid, p_reservation uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

begin
 if p_owner is null or p_project is null then raise exception 'commercial_intent_identity_required' using errcode='23514'; end if;
 if current_setting('transaction_isolation')<>'read committed' then
   raise exception 'commercial_intent_requires_read_committed' using errcode='40001';
 end if;
 -- Existing writers already take the same owner lock before the project lock.
 -- The trigger is an additional backstop for every insert path.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if not exists(select 1 from public.site_projects p where p.id=p_project and p.owner_user_id=p_owner) then
   raise exception 'commercial_intent_project_not_owned' using errcode='42501';
 end if;


 if exists(select 1 from private.commercial_test_upgrade_submission_intents i join private.commercial_test_upgrade_reservations r on r.id=i.reservation_id where r.account_id=p_owner and not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=i.reservation_id)) then
   raise exception 'commercial_upgrade_submission_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_upgrade_reservations u where u.account_id=p_owner and u.expires_at>clock_timestamp() and not exists(select 1 from private.commercial_test_upgrade_activations a where a.reservation_id=u.id) and not exists(select 1 from private.commercial_test_upgrade_reservation_cancels c where c.reservation_id=u.id)) then
   raise exception 'commercial_existing_upgrade_reservation_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')
 and not (
   -- Different site, already acquired account, and no local payment evidence.
   -- An old payable order is NOT cancelled: it remains recoverable on its original site.
   o.project_id is not null and o.project_id<>p_project and o.status='created'
   and o.provider_order_id is not null and o.verification_status='pending'
   and o.provider_payment_id is null and o.paid_at is null and o.checkout_verified_at is null and o.replaced_by is null
   and not exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id)
   and exists(select 1 from public.site_projects s where s.id=o.project_id and s.owner_user_id=p_owner)
   and exists(select 1 from private.finance_v2_checkout_release r where r.singleton and r.legacy_new_orders_retired)
   and private.finance_v2_prior_acquisition(p_owner,null)
 ))
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status in ('reserved','provider_unknown','created'))
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')) then
   raise exception 'commercial_existing_order_requires_resolution' using errcode='55000';
 end if;
 if exists(select 1 from private.commercial_test_reservations r where r.account_id=p_owner
    and r.status='reserved' and r.expires_at>clock_timestamp()
    and r.id is distinct from p_reservation) then
   raise exception 'commercial_existing_reservation_requires_resolution' using errcode='55000';
 end if;
 if p_reservation is not null and not exists(
   select 1 from private.commercial_test_reservations r join private.commercial_test_quotes q on q.id=r.quote_id
   where r.id=p_reservation and r.account_id=p_owner and q.account_id=p_owner and q.project_id=p_project
    and r.status='reserved' and r.expires_at>clock_timestamp()) then
   raise exception 'commercial_reservation_not_convertible' using errcode='55000';
 end if;

 -- First acquisition, uncertain submissions and same-site payment fences remain.
end $function$;
CREATE OR REPLACE FUNCTION private.finance_v2_price(p_actor uuid, p_draft uuid, p_plan uuid, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.site_drafts%rowtype; v private.finance_v2_plan_revisions%rowtype; first_purchase boolean; due integer; offer private.finance_v2_personal_offer_revisions%rowtype; reason text; offer_due integer;
begin
 if p_actor is null or p_actor is distinct from auth.uid() or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select s.* into d from public.site_drafts s join public.site_projects p on p.id=s.project_id and p.owner_user_id=s.owner_user_id
 join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(s.package_id,s.package_version,s.schema_version)
 where s.id=p_draft and s.owner_user_id=p_actor and p.status in ('draft','published') and rel.is_active;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select r.* into v from private.finance_v2_plans p cross join lateral(select * from private.finance_v2_plan_revisions x where x.plan_id=p.id order by x.revision desc limit 1) r
 where p.id=p_plan and p.package_id=d.package_id;
 if not found or not v.enabled or v.revision is distinct from p_revision then raise exception 'finance_v2_price_changed' using errcode='40001';end if;
 -- Do not regrant first-purchase discounts to historically paid accounts.
 -- Verified V2 capture evidence must be included when settlement is installed.
 first_purchase:=not private.finance_v2_prior_acquisition(p_actor,null);
 due:=case when first_purchase and v.first_amount_minor is not null then v.first_amount_minor else v.amount_minor end;
 reason:=case when due<v.amount_minor then 'first_purchase' else 'regular' end;
 select x.* into offer from private.finance_v2_personal_offer_revisions x
 where x.account_id=p_actor and x.plan_id=p_plan order by x.revision desc limit 1;
 if found and offer.enabled and offer.expires_at>clock_timestamp() and offer.plan_revision=p_revision
 and not exists(select 1 from private.finance_v2_offer_bindings b join private.finance_v2_orders o on o.id=b.order_id where b.account_id=p_actor and b.plan_id=p_plan and (o.status<>'cancelled' or exists(select 1 from private.finance_v2_captures c where c.order_id=o.id))) then
  offer_due:=greatest(1000,ceil(v.amount_minor::numeric*(10000-offer.discount_bps)/10000)::integer);
  if offer_due<due then due:=offer_due;reason:='personal_offer';else offer.id:=null;end if;
 else offer.id:=null;end if;
 return jsonb_build_object('plan_id',v.plan_id,'revision',v.revision,'label',v.label,'days',v.days,'amount_minor',due,'regular_minor',v.amount_minor,'price_reason',reason,'offer_revision_id',offer.id,'currency','INR','project_id',d.project_id,'draft_id',d.id,'draft_revision',d.revision,'package_id',d.package_id,'payment_enabled',private.finance_v2_pilot_allowed(p_actor));
end $function$;
commit;

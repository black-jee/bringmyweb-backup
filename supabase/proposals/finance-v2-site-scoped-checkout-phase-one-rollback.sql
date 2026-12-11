-- REVIEW ONLY: rollback phase one on Testing001 after explicit approval. Source 45ce30a99c240fd3af3ff7b135cc6dac92e41866.
-- No customer/payment data changes. Abort while any reservation remains.
begin;
set local lock_timeout='3s';
do $phase_rb$ begin
 perform 1 from private.finance_v2_checkout_release where singleton and not enabled for update;
 if not found then raise exception 'phase_one_rollback_requires_closed_checkout';end if;
end $phase_rb$;
lock table private.finance_v2_orders,private.site_test_payment_orders in share row exclusive mode nowait;
do $phase_rb_check$ begin
 if exists(select 1 from private.finance_v2_orders where status='reserved') then raise exception 'phase_one_rollback_requires_resolved_reservations';end if;
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('public.finance_v2_publish_state(uuid)') and p.prosrc=$phase_expected$
declare actor uuid:=auth.uid(); d public.site_drafts%rowtype; o private.finance_v2_orders%rowtype; p private.finance_v2_provider_orders%rowtype; b public.site_billing_accounts%rowtype; v record; choices jsonb:='[]'::jsonb; state text; block text; q jsonb;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select x.* into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=x.owner_user_id
 join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published') and r.is_active;
 if not found or d.package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where account_id=actor and project_id=d.project_id and status='reserved';
 if found then
  select * into p from private.finance_v2_provider_orders where order_id=o.id;
  return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',private.finance_v2_pilot_allowed(actor) and not private.finance_v2_account_payment_review(actor),'block',null,'plans','[]'::jsonb,'order',private.finance_v2_order_view(o)||jsonb_build_object('provider_status',p.status,'can_cancel',p.order_id is null));
 end if;
 -- A different website's in-flight order is not this website's order.
 -- Keep the account-wide checkout fence, but do not replace the selected website's catalogue.
 if exists(select 1 from private.finance_v2_orders z where z.account_id=actor and z.project_id<>d.project_id and z.status='reserved') then block:='other_checkout';end if;
 -- The legacy guard is read-only except for its transaction-scoped account lock.
 -- Map only reviewed business blockers; never expose raw SQL/provider errors.
 begin
  perform private.finance_v2_assert_paid_intent(actor,d.project_id,null);
 exception when sqlstate '55000' then
  -- A genuine selected-site or account-wide legacy blocker takes precedence over an unrelated order.
  if sqlerrm in ('access_account_already_bound','commercial_account_already_bound_to_site') then block:='bound_elsewhere';
  elsif sqlerrm='commercial_existing_order_requires_resolution'
    and not exists(select 1 from private.site_test_payment_orders x where x.owner_user_id=actor and x.project_id=d.project_id and x.status in ('pending','requesting','provider_unknown','created'))
    and not exists(select 1 from private.site_test_payment_upgrade_orders x where x.owner_user_id=actor and x.project_id=d.project_id and x.status in ('reserved','provider_unknown','created'))
    and not exists(select 1 from private.site_publishing_orders x where x.owner_user_id=actor and x.project_id=d.project_id and x.status in ('pending','requesting','provider_unknown','created'))
  then block:='other_checkout';
  else block:='legacy_order_review';end if;
 end;
 select * into b from public.site_billing_accounts where project_id=d.project_id and owner_user_id=actor;
 state:=private.test_checkout_state(d.project_id,actor,clock_timestamp());
 if private.finance_v2_account_payment_review(actor) or not private.site_legal_public_access_allowed(d.project_id) then block:='site_review';end if;
 if block is null then
  if (state in ('active','renewal') and b.pricing_version is distinct from 'bmw-finance-v2-test' and not private.finance_v2_legacy_eligible(d.project_id,actor)) or state='complimentary' then block:='legacy_access_review';
  elsif state not in ('new','trial','active','renewal') or not private.site_legal_public_access_allowed(d.project_id) then block:='site_review';
  elsif not private.finance_v2_pilot_allowed(actor) then block:='checkout_closed';
  end if;
 end if;
 for v in select x.id,r.revision from private.finance_v2_plans x cross join lateral(select v0.revision,v0.enabled,v0.days from private.finance_v2_plan_revisions v0 where v0.plan_id=x.id order by revision desc limit 1) r where x.package_id=d.package_id and r.enabled order by r.days,x.id loop
  q:=private.finance_v2_price(actor,d.id,v.id,v.revision);
  if state not in ('active','renewal') or b.pricing_version='bmw-finance-v2-test' or q->>'price_reason'='regular' then choices:=choices||jsonb_build_array(q);end if;
 end loop;
 return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',block is null,'block',block,'plans',choices,'order',null);
end $phase_expected$) then raise exception 'phase_one_rollback_source_drift';end if;
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('private.finance_v2_assert_paid_intent(uuid,uuid,uuid)') and p.prosrc=$phase_expected$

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
end $phase_expected$) then raise exception 'phase_one_rollback_source_drift';end if;
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('private.finance_v2_price(uuid,uuid,uuid,integer)') and p.prosrc=$phase_expected$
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
end $phase_expected$) then raise exception 'phase_one_rollback_source_drift';end if;
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('public.cancel_my_unclaimed_test_order(uuid,uuid)') and p.prosrc=$phase_expected$
begin
  if auth.uid() is null or not coalesce(private.is_active_account_for_write(), false)
     or not exists (select 1 from private.site_test_payment_lane_settings where singleton and enabled)
  then
    return false;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-test-payment:' || p_project_id::text, 0));
  -- The provider claimant also requires pending status. Only one update can win.
  update private.site_test_payment_orders
     set status = 'failed', updated_at = now()
   where id = p_order_id and project_id = p_project_id and owner_user_id = auth.uid()
     and status = 'pending' and provider_order_id is null and provider_payment_id is null
     and paid_at is null and checkout_verified_at is null
     and verification_status='pending' and replaced_by is null
     and not exists(select 1 from private.site_test_payment_webhook_events e
       where e.order_id=p_order_id);
  return found;
end;
$phase_expected$) then raise exception 'phase_one_rollback_source_drift';end if;
 if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('public.finance_v2_site_recovery_targets(uuid)') and p.prosrc=$phase_expected$
declare actor uuid:=auth.uid(); project uuid; targets jsonb;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select d.project_id into project from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id where d.id=p_draft and d.owner_user_id=actor and p.status in ('draft','published');
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('order_id',x.id,'project_id',x.project_id,'action',x.action) order by x.created_at,x.id),'[]'::jsonb) into targets
 from (select o.id,o.project_id,o.created_at,case when o.status='pending' then 'cancel_unstarted' else 'verify' end as action from private.site_test_payment_orders o where o.owner_user_id=actor and o.project_id=project and (o.status in ('requesting','provider_unknown','created') or (o.status='pending' and o.provider_order_id is null and o.provider_payment_id is null and o.paid_at is null and o.checkout_verified_at is null and o.verification_status='pending' and o.replaced_by is null and not exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id))) order by o.created_at,o.id limit 5) x;
 return jsonb_build_object('project_id',project,'targets',targets);
end $phase_expected$) then raise exception 'phase_one_rollback_source_drift';end if;
end $phase_rb_check$;
CREATE OR REPLACE FUNCTION public.finance_v2_publish_state(p_draft uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); d public.site_drafts%rowtype; o private.finance_v2_orders%rowtype; p private.finance_v2_provider_orders%rowtype; b public.site_billing_accounts%rowtype; v record; choices jsonb:='[]'::jsonb; state text; block text; q jsonb;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select x.* into d from public.site_drafts x join public.site_projects s on s.id=x.project_id and s.owner_user_id=x.owner_user_id
 join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=p_draft and x.owner_user_id=actor and s.status in ('draft','published') and r.is_active;
 if not found or d.package_id not in ('tpl_biostudio_v1','tpl_skillbridge_education_v1') then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where account_id=actor and status='reserved';
 if found then
  select * into p from private.finance_v2_provider_orders where order_id=o.id;
  return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',private.finance_v2_pilot_allowed(actor) and not private.finance_v2_account_payment_review(actor),'block',null,'plans','[]'::jsonb,'order',private.finance_v2_order_view(o)||jsonb_build_object('provider_status',p.status,'can_cancel',p.order_id is null));
 end if;
 -- The legacy guard is read-only except for its transaction-scoped account lock.
 -- Map only reviewed business blockers; never expose raw SQL/provider errors.
 begin
  perform private.finance_v2_assert_paid_intent(actor,d.project_id,null);
 exception when sqlstate '55000' then
  block:=case when sqlerrm in ('access_account_already_bound','commercial_account_already_bound_to_site') then 'bound_elsewhere' else 'legacy_order_review' end;
 end;
 select * into b from public.site_billing_accounts where project_id=d.project_id and owner_user_id=actor;
 state:=private.test_checkout_state(d.project_id,actor,clock_timestamp());
 if private.finance_v2_account_payment_review(actor) then block:='site_review';end if;
 if block is null then
  if (state in ('active','renewal') and b.pricing_version is distinct from 'bmw-finance-v2-test' and not private.finance_v2_legacy_eligible(d.project_id,actor)) or state='complimentary' then block:='legacy_access_review';
  elsif state not in ('new','trial','active','renewal') or not private.site_legal_public_access_allowed(d.project_id) then block:='site_review';
  elsif not private.finance_v2_pilot_allowed(actor) then block:='checkout_closed';
  end if;
 end if;
 for v in select x.id,r.revision from private.finance_v2_plans x cross join lateral(select v0.revision,v0.enabled,v0.days from private.finance_v2_plan_revisions v0 where v0.plan_id=x.id order by revision desc limit 1) r where x.package_id=d.package_id and r.enabled order by r.days,x.id loop
  q:=private.finance_v2_price(actor,d.id,v.id,v.revision);
  if state not in ('active','renewal') or b.pricing_version='bmw-finance-v2-test' or q->>'price_reason'='regular' then choices:=choices||jsonb_build_array(q);end if;
 end loop;
 return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',block is null,'block',block,'plans',choices,'order',null);
end $function$;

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
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created'))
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

 -- Paid access belongs to this project. Account-wide unresolved payment fences remain.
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
 first_purchase:=not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_actor and o.status='paid')
 and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_actor)
 and not exists(select 1 from private.finance_v2_orders o join private.finance_v2_captures c on c.order_id=o.id where o.account_id=p_actor);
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

CREATE OR REPLACE FUNCTION public.cancel_my_unclaimed_test_order(p_order_id uuid, p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not coalesce(private.is_active_account_for_write(), false)
     or not exists (select 1 from private.site_test_payment_lane_settings where singleton and enabled)
  then
    return false;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-test-payment:' || p_project_id::text, 0));
  -- The provider claimant also requires pending status. Only one update can win.
  update private.site_test_payment_orders
     set status = 'failed', updated_at = now()
   where id = p_order_id and project_id = p_project_id and owner_user_id = auth.uid()
     and status = 'pending' and provider_order_id is null and provider_payment_id is null
     and paid_at is null;
  return found;
end;
$function$;
drop function public.finance_v2_site_recovery_targets(uuid) restrict;
do $phase_rb_verify$ begin
 if md5(pg_get_functiondef(to_regprocedure('public.finance_v2_publish_state(uuid)'))) is distinct from 'eedd5ef2eed0bed83787d0424cfc4a4c' then raise exception 'phase_one_rollback_definition_mismatch';end if;
 if md5(pg_get_functiondef(to_regprocedure('private.finance_v2_assert_paid_intent(uuid,uuid,uuid)'))) is distinct from '9c48814805d128d93991ea3f72e9ddc0' then raise exception 'phase_one_rollback_definition_mismatch';end if;
 if md5(pg_get_functiondef(to_regprocedure('private.finance_v2_price(uuid,uuid,uuid,integer)'))) is distinct from '6c738cb62f6f4c096430011ecbb5d951' then raise exception 'phase_one_rollback_definition_mismatch';end if;
 if md5(pg_get_functiondef(to_regprocedure('public.cancel_my_unclaimed_test_order(uuid,uuid)'))) is distinct from '36c18d2ec6f5ee8d504f0f3ca7d04a6e' then raise exception 'phase_one_rollback_definition_mismatch';end if;
end $phase_rb_verify$;
commit;

-- Do not roll back while multiple open orders exist for one account. Preserve their evidence.
begin;
lock table private.finance_v2_orders in access exclusive mode;
do $guard$ begin
 if exists(select 1 from private.finance_v2_orders where status='reserved' group by account_id having count(*)>1) then raise exception 'site_checkout_phase_two_rollback_requires_resolution';end if;
end $guard$;
create unique index finance_v2_one_open_order on private.finance_v2_orders(account_id) where status='reserved';
drop index private.finance_v2_one_open_order_per_site;
CREATE OR REPLACE FUNCTION public.finance_v2_my_order()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where account_id=actor and status='reserved';
 return jsonb_build_object('payment_enabled',private.finance_v2_pilot_allowed(actor),'order',case when o.id is null then null else private.finance_v2_order_view(o) end);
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
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_reserve_order(p_draft uuid, p_plan uuid, p_revision integer, p_expected_amount_minor integer, p_expected_draft_revision bigint, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); q jsonb; o private.finance_v2_orders%rowtype; d public.site_drafts%rowtype; rate integer;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 if p_request is null or p_expected_amount_minor is null or p_expected_draft_revision is null then raise exception 'finance_v2_order_identity_required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 -- Exact replay stays available even if catalogue price or pilot changes.
 select * into o from private.finance_v2_orders where account_id=actor and request_id=p_request;
 if found then
  if (o.draft_id,o.plan_id,o.plan_revision,o.amount_minor,o.draft_revision) is distinct from (p_draft,p_plan,p_revision,p_expected_amount_minor,p_expected_draft_revision) then raise exception 'finance_v2_request_conflict' using errcode='23505';end if;
  return private.finance_v2_order_view(o);
 end if;
 if private.finance_v2_account_payment_review(actor) then raise exception 'finance_v2_payment_review_required' using errcode='55000';end if;
 perform 1 from private.finance_v2_checkout_release where singleton for share;
 if not private.finance_v2_pilot_allowed(actor) then raise exception 'finance_v2_checkout_closed' using errcode='55000';end if;
 if exists(select 1 from private.finance_v2_orders where account_id=actor and status='reserved') then raise exception 'finance_v2_existing_order' using errcode='55000';end if;
 select * into d from public.site_drafts where id=p_draft and owner_user_id=actor;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(d.project_id::text,0));
 -- Temporary compatibility guard for outstanding old orders and site bindings.
 -- Must be consolidated into one cross-generation guard before pilot release.
 perform private.finance_v2_assert_paid_intent(actor,d.project_id,null);
 if not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready() or not private.site_legal_public_access_allowed(d.project_id)
 or not private.site_legal_action_allowed(actor,d.project_id,p_draft,p_expected_draft_revision)
 or (private.test_checkout_state(d.project_id,actor,clock_timestamp()) not in ('new','trial','active','renewal') or (private.test_checkout_state(d.project_id,actor,clock_timestamp()) in ('active','renewal') and not exists(select 1 from public.site_billing_accounts b0 where b0.project_id=d.project_id and b0.owner_user_id=actor and b0.pricing_version='bmw-finance-v2-test') and not private.finance_v2_legacy_eligible(d.project_id,actor)))
 then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance_v2_catalogue:'||d.package_id,0));
 q:=private.finance_v2_price(actor,p_draft,p_plan,p_revision);
 if (q->>'amount_minor')::integer is distinct from p_expected_amount_minor or (q->>'draft_revision')::bigint is distinct from p_expected_draft_revision then raise exception 'finance_v2_price_or_draft_changed' using errcode='40001';end if;
 select affiliate_bps into strict rate from private.finance_v2_plan_revisions where plan_id=p_plan and revision=p_revision;
 insert into private.finance_v2_orders(account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps)
 values(actor,d.project_id,p_draft,p_expected_draft_revision,d.package_id,p_plan,p_revision,p_request,q->>'label',(q->>'days')::integer,p_expected_amount_minor,(q->>'regular_minor')::integer,q->>'price_reason',rate) returning * into o;
 if q->>'price_reason'='personal_offer' then
  insert into private.finance_v2_offer_bindings(order_id,account_id,plan_id,offer_revision_id,amount_minor) values(o.id,actor,o.plan_id,(q->>'offer_revision_id')::uuid,o.amount_minor);
 end if;
 if private.finance_v2_legacy_eligible(d.project_id,actor) then perform private.finance_v2_bind_legacy_order(o.id,actor);end if;
 perform private.finance_v2_freeze_affiliate(o.id,actor);
 return private.finance_v2_order_view(o);
end $function$;
drop function private.finance_v2_other_checkout_blocks(uuid,uuid);
commit;

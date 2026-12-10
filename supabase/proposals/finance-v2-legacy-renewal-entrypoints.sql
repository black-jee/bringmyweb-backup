do $$begin
 if md5(pg_get_functiondef('public.finance_v2_claim_provider(uuid,uuid)'::regprocedure)) is distinct from '3ef063c0e60c0d2259abab03c0d13f8d' then raise exception 'finance_v2_renewal_baseline_changed';end if;
 if md5(pg_get_functiondef('public.finance_v2_publish_state(uuid)'::regprocedure)) is distinct from 'fc99babda1713cab72ed9fe06963e861' then raise exception 'finance_v2_renewal_baseline_changed';end if;
 if md5(pg_get_functiondef('public.finance_v2_reserve_order(uuid,uuid,integer,integer,bigint,uuid)'::regprocedure)) is distinct from '79e9ffc39a2214e99fd81458a1456f06' then raise exception 'finance_v2_renewal_baseline_changed';end if;
end $$;
-- Local eligibility is not provider proof; fresh exact verification is mandatory before order creation.
create function private.finance_v2_legacy_eligible(p_project uuid,p_actor uuid) returns boolean
language sql set search_path='' as $$
 select exists(select 1 from private.finance_v2_checkout_release where singleton and legacy_renewal_ready)
 and coalesce(private.finance_v2_legacy_anchor(p_project,p_actor,clock_timestamp())->>'source_kind'='fixed_purchase',false);
$$;
revoke all on function private.finance_v2_legacy_eligible(uuid,uuid) from public,anon,authenticated,service_role;
create function public.finance_v2_legacy_provider_anchor(p_order uuid,p_actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o private.finance_v2_orders%rowtype; b private.finance_v2_legacy_bindings%rowtype;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into strict o from private.finance_v2_orders where id=p_order and account_id=p_actor and status in ('reserved','fulfilled');
 if o.status='fulfilled' then
  if not exists(select 1 from private.finance_v2_settlements where order_id=o.id and account_id=p_actor and project_id=o.project_id) then raise exception 'finance_v2_settlement_conflict' using errcode='23514';end if;
  return jsonb_build_object('required',false);
 end if;
 select * into b from private.finance_v2_legacy_bindings where order_id=o.id;
 if not found then return jsonb_build_object('required',false);end if;
 if not private.finance_v2_legacy_eligible(o.project_id,p_actor) or private.finance_v2_account_payment_review(p_actor) then raise exception 'finance_v2_legacy_conversion_review_required' using errcode='55000';end if;
 return jsonb_build_object('required',true,'anchor',private.finance_v2_bind_legacy_order(p_order,p_actor));
end $$;
revoke all on function public.finance_v2_legacy_provider_anchor(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_legacy_provider_anchor(uuid,uuid) to service_role;
create function public.finance_v2_legacy_provider_observe(p_order uuid,p_actor uuid,p_source uuid,p_provider_order text,p_provider_payment text,p_amount integer,p_currency text,p_hash text) returns uuid
language plpgsql security definer set search_path='' as $$
begin
 if auth.jwt()->>'role' is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 if public.finance_v2_legacy_provider_anchor(p_order,p_actor)->>'required' is distinct from 'true' then raise exception 'finance_v2_legacy_binding_required' using errcode='55000';end if;
 return private.finance_v2_observe_legacy_capture(p_order,p_actor,p_source,p_provider_order,p_provider_payment,p_amount,p_currency,p_hash);
end $$;
revoke all on function public.finance_v2_legacy_provider_observe(uuid,uuid,uuid,text,text,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_legacy_provider_observe(uuid,uuid,uuid,text,text,integer,text,text) to service_role;
CREATE OR REPLACE FUNCTION public.finance_v2_claim_provider(p_order uuid, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; s private.finance_v2_provider_orders%rowtype; claimed boolean:=false;
begin
 if p_actor is null then raise exception 'finance_v2_actor_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_actor for update;
 if not found or o.status<>'reserved' then raise exception 'finance_v2_order_not_available' using errcode='42501';end if;
 select * into s from private.finance_v2_provider_orders where order_id=p_order;
 if not found then
  if private.finance_v2_account_payment_review(p_actor) then raise exception 'finance_v2_payment_review_required' using errcode='55000';end if;
  if not exists(select 1 from auth.users u where u.id=p_actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_account_unavailable' using errcode='42501';end if;
  perform 1 from private.finance_v2_checkout_release where singleton for share;
  if not private.finance_v2_pilot_allowed(p_actor) or not exists(select 1 from private.finance_v2_checkout_release where singleton and provider_ready) then raise exception 'finance_v2_provider_closed' using errcode='55000';end if;
  perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
  perform private.commercial_test_assert_new_intent(p_actor,o.project_id,null);
  if not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready() or not private.site_legal_public_access_allowed(o.project_id)
  or not exists(select 1 from public.site_drafts d join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version) where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=p_actor and d.package_id=o.package_id and d.revision=o.draft_revision and r.is_active)
  or not private.site_legal_action_allowed(p_actor,o.project_id,o.draft_id,o.draft_revision)
  or (private.test_checkout_state(o.project_id,p_actor,clock_timestamp()) not in ('new','trial','active','renewal') or (private.test_checkout_state(o.project_id,p_actor,clock_timestamp()) in ('active','renewal') and not exists(select 1 from public.site_billing_accounts b0 where b0.project_id=o.project_id and b0.owner_user_id=p_actor and b0.pricing_version='bmw-finance-v2-test') and not private.finance_v2_legacy_eligible(o.project_id,p_actor))) then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
  if exists(select 1 from private.finance_v2_legacy_bindings where order_id=o.id) and private.finance_v2_legacy_bound_window(o.id,p_actor) is null then raise exception 'finance_v2_legacy_provider_verification_required' using errcode='55000';end if;
  if private.finance_v2_legacy_eligible(o.project_id,p_actor) and not exists(select 1 from private.finance_v2_legacy_bindings where order_id=o.id) then raise exception 'finance_v2_legacy_binding_required' using errcode='55000';end if;
  insert into private.finance_v2_provider_orders(order_id,receipt,status) values(o.id,'fv2_'||replace(o.id::text,'-',''),'requesting') returning * into s;
  claimed:=true;
 end if;
 return jsonb_build_object('claimed',claimed,'order_id',o.id,'receipt',s.receipt,'status',s.status,'provider_order_id',s.provider_order_id,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days);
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
 select * into o from private.finance_v2_orders where account_id=actor and status='reserved';
 if found then
  select * into p from private.finance_v2_provider_orders where order_id=o.id;
  return jsonb_build_object('draft_id',d.id,'project_id',d.project_id,'package_id',d.package_id,'draft_revision',d.revision,'currency','INR','payment_enabled',private.finance_v2_pilot_allowed(actor) and not private.finance_v2_account_payment_review(actor),'block',null,'plans','[]'::jsonb,'order',private.finance_v2_order_view(o)||jsonb_build_object('provider_status',p.status,'can_cancel',p.order_id is null));
 end if;
 -- The legacy guard is read-only except for its transaction-scoped account lock.
 -- Map only reviewed business blockers; never expose raw SQL/provider errors.
 begin
  perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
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
 perform private.commercial_test_assert_new_intent(actor,d.project_id,null);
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

-- Same-order resumption still requires fresh provider proof.
do $$begin if md5(pg_get_functiondef('public.finance_v2_payment_context(uuid)'::regprocedure)) is distinct from '44020ff20a6e1b309789e195f3bdebd6' then raise exception 'finance_v2_renewal_context_baseline_changed';end if;end $$;
CREATE OR REPLACE FUNCTION public.finance_v2_payment_context(p_order uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype; s private.finance_v2_provider_orders%rowtype; can_resume boolean:=false;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 select * into o from private.finance_v2_orders where id=p_order and account_id=actor;
 if not found then raise exception 'finance_v2_order_not_owned' using errcode='42501';end if;
 select * into s from private.finance_v2_provider_orders where order_id=p_order;
 if o.status='reserved' and s.status in ('created','requesting','provider_unknown') and private.finance_v2_pilot_allowed(actor) and not private.finance_v2_account_payment_review(actor) then
  begin
   perform private.commercial_test_assert_new_intent(actor,o.project_id,null);
   can_resume:=coalesce(private.site_preview_publishing_release_ready() and private.site_studio_schema_installation_ready()
    and private.site_legal_public_access_allowed(o.project_id)
    and private.site_legal_action_allowed(actor,o.project_id,o.draft_id,o.draft_revision)
    and exists(select 1 from public.site_drafts d join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id
     join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version)
     where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=actor and d.package_id=o.package_id and d.revision=o.draft_revision and r.is_active and p.status in ('draft','published'))
    and (private.test_checkout_state(o.project_id,actor,clock_timestamp()) in ('new','trial') or
      (private.test_checkout_state(o.project_id,actor,clock_timestamp()) in ('active','renewal') and (exists(select 1 from public.site_billing_accounts b where b.project_id=o.project_id and b.owner_user_id=actor and b.pricing_version='bmw-finance-v2-test') or (private.finance_v2_legacy_eligible(o.project_id,actor) and exists(select 1 from private.finance_v2_legacy_bindings lb where lb.order_id=o.id and lb.account_id=actor and lb.project_id=o.project_id))))),false);
  exception when sqlstate '55000' then can_resume:=false;
  end;
 end if;
 return jsonb_build_object('order_id',o.id,'status',coalesce(s.status,o.status),'provider_order_id',s.provider_order_id,'receipt',s.receipt,'amount_minor',o.amount_minor,'currency',o.currency,'payment_mode',o.payment_mode,'project_id',o.project_id,'duration_days',o.duration_days,'resume_allowed',can_resume);
end $function$;

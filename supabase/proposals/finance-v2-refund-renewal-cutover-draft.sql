-- Draft cutover against the exact Testing001 baseline. No release authorization.
-- Dependencies: refund intake, access, publication gate, renewal planner.
begin;
create function private.finance_v2_refund_renewal_preflight(p_owner uuid,p_project uuid,p_package text,p_at timestamptz)
returns boolean language plpgsql security definer set search_path='' as $f$
begin
 if exists(select 1 from private.finance_v2_orders o where o.account_id=p_owner and o.project_id=p_project and private.finance_v2_refund_request_hold(o.id)) then raise exception 'refund_renewal_open_request';end if;
 if not exists(select 1 from private.finance_v2_orders o join private.finance_v2_refunds r on r.order_id=o.id where o.account_id=p_owner and o.project_id=p_project and o.payment_mode='test' and o.status='fulfilled') then return false;end if;
 perform private.finance_v2_refund_renewal_start(p_owner,p_project,p_package,p_at);
 return true;
end $f$;
revoke all on function private.finance_v2_refund_renewal_preflight(uuid,uuid,text,timestamptz) from public,anon,authenticated,service_role;
do $guard$ begin
 if md5(pg_get_functiondef('public.finance_v2_claim_provider(uuid,uuid)'::regprocedure)) is distinct from '89209611122c5ddf9e9a4ea4a3e3b1dc' then raise exception 'refund_renewal_baseline_changed'; end if;
end $guard$;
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
  perform private.finance_v2_assert_paid_intent(p_actor,o.project_id,null);
  perform private.finance_v2_refund_renewal_preflight(p_actor,o.project_id,o.package_id,clock_timestamp());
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

do $guard$ begin
 if md5(pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure)) is distinct from '3184a315836e788692f1e3b6fe35ae0f' then raise exception 'refund_renewal_baseline_changed'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.finance_v2_fulfill(p_order uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; s private.finance_v2_settlements%rowtype; prior private.finance_v2_settlements%rowtype;
 p public.site_projects%rowtype; d public.site_drafts%rowtype; pub public.site_publications%rowtype; b public.site_billing_accounts%rowtype;
 actor uuid; project uuid; at_time timestamptz; start_at timestamptz; end_at timestamptz; coverage_at timestamptz; v_version_id uuid; v_version_number integer; state text; legacy_window jsonb; legacy_source uuid; legacy_observation uuid;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select account_id,project_id into actor,project from private.finance_v2_orders where id=p_order;
 if not found then raise exception 'finance_v2_order_unavailable' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 perform pg_advisory_xact_lock(hashtextextended(project::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||project::text,0));
 select * into strict o from private.finance_v2_orders where id=p_order for update;
 if private.finance_v2_account_payment_review(actor) then raise exception 'finance_v2_payment_review_required' using errcode='55000';end if;
 select * into s from private.finance_v2_settlements where order_id=p_order;
 if found then
  if o.status<>'fulfilled' then raise exception 'finance_v2_settlement_conflict' using errcode='23514';end if;
  return jsonb_build_object('applied',false,'order_id',o.id,'project_id',project,'expires_at',s.expires_at);
 end if;
 if not exists(select 1 from private.finance_v2_checkout_release where singleton and fulfillment_ready for share) then raise exception 'finance_v2_fulfillment_closed' using errcode='55000';end if;
 select * into c from private.finance_v2_captures where order_id=p_order;
 if not found or o.status<>'reserved' or not exists(select 1 from private.finance_v2_provider_orders z where z.order_id=o.id and z.status='captured' and z.provider_order_id=c.provider_order_id) or c.amount_minor<>o.amount_minor or c.currency<>o.currency then raise exception 'finance_v2_verified_capture_required' using errcode='55000';end if;
 if not exists(select 1 from private.finance_v2_first_acquisitions a where a.account_id=actor) then raise exception 'finance_v2_affiliate_review_required' using errcode='55000';end if;
 if not exists(select 1 from auth.users u where u.id=actor and (u.banned_until is null or u.banned_until<=now()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_account_unavailable' using errcode='42501';end if;
 perform private.finance_v2_assert_paid_intent(actor,project,null);
 select * into p from public.site_projects x where x.id=project and x.owner_user_id=actor for update;
 if not found or p.status not in ('draft','published') then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 select x.* into d from public.site_drafts x join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=o.draft_id and x.project_id=project and x.owner_user_id=actor and x.package_id=o.package_id and (x.revision=o.draft_revision or (x.revision>o.draft_revision and exists(select 1 from private.finance_v2_publication_recovery_consents a where a.order_id=o.id and a.account_id=actor and a.project_id=project and a.draft_id=x.id and a.draft_revision=x.revision))) and rel.is_active for update of x;
 if not found or not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready()
 or not private.site_legal_public_access_allowed(project) or not private.site_legal_action_allowed(actor,project,d.id,d.revision)
 then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 select * into pub from public.site_publications x where x.project_id=project for update;
 select * into b from public.site_billing_accounts x where x.project_id=project for update;
 at_time:=statement_timestamp();state:=private.test_checkout_state(project,actor,at_time);
 -- Legacy paid and complimentary conversion require separate reconciliation.
 -- Do not silently overwrite their billing proof or outstanding rights.
 if state not in ('new','trial','active','renewal') then raise exception 'finance_v2_legacy_conversion_review_required' using errcode='55000';end if;
 if state in ('active','renewal') and b.pricing_version is distinct from 'bmw-finance-v2-test' then
  if not exists(select 1 from private.finance_v2_checkout_release where singleton and legacy_renewal_ready) then raise exception 'finance_v2_legacy_conversion_review_required' using errcode='55000';end if;
  legacy_window:=private.finance_v2_legacy_bound_window(o.id,actor);
  if legacy_window is null then raise exception 'finance_v2_legacy_conversion_review_required' using errcode='55000';end if;
  legacy_source:=(legacy_window->'anchor'->>'source_order_id')::uuid;
  select z.id into strict legacy_observation from private.finance_v2_legacy_observations z join private.finance_v2_legacy_bindings lb on lb.order_id=z.order_id where z.order_id=o.id and z.observed_at>=lb.bound_at and z.observed_at<=clock_timestamp() and z.observed_at>clock_timestamp()-interval '5 minutes' order by z.observed_at desc,z.id limit 1;
  if exists(select 1 from private.site_test_payment_orders l where l.provider_order_id=c.provider_order_id or l.provider_payment_id=c.provider_payment_id) or exists(select 1 from private.site_test_payment_upgrade_orders l where l.provider_order_id=c.provider_order_id or l.provider_payment_id=c.provider_payment_id) or exists(select 1 from private.site_publishing_orders l where l.provider_order_id=c.provider_order_id or l.provider_payment_id=c.provider_payment_id) then raise exception 'finance_v2_legacy_capture_collision' using errcode='23505';end if;
 end if;
 start_at:=at_time;coverage_at:=at_time;
 if state='trial' then start_at:=greatest(at_time,b.trial_ends_at);
 elsif legacy_window is not null then
  start_at:=(legacy_window->>'starts_at')::timestamptz;coverage_at:=(legacy_window->>'coverage_starts_at')::timestamptz;
 elsif state in ('active','renewal') then
  select s0.* into prior from private.finance_v2_settlements s0 join private.finance_v2_captures c0 on c0.order_id=s0.order_id
  where s0.account_id=actor and s0.project_id=project and c0.provider_order_id=b.razorpay_order_id and c0.provider_payment_id=b.razorpay_payment_id;
  if not found or not private.finance_v2_billing_matches(b) then raise exception 'finance_v2_previous_validity_unverified' using errcode='55000';end if;
  if state='active' then start_at:=greatest(at_time,prior.expires_at);coverage_at:=prior.coverage_starts_at;end if;
 end if;
 if b.pricing_version='bmw-finance-v2-test' and private.finance_v2_refund_renewal_preflight(actor,project,o.package_id,at_time) then
  start_at:=private.finance_v2_refund_renewal_start(actor,project,o.package_id,at_time);
  coverage_at:=at_time;
 end if;
 end_at:=start_at+make_interval(hours=>o.duration_days*24);
 if state='new' then
  select coalesce(max(x.version_number),0)+1 into v_version_number from public.site_versions x where x.project_id=project;
  insert into public.site_versions(project_id,owner_user_id,version_number,package_id,package_version,schema_version,document)
  values(project,actor,v_version_number,d.package_id,d.package_version,d.schema_version,d.document) returning id into v_version_id;
 else
  if pub.version_id is null or not exists(select 1 from public.site_versions v where v.id=pub.version_id and v.project_id=project and v.owner_user_id=actor and v.package_id=d.package_id and v.package_version=d.package_version and v.schema_version=d.schema_version) or not private.site_legal_version_access_allowed(project,pub.version_id) then raise exception 'finance_v2_publication_version_mismatch' using errcode='55000';end if;
  v_version_id:=pub.version_id;
 end if;
 insert into private.finance_v2_settlements(order_id,account_id,project_id,package_id,version_id,starts_at,expires_at,coverage_starts_at,fulfilled_at,prior_order_id)
 values(o.id,actor,project,o.package_id,v_version_id,start_at,end_at,coverage_at,at_time,prior.order_id);
 if legacy_window is not null then
  if end_at is distinct from (legacy_window->>'expires_at')::timestamptz then raise exception 'finance_v2_legacy_window_mismatch' using errcode='23514';end if;
  insert into private.finance_v2_legacy_carryovers(order_id,source_order_id,observation_id) values(o.id,legacy_source,legacy_observation);
 end if;
 if state='new' then
  insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,amount_minor,currency,pricing_version,billing_plan_id,razorpay_order_id,razorpay_payment_id,billing_period_start,billing_period_end,last_payment_at)
  values(project,actor,'active',o.amount_minor,'INR','bmw-finance-v2-test','fv2_'||replace(o.plan_id::text,'-',''),c.provider_order_id,c.provider_payment_id,start_at,end_at,at_time);
  insert into public.site_publications(project_id,owner_user_id,version_id,is_published,published_at,updated_at) values(project,actor,v_version_id,true,at_time,at_time);
 else
  update public.site_billing_accounts x set billing_status='active',amount_minor=o.amount_minor,currency='INR',pricing_version='bmw-finance-v2-test',billing_plan_id='fv2_'||replace(o.plan_id::text,'-',''),razorpay_order_id=c.provider_order_id,razorpay_payment_id=c.provider_payment_id,razorpay_subscription_id=null,razorpay_plan_id=null,razorpay_subscription_status=null,billing_period_start=start_at,billing_period_end=end_at,grace_ends_at=null,cancel_at_period_end=false,cancellation_requested_at=null,cancelled_at=null,last_payment_at=at_time,updated_at=at_time where x.project_id=project and x.owner_user_id=actor;
  if not found then raise exception 'finance_v2_billing_restore_failed';end if;
  update public.site_publications x set is_published=true,updated_at=at_time where x.project_id=project and x.owner_user_id=actor and x.version_id=v_version_id;
  if not found then raise exception 'finance_v2_publication_restore_failed';end if;
 end if;
 update public.site_projects x set status='published',updated_at=at_time where x.id=project and x.owner_user_id=actor;
 update private.finance_v2_orders set status='fulfilled' where id=o.id;
 if not coalesce(private.site_project_has_preview_entitlement(project),false) then raise exception 'finance_v2_publication_not_verified' using errcode='55000';end if;
 return jsonb_build_object('applied',true,'order_id',o.id,'project_id',project,'expires_at',end_at);
end $function$;

do $guard$ begin
 if md5(pg_get_functiondef('public.finance_v2_reserve_order(uuid,uuid,integer,integer,bigint,uuid)'::regprocedure)) is distinct from '5fb2d0e84c36cacdd115ae377894f669' then raise exception 'refund_renewal_baseline_changed'; end if;
end $guard$;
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
 select * into d from public.site_drafts where id=p_draft and owner_user_id=actor;
 if not found then raise exception 'finance_v2_draft_not_owned_or_available' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(d.project_id::text,0));
 if exists(select 1 from private.finance_v2_orders where account_id=actor and project_id=d.project_id and status='reserved')
 or private.finance_v2_other_checkout_blocks(actor,d.project_id) then raise exception 'finance_v2_existing_order' using errcode='55000';end if;
 -- Temporary compatibility guard for outstanding old orders and site bindings.
 -- Must be consolidated into one cross-generation guard before pilot release.
 perform private.finance_v2_assert_paid_intent(actor,d.project_id,null);
 perform private.finance_v2_refund_renewal_preflight(actor,d.project_id,d.package_id,clock_timestamp());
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
commit;

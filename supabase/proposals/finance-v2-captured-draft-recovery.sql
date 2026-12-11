-- Testing001 only: allow explicit recovery of a captured order against the current accepted draft.
begin;
do $guard$ begin if md5(pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure)) is distinct from 'd48246137d7e698a09928be758baf0a5' then raise exception 'finance_v2_recovery_baseline_changed';end if;end $guard$;
create table private.finance_v2_publication_recovery_consents(
 order_id uuid not null references private.finance_v2_orders(id),
 draft_revision bigint not null check(draft_revision>0),
 account_id uuid not null,
 project_id uuid not null,
 draft_id uuid not null,
 confirmed_at timestamptz not null default clock_timestamp(),
 primary key(order_id,draft_revision)
);
alter table private.finance_v2_publication_recovery_consents enable row level security;
revoke all on private.finance_v2_publication_recovery_consents from public,anon,authenticated,service_role;

create function public.finance_v2_confirm_publication_recovery(p_order uuid,p_draft uuid,p_expected_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype; d public.site_drafts%rowtype;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_sign_in_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=actor for update;
 if not found or o.draft_id is distinct from p_draft then raise exception 'finance_v2_order_not_owned' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||o.project_id::text,0));
 if o.status<>'reserved' or o.payment_mode<>'test' or not exists(select 1 from private.finance_v2_captures c join private.finance_v2_provider_orders p on p.order_id=c.order_id and p.provider_order_id=c.provider_order_id where c.order_id=o.id and p.status='captured' and c.amount_minor=o.amount_minor and c.currency=o.currency)
 or private.finance_v2_account_payment_review(actor) then raise exception 'finance_v2_recovery_capture_or_review_required' using errcode='55000';end if;
 if not private.site_preview_publishing_release_ready() or not private.site_studio_schema_installation_ready() or not private.site_legal_public_access_allowed(o.project_id) then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 select x.* into d from public.site_drafts x join public.site_projects p on p.id=x.project_id and p.owner_user_id=x.owner_user_id join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=o.draft_id and x.project_id=o.project_id and x.owner_user_id=actor and x.package_id=o.package_id and x.revision=p_expected_revision and x.revision>o.draft_revision and p.status in ('draft','published') and rel.is_active for update of x;
 if not found or not private.site_legal_action_allowed(actor,o.project_id,d.id,d.revision) then raise exception 'finance_v2_recovery_revision_or_policy_changed' using errcode='55000';end if;
 insert into private.finance_v2_publication_recovery_consents(order_id,draft_revision,account_id,project_id,draft_id) values(o.id,d.revision,actor,o.project_id,d.id) on conflict(order_id,draft_revision) do nothing;
 return jsonb_build_object('order_id',o.id,'project_id',o.project_id,'draft_id',d.id,'draft_revision',d.revision,'confirmed',true);
end $function$;
revoke all on function public.finance_v2_confirm_publication_recovery(uuid,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_confirm_publication_recovery(uuid,uuid,bigint) to authenticated;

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
commit;

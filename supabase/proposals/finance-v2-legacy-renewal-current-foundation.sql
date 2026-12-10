-- Legacy validity anchor, stage 1. INTERNAL ONLY; not wired into checkout.
-- No migration of customer rows; no payment or publishing authorization.
-- Existing fixed Test Mode purchases and upgrades only. Commercial plans,
-- complimentary access, ambiguous records, refunds and disputes remain blocked.
create function private.finance_v2_legacy_anchor(p_project uuid,p_actor uuid,p_at timestamptz)
returns jsonb language sql stable set search_path='' as $$
 with candidates as (select jsonb_build_object(
  'project_id',b.project_id,'account_id',b.owner_user_id,'package_id',v.package_id,
  'source_kind',e.kind,'source_order_id',e.id,'source_paid_at',b.last_payment_at,
  'provider_order_id',b.razorpay_order_id,'provider_payment_id',b.razorpay_payment_id,
  'provider_amount_minor',e.captured_minor,'provider_receipt',e.receipt,
  'pricing_version',b.pricing_version,'plan_id',b.billing_plan_id,
  'amount_minor',b.amount_minor,'currency',b.currency,
  'starts_at',b.billing_period_start,'expires_at',b.billing_period_end,
  'first_purchase_order_id',a.order_id,'first_purchase_paid_at',a.paid_at,
  'captured_affiliate_id',a.captured_affiliate_id,'affiliate_rate_bps',a.rate_bps) as anchor
 from public.site_billing_accounts b
 join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=b.project_id and v.owner_user_id=b.owner_user_id
 join private.commercial_test_acquisitions a on a.account_id=b.owner_user_id and not a.needs_review
 join lateral (
  select 'fixed_purchase'::text as kind,o.id,o.amount_minor as captured_minor,o.receipt
  from private.site_test_payment_orders o join public.site_versions ov on ov.id=o.finalized_version_id
   and ov.project_id=o.project_id and ov.owner_user_id=o.owner_user_id and ov.package_id=v.package_id
  where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id
   and o.status='paid' and o.verification_status='verified' and o.replaced_by is null
   and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id
   and o.paid_at=b.last_payment_at and o.finalized_published_at is not null
  union all
  select 'fixed_upgrade'::text,o.id,o.amount_due_minor,o.receipt
  from private.site_test_payment_upgrade_orders o
  join public.site_versions ov on ov.id=o.published_version_id and ov.project_id=o.project_id
   and ov.owner_user_id=o.owner_user_id and ov.package_id=v.package_id
  where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id and o.package_id=v.package_id
   and o.status='paid' and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id
   and o.paid_at=b.last_payment_at
 ) e on true
 where b.project_id=p_project and b.owner_user_id=p_actor and p_at is not null
 and e.captured_minor>0 and e.receipt is not null and length(e.receipt) between 1 and 40
 and b.pricing_version='dimw-test-one-time-v1' and b.currency='INR'
 and b.billing_period_start<b.billing_period_end and b.last_payment_at<=p_at
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and not b.cancel_at_period_end and b.cancellation_requested_at is null and b.cancelled_at is null
 and private.test_checkout_state(p_project,p_actor,p_at) in ('active','renewal')
 and private.test_billing_has_verified_capture(p_project,p_actor,p_at)
 and private.site_legal_public_access_allowed(p_project)
 and private.site_legal_version_access_allowed(p_project,v.id)
 -- First purchase is an ACCOUNT-level event and may predate this project.
 and exists(select 1 from private.site_test_payment_orders f where f.id=a.order_id
  and f.owner_user_id=p_actor and f.status='paid' and f.paid_at=a.paid_at)
 -- Conservative: any prior recorded refund/dispute/pass needs separate review.
 and not exists(select 1 from private.commercial_test_access_claims c where c.account_id=p_actor)
 and not exists(select 1 from private.commercial_test_dispute_events d where d.account_id=p_actor)
 and not exists(select 1 from private.commercial_test_verified_refunds r
  join private.site_test_payment_orders o on o.id=r.order_id where o.owner_user_id=p_actor)
 and not exists(select 1 from private.commercial_test_upgrade_verified_refunds r
  join private.commercial_test_upgrade_settlements s on s.reservation_id=r.reservation_id where s.account_id=p_actor)
 and not exists(select 1 from private.commercial_test_refund_simulations r
  join private.site_test_payment_orders o on o.id=r.order_id where o.owner_user_id=p_actor))
 select case when count(*)=1 then (jsonb_agg(anchor)->0) else null end from candidates;
$$;
revoke all on function private.finance_v2_legacy_anchor(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
-- A non-null anchor establishes local historical identity ONLY.
-- Provider re-verification, immutable order binding, atomic carryover settlement
-- and refund/dispute continuity are required before this can authorize renewal.

-- Proposed carryover calculation. Internal read-only helper; does not issue access.
-- Installation requires finance-v2-legacy-renewal-anchor.sql first.
-- p_at must be the trusted settlement statement timestamp, never a browser value.
create function private.finance_v2_legacy_renewal_window(p_project uuid,p_actor uuid,p_package text,p_days integer,p_at timestamptz)
returns jsonb language sql stable set search_path='' as $$
 with source as (
  select private.finance_v2_legacy_anchor(p_project,p_actor,p_at) as anchor
  where p_at is not null and isfinite(p_at) and p_days between 1 and 3650
  and p_package in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')
 ), period as (
  select anchor,greatest(p_at,(anchor->>'expires_at')::timestamptz) as starts_at
  from source where anchor is not null and anchor->>'package_id'=p_package
  and isfinite((anchor->>'expires_at')::timestamptz)
 )
 select jsonb_build_object('anchor',anchor,'starts_at',starts_at,
  'expires_at',starts_at+make_interval(hours=>p_days*24),
  'coverage_starts_at',p_at,'duration_days',p_days,'currency','INR')
 from period;
$$;
revoke all on function private.finance_v2_legacy_renewal_window(uuid,uuid,text,integer,timestamptz) from public,anon,authenticated,service_role;
-- A window is not payment proof, release approval, or a settlement.
-- At conversion the old mirror must be retained as immutable evidence and
-- the window recomputed inside the locked settlement transaction.
-- Upgraded records still require source-credit verification, and future
-- refunds/disputes must not silently erase or resurrect inherited time.

-- Proposed private binding and observation ledger. No checkout or settlement entrypoint
-- is changed here. Requires the legacy anchor and window proposals. Direct fixed
-- purchases only; upgrade credit chains must be reconciled separately.
create table private.finance_v2_legacy_bindings(
 order_id uuid primary key references private.finance_v2_orders(id),
 account_id uuid not null, project_id uuid not null, package_id text not null,
 source_order_id uuid not null, anchor jsonb not null, prior_billing jsonb not null, order_snapshot jsonb not null,
 bound_at timestamptz not null default clock_timestamp(),
 check(package_id in ('tpl_biostudio_v1','tpl_skillbridge_education_v1')),
 check(jsonb_typeof(anchor)='object' and jsonb_typeof(prior_billing)='object' and jsonb_typeof(order_snapshot)='object')
);
create table private.finance_v2_legacy_observations(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references private.finance_v2_legacy_bindings(order_id),
 evidence_hash text not null check(evidence_hash ~ '^[0-9a-f]{64}$'),
 observed_at timestamptz not null default clock_timestamp()
);
create index finance_v2_legacy_observation_recent on private.finance_v2_legacy_observations(order_id,observed_at desc);
alter table private.finance_v2_legacy_bindings enable row level security;
alter table private.finance_v2_legacy_observations enable row level security;
revoke all on private.finance_v2_legacy_bindings,private.finance_v2_legacy_observations from public,anon,authenticated,service_role;

create function private.finance_v2_legacy_append_only() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'finance_v2_legacy_evidence_immutable' using errcode='23514';end $$;
revoke all on function private.finance_v2_legacy_append_only() from public,anon,authenticated,service_role;
create trigger finance_v2_legacy_binding_immutable before update or delete on private.finance_v2_legacy_bindings
for each row execute function private.finance_v2_legacy_append_only();
create trigger finance_v2_legacy_observation_immutable before update or delete on private.finance_v2_legacy_observations
for each row execute function private.finance_v2_legacy_append_only();

-- All mutation helpers are internal invoker functions, inaccessible to API roles.
-- The eventual reviewed privileged caller must hold the same account/project locks.
create function private.finance_v2_bind_legacy_order(p_order uuid,p_actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; b public.site_billing_accounts%rowtype;
 saved private.finance_v2_legacy_bindings%rowtype; current_anchor jsonb;
begin
 if p_actor is null then raise exception 'finance_v2_legacy_identity_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_actor for update;
 if not found then raise exception 'finance_v2_legacy_order_not_owned' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 if not exists(select 1 from auth.users u where u.id=p_actor and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) then raise exception 'finance_v2_legacy_account_unavailable' using errcode='42501';end if;
 if o.status<>'reserved' or o.price_reason<>'regular' or o.amount_minor<>o.regular_minor or o.payment_mode<>'test'
 or not exists(select 1 from public.site_drafts d where d.id=o.draft_id and d.project_id=o.project_id and d.owner_user_id=o.account_id and d.package_id=o.package_id and d.revision=o.draft_revision)
 then raise exception 'finance_v2_legacy_order_invalid' using errcode='55000';end if;
 select * into strict b from public.site_billing_accounts where project_id=o.project_id and owner_user_id=p_actor for update;
 current_anchor:=private.finance_v2_legacy_anchor(o.project_id,p_actor,clock_timestamp());
 if current_anchor is null or current_anchor->>'source_kind'<>'fixed_purchase' or current_anchor->>'package_id' is distinct from o.package_id
 then raise exception 'finance_v2_legacy_source_review_required' using errcode='55000';end if;
 select * into saved from private.finance_v2_legacy_bindings where order_id=o.id;
 if found then
  if saved.anchor is distinct from current_anchor or saved.account_id<>p_actor or saved.project_id<>o.project_id or saved.package_id<>o.package_id or saved.order_snapshot is distinct from to_jsonb(o) then raise exception 'finance_v2_legacy_binding_changed' using errcode='55000';end if;
  return saved.anchor;
 end if;
 if exists(select 1 from private.finance_v2_provider_orders p where p.order_id=o.id) then raise exception 'finance_v2_legacy_bind_before_provider' using errcode='55000';end if;
 insert into private.finance_v2_legacy_bindings(order_id,account_id,project_id,package_id,source_order_id,anchor,prior_billing,order_snapshot)
 values(o.id,p_actor,o.project_id,o.package_id,(current_anchor->>'source_order_id')::uuid,current_anchor,to_jsonb(b),to_jsonb(o));
 return current_anchor;
end $$;
revoke all on function private.finance_v2_bind_legacy_order(uuid,uuid) from public,anon,authenticated,service_role;

-- Call only from a trusted server after a fresh exact Razorpay GET verification.
-- The SQL layer checks identity again; it does NOT independently contact Razorpay.
create function private.finance_v2_observe_legacy_capture(p_order uuid,p_actor uuid,p_source uuid,p_provider_order text,p_provider_payment text,p_amount integer,p_currency text,p_hash text)
returns uuid language plpgsql set search_path='' as $$
declare a jsonb; observed_id uuid;
begin
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'finance_v2_legacy_invalid_evidence_hash' using errcode='22023';end if;
 a:=private.finance_v2_bind_legacy_order(p_order,p_actor);
 if p_source is distinct from (a->>'source_order_id')::uuid or p_provider_order is distinct from a->>'provider_order_id'
 or p_provider_payment is distinct from a->>'provider_payment_id' or p_amount is distinct from (a->>'provider_amount_minor')::int
 or p_currency is distinct from a->>'currency' then raise exception 'finance_v2_legacy_evidence_mismatch' using errcode='23514';end if;
 insert into private.finance_v2_legacy_observations(order_id,evidence_hash) values(p_order,p_hash) returning id into observed_id;
 return observed_id;
end $$;
revoke all on function private.finance_v2_observe_legacy_capture(uuid,uuid,uuid,text,text,integer,text,text) from public,anon,authenticated,service_role;

-- Internal settlement precondition only. A fresh observation is necessary but
-- NOT sufficient: refund/dispute continuity and captured NEW payment still required.
create function private.finance_v2_legacy_bound_window(p_order uuid,p_actor uuid) returns jsonb
language plpgsql set search_path='' as $$
declare o private.finance_v2_orders%rowtype; b private.finance_v2_legacy_bindings%rowtype;
 w jsonb; at_time timestamptz;
begin
 if p_actor is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_actor for update;
 if not found or o.status<>'reserved' or o.price_reason<>'regular' or o.amount_minor<>o.regular_minor then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into b from private.finance_v2_legacy_bindings where order_id=o.id and account_id=p_actor and project_id=o.project_id and package_id=o.package_id;
 if not found or b.order_snapshot is distinct from to_jsonb(o) then return null;end if;
 -- Recheck the exact draft, actor and locked financial anchor before use.
 if private.finance_v2_bind_legacy_order(p_order,p_actor) is distinct from b.anchor then return null;end if;
 at_time:=clock_timestamp();
 if not exists(select 1 from private.finance_v2_legacy_observations z where z.order_id=o.id and z.observed_at>=b.bound_at and z.observed_at<=at_time and z.observed_at>at_time-interval '5 minutes') then return null;end if;
 w:=private.finance_v2_legacy_renewal_window(o.project_id,p_actor,o.package_id,o.duration_days,statement_timestamp());
 if w is null or w->'anchor' is distinct from b.anchor then return null;end if;
 return w;
end $$;
revoke all on function private.finance_v2_legacy_bound_window(uuid,uuid) from public,anon,authenticated,service_role;
-- No provider request, new payment evidence, publishing write or release flag change.

-- ROLLBACK REHEARSAL ONLY. Do not install or enable before refund/dispute continuity,
-- provider preflight and recovery integration are proven. No reserve/claim change here.
do $$begin
 if md5(pg_get_functiondef('public.finance_v2_fulfill(uuid)'::regprocedure)) is distinct from '56339d3326eff047a944da2677fd291b' then raise exception 'finance_v2_fulfill_baseline_changed';end if;
end $$;
alter table private.finance_v2_checkout_release add column legacy_renewal_ready boolean not null default false;
alter table private.finance_v2_legacy_observations add unique(order_id,id);
create table private.finance_v2_legacy_carryovers(
 order_id uuid primary key references private.finance_v2_settlements(order_id),
 source_order_id uuid not null unique,
 observation_id uuid not null,
 foreign key(order_id,observation_id) references private.finance_v2_legacy_observations(order_id,id)
);
alter table private.finance_v2_legacy_carryovers enable row level security;
revoke all on private.finance_v2_legacy_carryovers from public,anon,authenticated,service_role;
create trigger finance_v2_legacy_carryover_immutable before update or delete on private.finance_v2_legacy_carryovers
for each row execute function private.finance_v2_legacy_append_only();
create or replace function public.finance_v2_fulfill(p_order uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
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
 perform private.commercial_test_assert_new_intent(actor,project,null);
 select * into p from public.site_projects x where x.id=project and x.owner_user_id=actor for update;
 if not found or p.status not in ('draft','published') then raise exception 'finance_v2_site_not_payable' using errcode='55000';end if;
 select x.* into d from public.site_drafts x join public.site_package_releases rel on (rel.package_id,rel.package_version,rel.schema_version)=(x.package_id,x.package_version,x.schema_version)
 where x.id=o.draft_id and x.project_id=project and x.owner_user_id=actor and x.package_id=o.package_id and x.revision=o.draft_revision and rel.is_active for update of x;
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
end $$;

-- Keep the existing service-role-only fulfillment ACL.

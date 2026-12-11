-- DISPOSABLE PGLITE FIXTURE ONLY. NEVER APPLY TO A HOSTED DATABASE.
-- Real column types and exact baseline function definitions from Testing001, no customer data.
-- Tables are deliberately minimal: constraints, RLS, triggers and external helpers are not reproduced.
-- View relations are synthetic fixture tables. Tests using stubs cannot establish production authorization.
create schema private;
create schema auth;
create role anon;
create role authenticated;
create role service_role;
create table private.bmw_affiliate_commissions (
 id uuid,
 affiliate_id uuid,
 referred_user_id uuid,
 provider_payment_id text,
 payment_mode text,
 currency text,
 eligible_amount_minor integer,
 commission_minor integer,
 captured_at timestamp with time zone,
 eligible_after timestamp with time zone,
 status text
);
create table private.bmw_test_affiliate_earnings (
 affiliate_id uuid,
 order_id uuid,
 referred_user_id uuid,
 paid_at timestamp with time zone,
 commission_minor integer
);
create table private.commercial_test_access_bindings (
 account_id uuid,
 project_id uuid,
 package_id text,
 bound_at timestamp with time zone
);
create table private.commercial_test_access_claims (
 pass_id uuid,
 account_id uuid,
 project_id uuid,
 package_id text,
 claimed_at timestamp with time zone
);
create table private.commercial_test_access_periods (
 id uuid,
 pass_id uuid,
 request_id uuid,
 kind text,
 starts_at timestamp with time zone,
 expires_at timestamp with time zone,
 duration_hours integer,
 recorded_by uuid,
 recorded_at timestamp with time zone,
 reason text
);
create table private.commercial_test_access_publish_release (
 singleton boolean,
 enabled boolean
);
create table private.commercial_test_access_revocations (
 pass_id uuid,
 revoked_by uuid,
 revoked_at timestamp with time zone,
 reason text
);
create table private.commercial_test_acquisitions (
 account_id uuid,
 order_id uuid,
 purchase_kind text,
 paid_at timestamp with time zone,
 captured_affiliate_id uuid,
 needs_review boolean,
 rate_bps integer
);
create table private.commercial_test_quotes (
 id uuid,
 account_id uuid,
 project_id uuid,
 draft_id uuid,
 package_id text,
 days integer,
 revision integer,
 due_minor integer,
 renewal_minor integer,
 price_reason text,
 offer_id uuid,
 created_at timestamp with time zone,
 expires_at timestamp with time zone,
 flex_daily_minor integer,
 flex_revision integer,
 exception_discount_bps integer,
 regular_days integer,
 regular_revision integer,
 monthly_revision integer
);
create table private.commercial_test_reservations (
 id uuid,
 account_id uuid,
 quote_id uuid,
 request_id uuid,
 status text,
 created_at timestamp with time zone,
 expires_at timestamp with time zone
);
create table private.commercial_test_upgrade_activations (
 reservation_id uuid,
 clearance_id uuid,
 activated_at timestamp with time zone
);
create table private.commercial_test_upgrade_reservation_cancels (
 reservation_id uuid,
 cancelled_at timestamp with time zone
);
create table private.commercial_test_upgrade_reservations (
 id uuid,
 account_id uuid,
 project_id uuid,
 request_id uuid,
 source_order_id uuid,
 package_id text,
 target_days integer,
 target_revision integer,
 target_amount_minor integer,
 credit_minor integer,
 amount_due_minor integer,
 review jsonb,
 created_at timestamp with time zone,
 expires_at timestamp with time zone
);
create table private.commercial_test_upgrade_submission_intents (
 reservation_id uuid,
 recorded_at timestamp with time zone
);
create table private.finance_v2_captures (
 order_id uuid,
 provider_order_id text,
 provider_payment_id text,
 amount_minor integer,
 currency text,
 provider_created_at timestamp with time zone,
 evidence_sha256 text,
 recorded_at timestamp with time zone
);
create table private.finance_v2_checkout_release (
 singleton boolean,
 enabled boolean,
 pilot_account_id uuid,
 pilot_until timestamp with time zone,
 provider_ready boolean,
 fulfillment_ready boolean,
 cutover_ready boolean,
 legacy_new_orders_retired boolean,
 legacy_renewal_ready boolean,
 global_customer_checkout boolean,
 owner_switch_revision integer
);
create table private.finance_v2_first_acquisitions (
 account_id uuid,
 order_id uuid,
 affiliate_id uuid,
 rate_bps integer,
 eligibility text,
 captured_minor integer,
 capture_at timestamp with time zone,
 recorded_at timestamp with time zone
);
create table private.finance_v2_offer_bindings (
 order_id uuid,
 account_id uuid,
 plan_id uuid,
 offer_revision_id uuid,
 amount_minor integer,
 bound_at timestamp with time zone
);
create table private.finance_v2_orders (
 id uuid,
 account_id uuid,
 project_id uuid,
 draft_id uuid,
 draft_revision bigint,
 package_id text,
 plan_id uuid,
 plan_revision integer,
 request_id uuid,
 plan_label text,
 duration_days integer,
 amount_minor integer,
 regular_minor integer,
 price_reason text,
 affiliate_bps integer,
 currency text,
 payment_mode text,
 created_at timestamp with time zone,
 status text,
 cancelled_at timestamp with time zone
);
create table private.finance_v2_payment_review (
 order_id uuid,
 captured_minor integer,
 refunded_minor bigint,
 remaining_minor bigint,
 refund_count bigint,
 review_status text,
 has_dispute_history boolean,
 review_required boolean
);
create table private.finance_v2_pending_disputes (
 event_id text,
 order_id uuid,
 dispute_id text,
 provider_order_id text,
 provider_payment_id text,
 captured_minor integer,
 disputed_minor integer,
 deducted_minor integer,
 currency text,
 event_kind text,
 provider_status text,
 provider_event_at timestamp with time zone,
 payload_sha256 text,
 recorded_at timestamp with time zone
);
create table private.finance_v2_personal_offer_revisions (
 id uuid,
 account_id uuid,
 plan_id uuid,
 plan_revision integer,
 revision integer,
 discount_bps integer,
 enabled boolean,
 expires_at timestamp with time zone,
 reason text,
 changed_by uuid,
 created_at timestamp with time zone
);
create table private.finance_v2_plan_revisions (
 plan_id uuid,
 revision integer,
 label text,
 days integer,
 amount_minor integer,
 first_amount_minor integer,
 affiliate_bps integer,
 enabled boolean,
 reason text,
 changed_by uuid,
 changed_at timestamp with time zone
);
create table private.finance_v2_plans (
 id uuid,
 package_id text,
 created_by uuid,
 created_at timestamp with time zone
);
create table private.finance_v2_provider_orders (
 order_id uuid,
 receipt text,
 status text,
 provider_order_id text,
 claimed_at timestamp with time zone
);
create table private.finance_v2_provider_review_observations (
 order_id uuid,
 reason text,
 evidence_sha256 text,
 observed_at timestamp with time zone
);
create table private.finance_v2_settlements (
 order_id uuid,
 account_id uuid,
 project_id uuid,
 package_id text,
 version_id uuid,
 starts_at timestamp with time zone,
 expires_at timestamp with time zone,
 coverage_starts_at timestamp with time zone,
 fulfilled_at timestamp with time zone,
 prior_order_id uuid
);
create table private.site_account_trial_claims (
 owner_user_id uuid,
 claimed_project_id uuid,
 claimed_at timestamp with time zone,
 trial_ends_at timestamp with time zone,
 created_at timestamp with time zone
);
create table private.site_publishing_orders (
 id uuid,
 project_id uuid,
 owner_user_id uuid,
 plan_id text,
 amount_minor integer,
 currency text,
 duration_days integer,
 receipt text,
 provider_order_id text,
 provider_payment_id text,
 status text,
 created_at timestamp with time zone,
 provider_order_created_at timestamp with time zone,
 paid_at timestamp with time zone,
 client_request_id uuid,
 provider_request_started_at timestamp with time zone
);
create table private.site_test_payment_lane_settings (
 singleton boolean,
 enabled boolean,
 fixture_project_id uuid,
 fixture_owner_user_id uuid,
 updated_at timestamp with time zone
);
create table private.site_test_payment_orders (
 id uuid,
 project_id uuid,
 owner_user_id uuid,
 client_request_id uuid,
 plan_id text,
 amount_minor integer,
 currency text,
 duration_days integer,
 receipt text,
 provider_order_id text,
 provider_payment_id text,
 status text,
 verification_status text,
 webhook_status text,
 duplicate_event_count integer,
 created_at timestamp with time zone,
 updated_at timestamp with time zone,
 provider_order_created_at timestamp with time zone,
 checkout_verified_at timestamp with time zone,
 webhook_received_at timestamp with time zone,
 webhook_processed_at timestamp with time zone,
 paid_at timestamp with time zone,
 finalized_version_id uuid,
 finalized_published_at timestamp with time zone,
 replaced_by uuid,
 commercial_terms_id uuid
);
create table private.site_test_payment_upgrade_orders (
 id uuid,
 project_id uuid,
 owner_user_id uuid,
 client_request_id uuid,
 source_plan_id text,
 source_amount_minor integer,
 source_period_start timestamp with time zone,
 source_period_end timestamp with time zone,
 source_razorpay_order_id text,
 source_razorpay_payment_id text,
 target_plan_id text,
 target_amount_minor integer,
 target_duration_days integer,
 unused_credit_minor bigint,
 amount_due_minor bigint,
 quote_as_of timestamp with time zone,
 quote_expires_at timestamp with time zone,
 package_id text,
 package_version text,
 schema_version integer,
 published_version_id uuid,
 receipt text,
 provider_order_id text,
 status text,
 provider_payment_id text,
 paid_at timestamp with time zone,
 created_at timestamp with time zone,
 updated_at timestamp with time zone
);
create table private.site_test_payment_webhook_events (
 provider_event_id text,
 order_id uuid,
 provider_payment_id text,
 payload_sha256 text,
 event_created_at timestamp with time zone,
 delivery_count integer,
 processing_status text,
 duplicate_of_event_id text,
 received_at timestamp with time zone,
 processed_at timestamp with time zone,
 verification_source text
);
create table public.site_billing_accounts (
 project_id uuid,
 owner_user_id uuid,
 billing_status text,
 first_published_at timestamp with time zone,
 trial_ends_at timestamp with time zone,
 amount_minor integer,
 currency text,
 pricing_version text,
 tax_treatment text,
 razorpay_subscription_id text,
 razorpay_plan_id text,
 razorpay_subscription_status text,
 billing_period_start timestamp with time zone,
 billing_period_end timestamp with time zone,
 grace_ends_at timestamp with time zone,
 cancel_at_period_end boolean,
 cancellation_requested_at timestamp with time zone,
 cancelled_at timestamp with time zone,
 last_payment_at timestamp with time zone,
 created_at timestamp with time zone,
 updated_at timestamp with time zone,
 last_webhook_event_at timestamp with time zone,
 last_webhook_event_id text,
 last_webhook_event_priority smallint,
 completed_at timestamp with time zone,
 billing_plan_id text,
 razorpay_order_id text,
 razorpay_payment_id text
);
create table public.site_drafts (
 id uuid,
 project_id uuid,
 owner_user_id uuid,
 revision bigint,
 package_id text,
 package_version text,
 schema_version integer,
 document jsonb,
 created_at timestamp with time zone,
 updated_at timestamp with time zone
);
create table public.site_package_releases (
 package_id text,
 package_version text,
 schema_version integer,
 is_active boolean,
 created_at timestamp with time zone
);
create table public.site_projects (
 id uuid,
 owner_user_id uuid,
 name text,
 slug text,
 status text,
 created_at timestamp with time zone,
 updated_at timestamp with time zone
);
create table public.site_publications (
 project_id uuid,
 version_id uuid,
 owner_user_id uuid,
 is_published boolean,
 published_at timestamp with time zone,
 updated_at timestamp with time zone
);
create table public.site_versions (
 id uuid,
 project_id uuid,
 owner_user_id uuid,
 version_number integer,
 package_id text,
 package_version text,
 schema_version integer,
 document jsonb,
 created_at timestamp with time zone
);

-- These helpers model external authorization/legal boundaries for fixture tests only.
-- They are not real security, capture, refund or publication validation.
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('fixture.actor',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create function private.is_active_account() returns boolean language sql as $$ select auth.uid() is not null $$;
create function private.is_active_account_for_write() returns boolean language sql as $$ select auth.uid() is not null $$;
create function private.finance_v2_require_owner() returns uuid language plpgsql as $$ begin if auth.uid() is distinct from '00000000-0000-4000-8000-000000000001'::uuid or current_setting('fixture.mfa',true) is distinct from 'yes' then raise exception 'finance_v2_owner_mfa_required' using errcode='42501';end if;return auth.uid();end $$;
create function private.finance_v2_order_view(o private.finance_v2_orders) returns jsonb language sql as $$ select to_jsonb(o) $$;
create function private.finance_v2_pilot_allowed(uuid) returns boolean language sql as $$ select true $$;
create function private.finance_v2_legacy_eligible(uuid,uuid) returns boolean language sql as $$ select false $$;
create function private.site_legal_public_access_allowed(uuid) returns boolean language sql as $$ select true $$;
create function private.site_legal_action_allowed(uuid,uuid,uuid,bigint) returns boolean language sql as $$ select true $$;
create function private.test_checkout_state(uuid,uuid,timestamptz) returns text language sql as $$ select 'new'::text $$;
create function private.commercial_test_full_refund_read_hold(uuid,uuid,timestamptz) returns boolean language sql as $$ select false $$;
create function private.commercial_test_has_access_pass(uuid,uuid,text,timestamptz) returns boolean language sql as $$ select false $$;
create function private.commercial_test_assert_new_intent(uuid,uuid,uuid default null) returns void language plpgsql as $$ begin return;end $$;
create function private.commercial_test_require_access_release() returns void language plpgsql as $$ begin return;end $$;
create function private.commercial_test_activate_access_pass(uuid,uuid) returns timestamptz language sql as $$ select now() $$;
create function private.claim_site_account_trial(uuid) returns table(claimed_project_id uuid,claimed_at timestamptz,trial_ends_at timestamptz,created_now boolean) language sql as $$ select null::uuid,null::timestamptz,null::timestamptz,false where false $$;

CREATE OR REPLACE FUNCTION private.finance_v2_billing_matches(b site_billing_accounts)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.finance_v2_settlements s
 join private.finance_v2_orders o on o.id=s.order_id
 join private.finance_v2_captures c on c.order_id=o.id
 join private.finance_v2_provider_orders p on p.order_id=o.id
 where b.pricing_version='bmw-finance-v2-test' and s.account_id=b.owner_user_id and s.project_id=b.project_id
 and o.account_id=s.account_id and o.project_id=s.project_id and o.package_id=s.package_id
 and o.payment_mode='test' and b.currency='INR' and c.currency=b.currency and o.currency=b.currency
 and o.amount_minor=b.amount_minor and c.amount_minor=o.amount_minor and p.status='captured'
 and p.provider_order_id=c.provider_order_id and b.razorpay_order_id=c.provider_order_id and b.razorpay_payment_id=c.provider_payment_id
 and b.billing_plan_id='fv2_'||replace(o.plan_id::text,'-','')
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and b.billing_period_start=s.starts_at and b.billing_period_end=s.expires_at and b.last_payment_at=s.fulfilled_at
 and s.expires_at=s.starts_at+make_interval(hours=>o.duration_days*24));
$function$;

CREATE OR REPLACE FUNCTION private.finance_v2_has_verified_capture(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.site_billing_accounts b
 join private.finance_v2_settlements s on s.project_id=b.project_id and s.account_id=b.owner_user_id
 join private.finance_v2_orders o on o.id=s.order_id and o.status='fulfilled'
 join private.finance_v2_captures c on c.order_id=o.id
 join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=b.project_id and v.owner_user_id=b.owner_user_id and v.package_id=s.package_id
 where b.project_id=p_project and b.owner_user_id=p_owner and b.razorpay_order_id=c.provider_order_id and b.razorpay_payment_id=c.provider_payment_id
 and private.finance_v2_billing_matches(b) and s.fulfilled_at<=p_at and c.recorded_at<=p_at and s.coverage_starts_at<=p_at);
$function$;

CREATE OR REPLACE FUNCTION private.finance_v2_account_payment_review(p_account uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.finance_v2_orders o join private.finance_v2_payment_review r on r.order_id=o.id where o.account_id=p_account and r.review_required)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_provider_review_observations r on r.order_id=o.id where o.account_id=p_account)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_pending_disputes r on r.order_id=o.id where o.account_id=p_account)
$function$;

CREATE OR REPLACE FUNCTION private.finance_v2_prior_acquisition(p_account uuid, p_exclude_order uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.commercial_test_acquisitions where account_id=p_account)
 or exists(select 1 from private.site_test_payment_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.site_publishing_orders where owner_user_id=p_account and status='paid')
 or exists(select 1 from private.bmw_affiliate_commissions where referred_user_id=p_account and payment_mode='test')
 or exists(select 1 from private.bmw_test_affiliate_earnings where referred_user_id=p_account)
 or exists(select 1 from private.finance_v2_first_acquisitions where account_id=p_account)
 or exists(select 1 from private.finance_v2_orders o join private.finance_v2_captures c on c.order_id=o.id where o.account_id=p_account and o.id is distinct from p_exclude_order)
$function$;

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

CREATE OR REPLACE FUNCTION private.publish_site_version_internal(p_site_draft_id uuid, p_expected_revision bigint)
 RETURNS TABLE(project_id uuid, version_id uuid, version_number integer, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_draft public.site_drafts%rowtype;
  v_project_id uuid;
  v_version_id uuid;
  v_version_number integer;
  v_slug text;
  v_published_at timestamptz;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'site_account_inactive' using errcode = '42501';
  end if;

  -- is_active_account_for_write takes the same per-user advisory lock as
  -- account-deletion preparation. Then take the project lock before rows.
  -- Read the project association first without a row lock, serialize, then
  -- lock and revalidate the draft before using it.
  select d.project_id into v_project_id
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner;
  if not found then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select d.* into v_draft
    from public.site_drafts d
   where d.id = p_site_draft_id
     and d.owner_user_id = v_owner
   for update;
  if not found or v_draft.project_id is distinct from v_project_id then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='40001',message='site_legal_requires_read_committed';
  end if;
  if not private.site_legal_public_access_allowed(v_project_id) then
    raise exception using errcode='55000',message='site_legal_checkout_or_publication_restricted';
  end if;
  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner and (b.project_id,b.package_id) is distinct from (v_draft.project_id,v_draft.package_id)) then
    raise exception 'access_account_already_bound' using errcode='55000';
  end if;
  if v_draft.revision <> p_expected_revision then
    raise exception 'site_draft_revision_conflict' using errcode = '40001';
  end if;

  -- The project lock above serializes verified refunds with this check.
  if private.commercial_test_full_refund_read_hold(v_owner,v_project_id,clock_timestamp())
    and not private.commercial_test_has_access_pass(v_owner,v_project_id,v_draft.package_id,clock_timestamp())
    and not exists(select 1 from private.commercial_test_access_claims c
      where c.account_id=v_owner and c.project_id=v_project_id and c.package_id=v_draft.package_id
      and exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled)
      and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
      and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)) then
    raise exception 'commercial_full_refund_publishing_restricted' using errcode='55000';
  end if;

  select coalesce(max(v.version_number), 0) + 1 into v_version_number
    from public.site_versions v
   where v.project_id = v_draft.project_id
     and v.owner_user_id = v_owner;

  if not private.site_legal_action_allowed(v_owner,v_project_id,p_site_draft_id,p_expected_revision) then raise exception using errcode='55000',message='site_legal_acceptance_required';end if;
  insert into public.site_versions(
    project_id, owner_user_id, version_number, package_id,
    package_version, schema_version, document
  ) values (
    v_draft.project_id, v_owner, v_version_number, v_draft.package_id,
    v_draft.package_version, v_draft.schema_version, v_draft.document
  ) returning id into v_version_id;

  insert into public.site_publications(
    project_id, version_id, owner_user_id, is_published, published_at, updated_at
  ) values (
    v_draft.project_id, v_version_id, v_owner, true, now(), now()
  )
  on conflict on constraint site_publications_pkey do update
    set version_id = excluded.version_id,
        is_published = true,
        published_at = now(),
        updated_at = now()
  returning public.site_publications.published_at into v_published_at;

  update public.site_projects
     set status = 'published', updated_at = now()
   where id = v_draft.project_id and owner_user_id = v_owner;

  select p.slug into v_slug
    from public.site_projects p
   where p.id = v_draft.project_id and p.owner_user_id = v_owner;

  return query select v_draft.project_id, v_version_id, v_version_number, v_slug, v_published_at;
end;
$function$;

CREATE OR REPLACE FUNCTION private.create_site_billing_trial_on_first_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_claim record;
  v_pass uuid;
  v_package text;
  v_existing_status text;
  v_existing_first_published_at timestamptz;
  v_existing_trial_ends_at timestamptz;
  v_existing_period_start timestamptz;
  v_existing_period_end timestamptz;
  v_existing_grace_ends_at timestamptz;
  v_existing_last_payment_at timestamptz;
  v_existing_subscription_id text;
  v_existing_order_id text;
  v_existing_payment_id text;
  v_existing_owner uuid;
  v_result_owner uuid;
  v_result_status text;
  v_result_first_published_at timestamptz;
  v_result_trial_ends_at timestamptz;
  v_result_period_start timestamptz;
  v_result_period_end timestamptz;
  v_result_grace_ends_at timestamptz;
  v_result_last_payment_at timestamptz;
  v_result_subscription_id text;
  v_result_order_id text;
  v_result_payment_id text;
  v_is_service_role boolean := coalesce(auth.jwt()->>'role', '') = 'service_role';
begin
  if tg_op = 'INSERT' then
    if (not v_is_service_role and new.owner_user_id is distinct from auth.uid())
       or not exists (
         select 1 from public.site_projects project
          where project.id = new.project_id
            and project.owner_user_id = new.owner_user_id
       ) or not exists (
         select 1 from public.site_versions version
          where version.id = new.version_id
            and version.project_id = new.project_id
            and version.owner_user_id = new.owner_user_id
       ) then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE'
        and (
          new.project_id is distinct from old.project_id
          or new.owner_user_id is distinct from old.owner_user_id
        ) then
    raise exception 'site_publication_identity_immutable'
      using errcode = '23514';
  elsif new.is_published is true then
    if not exists (
      select 1 from public.site_projects project
       where project.id = new.project_id
         and project.owner_user_id = new.owner_user_id
    ) or not exists (
      select 1 from public.site_versions version
       where version.id = new.version_id
         and version.project_id = new.project_id
         and version.owner_user_id = new.owner_user_id
    ) then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
    if not v_is_service_role and new.owner_user_id is distinct from auth.uid() then
      raise exception 'site_operation_not_authorized' using errcode = '42501';
    end if;
  end if;

  if new.is_published is true then
    -- Trusted payment finalizers keep their existing paid proof path.
    if not v_is_service_role and new.owner_user_id=auth.uid() then
      select v.package_id into strict v_package from public.site_versions v where v.id=new.version_id and v.project_id=new.project_id and v.owner_user_id=new.owner_user_id;
      if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.owner_user_id and (b.project_id,b.package_id) is distinct from (new.project_id,v_package)) then
        raise exception 'access_account_already_bound' using errcode='55000';
      end if;
      if private.commercial_test_has_access_pass(new.owner_user_id,new.project_id,v_package,clock_timestamp()) then return new;end if;
      if exists(select 1 from private.commercial_test_access_publish_release where singleton and enabled) then
        select c.pass_id into v_pass from private.commercial_test_access_claims c
        where c.account_id=new.owner_user_id and c.project_id=new.project_id and c.package_id=v_package
        and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id)
        and not exists(select 1 from private.commercial_test_access_periods t where t.pass_id=c.pass_id)
        order by c.claimed_at desc,c.pass_id limit 1;
        if v_pass is not null then
          perform private.commercial_test_require_access_release();
          perform private.commercial_test_assert_new_intent(new.owner_user_id,new.project_id,null);
          if not exists(select 1 from public.site_versions v join public.site_drafts d on d.project_id=v.project_id and d.owner_user_id=v.owner_user_id
            where v.id=new.version_id and (v.package_id,v.package_version,v.schema_version,v.document)=(d.package_id,d.package_version,d.schema_version,d.document)
            and private.site_legal_action_allowed(d.owner_user_id,d.project_id,d.id,d.revision))
          then raise exception 'access_publication_not_verified';end if;
          perform private.commercial_test_activate_access_pass(v_pass,new.version_id);
          return new;
        end if;
      end if;
    end if;
    select b.owner_user_id, b.billing_status, b.first_published_at,
           b.trial_ends_at, b.billing_period_start, b.billing_period_end,
           b.grace_ends_at, b.last_payment_at,
           b.razorpay_subscription_id,
           b.razorpay_order_id, b.razorpay_payment_id
      into v_existing_owner, v_existing_status, v_existing_first_published_at,
           v_existing_trial_ends_at, v_existing_period_start, v_existing_period_end,
           v_existing_grace_ends_at, v_existing_last_payment_at, v_existing_subscription_id,
           v_existing_order_id, v_existing_payment_id
      from public.site_billing_accounts b
     where b.project_id = new.project_id
     for update;

    if found then
      if v_existing_owner is distinct from new.owner_user_id then
        raise exception 'site_operation_not_authorized' using errcode = '42501';
      end if;
      if tg_op = 'UPDATE' and v_existing_status = 'trialing' then
        select c.claimed_project_id, c.claimed_at, c.trial_ends_at
          into v_claim
          from private.site_account_trial_claims c
         where c.owner_user_id = new.owner_user_id
         for update;
        if found
           and v_claim.claimed_project_id = new.project_id
           and v_claim.claimed_at = v_existing_first_published_at
           and v_claim.trial_ends_at = v_existing_trial_ends_at
           and v_claim.trial_ends_at = v_claim.claimed_at + interval '24 hours'
           and v_claim.trial_ends_at > statement_timestamp() then
          return new;
        end if;
        raise exception 'account_trial_reconciliation_required'
          using errcode = '55000';
      end if;

      if (
        v_existing_status = 'active'
        and v_existing_period_start is not null
        and v_existing_period_end is not null
        and v_existing_period_end > v_existing_period_start
        and v_existing_period_end > statement_timestamp()
        and v_existing_last_payment_at is not null
        and v_existing_subscription_id is null
        and v_existing_order_id is not null
        and v_existing_payment_id is not null
      ) or (
        v_existing_status = 'grace'
        and v_existing_period_start is not null
        and v_existing_period_end is not null
        and v_existing_period_end > v_existing_period_start
        and v_existing_grace_ends_at is not null
        and v_existing_grace_ends_at > statement_timestamp()
        and v_existing_last_payment_at is not null
        and v_existing_subscription_id is null
        and v_existing_order_id is not null
        and v_existing_payment_id is not null
      ) then
        return new;
      end if;
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;

    if tg_op = 'UPDATE' and old.is_published is true then
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;

    -- A trusted Test Mode payment finalizer publishes only after a captured
    -- payment is independently verified and durably recorded. Its service-role
    -- JWT has no auth.uid(); skip the interactive free-trial claim only when
    -- an exact owner/project/plan payment-evidence row is already present.
    if v_is_service_role and exists (
      select 1
        from private.site_test_payment_orders paid_order
        join private.site_test_payment_webhook_events payment_event
          on payment_event.order_id = paid_order.id
       where paid_order.project_id = new.project_id
         and paid_order.owner_user_id = new.owner_user_id
         and paid_order.status = 'created'
         and paid_order.verification_status = 'pending'
         and paid_order.provider_order_id is not null
         and paid_order.currency = 'INR'
         and (
           (paid_order.plan_id = 'publish_1_month' and paid_order.amount_minor = 30000 and paid_order.duration_days = 30)
           or (paid_order.plan_id = 'publish_3_months' and paid_order.amount_minor = 70000 and paid_order.duration_days = 90)
           or (paid_order.plan_id = 'publish_6_months' and paid_order.amount_minor = 120000 and paid_order.duration_days = 180)
         )
         and payment_event.provider_payment_id is not null
         and payment_event.processing_status = 'received'
         and payment_event.verification_source in ('webhook', 'checkout_api', 'reconciliation_api')
    ) then
      return new;
    end if;

    select c.claimed_project_id, c.claimed_at, c.trial_ends_at
      into v_claim
      from private.claim_site_account_trial(new.project_id) c;

    if not found
       or v_claim.claimed_project_id is distinct from new.project_id
       or v_claim.claimed_at is null
       or v_claim.trial_ends_at is null then
      raise exception 'account_trial_claim_unavailable' using errcode = '55000';
    end if;
    if v_claim.trial_ends_at <= statement_timestamp() then
      raise exception 'publishing_entitlement_expired' using errcode = '55000';
    end if;

    insert into public.site_billing_accounts (
      project_id, owner_user_id, billing_status, first_published_at, trial_ends_at
    ) values (
      new.project_id, new.owner_user_id, 'trialing', v_claim.claimed_at, v_claim.trial_ends_at
    )
    on conflict (project_id) do nothing;

    select b.owner_user_id, b.billing_status, b.first_published_at,
           b.trial_ends_at, b.billing_period_start, b.billing_period_end,
           b.grace_ends_at, b.last_payment_at,
           b.razorpay_subscription_id, b.razorpay_order_id,
           b.razorpay_payment_id
      into v_result_owner, v_result_status, v_result_first_published_at,
           v_result_trial_ends_at, v_result_period_start, v_result_period_end,
           v_result_grace_ends_at, v_result_last_payment_at, v_result_subscription_id,
           v_result_order_id, v_result_payment_id
      from public.site_billing_accounts b
     where b.project_id = new.project_id
     for update;

    if not found
       or v_result_owner is distinct from new.owner_user_id then
      raise exception 'site_billing_entitlement_unavailable'
        using errcode = '55000';
    end if;

    if not coalesce((
      (
        v_result_status = 'trialing'
        and v_result_first_published_at = v_claim.claimed_at
        and v_result_trial_ends_at = v_claim.trial_ends_at
        and v_result_trial_ends_at = v_result_first_published_at + interval '24 hours'
        and v_result_trial_ends_at > statement_timestamp()
      )
      or (
        v_result_status = 'active'
        and v_result_period_start is not null
        and v_result_period_end is not null
        and v_result_period_end > v_result_period_start
        and v_result_period_end > statement_timestamp()
        and v_result_last_payment_at is not null
        and v_result_subscription_id is null
        and v_result_order_id is not null
        and v_result_payment_id is not null
      )
      or (
        v_result_status = 'grace'
        and v_result_period_start is not null
        and v_result_period_end is not null
        and v_result_period_end > v_result_period_start
        and v_result_grace_ends_at is not null
        and v_result_grace_ends_at > statement_timestamp()
        and v_result_last_payment_at is not null
        and v_result_subscription_id is null
        and v_result_order_id is not null
        and v_result_payment_id is not null
      )
    ), false) then
      raise exception 'account_trial_reconciliation_required'
        using errcode = '55000';
    end if;
  end if;

  return new;
end;
$function$;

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

CREATE OR REPLACE FUNCTION public.finance_v2_owner_legacy_order_targets(p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=private.finance_v2_require_owner(); records jsonb; total bigint;
begin
 if actor is null or not coalesce(private.is_active_account(),false) then raise exception 'finance_v2_owner_unavailable' using errcode='42501';end if;
 if p_offset is null or p_offset<0 or p_offset>10000 then raise exception 'finance_v2_diagnostic_offset_invalid' using errcode='22023';end if;
 with inventory as (
  select 'legacy'::text as generation,o.id,o.project_id,o.status,o.receipt,o.provider_order_id,o.amount_minor,o.currency,o.created_at
  from private.site_test_payment_orders o where o.status in ('pending','requesting','provider_unknown','created')
  union all
  select 'finance_v2'::text,o.id,o.project_id,coalesce(p.status,'pending'),coalesce(p.receipt,'fv2_'||replace(o.id::text,'-','')),p.provider_order_id,o.amount_minor,o.currency,o.created_at
  from private.finance_v2_orders o left join private.finance_v2_provider_orders p on p.order_id=o.id
  where o.status='reserved' and o.payment_mode='test'
 ), page as (
  select * from inventory order by created_at,generation,id offset p_offset limit 4
 )
 select (select count(*) from inventory),coalesce((select jsonb_agg(jsonb_build_object('generation',x.generation,'order_id',x.id,'project_id',x.project_id,'status',x.status,'receipt',x.receipt,'provider_order_id',x.provider_order_id,'amount_minor',x.amount_minor,'currency',x.currency,'created_at',x.created_at) order by x.created_at,x.generation,x.id) from page x),'[]'::jsonb) into total,records;
 return jsonb_build_object('target','Testing001','offset',p_offset,'total',total,'records',records);
end $function$;

revoke all on function public.finance_v2_publish_state(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_publish_state(uuid) to authenticated;
revoke all on function public.finance_v2_owner_legacy_order_targets(integer) from public,anon,authenticated,service_role;
grant execute on function public.finance_v2_owner_legacy_order_targets(integer) to authenticated;
revoke all on function private.finance_v2_assert_paid_intent(uuid,uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function private.finance_v2_price(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
revoke all on function private.publish_site_version_internal(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function private.publish_site_version_internal(uuid,bigint) to authenticated;
revoke all on function private.create_site_billing_trial_on_first_publication() from public,anon,authenticated,service_role;
revoke all on function public.cancel_my_unclaimed_test_order(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cancel_my_unclaimed_test_order(uuid,uuid) to authenticated,service_role;


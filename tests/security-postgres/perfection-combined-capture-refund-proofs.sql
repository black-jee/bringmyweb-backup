-- Disposable PG17 read-proof replay only; requires trial/pass fixture savepoint.
-- Actual functions/view and catalog columns; synthetic evidence, NOT complete
-- financial constraints, triggers, FK or mutation replay. Never run hosted.
do $$begin if current_database()<>'bringmyweb_acl_fixture' or current_setting('server_version_num')::int not between 170000 and 179999 or to_regclass('private.site_account_trial_claims') is null then raise exception 'Disposable trial/pass parent required';end if;end$$;
savepoint capture_refund_read_replay;
reset role;
create table private."commercial_test_settlements" (
"order_id" uuid not null,
"provider_order_id" text not null,
"provider_payment_id" text not null,
"version_id" uuid not null,
"duration_days" integer not null,
"starts_at" timestamp with time zone not null,
"expires_at" timestamp with time zone not null,
"paid_at" timestamp with time zone not null,
"coverage_starts_at" timestamp with time zone not null,
"prior_provider_order_id" text,
"prior_expires_at" timestamp with time zone
);
create table private."commercial_test_refund_entitlement_release" (
"singleton" boolean default true not null,
"enabled" boolean default false not null
);
create table private."site_test_payment_orders" (
"id" uuid default gen_random_uuid() not null,
"project_id" uuid,
"owner_user_id" uuid,
"client_request_id" uuid not null,
"plan_id" text not null,
"amount_minor" integer not null,
"currency" text default 'INR'::text not null,
"duration_days" integer not null,
"receipt" text not null,
"provider_order_id" text,
"provider_payment_id" text,
"status" text default 'pending'::text not null,
"verification_status" text default 'not_started'::text not null,
"webhook_status" text default 'not_received'::text not null,
"duplicate_event_count" integer default 0 not null,
"created_at" timestamp with time zone default now() not null,
"updated_at" timestamp with time zone default now() not null,
"provider_order_created_at" timestamp with time zone,
"checkout_verified_at" timestamp with time zone,
"webhook_received_at" timestamp with time zone,
"webhook_processed_at" timestamp with time zone,
"paid_at" timestamp with time zone,
"finalized_version_id" uuid,
"finalized_published_at" timestamp with time zone,
"replaced_by" uuid,
"commercial_terms_id" uuid
);
create table private."commercial_test_upgrade_settlements" (
"reservation_id" uuid not null,
"account_id" uuid not null,
"project_id" uuid not null,
"package_id" text not null,
"source_order_id" uuid not null,
"target_days" integer not null,
"target_revision" integer not null,
"target_amount_minor" integer not null,
"consumed_credit_minor" integer not null,
"captured_minor" integer not null,
"provider_order_id" text not null,
"provider_payment_id" text not null,
"currency" text not null,
"starts_at" timestamp with time zone not null,
"expires_at" timestamp with time zone not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_test_upgrade_activations" (
"reservation_id" uuid not null,
"clearance_id" uuid not null,
"activated_at" timestamp with time zone default clock_timestamp() not null
);
create table private."finance_v2_orders" (
"id" uuid default gen_random_uuid() not null,
"account_id" uuid not null,
"project_id" uuid not null,
"draft_id" uuid not null,
"draft_revision" bigint not null,
"package_id" text not null,
"plan_id" uuid not null,
"plan_revision" integer not null,
"request_id" uuid not null,
"plan_label" text not null,
"duration_days" integer not null,
"amount_minor" integer not null,
"regular_minor" integer not null,
"price_reason" text not null,
"affiliate_bps" integer not null,
"currency" text default 'INR'::text not null,
"payment_mode" text default 'test'::text not null,
"created_at" timestamp with time zone default clock_timestamp() not null,
"status" text default 'reserved'::text not null,
"cancelled_at" timestamp with time zone
);
create table private."finance_v2_refunds" (
"refund_id" text not null,
"order_id" uuid not null,
"provider_payment_id" text not null,
"amount_minor" integer not null,
"currency" text not null,
"provider_created_at" timestamp with time zone not null,
"evidence_sha256" text not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create table private."finance_v2_settlements" (
"order_id" uuid not null,
"account_id" uuid not null,
"project_id" uuid not null,
"package_id" text not null,
"version_id" uuid not null,
"starts_at" timestamp with time zone not null,
"expires_at" timestamp with time zone not null,
"coverage_starts_at" timestamp with time zone not null,
"fulfilled_at" timestamp with time zone not null,
"prior_order_id" uuid
);
create table private."site_test_payment_webhook_events" (
"provider_event_id" text not null,
"order_id" uuid not null,
"provider_payment_id" text not null,
"payload_sha256" text not null,
"event_created_at" timestamp with time zone not null,
"delivery_count" integer default 1 not null,
"processing_status" text default 'received'::text not null,
"duplicate_of_event_id" text,
"received_at" timestamp with time zone default now() not null,
"processed_at" timestamp with time zone,
"verification_source" text default 'webhook'::text not null
);
create table private."site_test_payment_upgrade_orders" (
"id" uuid default gen_random_uuid() not null,
"project_id" uuid,
"owner_user_id" uuid,
"client_request_id" uuid not null,
"source_plan_id" text not null,
"source_amount_minor" integer not null,
"source_period_start" timestamp with time zone not null,
"source_period_end" timestamp with time zone not null,
"source_razorpay_order_id" text not null,
"source_razorpay_payment_id" text not null,
"target_plan_id" text not null,
"target_amount_minor" integer not null,
"target_duration_days" integer not null,
"unused_credit_minor" bigint not null,
"amount_due_minor" bigint not null,
"quote_as_of" timestamp with time zone not null,
"quote_expires_at" timestamp with time zone not null,
"package_id" text not null,
"package_version" text not null,
"schema_version" integer not null,
"published_version_id" uuid,
"receipt" text not null,
"provider_order_id" text,
"status" text default 'reserved'::text not null,
"provider_payment_id" text,
"paid_at" timestamp with time zone,
"created_at" timestamp with time zone default statement_timestamp() not null,
"updated_at" timestamp with time zone default statement_timestamp() not null
);
create table private."site_test_payment_upgrade_webhook_events" (
"id" uuid default gen_random_uuid() not null,
"provider_event_id" text not null,
"upgrade_order_id" uuid not null,
"provider_payment_id" text not null,
"payload_sha256" text not null,
"event_created_at" timestamp with time zone not null,
"verification_source" text not null,
"delivery_count" integer default 1 not null,
"processing_status" text default 'pending'::text not null,
"processed_at" timestamp with time zone,
"created_at" timestamp with time zone default statement_timestamp() not null
);
create table private."commercial_test_order_terms" (
"order_id" uuid not null,
"reservation_id" uuid not null,
"quote_id" uuid not null,
"request_id" uuid not null,
"account_id" uuid not null,
"project_id" uuid not null,
"draft_id" uuid not null,
"package_id" text not null,
"revision" integer not null,
"plan_id" text not null,
"duration_days" integer not null,
"amount_minor" integer not null,
"renewal_minor" integer not null,
"currency" text not null,
"payment_mode" text not null,
"price_reason" text not null,
"offer_id" uuid,
"frozen_at" timestamp with time zone not null,
"flex_daily_minor" integer,
"flex_revision" integer generated always as (
CASE
    WHEN (flex_daily_minor IS NOT NULL) THEN revision
    ELSE NULL::integer
END) stored,
"exception_discount_bps" integer,
"monthly_revision" integer generated always as (
CASE
    WHEN (price_reason = 'monthly'::text) THEN revision
    ELSE NULL::integer
END) stored
);
create table private."commercial_test_upgrade_credit_consumptions" (
"source_order_id" uuid not null,
"reservation_id" uuid not null,
"ordinal" integer not null,
"source_amount_minor" integer not null,
"source_starts_at" timestamp with time zone not null,
"source_expires_at" timestamp with time zone not null,
"credit_minor" integer not null
);
create table private."finance_v2_captures" (
"order_id" uuid not null,
"provider_order_id" text not null,
"provider_payment_id" text not null,
"amount_minor" integer not null,
"currency" text not null,
"provider_created_at" timestamp with time zone not null,
"evidence_sha256" text not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create table private."finance_v2_provider_orders" (
"order_id" uuid not null,
"receipt" text not null,
"status" text not null,
"provider_order_id" text,
"claimed_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_test_upgrade_captures" (
"reservation_id" uuid not null,
"provider_payment_id" text not null,
"amount_minor" integer not null,
"currency" text not null,
"provider_captured_at" timestamp with time zone not null,
"verified_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_test_upgrade_provider_orders" (
"reservation_id" uuid not null,
"provider_order_id" text not null,
"amount_minor" integer not null,
"currency" text not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create table private."finance_v2_refund_access_adjustments" (
"order_id" uuid not null,
"revision" integer not null,
"refunded_minor" bigint not null,
"original_start" timestamp with time zone not null,
"original_end" timestamp with time zone not null,
"retained_end" timestamp with time zone not null,
"reason" text not null,
"reviewed_by" uuid not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_test_verified_refunds" (
"refund_id" text not null,
"order_id" uuid not null,
"provider_payment_id" text not null,
"amount_minor" integer not null,
"currency" text not null,
"provider_created_at" timestamp with time zone not null,
"first_verified_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_test_upgrade_verified_refunds" (
"refund_id" text not null,
"reservation_id" uuid not null,
"provider_payment_id" text not null,
"amount_minor" integer not null,
"currency" text not null,
"provider_created_at" timestamp with time zone not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_test_dispute_events" (
"event_id" text not null,
"dispute_id" text not null,
"lane" text not null,
"payment_id" text not null,
"provider_order_id" text not null,
"account_id" uuid not null,
"project_id" uuid not null,
"purchase_id" uuid not null,
"capture_minor" integer not null,
"disputed_minor" integer not null,
"deducted_minor" integer not null,
"currency" text not null,
"event_kind" text not null,
"provider_status" text not null,
"provider_event_at" timestamp with time zone not null,
"payload_sha256" text not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create view private.commercial_test_entitlement_reconciliation_segments with (security_invoker=true) as
SELECT 'ordinary'::text AS lane,
    s.order_id AS purchase_id,
    o.owner_user_id AS account_id,
    o.project_id,
    s.provider_payment_id,
    s.starts_at,
    s.expires_at,
    t.amount_minor AS captured_minor,
    COALESCE(f.refunded_minor, 0::bigint) AS refunded_minor,
    COALESCE(f.refund_count, 0::bigint) AS refund_count,
    (EXISTS ( SELECT 1
           FROM private.commercial_test_dispute_events d
          WHERE d.lane = 'ordinary'::text AND d.purchase_id = s.order_id)) AS dispute_review,
    c.reservation_id AS replaced_by_upgrade,
    0::bigint AS source_refunded_minor,
    false AS source_dispute_review,
        CASE
            WHEN c.reservation_id IS NOT NULL THEN 'replaced_by_upgrade'::text
            WHEN COALESCE(f.refunded_minor, 0::bigint) > t.amount_minor THEN 'evidence_conflict'::text
            WHEN (EXISTS ( SELECT 1
               FROM private.commercial_test_dispute_events d
              WHERE d.lane = 'ordinary'::text AND d.purchase_id = s.order_id)) THEN 'dispute_review'::text
            WHEN f.refunded_minor = t.amount_minor THEN 'fully_refunded_review'::text
            WHEN COALESCE(f.refunded_minor, 0::bigint) > 0 THEN 'partial_refund_review'::text
            ELSE 'independent_paid_segment'::text
        END AS review_status
   FROM private.commercial_test_settlements s
     JOIN private.commercial_test_order_terms t ON t.order_id = s.order_id AND t.payment_mode = 'test'::text
     JOIN private.site_test_payment_orders o ON o.id = s.order_id AND o.commercial_terms_id = o.id AND o.provider_payment_id = s.provider_payment_id AND o.provider_order_id = s.provider_order_id AND o.paid_at = s.paid_at AND o.amount_minor = t.amount_minor AND o.currency = t.currency AND o.status = 'paid'::text AND o.verification_status = 'verified'::text
     LEFT JOIN LATERAL ( SELECT u.reservation_id
           FROM private.commercial_test_upgrade_credit_consumptions u
             JOIN private.commercial_test_upgrade_activations a ON a.reservation_id = u.reservation_id
          WHERE u.source_order_id = s.order_id) c ON true
     LEFT JOIN LATERAL ( SELECT sum(f_1.amount_minor) AS refunded_minor,
            count(*) AS refund_count
           FROM private.commercial_test_verified_refunds f_1
          WHERE f_1.order_id = s.order_id) f ON true
UNION ALL
 SELECT 'upgrade'::text AS lane,
    s.reservation_id AS purchase_id,
    s.account_id,
    s.project_id,
    s.provider_payment_id,
    s.starts_at,
    s.expires_at,
    s.captured_minor,
    COALESCE(f.refunded_minor, 0::bigint) AS refunded_minor,
    COALESCE(f.refund_count, 0::bigint) AS refund_count,
    (EXISTS ( SELECT 1
           FROM private.commercial_test_dispute_events d
          WHERE d.lane = 'upgrade'::text AND d.purchase_id = s.reservation_id)) AS dispute_review,
    NULL::uuid AS replaced_by_upgrade,
    COALESCE(src.refunded_minor, 0::numeric)::bigint AS source_refunded_minor,
    COALESCE(src.dispute_review, false) AS source_dispute_review,
        CASE
            WHEN COALESCE(f.refunded_minor, 0::bigint) > s.captured_minor THEN 'evidence_conflict'::text
            WHEN COALESCE(src.dispute_review, false) OR (EXISTS ( SELECT 1
               FROM private.commercial_test_dispute_events d
              WHERE d.lane = 'upgrade'::text AND d.purchase_id = s.reservation_id)) THEN 'dispute_review'::text
            WHEN COALESCE(src.refunded_minor, 0::numeric) > 0::numeric THEN 'consumed_source_refund_review'::text
            WHEN f.refunded_minor = s.captured_minor THEN 'upgrade_capture_fully_refunded_review'::text
            WHEN COALESCE(f.refunded_minor, 0::bigint) > 0 THEN 'partial_refund_review'::text
            ELSE 'independent_paid_segment'::text
        END AS review_status
   FROM private.commercial_test_upgrade_settlements s
     JOIN private.commercial_test_upgrade_activations a ON a.reservation_id = s.reservation_id
     JOIN private.commercial_test_upgrade_captures cp ON cp.reservation_id = s.reservation_id AND cp.provider_payment_id = s.provider_payment_id AND cp.amount_minor = s.captured_minor AND cp.currency = s.currency
     JOIN private.commercial_test_upgrade_provider_orders po ON po.reservation_id = s.reservation_id AND po.provider_order_id = s.provider_order_id AND po.amount_minor = s.captured_minor AND po.currency = s.currency
     LEFT JOIN LATERAL ( SELECT sum(f_1.amount_minor) AS refunded_minor,
            count(*) AS refund_count
           FROM private.commercial_test_upgrade_verified_refunds f_1
          WHERE f_1.reservation_id = s.reservation_id) f ON true
     LEFT JOIN LATERAL ( SELECT sum(COALESCE(( SELECT sum(f_1.amount_minor) AS sum
                   FROM private.commercial_test_verified_refunds f_1
                  WHERE f_1.order_id = c.source_order_id), 0::bigint)) AS refunded_minor,
            bool_or((EXISTS ( SELECT 1
                   FROM private.commercial_test_dispute_events d
                  WHERE d.lane = 'ordinary'::text AND d.purchase_id = c.source_order_id))) AS dispute_review
           FROM private.commercial_test_upgrade_credit_consumptions c
          WHERE c.reservation_id = s.reservation_id) src ON true;
CREATE OR REPLACE FUNCTION private.commercial_test_billing_matches_upgrade(b site_billing_accounts)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.commercial_test_upgrade_settlements s
 join private.commercial_test_upgrade_activations a on a.reservation_id=s.reservation_id
 join private.commercial_test_upgrade_captures c on c.reservation_id=s.reservation_id
 join private.commercial_test_upgrade_provider_orders o on o.reservation_id=s.reservation_id
 where b.pricing_version='bmw-commercial-test-v1' and b.project_id=s.project_id and b.owner_user_id=s.account_id
 and b.billing_plan_id=case when s.target_days=90 then 'commercial_test_90d' else 'commercial_test_365d' end
 and b.amount_minor=s.target_amount_minor and b.currency=s.currency and s.currency='INR'
 and b.razorpay_order_id=s.provider_order_id and b.razorpay_payment_id=s.provider_payment_id
 and b.billing_period_start=s.starts_at and b.billing_period_end=s.expires_at and b.last_payment_at=s.starts_at
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and c.provider_payment_id=s.provider_payment_id and o.provider_order_id=s.provider_order_id
 and c.amount_minor=s.captured_minor and o.amount_minor=s.captured_minor and c.currency=s.currency and o.currency=s.currency
 and c.provider_captured_at=s.starts_at);
$function$;
revoke all on function private.commercial_test_billing_matches_upgrade(b site_billing_accounts) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_billing_matches_settlement(b site_billing_accounts)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.commercial_test_settlements s
  join private.commercial_test_order_terms t on t.order_id=s.order_id
  join private.site_test_payment_orders o on o.id=t.order_id and o.commercial_terms_id=t.order_id
  where b.pricing_version='bmw-commercial-test-v1' and t.payment_mode='test'
   and o.owner_user_id=t.account_id and o.project_id=t.project_id and o.client_request_id=t.request_id
   and b.owner_user_id=t.account_id and b.project_id=t.project_id
   and b.billing_plan_id=t.plan_id and o.plan_id=t.plan_id
   and b.amount_minor=t.amount_minor and o.amount_minor=t.amount_minor
   and b.currency=t.currency and o.currency=t.currency and t.currency='INR'
   and s.duration_days=t.duration_days and o.duration_days=t.duration_days
   and b.razorpay_order_id=s.provider_order_id and o.provider_order_id=s.provider_order_id
   and b.razorpay_payment_id=s.provider_payment_id
   and b.last_payment_at=s.paid_at and b.billing_period_start=s.starts_at and b.billing_period_end=s.expires_at
   and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
   and o.replaced_by is null
   and not exists(select 1 from private.commercial_test_upgrade_credit_consumptions c
      join private.commercial_test_upgrade_activations a on a.reservation_id=c.reservation_id
      where c.source_order_id=s.order_id))
 or private.commercial_test_billing_matches_upgrade(b);
$function$;
revoke all on function private.commercial_test_billing_matches_settlement(b site_billing_accounts) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_has_verified_capture(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.site_billing_accounts b
  join private.commercial_test_settlements s on s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id
  join private.commercial_test_order_terms t on t.order_id=s.order_id
  join private.site_test_payment_orders o on o.id=s.order_id
  join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
  join public.site_versions v on v.id=pub.version_id and v.project_id=pub.project_id and v.owner_user_id=pub.owner_user_id and v.package_id=t.package_id
  where b.project_id=p_project and b.owner_user_id=p_owner
   and private.commercial_test_billing_matches_settlement(b)
   and o.status='paid' and o.verification_status='verified'
   and o.provider_payment_id=s.provider_payment_id and o.paid_at=s.paid_at
   and o.finalized_version_id=s.version_id and o.finalized_published_at is not null and s.paid_at<=p_at
   and exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id
      and e.provider_payment_id=s.provider_payment_id and e.processing_status='processed'
      and e.processed_at<=p_at and e.event_created_at<=p_at and e.verification_source in ('webhook','checkout_api','reconciliation_api')))
 or exists(select 1 from public.site_billing_accounts b
   join private.commercial_test_upgrade_settlements s on s.project_id=b.project_id and s.account_id=b.owner_user_id
   join private.commercial_test_upgrade_activations a on a.reservation_id=s.reservation_id
   join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
   join public.site_versions v on v.id=pub.version_id and v.project_id=pub.project_id and v.owner_user_id=pub.owner_user_id and v.package_id=s.package_id
   where b.project_id=p_project and b.owner_user_id=p_owner and s.starts_at<=p_at and a.activated_at<=p_at
   and private.commercial_test_billing_matches_upgrade(b)
   and b.razorpay_order_id=s.provider_order_id and b.razorpay_payment_id=s.provider_payment_id);
$function$;
revoke all on function private.commercial_test_has_verified_capture(p_project uuid, p_owner uuid, p_at timestamp with time zone) from public,anon,authenticated,service_role;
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
revoke all on function private.finance_v2_billing_matches(b site_billing_accounts) from public,anon,authenticated,service_role;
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
revoke all on function private.finance_v2_has_verified_capture(p_project uuid, p_owner uuid, p_at timestamp with time zone) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.finance_v2_refund_paid_intervals(p_account uuid, p_project uuid)
 RETURNS TABLE(order_id uuid, starts_at timestamp with time zone, original_end timestamp with time zone, retained_end timestamp with time zone, refunded_minor bigint, review_required boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select o.id,s.starts_at,s.expires_at,
 case when f.total=0 then s.expires_at when f.total=c.amount_minor then s.starts_at
 when f.total<c.amount_minor and r.refunded_minor=f.total and r.original_start=s.starts_at and r.original_end=s.expires_at then r.retained_end else null end,
 f.total,
 f.total>c.amount_minor or (f.total>0 and f.total<c.amount_minor and (r.refunded_minor is distinct from f.total or r.original_start is distinct from s.starts_at or r.original_end is distinct from s.expires_at))
 from private.finance_v2_orders o
 join private.finance_v2_settlements s on s.order_id=o.id and s.account_id=o.account_id and s.project_id=o.project_id and s.package_id=o.package_id
 join private.finance_v2_captures c on c.order_id=o.id and c.amount_minor=o.amount_minor and c.currency=o.currency
 cross join lateral(select coalesce(sum(amount_minor),0) total from private.finance_v2_refunds f where f.order_id=o.id) f
 left join lateral(select * from private.finance_v2_refund_access_adjustments r where r.order_id=o.id order by revision desc limit 1) r on true
 where o.account_id=p_account and o.project_id=p_project and o.payment_mode='test' and o.currency='INR' and o.status='fulfilled'
 and s.expires_at=s.starts_at+make_interval(hours=>o.duration_days*24)
 order by s.starts_at,o.id
$function$;
revoke all on function private.finance_v2_refund_paid_intervals(p_account uuid, p_project uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.finance_v2_refund_current_paid_access(p_owner uuid, p_project uuid, p_package text, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce(exists(
 select 1 from private.finance_v2_refund_paid_intervals(p_owner,p_project) i
 join private.finance_v2_orders o on o.id=i.order_id and o.package_id=p_package
 join private.finance_v2_settlements s on s.order_id=o.id and s.account_id=p_owner and s.project_id=p_project
 join private.finance_v2_captures c on c.order_id=o.id
 join private.finance_v2_provider_orders po on po.order_id=o.id and po.provider_order_id=c.provider_order_id and po.status='captured'
 where not i.review_required and i.retained_end is not null
 and i.starts_at<=p_at and p_at<i.retained_end
 and s.fulfilled_at<=p_at and c.recorded_at<=p_at
 ),false)
$function$;
revoke all on function private.finance_v2_refund_current_paid_access(p_owner uuid, p_project uuid, p_package text, p_at timestamp with time zone) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.test_billing_has_verified_capture(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
select private.finance_v2_has_verified_capture(p_project,p_owner,p_at) or private.commercial_test_has_verified_capture(p_project,p_owner,p_at) or exists(select 1 from public.site_billing_accounts b where b.project_id=p_project and b.owner_user_id=p_owner
 and b.currency='INR' and b.pricing_version='dimw-test-one-time-v1' and b.last_payment_at<=p_at
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and ((b.billing_plan_id='publish_1_month' and b.amount_minor=30000 and b.billing_period_end=b.billing_period_start+interval '30 days')
 or (b.billing_plan_id='publish_3_months' and b.amount_minor=70000 and b.billing_period_end=b.billing_period_start+interval '90 days')
 or (b.billing_plan_id='publish_6_months' and b.amount_minor=120000 and b.billing_period_end=b.billing_period_start+interval '180 days'))
 and (exists(select 1 from private.site_test_payment_orders o join private.site_test_payment_webhook_events e on e.order_id=o.id
 where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id and o.status='paid' and o.verification_status='verified' and o.replaced_by is null
 and o.plan_id=b.billing_plan_id and o.amount_minor=b.amount_minor and o.currency=b.currency
 and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id and o.paid_at=b.last_payment_at
 and b.billing_period_end=b.billing_period_start+make_interval(days=>o.duration_days)
 and (b.billing_period_start=o.paid_at or (b.billing_period_start=b.trial_ends_at and o.paid_at<b.trial_ends_at
 and exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id and c.claimed_at=b.first_published_at and c.trial_ends_at=b.trial_ends_at and c.trial_ends_at=c.claimed_at+interval '24 hours')))
 and e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at<=p_at and e.event_created_at<=p_at
 and e.verification_source in ('webhook','checkout_api','reconciliation_api'))
 or exists(select 1 from private.site_test_payment_upgrade_orders o join private.site_test_payment_upgrade_webhook_events e on e.upgrade_order_id=o.id
 where o.project_id=b.project_id and o.owner_user_id=b.owner_user_id and o.status='paid' and o.target_plan_id=b.billing_plan_id and o.target_amount_minor=b.amount_minor
 and o.provider_order_id=b.razorpay_order_id and o.provider_payment_id=b.razorpay_payment_id and o.paid_at=b.last_payment_at and b.billing_period_start=o.paid_at
 and b.billing_period_end=o.paid_at+make_interval(days=>o.target_duration_days)
 and o.amount_due_minor>0 and o.amount_due_minor=o.target_amount_minor-o.unused_credit_minor
 and e.provider_payment_id=o.provider_payment_id and e.processing_status='processed' and e.processed_at<=p_at and e.event_created_at<=p_at
 and e.verification_source in ('webhook','checkout_api','reconciliation_api'))));
$function$;
revoke all on function private.test_billing_has_verified_capture(p_project uuid, p_owner uuid, p_at timestamp with time zone) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_full_refund_read_hold(p_account uuid, p_project uuid, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with recursive chain as (
 select s.order_id,s.provider_order_id,s.prior_provider_order_id,s.prior_expires_at,
 s.starts_at,s.expires_at,1 as depth
 from public.site_billing_accounts b
 join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.owner_user_id
 join private.commercial_test_settlements s on s.provider_order_id=b.razorpay_order_id and s.provider_payment_id=b.razorpay_payment_id
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=s.order_id and f.account_id=b.owner_user_id and f.project_id=b.project_id
 where b.owner_user_id=p_account and b.project_id=p_project
 and b.pricing_version='bmw-commercial-test-v1' and b.billing_status='active'
 and private.commercial_test_billing_matches_settlement(b)
 and f.replaced_by_upgrade is null and s.starts_at=b.billing_period_start and s.expires_at=b.billing_period_end
 and p_at<b.billing_period_end
 union all
 select parent.order_id,parent.provider_order_id,parent.prior_provider_order_id,parent.prior_expires_at,
 parent.starts_at,parent.expires_at,child.depth+1
 from chain child join private.commercial_test_settlements parent on parent.provider_order_id=child.prior_provider_order_id
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=parent.order_id and f.account_id=p_account and f.project_id=p_project
 where child.depth<128 and p_at<child.starts_at
 and parent.expires_at=child.prior_expires_at and parent.expires_at=child.starts_at
 and parent.starts_at<child.starts_at and f.replaced_by_upgrade is null
 )
 select coalesce(
 exists(select 1 from private.commercial_test_refund_entitlement_release where singleton and enabled)
 and exists(select 1 from chain c
 join private.commercial_test_entitlement_reconciliation_segments f on f.lane='ordinary' and f.purchase_id=c.order_id and f.account_id=p_account and f.project_id=p_project
 where c.starts_at<=p_at and p_at<c.expires_at
 and f.review_status='fully_refunded_review' and f.refunded_minor=f.captured_minor and f.replaced_by_upgrade is null
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments other
 where other.account_id=p_account and other.project_id=p_project and other.replaced_by_upgrade is null
 and other.starts_at<=p_at and p_at<other.expires_at
 and (other.lane,other.purchase_id) is distinct from (f.lane,f.purchase_id)
 and other.review_status<>'fully_refunded_review')
 -- Unknown/unmatched overlapping raw evidence is a reason for manual review,
 -- not an excuse to suppress independently purchased access.
 and not exists(select 1 from private.commercial_test_settlements raw
 join private.site_test_payment_orders o on o.id=raw.order_id
 where o.owner_user_id=p_account and o.project_id=p_project
 and raw.starts_at<=p_at and p_at<raw.expires_at
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments seen
 where seen.lane='ordinary' and seen.purchase_id=raw.order_id and seen.account_id=p_account and seen.project_id=p_project))
 and not exists(select 1 from private.commercial_test_upgrade_settlements raw
 join private.commercial_test_upgrade_activations a on a.reservation_id=raw.reservation_id
 where raw.account_id=p_account and raw.project_id=p_project and raw.starts_at<=p_at and p_at<raw.expires_at
 and not exists(select 1 from private.commercial_test_entitlement_reconciliation_segments seen
 where seen.lane='upgrade' and seen.purchase_id=raw.reservation_id and seen.account_id=p_account and seen.project_id=p_project))
 ),false);
$function$;
revoke all on function private.commercial_test_full_refund_read_hold(p_account uuid, p_project uuid, p_at timestamp with time zone) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.finance_v2_refund_publication_gate(p_owner uuid, p_project uuid, p_package text, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select case when p_owner is null or p_project is null or p_package is null or p_at is null then false
 when not exists(select 1 from private.finance_v2_orders o join private.finance_v2_refunds f on f.order_id=o.id
  where o.account_id=p_owner and o.project_id=p_project and o.status='fulfilled' and o.payment_mode='test') then true
 else private.finance_v2_refund_current_paid_access(p_owner,p_project,p_package,p_at)
 or exists(select 1 from public.site_billing_accounts b
  join private.site_account_trial_claims c on c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id
  where b.project_id=p_project and b.owner_user_id=p_owner and b.pricing_version='bmw-finance-v2-test'
   and b.cancelled_at is null and b.first_published_at=c.claimed_at and b.trial_ends_at=c.trial_ends_at
   and c.trial_ends_at=c.claimed_at+interval '24 hours' and c.claimed_at<=p_at and p_at<c.trial_ends_at
   and exists(select 1 from private.finance_v2_settlements s join private.finance_v2_orders o on o.id=s.order_id
    where s.project_id=p_project and s.account_id=p_owner and o.package_id=p_package and s.starts_at=c.trial_ends_at))
 end
$function$;
revoke all on function private.finance_v2_refund_publication_gate(p_owner uuid, p_project uuid, p_package text, p_at timestamp with time zone) from public,anon,authenticated,service_role;

-- Scoped proof relation ACL parity: observed owner-only grants, RLS without
-- direct policies. Only the disposable fixture, not a schema installation.
alter table private."commercial_test_settlements" enable row level security;
revoke all on table private."commercial_test_settlements" from public,anon,authenticated,service_role;
alter table private."commercial_test_refund_entitlement_release" enable row level security;
revoke all on table private."commercial_test_refund_entitlement_release" from public,anon,authenticated,service_role;
alter table private."site_test_payment_orders" enable row level security;
revoke all on table private."site_test_payment_orders" from public,anon,authenticated,service_role;
alter table private."commercial_test_upgrade_settlements" enable row level security;
revoke all on table private."commercial_test_upgrade_settlements" from public,anon,authenticated,service_role;
alter table private."commercial_test_upgrade_activations" enable row level security;
revoke all on table private."commercial_test_upgrade_activations" from public,anon,authenticated,service_role;
alter table private."finance_v2_orders" enable row level security;
revoke all on table private."finance_v2_orders" from public,anon,authenticated,service_role;
alter table private."finance_v2_refunds" enable row level security;
revoke all on table private."finance_v2_refunds" from public,anon,authenticated,service_role;
alter table private."finance_v2_settlements" enable row level security;
revoke all on table private."finance_v2_settlements" from public,anon,authenticated,service_role;
alter table private."site_test_payment_webhook_events" enable row level security;
revoke all on table private."site_test_payment_webhook_events" from public,anon,authenticated,service_role;
alter table private."site_test_payment_upgrade_orders" enable row level security;
revoke all on table private."site_test_payment_upgrade_orders" from public,anon,authenticated,service_role;
alter table private."site_test_payment_upgrade_webhook_events" enable row level security;
revoke all on table private."site_test_payment_upgrade_webhook_events" from public,anon,authenticated,service_role;
alter table private."commercial_test_order_terms" enable row level security;
revoke all on table private."commercial_test_order_terms" from public,anon,authenticated,service_role;
alter table private."commercial_test_upgrade_credit_consumptions" enable row level security;
revoke all on table private."commercial_test_upgrade_credit_consumptions" from public,anon,authenticated,service_role;
alter table private."finance_v2_captures" enable row level security;
revoke all on table private."finance_v2_captures" from public,anon,authenticated,service_role;
alter table private."finance_v2_provider_orders" enable row level security;
revoke all on table private."finance_v2_provider_orders" from public,anon,authenticated,service_role;
alter table private."commercial_test_upgrade_captures" enable row level security;
revoke all on table private."commercial_test_upgrade_captures" from public,anon,authenticated,service_role;
alter table private."commercial_test_upgrade_provider_orders" enable row level security;
revoke all on table private."commercial_test_upgrade_provider_orders" from public,anon,authenticated,service_role;
alter table private."finance_v2_refund_access_adjustments" enable row level security;
revoke all on table private."finance_v2_refund_access_adjustments" from public,anon,authenticated,service_role;
alter table private."commercial_test_verified_refunds" enable row level security;
revoke all on table private."commercial_test_verified_refunds" from public,anon,authenticated,service_role;
alter table private."commercial_test_upgrade_verified_refunds" enable row level security;
revoke all on table private."commercial_test_upgrade_verified_refunds" from public,anon,authenticated,service_role;
alter table private."commercial_test_dispute_events" enable row level security;
revoke all on table private."commercial_test_dispute_events" from public,anon,authenticated,service_role;
revoke all on table private.commercial_test_entitlement_reconciliation_segments from public,anon,authenticated,service_role;
do $proof_acl$ declare relation_name text; role_name text; privilege_name text; begin
 foreach relation_name in array array['private.commercial_test_settlements','private.commercial_test_refund_entitlement_release','private.site_test_payment_orders','private.commercial_test_upgrade_settlements','private.commercial_test_upgrade_activations','private.finance_v2_orders','private.finance_v2_refunds','private.finance_v2_settlements','private.site_test_payment_webhook_events','private.site_test_payment_upgrade_orders','private.site_test_payment_upgrade_webhook_events','private.commercial_test_order_terms','private.commercial_test_upgrade_credit_consumptions','private.finance_v2_captures','private.finance_v2_provider_orders','private.commercial_test_upgrade_captures','private.commercial_test_upgrade_provider_orders','private.finance_v2_refund_access_adjustments','private.commercial_test_verified_refunds','private.commercial_test_upgrade_verified_refunds','private.commercial_test_dispute_events'] loop
  if not exists(select 1 from pg_class where oid=relation_name::regclass and relrowsecurity and not relforcerowsecurity) then raise exception 'Proof RLS mismatch: %',relation_name;end if;
  if exists(select 1 from pg_policy where polrelid=relation_name::regclass) then raise exception 'Unexpected proof policy: %',relation_name;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   foreach privilege_name in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
    if has_table_privilege(role_name,relation_name,privilege_name) then raise exception 'Unexpected proof privilege: % % %',role_name,relation_name,privilege_name;end if;
   end loop;
  end loop;
 end loop;
 if not exists(select 1 from pg_class where oid='private.commercial_test_entitlement_reconciliation_segments'::regclass and 'security_invoker=true'=any(reloptions)) then raise exception 'Reconciliation view invocation mismatch';end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,'private.commercial_test_entitlement_reconciliation_segments','SELECT') then raise exception 'Direct reconciliation view read granted: %',role_name;end if;
 end loop;
end $proof_acl$;
update private.site_billing_enforcement_settings set public_enforcement_enabled=true;
do $proofs$ declare p uuid:='20000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='30000000-0000-4000-8000-000000000001';o uuid:='80000000-0000-4000-8000-000000000001';pl uuid:='80000000-0000-4000-8000-000000000002';pkg text:='tpl_skillbridge_education_v1';s timestamptz:=now()-interval '1 day';e timestamptz:=now()+interval '89 days';req uuid:=gen_random_uuid();begin
 update public.site_billing_accounts set billing_status='active',cancelled_at=null,trial_ends_at=null,first_published_at=null,pricing_version='bmw-finance-v2-test',billing_plan_id='fv2_'||replace(pl::text,'-',''),amount_minor=90000,currency='INR',razorpay_order_id='fixture-fv2-order',razorpay_payment_id='fixture-fv2-payment',billing_period_start=s,billing_period_end=e,last_payment_at=s where project_id=p;
 if private.test_billing_has_verified_capture(p,u,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Captureless billing accepted';end if;
 insert into private.finance_v2_orders(id,account_id,project_id,draft_id,draft_revision,package_id,plan_id,plan_revision,request_id,plan_label,duration_days,amount_minor,regular_minor,price_reason,affiliate_bps,currency,payment_mode,status) values(o,u,p,v,1,pkg,pl,1,req,'Synthetic plan',90,90000,90000,'regular',0,'INR','test','fulfilled');
 insert into private.finance_v2_settlements(order_id,account_id,project_id,package_id,version_id,starts_at,expires_at,coverage_starts_at,fulfilled_at) values(o,u,p,pkg,v,s,e,s,s);
 insert into private.finance_v2_captures(order_id,provider_order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256,recorded_at) values(o,'fixture-fv2-order','fixture-fv2-payment',90000,'INR',s,repeat('a',64),s);
 insert into private.finance_v2_provider_orders(order_id,receipt,status,provider_order_id,claimed_at) values(o,'fixture-receipt','captured','fixture-fv2-order',s);
 if not private.test_billing_has_verified_capture(p,u,now()) or not public.site_project_has_public_entitlement(p) then raise exception 'Verified V2 capture denied';end if;
 if private.test_billing_has_verified_capture(p,'10000000-0000-4000-8000-000000000003',now()) then raise exception 'Foreign capture accepted';end if;
 update private.finance_v2_orders set payment_mode='live' where id=o;
 if private.test_billing_has_verified_capture(p,u,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Live capture accepted';end if;
 update private.finance_v2_orders set payment_mode='test' where id=o;
 update private.finance_v2_captures set recorded_at=now()+interval '1 hour' where order_id=o;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Future evidence accepted';end if;
 update private.finance_v2_captures set recorded_at=s,amount_minor=89999 where order_id=o;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Mismatched capture accepted';end if;
 update private.finance_v2_captures set amount_minor=90000 where order_id=o;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256,recorded_at) values('fixture-partial',o,'fixture-fv2-payment',30000,'INR',s,repeat('b',64),s);
 if not private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Historical capture lost on refund';end if;
 if private.finance_v2_refund_publication_gate(u,p,pkg,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Unreviewed partial refund granted access';end if;
 insert into private.finance_v2_refund_access_adjustments(order_id,revision,refunded_minor,original_start,original_end,retained_end,reason,reviewed_by,recorded_at) values(o,1,30000,s,e,s+interval '60 days','Synthetic retained coverage',u,s);
 if not private.finance_v2_refund_publication_gate(u,p,pkg,now()) or not public.site_project_has_public_entitlement(p) then raise exception 'Reviewed retained coverage denied';end if;
 if private.finance_v2_refund_publication_gate(u,p,'tpl_biostudio_v1',now()) or private.finance_v2_refund_publication_gate(u,p,pkg,s+interval '60 days') then raise exception 'Wrong package or expired coverage accepted';end if;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256,recorded_at) values('fixture-full',o,'fixture-fv2-payment',60000,'INR',s,repeat('c',64),s);
 if private.finance_v2_refund_publication_gate(u,p,pkg,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Fully refunded coverage retained';end if;
 -- Ordinary commercial read-hold, using the actual reconciliation view.
 o:='82000000-0000-4000-8000-000000000001';req:=gen_random_uuid();
 update public.site_billing_accounts set pricing_version='bmw-commercial-test-v1',billing_plan_id='commercial_test_90d',razorpay_order_id='fixture-commercial-order',razorpay_payment_id='fixture-commercial-payment' where project_id=p;
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt,provider_order_id,provider_payment_id,status,verification_status,paid_at,finalized_version_id,finalized_published_at,commercial_terms_id) values(o,p,u,req,'commercial_test_90d',90000,90,'fixture-commercial-receipt','fixture-commercial-order','fixture-commercial-payment','paid','verified',s,v,s,o);
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,frozen_at) values(o,gen_random_uuid(),gen_random_uuid(),req,u,p,v,pkg,1,'commercial_test_90d',90,90000,90000,'INR','test','regular',s);
 insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at) values(o,'fixture-commercial-order','fixture-commercial-payment',v,90,s,e,s,s);
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Commercial capture without evidence accepted';end if;
 insert into private.site_test_payment_webhook_events(provider_event_id,order_id,provider_payment_id,payload_sha256,event_created_at,processing_status,processed_at,verification_source) values('fixture-commercial-event',o,'fixture-commercial-payment',repeat('d',64),s,'processed',s,'checkout_api');
 if not private.test_billing_has_verified_capture(p,u,now()) or not public.site_project_has_public_entitlement(p) then raise exception 'Verified commercial capture denied';end if;
 insert into private.commercial_test_refund_entitlement_release(singleton,enabled) values(true,true);
 insert into private.commercial_test_verified_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,first_verified_at) values('fixture-commercial-partial',o,'fixture-commercial-payment',30000,'INR',s,s);
 if private.commercial_test_full_refund_read_hold(u,p,now()) or not public.site_project_has_public_entitlement(p) then raise exception 'Partial refund suspended independent coverage';end if;
 insert into private.commercial_test_verified_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,first_verified_at) values('fixture-commercial-full',o,'fixture-commercial-payment',60000,'INR',s,s);
 if not private.commercial_test_full_refund_read_hold(u,p,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Full refund restriction missing';end if;
 update private.commercial_test_refund_entitlement_release set enabled=false;
 if private.commercial_test_full_refund_read_hold(u,p,now()) then raise exception 'Disabled release enforced';end if;
end $proofs$;
-- Exercise legacy ordinary capture, trial bridge, and exact upgrade credit proof.
-- This is a read-proof fixture, not an actual payment or hosted mutation.
do $legacy$ declare p uuid:='20000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='30000000-0000-4000-8000-000000000001';o uuid:='83000000-0000-4000-8000-000000000001';up uuid:='83000000-0000-4000-8000-000000000002';s timestamptz:=now()-interval '1 day';e timestamptz:=s+interval '30 days';begin
 update public.site_billing_accounts set billing_status='active',pricing_version='dimw-test-one-time-v1',billing_plan_id='publish_1_month',amount_minor=30000,razorpay_order_id='fixture-legacy-order',razorpay_payment_id='fixture-legacy-payment',billing_period_start=s,billing_period_end=e,last_payment_at=s,first_published_at=null,trial_ends_at=null where project_id=p;
 if private.test_billing_has_verified_capture(p,u,now()) or public.site_project_has_public_entitlement(p) then raise exception 'Unproved legacy capture accepted';end if;
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt,provider_order_id,provider_payment_id,status,verification_status,paid_at,finalized_version_id,finalized_published_at) values(o,p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-legacy-receipt','fixture-legacy-order','fixture-legacy-payment','paid','verified',s,v,s);
 insert into private.site_test_payment_webhook_events(provider_event_id,order_id,provider_payment_id,payload_sha256,event_created_at,processing_status,processed_at,verification_source) values('fixture-legacy-event',o,'fixture-legacy-payment',repeat('e',64),s,'processed',s,'checkout_api');
 if not private.test_billing_has_verified_capture(p,u,now()) or not public.site_project_has_public_entitlement(p) then raise exception 'Verified legacy capture denied';end if;
 update private.site_test_payment_webhook_events set processing_status='pending' where order_id=o;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Unprocessed legacy evidence accepted';end if;
 update private.site_test_payment_webhook_events set processing_status='processed',event_created_at=now()+interval '1 hour' where order_id=o;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Future legacy evidence accepted';end if;
 update private.site_test_payment_webhook_events set event_created_at=s,provider_payment_id='fixture-mismatch' where order_id=o;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Wrong legacy payment accepted';end if;
 update private.site_test_payment_webhook_events set provider_payment_id='fixture-legacy-payment' where order_id=o;
 update public.site_billing_accounts set first_published_at=s-interval '12 hours',trial_ends_at=s+interval '12 hours',billing_period_start=s+interval '12 hours',billing_period_end=e+interval '12 hours' where project_id=p;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Legacy trial bridge without exact claim accepted';end if;
 update private.site_account_trial_claims set claimed_at=s-interval '12 hours',trial_ends_at=s+interval '12 hours' where owner_user_id=u and claimed_project_id=p;
 if not private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Verified legacy trial bridge denied';end if;
 update public.site_billing_accounts set first_published_at=null,trial_ends_at=null,billing_plan_id='publish_3_months',amount_minor=70000,razorpay_order_id='fixture-legacy-upgrade-order',razorpay_payment_id='fixture-legacy-upgrade-payment',billing_period_start=s,billing_period_end=s+interval '90 days',last_payment_at=s where project_id=p;
 insert into private.site_test_payment_upgrade_orders(id,project_id,owner_user_id,client_request_id,source_plan_id,source_amount_minor,source_period_start,source_period_end,source_razorpay_order_id,source_razorpay_payment_id,target_plan_id,target_amount_minor,target_duration_days,unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,package_id,package_version,schema_version,published_version_id,receipt,provider_order_id,status,provider_payment_id,paid_at) values(up,p,u,gen_random_uuid(),'publish_1_month',30000,s-interval '1 day',s+interval '29 days','fixture-legacy-order','fixture-legacy-payment','publish_3_months',70000,90,29000,41000,s-interval '1 minute',s+interval '10 minutes','tpl_skillbridge_education_v1','1.0.0',1,v,'fixture-legacy-upgrade-receipt','fixture-legacy-upgrade-order','paid','fixture-legacy-upgrade-payment',s);
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Legacy upgrade without evidence accepted';end if;
 insert into private.site_test_payment_upgrade_webhook_events(provider_event_id,upgrade_order_id,provider_payment_id,payload_sha256,event_created_at,verification_source,processing_status,processed_at) values('fixture-legacy-upgrade-event',up,'fixture-legacy-upgrade-payment',repeat('f',64),s,'reconciliation_api','processed',s);
 if not private.test_billing_has_verified_capture(p,u,now()) or not public.site_project_has_public_entitlement(p) then raise exception 'Verified legacy upgrade denied';end if;
 update private.site_test_payment_upgrade_orders set amount_due_minor=40999 where id=up;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Mismatched upgrade proration accepted';end if;
 update private.site_test_payment_upgrade_orders set amount_due_minor=41000 where id=up;
 update private.site_test_payment_upgrade_webhook_events set processed_at=now()+interval '1 hour' where upgrade_order_id=up;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Future upgrade evidence accepted';end if;
end $legacy$;
-- Additional synthetic read-proof scenarios; intentionally separate from write constraints.
do $overlap$ declare p uuid:='20000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='30000000-0000-4000-8000-000000000001';o uuid:='82000000-0000-4000-8000-000000000001';other uuid:='85000000-0000-4000-8000-000000000001';up uuid:='85000000-0000-4000-8000-000000000002';req uuid:=gen_random_uuid();pkg text:='tpl_skillbridge_education_v1';s timestamptz:=now()-interval '1 day';e timestamptz:=now()+interval '89 days';begin
 update public.site_billing_accounts set pricing_version='bmw-commercial-test-v1',billing_status='active',billing_plan_id='commercial_test_90d',amount_minor=90000,billing_period_start=s,billing_period_end=e,last_payment_at=s,razorpay_order_id='fixture-commercial-order',razorpay_payment_id='fixture-commercial-payment' where project_id=p;
 update private.commercial_test_refund_entitlement_release set enabled=true;
 if not private.commercial_test_full_refund_read_hold(u,p,now()) then raise exception 'Expected single fully refunded hold';end if;
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt,provider_order_id,provider_payment_id,status,verification_status,paid_at,finalized_version_id,finalized_published_at,commercial_terms_id) values(other,p,u,req,'commercial_test_90d',90000,90,'fixture-overlap-receipt','fixture-overlap-order','fixture-overlap-payment','paid','verified',s,v,s,other);
 insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at) values(other,'fixture-overlap-order','fixture-overlap-payment',v,90,s,e,s,s);
 if private.commercial_test_full_refund_read_hold(u,p,now()) then raise exception 'Unknown overlapping ordinary evidence incorrectly held';end if;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,frozen_at) values(other,gen_random_uuid(),gen_random_uuid(),req,u,p,v,pkg,1,'commercial_test_90d',90,90000,90000,'INR','test','standard',s);
 if private.commercial_test_full_refund_read_hold(u,p,now()) then raise exception 'Independent overlapping segment incorrectly held';end if;
 insert into private.commercial_test_verified_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,first_verified_at) values('fixture-overlap-full',other,'fixture-overlap-payment',90000,'INR',s,s);
 if not private.commercial_test_full_refund_read_hold(u,p,now()) then raise exception 'All overlapping ordinary segments refunded but not held';end if;
 insert into private.commercial_test_upgrade_settlements(reservation_id,account_id,project_id,package_id,source_order_id,target_days,target_revision,target_amount_minor,consumed_credit_minor,captured_minor,provider_order_id,provider_payment_id,currency,starts_at,expires_at,recorded_at) values(up,u,p,pkg,o,90,1,90000,30000,60000,'fixture-upgrade-order','fixture-upgrade-payment','INR',s,e,s);
 insert into private.commercial_test_upgrade_activations(reservation_id,clearance_id,activated_at) values(up,gen_random_uuid(),s);
 if private.commercial_test_full_refund_read_hold(u,p,now()) then raise exception 'Unknown overlapping upgrade incorrectly held';end if;
 update public.site_billing_accounts set razorpay_order_id='fixture-upgrade-order',razorpay_payment_id='fixture-upgrade-payment' where project_id=p;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Upgrade without capture accepted';end if;
 insert into private.commercial_test_upgrade_provider_orders(reservation_id,provider_order_id,amount_minor,currency,recorded_at) values(up,'fixture-upgrade-order',60000,'INR',s);
 insert into private.commercial_test_upgrade_captures(reservation_id,provider_payment_id,amount_minor,currency,provider_captured_at,verified_at) values(up,'fixture-upgrade-payment',60000,'INR',s,s);
 if not private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Verified commercial upgrade denied';end if;
 update private.commercial_test_upgrade_captures set amount_minor=59999 where reservation_id=up;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Mismatched upgrade capture accepted';end if;
 update private.commercial_test_upgrade_captures set amount_minor=60000 where reservation_id=up;
 update private.commercial_test_upgrade_activations set activated_at=now()+interval '1 hour' where reservation_id=up;
 if private.test_billing_has_verified_capture(p,u,now()) then raise exception 'Future activation accepted';end if;
end $overlap$;
do $trial_bridge$ declare p uuid:='20000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';o uuid:='80000000-0000-4000-8000-000000000001';pkg text:='tpl_skillbridge_education_v1';s timestamptz:=now()-interval '12 hours';e timestamptz:=now()+interval '12 hours';begin
 update private.site_account_trial_claims set claimed_at=s,trial_ends_at=e where owner_user_id=u and claimed_project_id=p;
 update public.site_billing_accounts set pricing_version='bmw-finance-v2-test',first_published_at=s,trial_ends_at=e,cancelled_at=null where project_id=p;
 update private.finance_v2_settlements set starts_at=e,expires_at=e+interval '90 days' where order_id=o;
 if not private.finance_v2_refund_publication_gate(u,p,pkg,now()) then raise exception 'Exact trial bridge denied';end if;
 if private.finance_v2_refund_publication_gate(u,p,'tpl_biostudio_v1',now()) or private.finance_v2_refund_publication_gate(u,p,pkg,e) then raise exception 'Wrong-package or ended trial bridge accepted';end if;
 update public.site_billing_accounts set first_published_at=s-interval '1 second' where project_id=p;
 if private.finance_v2_refund_publication_gate(u,p,pkg,now()) then raise exception 'Mismatched trial bridge accepted';end if;
end $trial_bridge$;
\ir perfection-combined-financial-constraints.sql
rollback to savepoint capture_refund_read_replay;
\echo ACTUAL_CAPTURE_REFUND_READ_PROOFS_PASSED

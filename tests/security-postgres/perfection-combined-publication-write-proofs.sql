-- DISPOSABLE ONLY. Exact installed publication trigger/function replay from Testing001 catalog.
-- Invoked only after the original 52-trigger simultaneous assertion, inside a rollback scope.
-- Private review parents below are read-only in these cases. Their unrelated write triggers
-- are captured in metadata, not claimed replayed here. auth and managed Storage are synthetic.
do $$begin
 if current_database()<>'bringmyweb_acl_fixture' or current_setting('server_version_num')::int not between 170000 and 179999
 or to_regclass('private.commercial_test_upgrade_activations') is null
 or to_regprocedure('private.site_legal_action_allowed(uuid,uuid,uuid,bigint)') is null
 then raise exception 'Exact disposable publication parent required';end if;
end$$;
savepoint publication_write_proofs;
-- Provider boundary only: the exact release helper reads these four bucket properties.
-- Never connect to or modify a hosted Storage service.
create schema storage;
create table storage.buckets(id text primary key,public boolean,file_size_limit bigint,allowed_mime_types text[]);
alter table storage.buckets enable row level security;
revoke all on storage.buckets from public,anon,authenticated,service_role;
insert into storage.buckets values('site-studio-assets-private',false,3145728,array['image/jpeg','image/png','image/webp','image/avif']);
-- Expand previously minimal access-read parents for the actual activation path.
alter table private.commercial_test_access_bindings add column bound_at timestamptz;
update private.commercial_test_access_bindings set bound_at=now();
alter table private.commercial_test_access_bindings alter column account_id set not null,alter column project_id set not null,alter column package_id set not null,alter column bound_at set not null;
alter table private.commercial_test_access_bindings rename constraint fixture_binding_unique to commercial_test_access_bindin_account_id_project_id_package_key;
alter table private.commercial_test_access_bindings add constraint commercial_test_access_bindings_pkey primary key(account_id);
alter table private.commercial_test_access_passes alter column id set default gen_random_uuid(),
 add column recipient_email text,add column allowed_package text,add column duration_hours integer,
 add column claim_by timestamptz,add column reason text,add column created_by uuid,add column created_at timestamptz;
update private.commercial_test_access_passes set recipient_email='earlier-fixture@example.test',duration_hours=2,reason='Earlier synthetic pass',created_by='10000000-0000-4000-8000-000000000001',created_at=now()-interval '1 hour';
alter table private.commercial_test_access_passes alter column recipient_email set not null,alter column duration_hours set not null,alter column reason set not null,alter column created_by set not null,alter column created_at set not null;

create table "private"."commercial_test_access_publish_release" (
 "singleton" boolean default true not null,
 "enabled" boolean default false not null
);

alter table "private"."commercial_test_access_publish_release" enable row level security;
revoke all on "private"."commercial_test_access_publish_release" from public,anon,authenticated,service_role;

create table "private"."finance_v2_commission_cost_reviews" (
 "order_id" uuid not null,
 "revision" integer not null,
 "captured_minor" integer not null,
 "sales_tax_minor" integer not null,
 "gateway_cost_minor" integer not null,
 "rate_bps" integer not null,
 "net_base_minor" integer generated always as (((captured_minor - sales_tax_minor) - gateway_cost_minor)) stored,
 "commission_minor" bigint generated always as ((((((captured_minor - sales_tax_minor) - gateway_cost_minor))::bigint * rate_bps) / 10000)) stored,
 "evidence_reference" text not null,
 "reason" text not null,
 "reviewed_by" uuid not null,
 "reviewed_at" timestamp with time zone default clock_timestamp() not null
);

alter table "private"."finance_v2_commission_cost_reviews" enable row level security;
revoke all on "private"."finance_v2_commission_cost_reviews" from public,anon,authenticated,service_role;

create table "private"."finance_v2_dispute_events" (
 "event_id" text not null,
 "dispute_id" text not null,
 "order_id" uuid not null,
 "provider_payment_id" text not null,
 "disputed_minor" integer not null,
 "deducted_minor" integer not null,
 "currency" text not null,
 "event_kind" text not null,
 "provider_status" text not null,
 "provider_event_at" timestamp with time zone not null,
 "payload_sha256" text not null,
 "recorded_at" timestamp with time zone default clock_timestamp() not null
);

alter table "private"."finance_v2_dispute_events" enable row level security;
revoke all on "private"."finance_v2_dispute_events" from public,anon,authenticated,service_role;

create table "private"."finance_v2_first_acquisitions" (
 "account_id" uuid not null,
 "order_id" uuid not null,
 "affiliate_id" uuid,
 "rate_bps" integer not null,
 "eligibility" text not null,
 "captured_minor" integer not null,
 "capture_at" timestamp with time zone not null,
 "recorded_at" timestamp with time zone default clock_timestamp() not null
);

alter table "private"."finance_v2_first_acquisitions" enable row level security;
revoke all on "private"."finance_v2_first_acquisitions" from public,anon,authenticated,service_role;

create table "private"."finance_v2_pending_disputes" (
 "event_id" text not null,
 "order_id" uuid not null,
 "dispute_id" text not null,
 "provider_order_id" text not null,
 "provider_payment_id" text not null,
 "captured_minor" integer not null,
 "disputed_minor" integer not null,
 "deducted_minor" integer not null,
 "currency" text not null,
 "event_kind" text not null,
 "provider_status" text not null,
 "provider_event_at" timestamp with time zone not null,
 "payload_sha256" text not null,
 "recorded_at" timestamp with time zone default clock_timestamp() not null
);

alter table "private"."finance_v2_pending_disputes" enable row level security;
revoke all on "private"."finance_v2_pending_disputes" from public,anon,authenticated,service_role;

create table "private"."finance_v2_provider_review_observations" (
 "order_id" uuid not null,
 "reason" text not null,
 "evidence_sha256" text not null,
 "observed_at" timestamp with time zone default clock_timestamp() not null
);

alter table "private"."finance_v2_provider_review_observations" enable row level security;
revoke all on "private"."finance_v2_provider_review_observations" from public,anon,authenticated,service_role;

create table "private"."finance_v2_refund_commission_adjustments" (
 "order_id" uuid not null,
 "revision" integer not null,
 "cost_revision" integer not null,
 "refunded_minor" bigint not null,
 "captured_minor" integer not null,
 "retained_tax_minor" integer,
 "retained_gateway_minor" integer,
 "rate_bps" integer not null,
 "original_commission_minor" bigint not null,
 "corrected_commission_minor" bigint not null,
 "evidence_reference" text not null,
 "reason" text not null,
 "reviewed_by" uuid not null,
 "recorded_at" timestamp with time zone default clock_timestamp() not null
);

alter table "private"."finance_v2_refund_commission_adjustments" enable row level security;
revoke all on "private"."finance_v2_refund_commission_adjustments" from public,anon,authenticated,service_role;

create table "private"."finance_v2_refund_completions" (
 "request_id" uuid not null,
 "order_id" uuid not null,
 "provider_refund" text not null,
 "refunded_minor" integer not null,
 "cumulative_minor" bigint not null,
 "commission_revision" integer,
 "access_revision" integer,
 "actor" uuid not null,
 "completed_at" timestamp with time zone default clock_timestamp() not null
);

alter table "private"."finance_v2_refund_completions" enable row level security;
revoke all on "private"."finance_v2_refund_completions" from public,anon,authenticated,service_role;

create table "private"."finance_v2_refund_requests" (
 "id" uuid default gen_random_uuid() not null,
 "order_id" uuid not null,
 "account_id" uuid not null,
 "request_key" uuid not null,
 "reason" text not null,
 "details" text not null,
 "policy_version" text not null,
 "capture_recorded_at" timestamp with time zone not null,
 "standard_deadline" timestamp with time zone not null,
 "requested_at" timestamp with time zone not null,
 "within_window" boolean not null,
 "captured_minor" integer not null,
 "remaining_at_request_minor" integer not null,
 "status" text default 'requested'::text not null,
 "mobile_number" text
);

alter table "private"."finance_v2_refund_requests" enable row level security;
revoke all on "private"."finance_v2_refund_requests" from public,anon,authenticated,service_role;

create table "private"."finance_v2_refund_execution_intents" (
 "request_id" uuid not null,
 "order_id" uuid not null,
 "provider_order" text not null,
 "provider_payment" text not null,
 "amount_minor" integer not null,
 "captured_minor" integer not null,
 "baseline_refunded_minor" bigint not null,
 "receipt" text not null,
 "created_at" timestamp with time zone default clock_timestamp() not null,
 "actor" uuid not null
);

alter table "private"."finance_v2_refund_execution_intents" enable row level security;
revoke all on "private"."finance_v2_refund_execution_intents" from public,anon,authenticated,service_role;

alter table "private"."commercial_test_access_publish_release" add constraint "commercial_test_access_publish_release_pkey" PRIMARY KEY (singleton);

alter table "private"."commercial_test_access_publish_release" add constraint "commercial_test_access_publish_release_singleton_check" CHECK (singleton);

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_captured_minor_check" CHECK ((captured_minor > 0));

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_check" CHECK ((((sales_tax_minor)::bigint + gateway_cost_minor) <= captured_minor));

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_evidence_reference_check" CHECK (((length(evidence_reference) >= 5) AND (length(evidence_reference) <= 180)));

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_gateway_cost_minor_check" CHECK ((gateway_cost_minor >= 0));

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_pkey" PRIMARY KEY (order_id, revision);

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_rate_bps_check" CHECK (((rate_bps >= 1) AND (rate_bps <= 5000)));

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_reason_check" CHECK (((length(reason) >= 8) AND (length(reason) <= 500)));

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_revision_check" CHECK ((revision > 0));

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_sales_tax_minor_check" CHECK ((sales_tax_minor >= 0));

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_check" CHECK ((((event_kind = ANY (ARRAY['created'::text, 'action_required'::text])) AND (provider_status = 'open'::text)) OR ((event_kind = 'under_review'::text) AND (provider_status = 'under_review'::text)) OR ((event_kind = 'won'::text) AND (provider_status = 'won'::text)) OR ((event_kind = 'lost'::text) AND (provider_status = 'lost'::text)) OR ((event_kind = 'closed'::text) AND (provider_status = 'closed'::text))));

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_currency_check" CHECK ((currency = 'INR'::text));

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_deducted_minor_check" CHECK ((deducted_minor >= 0));

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_dispute_id_check" CHECK ((dispute_id ~ '^disp_[A-Za-z0-9_-]{1,120}$'::text));

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_disputed_minor_check" CHECK ((disputed_minor > 0));

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_event_id_check" CHECK (((length(event_id) >= 1) AND (length(event_id) <= 200)));

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_payload_sha256_check" CHECK ((payload_sha256 ~ '^[a-f0-9]{64}$'::text));

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_pkey" PRIMARY KEY (event_id);

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_provider_event_at_check" CHECK (isfinite(provider_event_at));

alter table "private"."finance_v2_first_acquisitions" add constraint "finance_v2_first_acquisitions_captured_minor_check" CHECK ((captured_minor > 0));

alter table "private"."finance_v2_first_acquisitions" add constraint "finance_v2_first_acquisitions_check" CHECK ((((eligibility = 'referred'::text) AND (affiliate_id IS NOT NULL)) OR ((eligibility = ANY (ARRAY['direct'::text, 'prior_purchase'::text])) AND (affiliate_id IS NULL) AND (rate_bps = 0))));

alter table "private"."finance_v2_first_acquisitions" add constraint "finance_v2_first_acquisitions_eligibility_check" CHECK ((eligibility = ANY (ARRAY['direct'::text, 'referred'::text, 'prior_purchase'::text])));

alter table "private"."finance_v2_first_acquisitions" add constraint "finance_v2_first_acquisitions_order_id_key" UNIQUE (order_id);

alter table "private"."finance_v2_first_acquisitions" add constraint "finance_v2_first_acquisitions_pkey" PRIMARY KEY (account_id);

alter table "private"."finance_v2_first_acquisitions" add constraint "finance_v2_first_acquisitions_rate_bps_check" CHECK (((rate_bps >= 0) AND (rate_bps <= 5000)));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_captured_minor_check" CHECK ((captured_minor > 0));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_check" CHECK (((disputed_minor >= 1) AND (disputed_minor <= captured_minor)));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_check1" CHECK (((deducted_minor >= 0) AND (deducted_minor <= captured_minor)));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_check2" CHECK ((((event_kind = ANY (ARRAY['created'::text, 'action_required'::text])) AND (provider_status = 'open'::text)) OR ((event_kind = 'under_review'::text) AND (provider_status = 'under_review'::text)) OR ((event_kind = 'won'::text) AND (provider_status = 'won'::text)) OR ((event_kind = 'lost'::text) AND (provider_status = 'lost'::text)) OR ((event_kind = 'closed'::text) AND (provider_status = 'closed'::text))));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_currency_check" CHECK ((currency = 'INR'::text));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_dispute_id_check" CHECK ((dispute_id ~ '^disp_[A-Za-z0-9_-]{1,120}$'::text));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_event_id_check" CHECK (((length(event_id) >= 1) AND (length(event_id) <= 200)));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_payload_sha256_check" CHECK ((payload_sha256 ~ '^[a-f0-9]{64}$'::text));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_pkey" PRIMARY KEY (event_id);

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_provider_event_at_check" CHECK (isfinite(provider_event_at));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_provider_order_id_check" CHECK ((provider_order_id ~ '^order_[A-Za-z0-9_-]{1,120}$'::text));

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_provider_payment_id_check" CHECK ((provider_payment_id ~ '^pay_[A-Za-z0-9_-]{1,120}$'::text));

alter table "private"."finance_v2_provider_review_observations" add constraint "finance_v2_provider_review_observations_evidence_sha256_check" CHECK ((evidence_sha256 ~ '^[a-f0-9]{64}$'::text));

alter table "private"."finance_v2_provider_review_observations" add constraint "finance_v2_provider_review_observations_pkey" PRIMARY KEY (order_id, reason, evidence_sha256);

alter table "private"."finance_v2_provider_review_observations" add constraint "finance_v2_provider_review_observations_reason_check" CHECK ((reason = ANY (ARRAY['refund_reported'::text, 'refund_status_unconfirmed'::text, 'competing_attempt'::text])));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_ad_original_commission_minor_check" CHECK ((original_commission_minor >= 0));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjus_retained_gateway_minor_check" CHECK ((retained_gateway_minor >= 0));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustmen_evidence_reference_check" CHECK (((char_length(evidence_reference) >= 5) AND (char_length(evidence_reference) <= 180)));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustmen_retained_tax_minor_check" CHECK ((retained_tax_minor >= 0));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_captured_minor_check" CHECK ((captured_minor > 0));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_check" CHECK (((corrected_commission_minor >= 0) AND (corrected_commission_minor <= original_commission_minor)));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_check1" CHECK ((refunded_minor <= captured_minor));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_check2" CHECK ((((retained_tax_minor)::bigint + retained_gateway_minor) <= captured_minor));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_check3" CHECK ((corrected_commission_minor = LEAST(original_commission_minor, ((GREATEST((0)::bigint, ((((captured_minor)::bigint - refunded_minor) - retained_tax_minor) - retained_gateway_minor)) * rate_bps) / 10000))));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_cost_revision_check" CHECK ((cost_revision > 0));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_pkey" PRIMARY KEY (order_id, revision);

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_rate_bps_check" CHECK (((rate_bps >= 0) AND (rate_bps <= 5000)));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_reason_check" CHECK (((char_length(reason) >= 8) AND (char_length(reason) <= 1000)));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_refunded_minor_check" CHECK ((refunded_minor > 0));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_revision_check" CHECK ((revision > 0));

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_cost_basis" CHECK ((((retained_tax_minor IS NOT NULL) AND (retained_gateway_minor IS NOT NULL)) OR ((retained_tax_minor IS NULL) AND (retained_gateway_minor IS NULL) AND (refunded_minor = captured_minor) AND (corrected_commission_minor = 0) AND (evidence_reference = 'verified-full-refund-costs-not-assessed'::text))));

alter table "private"."finance_v2_refund_completions" add constraint "finance_v2_refund_completions_check" CHECK ((cumulative_minor >= refunded_minor));

alter table "private"."finance_v2_refund_completions" add constraint "finance_v2_refund_completions_pkey" PRIMARY KEY (request_id);

alter table "private"."finance_v2_refund_completions" add constraint "finance_v2_refund_completions_provider_refund_key" UNIQUE (provider_refund);

alter table "private"."finance_v2_refund_completions" add constraint "finance_v2_refund_completions_refunded_minor_check" CHECK ((refunded_minor > 0));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_mobile_format" CHECK (((mobile_number IS NULL) OR (mobile_number ~ '^[+]?[0-9]{10,15}$'::text)));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_account_id_request_key_key" UNIQUE (account_id, request_key);

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_captured_minor_check" CHECK ((captured_minor > 0));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_check" CHECK (((remaining_at_request_minor >= 1) AND (remaining_at_request_minor <= captured_minor)));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_check1" CHECK ((standard_deadline = (capture_recorded_at + '72:00:00'::interval)));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_check2" CHECK ((within_window = (requested_at <= standard_deadline)));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_details_check" CHECK (((char_length(details) >= 5) AND (char_length(details) <= 2000)));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_pkey" PRIMARY KEY (id);

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_policy_version_check" CHECK ((policy_version = ANY (ARRAY['refund-v1-72h'::text, 'refund-v2-72h-owner-exception'::text, 'legacy-manual-review'::text])));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_reason_check" CHECK ((reason = ANY (ARRAY['changed_mind'::text, 'accidental_purchase'::text, 'duplicate_charge'::text, 'incorrect_charge'::text, 'service_not_delivered'::text, 'technical_failure'::text, 'legal_exception'::text, 'other'::text])));

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_status_check" CHECK ((status = ANY (ARRAY['requested'::text, 'approved'::text, 'rejected'::text, 'processed'::text])));

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_amount_minor_check" CHECK ((amount_minor >= 100));

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_check" CHECK ((captured_minor >= amount_minor));

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_check1" CHECK (((baseline_refunded_minor >= 0) AND ((baseline_refunded_minor + amount_minor) <= captured_minor)));

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_pkey" PRIMARY KEY (request_id);

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_provider_order_check" CHECK ((provider_order ~ '^order_[A-Za-z0-9_-]{1,120}$'::text));

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_provider_payment_check" CHECK ((provider_payment ~ '^pay_[A-Za-z0-9_-]{1,120}$'::text));

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_receipt_check" CHECK ((receipt ~ '^fvr_[a-f0-9]{32}$'::text));

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_receipt_key" UNIQUE (receipt);

alter table "private"."finance_v2_commission_cost_reviews" add constraint "finance_v2_commission_cost_reviews_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_first_acquisitions(order_id);

alter table "private"."finance_v2_dispute_events" add constraint "finance_v2_dispute_events_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_captures(order_id);

alter table "private"."finance_v2_first_acquisitions" add constraint "finance_v2_first_acquisitions_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_captures(order_id);

alter table "private"."finance_v2_pending_disputes" add constraint "finance_v2_pending_disputes_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_orders(id);

alter table "private"."finance_v2_provider_review_observations" add constraint "finance_v2_provider_review_observations_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_captures(order_id);

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjust_order_id_cost_revision_fkey" FOREIGN KEY (order_id, cost_revision) REFERENCES private.finance_v2_commission_cost_reviews(order_id, revision);

alter table "private"."finance_v2_refund_commission_adjustments" add constraint "finance_v2_refund_commission_adjustments_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_orders(id);

alter table "private"."finance_v2_refund_completions" add constraint "finance_v2_refund_completions_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_orders(id);

alter table "private"."finance_v2_refund_completions" add constraint "finance_v2_refund_completions_request_id_fkey" FOREIGN KEY (request_id) REFERENCES private.finance_v2_refund_execution_intents(request_id);

alter table "private"."finance_v2_refund_requests" add constraint "finance_v2_refund_requests_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_orders(id);

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_orders(id);

alter table "private"."finance_v2_refund_execution_intents" add constraint "finance_v2_refund_execution_intents_request_id_fkey" FOREIGN KEY (request_id) REFERENCES private.finance_v2_refund_requests(id);

CREATE INDEX finance_v2_dispute_order ON private.finance_v2_dispute_events USING btree (order_id);

CREATE INDEX finance_v2_dispute_identity ON private.finance_v2_dispute_events USING btree (dispute_id);

CREATE INDEX finance_v2_pending_disputes_order ON private.finance_v2_pending_disputes USING btree (order_id);

CREATE INDEX finance_v2_pending_disputes_identity ON private.finance_v2_pending_disputes USING btree (dispute_id);

CREATE UNIQUE INDEX finance_v2_one_open_refund_request ON private.finance_v2_refund_requests USING btree (order_id) WHERE (status = ANY (ARRAY['requested'::text, 'approved'::text]));

alter table private.commercial_test_access_passes add constraint "commercial_test_access_passes_allowed_package_check" CHECK ((allowed_package = ANY (ARRAY['tpl_biostudio_v1'::text, 'tpl_skillbridge_education_v1'::text])));

alter table private.commercial_test_access_passes add constraint "commercial_test_access_passes_check" CHECK (((claim_by IS NULL) OR (claim_by > created_at)));

alter table private.commercial_test_access_passes add constraint "commercial_test_access_passes_duration_hours_check" CHECK (((duration_hours >= 1) AND (duration_hours <= 8760)));

alter table private.commercial_test_access_passes add constraint "commercial_test_access_passes_reason_check" CHECK (((length(btrim(reason)) >= 8) AND (length(btrim(reason)) <= 500)));

alter table private.commercial_test_access_passes add constraint "commercial_test_access_passes_recipient_email_check" CHECK (((recipient_email = lower(btrim(recipient_email))) AND ((length(recipient_email) >= 3) AND (length(recipient_email) <= 254)) AND (POSITION(('@'::text) IN (recipient_email)) > 1)));

alter table private.commercial_test_access_bindings enable row level security;
alter table private.commercial_test_access_passes enable row level security;
alter table private.commercial_test_access_claims enable row level security;
alter table private.commercial_test_access_periods enable row level security;
alter table private.commercial_test_access_revocations enable row level security;
alter table private.site_account_trial_claims enable row level security;
revoke all on private.commercial_test_access_bindings,private.commercial_test_access_passes,private.commercial_test_access_claims,private.commercial_test_access_periods,private.commercial_test_access_revocations,private.site_account_trial_claims from public,anon,authenticated,service_role;
-- All earlier negative read cases already ran. Normalize only the old synthetic
-- learning seed inside this new savepoint before adding exact billing constraints.
-- No real customer row or original assertion is touched.
update public.site_billing_accounts set billing_status='legacy_review',pricing_version='dimw-monthly-300-v1',billing_plan_id=null,amount_minor=30000,first_published_at=null,trial_ends_at=null
 where project_id='20000000-0000-4000-8000-000000000001';
alter table public.site_billing_accounts alter column owner_user_id set not null,alter column billing_status set not null,alter column pricing_version set default 'dimw-monthly-300-v1'::text,alter column pricing_version set not null;

alter table public.site_billing_accounts add constraint "site_billing_accounts_amount_minor_check" CHECK ((((pricing_version <> 'bmw-finance-v2-test'::text) AND (((pricing_version <> 'bmw-commercial-test-v1'::text) AND (amount_minor = ANY (ARRAY[30000, 70000, 120000]))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id = ANY (ARRAY['commercial_test_90d'::text, 'commercial_test_365d'::text])) AND ((amount_minor >= 5000) AND (amount_minor <= 10000000))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id = 'commercial_test_flex'::text) AND ((amount_minor >= 1000) AND (amount_minor <= 300000))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id = 'commercial_test_monthly'::text) AND ((amount_minor >= 1000) AND (amount_minor <= 10000000))))) OR ((pricing_version = 'bmw-finance-v2-test'::text) AND ((amount_minor >= 1000) AND (amount_minor <= 10000000)))));

alter table public.site_billing_accounts add constraint "site_billing_accounts_billing_status_check" CHECK ((billing_status = ANY (ARRAY['trialing'::text, 'authorization_required'::text, 'authorized'::text, 'active'::text, 'grace'::text, 'paused'::text, 'cancelled'::text, 'completed'::text, 'legacy_review'::text])));

alter table public.site_billing_accounts add constraint "site_billing_accounts_currency_check" CHECK ((currency = 'INR'::text));

alter table public.site_billing_accounts add constraint "site_billing_accounts_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.site_billing_accounts add constraint "site_billing_accounts_plan_id_check" CHECK ((((pricing_version <> 'bmw-finance-v2-test'::text) AND (((pricing_version <> 'bmw-commercial-test-v1'::text) AND ((billing_plan_id IS NULL) OR (billing_plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text])))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id IS NOT NULL) AND (billing_plan_id = ANY (ARRAY['commercial_test_90d'::text, 'commercial_test_365d'::text, 'commercial_test_flex'::text]))) OR ((pricing_version = 'bmw-commercial-test-v1'::text) AND (billing_plan_id = 'commercial_test_monthly'::text)))) OR ((pricing_version = 'bmw-finance-v2-test'::text) AND (billing_plan_id IS NOT NULL) AND (billing_plan_id ~ '^fv2_[0-9a-f]{32}$'::text))));

alter table public.site_billing_accounts add constraint "site_billing_accounts_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE CASCADE;

alter table public.site_billing_accounts add constraint "site_billing_accounts_razorpay_subscription_id_key" UNIQUE (razorpay_subscription_id);

alter table public.site_billing_accounts add constraint "site_billing_accounts_tax_treatment_check" CHECK ((tax_treatment = ANY (ARRAY['unconfirmed'::text, 'inclusive'::text, 'exclusive'::text])));

alter table public.site_billing_accounts add constraint "site_billing_trial_window_check" CHECK ((((billing_status = 'legacy_review'::text) AND (first_published_at IS NULL) AND (trial_ends_at IS NULL)) OR ((billing_status = 'active'::text) AND (billing_period_end IS NOT NULL) AND (((first_published_at IS NULL) AND (trial_ends_at IS NULL)) OR ((first_published_at IS NOT NULL) AND (trial_ends_at = (first_published_at + '24:00:00'::interval))))) OR ((billing_status = 'trialing'::text) AND (first_published_at IS NOT NULL) AND (trial_ends_at = (first_published_at + '24:00:00'::interval))) OR ((billing_status <> ALL (ARRAY['legacy_review'::text, 'active'::text, 'trialing'::text])) AND (((first_published_at IS NULL) AND (trial_ends_at IS NULL)) OR ((first_published_at IS NOT NULL) AND (trial_ends_at = (first_published_at + '24:00:00'::interval)))))));

alter table public.site_billing_accounts enable row level security;
revoke all on public.site_billing_accounts from public,anon,authenticated,service_role;
grant select on public.site_billing_accounts to authenticated;

create policy "site owners read their billing account" on public.site_billing_accounts as PERMISSIVE for SELECT to authenticated using((( SELECT auth.uid() AS uid) = owner_user_id));

CREATE OR REPLACE FUNCTION private.hold_site_publication_without_acceptance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_enabled boolean;v_match boolean:=false;
begin
 if new.is_published is distinct from true then return new;end if;
 if tg_op='UPDATE' then
  if old.is_published is true and old.version_id is not distinct from new.version_id then return new;end if;
 end if;
 select enabled into v_enabled from private.site_legal_acceptance_settings where singleton for share;
 if found and v_enabled is false then return new;end if;
 -- Exact document and package identity must match the currently accepted draft.
 -- For the existing payment finalizer the draft is already locked. Owner/project
 -- mutexes precede publication writes in the supported publication paths.
 select exists(select 1 from public.site_versions v join public.site_drafts d
 on d.project_id=v.project_id and d.owner_user_id=v.owner_user_id
 where v.id=new.version_id and v.project_id=new.project_id and v.owner_user_id=new.owner_user_id
 and (v.package_id,v.package_version,v.schema_version,v.document)=(d.package_id,d.package_version,d.schema_version,d.document)
 and private.site_legal_action_allowed(d.owner_user_id,d.project_id,d.id,d.revision)) into v_match;
 if not coalesce(v_match,false) then
  insert into private.site_legal_publication_holds(version_id,project_id,reason)
  values(new.version_id,new.project_id,'acceptance_not_confirmed') on conflict(version_id) do nothing;
 end if;
 return new;
end $function$;

revoke all on function private.hold_site_publication_without_acceptance() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.commercial_test_activate_access_pass(p_pass uuid, p_version uuid)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); c private.commercial_test_access_claims%rowtype; p private.commercial_test_access_passes%rowtype; t timestamptz; prior timestamptz;
begin
 if actor is null or not coalesce(private.is_active_account_for_write(),false) then raise exception 'access_account_unavailable' using errcode='42501'; end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'access_requires_read_committed' using errcode='40001'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into strict c from private.commercial_test_access_claims where pass_id=p_pass and account_id=actor;
 select * into strict p from private.commercial_test_access_passes where id=c.pass_id;
 perform pg_advisory_xact_lock(hashtextextended('commercial-access-email:'||p.recipient_email,0));
 if exists(select 1 from private.commercial_test_access_revocations where pass_id=p_pass) then raise exception 'access_pass_revoked'; end if;
 if not exists(select 1 from public.site_projects s join public.site_publications x on x.project_id=s.id and x.owner_user_id=actor and x.is_published
 join public.site_versions v on v.id=x.version_id and v.project_id=s.id and v.owner_user_id=actor
 where s.id=c.project_id and s.owner_user_id=actor and v.id=p_version and v.package_id=c.package_id
 and private.site_legal_version_access_allowed(s.id,v.id) and private.site_legal_public_access_allowed(s.id))
 then raise exception 'access_publication_not_verified'; end if;
 select expires_at into prior from private.commercial_test_access_periods where pass_id=p_pass and kind='activation';
 if found then return prior; end if;
 t:=clock_timestamp();
 insert into private.commercial_test_access_periods(pass_id,request_id,kind,starts_at,expires_at,duration_hours,recorded_by,recorded_at,reason)
 values(p_pass,p_pass,'activation',t,t+make_interval(hours=>p.duration_hours),p.duration_hours,actor,t,'First successful publication');
 return t+make_interval(hours=>p.duration_hours);
end $function$;

revoke all on function private.commercial_test_activate_access_pass(p_pass uuid, p_version uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.site_preview_publishing_release_ready()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce((select settings.private_asset_delivery_enabled
   and settings.preview_publishing_enabled
   and bucket.public is false
   and bucket.file_size_limit=3145728
   and bucket.allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
   from private.site_billing_enforcement_settings settings
   join storage.buckets bucket on bucket.id='site-studio-assets-private'
   where settings.singleton=true),false);
$function$;

revoke all on function private.site_preview_publishing_release_ready() from public,anon,authenticated,service_role;

create view private.finance_v2_refund_totals with (security_invoker=true) as
 SELECT c.order_id,
    c.amount_minor AS captured_minor,
    COALESCE(sum(r.amount_minor), 0::bigint) AS refunded_minor,
    c.amount_minor - COALESCE(sum(r.amount_minor), 0::bigint) AS remaining_minor,
    count(r.refund_id) AS refund_count,
        CASE
            WHEN count(r.refund_id) = 0 THEN 'no_recorded_refund'::text
            WHEN sum(r.amount_minor) = c.amount_minor THEN 'fully_refunded_review'::text
            ELSE 'partially_refunded_review'::text
        END AS review_status
   FROM private.finance_v2_captures c
     LEFT JOIN private.finance_v2_refunds r ON r.order_id = c.order_id
  GROUP BY c.order_id, c.amount_minor;

revoke all on private.finance_v2_refund_totals from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.finance_v2_refund_request_hold(p_order uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.finance_v2_refund_requests where order_id=p_order and status in ('requested','approved'))
$function$;

revoke all on function private.finance_v2_refund_request_hold(p_order uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.commercial_test_require_access_release()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not coalesce(private.site_preview_publishing_release_ready(),false) or not coalesce(private.site_studio_schema_installation_ready(),false) then raise exception 'access_publication_not_released' using errcode='55000';end if;
 perform 1 from private.commercial_test_access_publish_release where singleton and enabled for share;
 if not found then raise exception 'access_publication_not_released' using errcode='55000';end if;
end $function$;

revoke all on function private.commercial_test_require_access_release() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.claim_site_account_trial(p_project_id uuid)
 RETURNS TABLE(claimed_project_id uuid, claimed_at timestamp with time zone, trial_ends_at timestamp with time zone, created_now boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_project_owner uuid;
  v_inserted integer := 0;
  v_claim private.site_account_trial_claims%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  -- Preserve the existing publishing release gate while moving the owner
  -- barrier ahead of every claim lookup/return path.
  if not coalesce((select private.site_preview_publishing_release_ready()), false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode = '42501';
  end if;

  -- This helper takes the per-owner advisory transaction lock before checking
  -- deletion/suspension state. Keep it before BOTH existing and new claim paths.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  select p.owner_user_id into v_project_owner
    from public.site_projects p
   where p.id = p_project_id;
  if not found or v_project_owner is distinct from v_owner then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  select c.* into v_claim
    from private.site_account_trial_claims c
   where c.owner_user_id = v_owner
   for update;
  if found then
    if v_claim.claimed_project_id is distinct from p_project_id then
      raise exception 'account_trial_already_claimed_for_another_site'
        using errcode = '55000';
    end if;
    return query select v_claim.claimed_project_id, v_claim.claimed_at,
                        v_claim.trial_ends_at, false;
    return;
  end if;

  if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=v_owner) then
    raise exception 'account_trial_unavailable_after_access_pass' using errcode='55000';
  end if;
  if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid'))
  or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=v_owner and o.status in ('reserved','provider_unknown','created','paid'))
  or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=v_owner and o.status in ('pending','requesting','provider_unknown','created','paid')) then raise exception 'account_trial_reconciliation_required' using errcode='55000'; end if;
  -- Any existing billing row OR any other published project means this
  -- account has history that requires explicit reconciliation.
  if exists (
    select 1 from public.site_billing_accounts b
     where b.owner_user_id = v_owner
  ) or exists (
    select 1
      from public.site_projects project
      join public.site_publications publication
        on publication.project_id = project.id
     where project.owner_user_id = v_owner
       and project.id <> p_project_id
  ) then
    raise exception 'account_trial_reconciliation_required' using errcode = '55000';
  end if;

  insert into private.site_account_trial_claims (
    owner_user_id, claimed_project_id, claimed_at, trial_ends_at
  )
  values (v_owner, p_project_id, now(), now() + interval '24 hours')
  on conflict (owner_user_id) do nothing;
  get diagnostics v_inserted = row_count;

  select c.* into v_claim
    from private.site_account_trial_claims c
   where c.owner_user_id = v_owner
   for update;
  if not found then
    raise exception 'account_trial_claim_unavailable' using errcode = '55000';
  end if;
  if v_claim.claimed_project_id is distinct from p_project_id then
    raise exception 'account_trial_already_claimed_for_another_site'
      using errcode = '55000';
  end if;

  return query select v_claim.claimed_project_id, v_claim.claimed_at,
                      v_claim.trial_ends_at, (v_inserted = 1);
end;
$function$;

revoke all on function private.claim_site_account_trial(p_project_id uuid) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.finance_v2_refund_review_reconciled(p_order uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(
 select 1 from private.finance_v2_orders o
 join private.finance_v2_captures c on c.order_id=o.id and c.amount_minor=o.amount_minor and c.currency='INR'
 join private.finance_v2_settlements s on s.order_id=o.id and s.account_id=o.account_id and s.project_id=o.project_id and s.package_id=o.package_id
 cross join lateral(select count(*) n,coalesce(sum(f.amount_minor),0) total from private.finance_v2_refunds f where f.order_id=o.id) f
 join lateral(select x.* from private.finance_v2_refund_completions x where x.order_id=o.id order by x.cumulative_minor desc limit 1) done on true
 join lateral(select x.* from private.finance_v2_refund_access_adjustments x where x.order_id=o.id order by x.revision desc limit 1) ar on true
 where o.id=p_order and o.payment_mode='test' and o.status='fulfilled' and o.currency='INR'
 and f.n>0 and f.total between 1 and c.amount_minor and done.cumulative_minor=f.total
 and ar.revision=done.access_revision and ar.refunded_minor=f.total
 and ar.original_start=s.starts_at and ar.original_end=s.expires_at
 and ar.retained_end between s.starts_at and s.expires_at
 and (f.total<c.amount_minor or ar.retained_end=s.starts_at)
 and not private.finance_v2_refund_request_hold(o.id)
 and not exists(select 1 from private.finance_v2_refunds vf where vf.order_id=o.id and not exists(
  select 1 from private.finance_v2_refund_completions x
  join private.finance_v2_refund_requests r on r.id=x.request_id and r.order_id=o.id and r.account_id=o.account_id and r.status='processed'
  where x.order_id=o.id and x.provider_refund=vf.refund_id and x.refunded_minor=vf.amount_minor
 ))
 and (not exists(select 1 from private.finance_v2_first_acquisitions a where a.order_id=o.id and a.eligibility='referred')
 or exists(select 1 from private.finance_v2_refund_commission_adjustments x
   where x.order_id=o.id and x.revision=done.commission_revision and x.refunded_minor=f.total
   and x.revision=(select max(y.revision) from private.finance_v2_refund_commission_adjustments y where y.order_id=o.id)
   and x.cost_revision=(select max(y.revision) from private.finance_v2_commission_cost_reviews y where y.order_id=o.id)))
 )
$function$;

revoke all on function private.finance_v2_refund_review_reconciled(p_order uuid) from public,anon,authenticated,service_role;

create view private.finance_v2_payment_review with (security_invoker=true) as
 SELECT order_id,
    captured_minor,
    refunded_minor,
    remaining_minor,
    refund_count,
    review_status,
    (EXISTS ( SELECT 1
           FROM private.finance_v2_dispute_events d
          WHERE d.order_id = r.order_id)) AS has_dispute_history,
    refund_count > 0 AND NOT private.finance_v2_refund_review_reconciled(order_id) OR (EXISTS ( SELECT 1
           FROM private.finance_v2_dispute_events d
          WHERE d.order_id = r.order_id)) AS review_required
   FROM private.finance_v2_refund_totals r;

revoke all on private.finance_v2_payment_review from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.finance_v2_verified_paid_republish(p_owner uuid, p_project uuid, p_package text, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.site_billing_accounts b
 join public.site_projects p on p.id=b.project_id and p.owner_user_id=b.owner_user_id
 join public.site_publications pub on pub.project_id=b.project_id and pub.owner_user_id=b.owner_user_id
 join public.site_versions v on v.id=pub.version_id and v.project_id=b.project_id and v.owner_user_id=b.owner_user_id
 where b.project_id=p_project and b.owner_user_id=p_owner and v.package_id=p_package
 and p.status in ('draft','published') and b.pricing_version='bmw-finance-v2-test' and b.billing_status='active'
 and b.cancelled_at is null and b.billing_period_end>p_at
 and private.finance_v2_has_verified_capture(p_project,p_owner,p_at)
 and private.finance_v2_refund_publication_gate(p_owner,p_project,p_package,p_at)
 and not private.commercial_test_full_refund_read_hold(p_owner,p_project,p_at)
 -- Only the new binding exception is restricted by Finance V2 review evidence.
 -- A different website's review must not remove this website's proven access.
 and not exists(select 1 from private.finance_v2_orders o
   where o.account_id=p_owner and o.project_id=p_project
   and (exists(select 1 from private.finance_v2_payment_review r where r.order_id=o.id and r.review_required)
     or exists(select 1 from private.finance_v2_provider_review_observations r where r.order_id=o.id)
     or exists(select 1 from private.finance_v2_pending_disputes r where r.order_id=o.id)))
 and private.site_legal_public_access_allowed(p_project))
$function$;

revoke all on function private.finance_v2_verified_paid_republish(p_owner uuid, p_project uuid, p_package text, p_at timestamp with time zone) from public,anon,authenticated,service_role;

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
      if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=new.owner_user_id and (b.project_id,b.package_id) is distinct from (new.project_id,v_package)) and not private.finance_v2_verified_paid_republish(new.owner_user_id,new.project_id,v_package,clock_timestamp()) then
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

revoke all on function private.create_site_billing_trial_on_first_publication() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.commercial_test_guard_new_trial()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 -- Existing trial claim retries use the installed lookup path, not a new INSERT.
 perform private.commercial_test_assert_new_intent(new.owner_user_id,new.claimed_project_id,null);
 return new;
end $function$;

revoke all on function private.commercial_test_guard_new_trial() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.guard_test_trial_claim_retention()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if (new.owner_user_id,new.claimed_at,new.trial_ends_at,new.created_at) is distinct from (old.owner_user_id,old.claimed_at,old.trial_ends_at,old.created_at)
 or (new.claimed_project_id is not null and new.claimed_project_id is distinct from old.claimed_project_id)
 then raise exception 'trial_claim_immutable' using errcode='23514';end if;
 return new;
end;$function$;

revoke all on function private.guard_test_trial_claim_retention() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.commercial_test_guard_billing()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.pricing_version='bmw-commercial-test-v1' and not coalesce(private.commercial_test_billing_matches_settlement(new),false) then
   raise exception 'commercial_billing_settlement_mismatch' using errcode='23514';
 end if;
 return new;
end $function$;

revoke all on function private.commercial_test_guard_billing() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.finance_v2_guard_billing()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if tg_op='UPDATE' and old.pricing_version='bmw-finance-v2-test' and new.pricing_version is distinct from old.pricing_version then raise exception 'finance_v2_billing_version_immutable' using errcode='23514';end if;
 if new.pricing_version='bmw-finance-v2-test' and not private.finance_v2_billing_matches(new) then raise exception 'finance_v2_billing_evidence_mismatch' using errcode='23514';end if;
 return new;
end $function$;

revoke all on function private.finance_v2_guard_billing() from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.prevent_site_billing_trial_reset()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if old.first_published_at is distinct from new.first_published_at
     or old.trial_ends_at is distinct from new.trial_ends_at then
    raise exception 'site_billing_trial_timestamps_immutable'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;

revoke all on function private.prevent_site_billing_trial_reset() from public,anon,authenticated,service_role;

CREATE TRIGGER aaa_finance_v2_legacy_access_binding_guard BEFORE INSERT ON private.commercial_test_access_bindings FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_legacy_initiation('access');

CREATE TRIGGER access_binding_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_access_bindings FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();

CREATE TRIGGER access_pass_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_access_passes FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();

CREATE TRIGGER aaa_finance_v2_legacy_access_claim_guard BEFORE INSERT ON private.commercial_test_access_claims FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_legacy_initiation('access');

CREATE TRIGGER access_claim_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_access_claims FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();

CREATE TRIGGER access_period_immutable BEFORE DELETE OR UPDATE ON private.commercial_test_access_periods FOR EACH ROW EXECUTE FUNCTION private.commercial_test_immutable_evidence();

CREATE TRIGGER aaa_finance_v2_legacy_trial_guard BEFORE INSERT ON private.site_account_trial_claims FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_legacy_initiation('trial');

CREATE TRIGGER commercial_test_guard_new_trial BEFORE INSERT ON private.site_account_trial_claims FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_new_trial();

CREATE TRIGGER site_trial_claim_retention_guard BEFORE UPDATE ON private.site_account_trial_claims FOR EACH ROW EXECUTE FUNCTION private.guard_test_trial_claim_retention();

CREATE TRIGGER commercial_test_guard_billing BEFORE INSERT OR UPDATE ON public.site_billing_accounts FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_billing();

CREATE TRIGGER finance_v2_guard_billing BEFORE INSERT OR UPDATE ON public.site_billing_accounts FOR EACH ROW EXECUTE FUNCTION private.finance_v2_guard_billing();

CREATE TRIGGER site_billing_trial_timestamps_immutable BEFORE UPDATE ON public.site_billing_accounts FOR EACH ROW EXECUTE FUNCTION private.prevent_site_billing_trial_reset();

CREATE TRIGGER site_billing_trial_on_first_publication AFTER INSERT OR UPDATE OF is_published, project_id, owner_user_id, version_id ON public.site_publications FOR EACH ROW EXECUTE FUNCTION private.create_site_billing_trial_on_first_publication();

CREATE TRIGGER site_legal_hold_unaccepted_publication AFTER INSERT OR UPDATE OF is_published, version_id ON public.site_publications FOR EACH ROW EXECUTE FUNCTION private.hold_site_publication_without_acceptance();

-- Private review dependencies are never written by these publication tests.
-- Their exact relation/constraint/index shapes and read helper bodies are present.
-- Other refund/commission write-path triggers are covered separately by the existing
-- financial suites; this scoped replay does not certify all of those triggers.
do $publication_acl$
declare r text; role_name text; obj oid; f text;
begin
 foreach r in array array['private.commercial_test_access_publish_release','private.finance_v2_commission_cost_reviews','private.finance_v2_dispute_events','private.finance_v2_first_acquisitions','private.finance_v2_pending_disputes','private.finance_v2_provider_review_observations','private.finance_v2_refund_commission_adjustments','private.finance_v2_refund_completions','private.finance_v2_refund_requests','private.finance_v2_refund_execution_intents','private.commercial_test_access_bindings','private.commercial_test_access_passes','private.commercial_test_access_claims','private.commercial_test_access_periods','private.commercial_test_access_revocations','private.site_account_trial_claims'] loop
  obj:=r::regclass;
  if not exists(select 1 from pg_class c where c.oid=obj and pg_get_userbyid(c.relowner)='postgres' and c.relacl::text='{postgres=arwdDxtm/postgres}' and c.relrowsecurity and not c.relforcerowsecurity)
  or exists(select 1 from pg_policy where polrelid=obj) then raise exception 'Publication parent authorization mismatch: %',r;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,obj,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') or has_any_column_privilege(role_name,obj,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'Publication parent privilege: % %',r,role_name;end if;
  end loop;
 end loop;
 foreach f in array array['create_site_billing_trial_on_first_publication','hold_site_publication_without_acceptance','finance_v2_verified_paid_republish','commercial_test_require_access_release','commercial_test_activate_access_pass','claim_site_account_trial','site_preview_publishing_release_ready','finance_v2_refund_review_reconciled','finance_v2_refund_request_hold','commercial_test_guard_new_trial','guard_test_trial_claim_retention','commercial_test_guard_billing','finance_v2_guard_billing','prevent_site_billing_trial_reset'] loop
  select p.oid into strict obj from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname=f;
  if not exists(select 1 from pg_proc p where p.oid=obj and pg_get_userbyid(p.proowner)='postgres' and p.proacl::text='{postgres=X/postgres}') then raise exception 'Publication function ACL mismatch: %',f;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,obj,'EXECUTE') then raise exception 'Publication function execute leaked: % %',f,role_name;end if;
  end loop;
 end loop;
end $publication_acl$;
insert into private.finance_v2_checkout_release(singleton) values(true) on conflict(singleton) do nothing;
insert into private.commercial_test_access_publish_release(singleton,enabled) values(true,false);
update private.site_billing_enforcement_settings set private_asset_delivery_enabled=true,preview_publishing_enabled=true,public_enforcement_enabled=true where singleton;
do $publication_cases$
declare
 a uuid:='a1000000-0000-4000-8000-000000000001';b uuid:='a1000000-0000-4000-8000-000000000002';c uuid:='a1000000-0000-4000-8000-000000000003';e uuid:='a1000000-0000-4000-8000-000000000004';
 p uuid:='a2000000-0000-4000-8000-000000000001';p2 uuid:='a2000000-0000-4000-8000-000000000002';pb uuid:='a2000000-0000-4000-8000-000000000003';pc uuid:='a2000000-0000-4000-8000-000000000004';pc2 uuid:='a2000000-0000-4000-8000-000000000005';pe uuid:='a2000000-0000-4000-8000-000000000006';
 v uuid:='a3000000-0000-4000-8000-000000000001';v2 uuid:='a3000000-0000-4000-8000-000000000002';vb uuid:='a3000000-0000-4000-8000-000000000003';vc uuid:='a3000000-0000-4000-8000-000000000004';vc2 uuid:='a3000000-0000-4000-8000-000000000005';ve uuid:='a3000000-0000-4000-8000-000000000006';
 d uuid:='a4000000-0000-4000-8000-000000000001';dc uuid:='a4000000-0000-4000-8000-000000000003';pass uuid:='a5000000-0000-4000-8000-000000000003';
 pkg text:='tpl_skillbridge_education_v1';doc jsonb:='{"metadata":{"templatePackageId":"tpl_skillbridge_education_v1"},"sections":[]}'::jsonb;
 first_at timestamptz;end_at timestamptz;pass_end timestamptz;
begin
 insert into auth.users(id) values(a),(b),(c),(e);
 insert into public.site_projects(id,owner_user_id,slug,status,name) values
 (p,a,'publication-proof-a','published','Trial proof A'),(p2,a,'publication-proof-a2','published','Trial proof A2'),
 (pb,b,'publication-proof-b','published','Legal hold proof'),(pc,c,'publication-proof-c','published','Access pass proof'),
 (pc2,c,'publication-proof-c2','published','Foreign binding proof'),(pe,e,'publication-proof-e','published','Expired claim proof');
 insert into public.site_versions(id,project_id,owner_user_id,package_id,document,version_number,package_version,schema_version) values
 (v,p,a,pkg,doc,1,'1.0.0',1),(v2,p2,a,pkg,doc,1,'1.0.0',1),(vb,pb,b,pkg,doc,1,'1.0.0',1),
 (vc,pc,c,pkg,doc,1,'1.0.0',1),(vc2,pc2,c,pkg,doc,1,'1.0.0',1),(ve,pe,e,pkg,doc,1,'1.0.0',1);
 insert into public.site_drafts(id,project_id,owner_user_id,revision,package_id,package_version,schema_version,document)
 values(d,p,a,1,pkg,'1.0.0',1,doc),(dc,pc,c,1,pkg,'1.0.0',1,doc);
 insert into private.site_legal_acceptances(owner_user_id,project_id,draft_id,revision,policy_version,policy_sha256)
 select a,p,d,1,s.current_version,t.content_sha256 from private.site_legal_acceptance_settings s join private.site_legal_policy_bundles t on t.version=s.current_version where s.singleton
 union all
 select c,pc,dc,1,s.current_version,t.content_sha256 from private.site_legal_acceptance_settings s join private.site_legal_policy_bundles t on t.version=s.current_version where s.singleton;
 if not private.site_legal_action_allowed(a,p,d,1) or not private.site_legal_action_allowed(c,pc,dc,1) then raise exception 'Exact acceptance seed absent';end if;
 perform set_config('fixture.actor',a::text,true);
 -- Actual Storage release helper fails closed on the synthetic public bucket.
 update storage.buckets set public=true where id='site-studio-assets-private';
 if private.site_preview_publishing_release_ready() then raise exception 'Public bucket admitted';end if;
 begin
  insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(p,a,v,true);
  raise exception 'Disabled release accepted first publication';
 exception when insufficient_privilege then if sqlerrm<>'site_publishing_entitlements_not_released' then raise;end if;end;
 if exists(select 1 from public.site_publications where project_id=p) or exists(select 1 from private.site_account_trial_claims where owner_user_id=a) then raise exception 'Denied release left publication or claim';end if;
 update storage.buckets set public=false where id='site-studio-assets-private';
 if not private.site_preview_publishing_release_ready() then raise exception 'Valid synthetic bucket rejected';end if;
 -- The real trigger must deny a foreign owner before any entitlement write.
 begin
  insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(pb,b,vb,true);
  raise exception 'Cross-account publication accepted';
 exception when insufficient_privilege then if sqlerrm<>'site_operation_not_authorized' then raise;end if;end;
 insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(p,a,v,true);
 select first_published_at,trial_ends_at into strict first_at,end_at from public.site_billing_accounts where project_id=p and owner_user_id=a and billing_status='trialing';
 if end_at is distinct from first_at+interval '24 hours' or not private.test_billing_has_trial_proof(p,a,statement_timestamp()) or not public.site_project_has_public_entitlement(p) or exists(select 1 from private.site_legal_publication_holds where version_id=v) then raise exception 'Actual first publication did not create exact accepted trial';end if;
 update public.site_publications set is_published=false where project_id=p;
 update public.site_publications set is_published=true where project_id=p;
 if not exists(select 1 from public.site_billing_accounts where project_id=p and first_published_at=first_at and trial_ends_at=end_at) or (select count(*) from private.site_account_trial_claims where owner_user_id=a)<>1 then raise exception 'Republish renewed or duplicated trial';end if;
 begin
  insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(p2,a,v2,true);
  raise exception 'Second trial accepted';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'account_trial_already_claimed_for_another_site' then raise;end if;end;
 begin update public.site_publications set project_id=p2,version_id=v2 where project_id=p;raise exception 'Publication rebound';
 exception when check_violation then if sqlerrm<>'site_publication_identity_immutable' then raise;end if;end;
 begin update public.site_publications set version_id=vb where project_id=p;raise exception 'Foreign version accepted';
 exception when insufficient_privilege then if sqlerrm<>'site_operation_not_authorized' then raise;end if;end;
 begin update public.site_billing_accounts set trial_ends_at=end_at+interval '1 day' where project_id=p;raise exception 'Billing trial reset accepted';
 exception when check_violation then if sqlerrm<>'site_billing_trial_timestamps_immutable' then raise;end if;end;
 begin update private.site_account_trial_claims set claimed_project_id=p2 where owner_user_id=a;raise exception 'Claim rebound';
 exception when check_violation then if sqlerrm<>'trial_claim_immutable' then raise;end if;end;
 -- Legal hold is independently enforced by the actual second publication trigger.
 perform set_config('fixture.actor',b::text,true);
 insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(pb,b,vb,true);
 if not private.test_billing_has_trial_proof(pb,b,statement_timestamp()) or not exists(select 1 from private.site_legal_publication_holds where version_id=vb and project_id=pb and reason='acceptance_not_confirmed') or public.site_project_has_public_entitlement(pb) then raise exception 'Unaccepted publication not held';end if;
 update public.site_publications set is_published=false where project_id=pb;
 update public.site_publications set is_published=true where project_id=pb;
 if (select count(*) from private.site_legal_publication_holds where version_id=vb)<>1 then raise exception 'Legal hold duplicated';end if;
 -- An old unconsumed but expired claim cannot create a fresh publication.
 perform set_config('fixture.actor',e::text,true);
 insert into private.site_account_trial_claims(owner_user_id,claimed_project_id,claimed_at,trial_ends_at) values(e,pe,now()-interval '25 hours',now()-interval '1 hour');
 begin insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(pe,e,ve,true);raise exception 'Expired claim published';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'publishing_entitlement_expired' then raise;end if;end;
 if exists(select 1 from public.site_publications where project_id=pe) or exists(select 1 from public.site_billing_accounts where project_id=pe) then raise exception 'Expired claim left public/billing write';end if;
 -- Exact pass binding, release and legal activation; never a second trial.
 perform set_config('fixture.actor',c::text,true);
 insert into private.commercial_test_access_passes(id,recipient_email,allowed_package,duration_hours,reason,created_by,created_at) values(pass,'publication-pass@example.test',pkg,2,'Synthetic publication pass','10000000-0000-4000-8000-000000000001',now());
 insert into private.commercial_test_access_bindings(account_id,project_id,package_id,bound_at) values(c,pc,pkg,now());
 insert into private.commercial_test_access_claims(pass_id,account_id,project_id,package_id,claimed_at) values(pass,c,pc,pkg,now());
 begin insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(pc,c,vc,true);raise exception 'Disabled pass release accepted';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'account_trial_unavailable_after_access_pass' then raise;end if;end;
 if exists(select 1 from private.commercial_test_access_periods where pass_id=pass) or exists(select 1 from private.site_account_trial_claims where owner_user_id=c) then raise exception 'Disabled pass created entitlement';end if;
 update private.commercial_test_access_publish_release set enabled=true where singleton;
 if not private.site_studio_schema_installation_ready() then raise exception 'Synthetic schema readiness missing';end if;
 insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(pc,c,vc,true);
 select expires_at into strict pass_end from private.commercial_test_access_periods where pass_id=pass and kind='activation' and duration_hours=2;
 -- Active pass is evaluated at statement_timestamp() by public entitlement;
 -- activation uses clock_timestamp(), so check directly at a fresh clock time here.
 if not private.commercial_test_has_access_pass(c,pc,pkg,clock_timestamp()) or exists(select 1 from public.site_billing_accounts where project_id=pc) or exists(select 1 from private.site_account_trial_claims where owner_user_id=c) then raise exception 'Actual pass activation created wrong entitlement';end if;
 update public.site_publications set is_published=false where project_id=pc;
 update public.site_publications set is_published=true where project_id=pc;
 if (select count(*) from private.commercial_test_access_periods where pass_id=pass)<>1 or not exists(select 1 from private.commercial_test_access_periods where pass_id=pass and expires_at=pass_end) then raise exception 'Pass republish duplicated or extended activation';end if;
 begin insert into public.site_publications(project_id,owner_user_id,version_id,is_published) values(pc2,c,vc2,true);raise exception 'Access binding bypassed';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'access_account_already_bound' then raise;end if;end;
 if private.finance_v2_verified_paid_republish(c,pc2,pkg,clock_timestamp()) then raise exception 'Unpaid binding exception accepted';end if;
 -- Acceptance is revision-bound. Replaying an unchanged publication after a
 -- draft revision change and unpublish must create a hold, not a new trial.
 perform set_config('fixture.actor',a::text,true);
 update public.site_drafts set revision=2 where id=d;
 if private.site_legal_action_allowed(a,p,d,2) then raise exception 'Old acceptance applied to new revision';end if;
 update public.site_publications set is_published=false where project_id=p;
 update public.site_publications set is_published=true where project_id=p;
 if not exists(select 1 from private.site_legal_publication_holds where project_id=p and version_id=v) or public.site_project_has_public_entitlement(p) or not exists(select 1 from public.site_billing_accounts where project_id=p and first_published_at=first_at and trial_ends_at=end_at) then raise exception 'Changed revision failed closed legal/trial check';end if;
end $publication_cases$;
do $pass_visibility$
begin
 if not public.site_project_has_public_entitlement('a2000000-0000-4000-8000-000000000004') then raise exception 'Activated pass not visible in fresh statement';end if;
end $pass_visibility$;
rollback to savepoint publication_write_proofs;
\echo EXACT_PUBLICATION_TRIAL_LEGAL_AND_PASS_WRITE_PROOFS_PASSED

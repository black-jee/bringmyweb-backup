-- Catalog-derived synthetic fixture. No customer data copied; Auth and readiness stubs, selected constraints and triggers only.
\set ON_ERROR_STOP on
do $roles$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if;
end;$roles$;
create schema auth;
create schema private;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
create function private.site_preview_publishing_release_ready() returns boolean language sql stable as $$select true$$;
create function private.site_studio_schema_installation_ready() returns boolean language sql stable as $$select true$$;
create table auth.users(
  "id" uuid not null,
  "raw_app_meta_data" jsonb,
  "banned_until" timestamp with time zone
);
create table public.site_projects(
  "id" uuid default gen_random_uuid() not null,
  "owner_user_id" uuid not null,
  "name" text not null,
  "slug" text not null,
  "status" text default 'draft'::text not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null
);
create table public.site_drafts(
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "owner_user_id" uuid not null,
  "revision" bigint default 1 not null,
  "package_id" text not null,
  "package_version" text not null,
  "schema_version" integer not null,
  "document" jsonb not null,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null
);
create table public.site_versions(
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "owner_user_id" uuid not null,
  "version_number" integer not null,
  "package_id" text not null,
  "package_version" text not null,
  "schema_version" integer not null,
  "document" jsonb not null,
  "created_at" timestamp with time zone default now() not null
);
create table public.site_publications(
  "project_id" uuid not null,
  "version_id" uuid not null,
  "owner_user_id" uuid not null,
  "is_published" boolean default true not null,
  "published_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null
);
create table public.site_package_releases(
  "package_id" text not null,
  "package_version" text not null,
  "schema_version" integer not null,
  "is_active" boolean default true not null,
  "created_at" timestamp with time zone default now() not null
);
create table public.site_billing_accounts(
  "project_id" uuid not null,
  "owner_user_id" uuid not null,
  "billing_status" text not null,
  "first_published_at" timestamp with time zone,
  "trial_ends_at" timestamp with time zone,
  "amount_minor" integer default 30000 not null,
  "currency" text default 'INR'::text not null,
  "pricing_version" text default 'dimw-monthly-300-v1'::text not null,
  "tax_treatment" text default 'unconfirmed'::text not null,
  "razorpay_subscription_id" text,
  "razorpay_plan_id" text,
  "razorpay_subscription_status" text,
  "billing_period_start" timestamp with time zone,
  "billing_period_end" timestamp with time zone,
  "grace_ends_at" timestamp with time zone,
  "cancel_at_period_end" boolean default false not null,
  "cancellation_requested_at" timestamp with time zone,
  "cancelled_at" timestamp with time zone,
  "last_payment_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "last_webhook_event_at" timestamp with time zone,
  "last_webhook_event_id" text,
  "last_webhook_event_priority" smallint default 0 not null,
  "completed_at" timestamp with time zone,
  "billing_plan_id" text,
  "razorpay_order_id" text,
  "razorpay_payment_id" text
);
create table private.site_account_trial_claims(
  "owner_user_id" uuid not null,
  "claimed_project_id" uuid not null,
  "claimed_at" timestamp with time zone not null,
  "trial_ends_at" timestamp with time zone not null,
  "created_at" timestamp with time zone default now() not null
);
create table private.site_test_payment_lane_settings(
  "singleton" boolean default true not null,
  "enabled" boolean default false not null,
  "fixture_project_id" uuid,
  "fixture_owner_user_id" uuid,
  "updated_at" timestamp with time zone default now() not null
);
create table private.site_test_payment_orders(
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "owner_user_id" uuid not null,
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
  "replaced_by" uuid
);
create table private.site_test_payment_webhook_events(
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
create table private.site_test_payment_upgrade_orders(
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "owner_user_id" uuid not null,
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
  "published_version_id" uuid not null,
  "receipt" text not null,
  "provider_order_id" text,
  "status" text default 'reserved'::text not null,
  "provider_payment_id" text,
  "paid_at" timestamp with time zone,
  "created_at" timestamp with time zone default statement_timestamp() not null,
  "updated_at" timestamp with time zone default statement_timestamp() not null
);
create table private.site_test_payment_upgrade_webhook_events(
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
create table private.site_publishing_orders(
  "id" uuid default gen_random_uuid() not null,
  "project_id" uuid not null,
  "owner_user_id" uuid not null,
  "plan_id" text not null,
  "amount_minor" integer not null,
  "currency" text default 'INR'::text not null,
  "duration_days" integer not null,
  "receipt" text not null,
  "provider_order_id" text,
  "provider_payment_id" text,
  "status" text default 'pending'::text not null,
  "created_at" timestamp with time zone default now() not null,
  "provider_order_created_at" timestamp with time zone,
  "paid_at" timestamp with time zone,
  "client_request_id" uuid,
  "provider_request_started_at" timestamp with time zone
);
create table private.account_deletion_jobs(
  "user_id" uuid not null,
  "object_paths" text[] default '{}'::text[] not null,
  "created_at" timestamp with time zone default now() not null,
  "site_asset_paths" text[] default '{}'::text[] not null,
  "storage_cleanup_completed_at" timestamp with time zone,
  "storage_cleanup_manifest_md5" text
);
alter table auth.users add constraint "users_pkey" PRIMARY KEY (id);
alter table private.account_deletion_jobs add constraint "account_deletion_jobs_pkey" PRIMARY KEY (user_id);
alter table private.site_account_trial_claims add constraint "site_account_trial_claims_window_check" CHECK ((trial_ends_at = (claimed_at + '24:00:00'::interval)));
alter table private.site_account_trial_claims add constraint "site_account_trial_claims_pkey" PRIMARY KEY (owner_user_id);
alter table private.site_publishing_orders add constraint "site_publishing_order_plan_amount_check" CHECK ((((plan_id = 'publish_1_month'::text) AND (amount_minor = 30000) AND (duration_days = 30)) OR ((plan_id = 'publish_3_months'::text) AND (amount_minor = 70000) AND (duration_days = 90)) OR ((plan_id = 'publish_6_months'::text) AND (amount_minor = 120000) AND (duration_days = 180))));
alter table private.site_publishing_orders add constraint "site_publishing_order_provider_refs_check" CHECK ((((status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'failed'::text])) AND (provider_order_id IS NULL) AND (provider_payment_id IS NULL) AND (paid_at IS NULL)) OR ((status = 'created'::text) AND (provider_order_id IS NOT NULL) AND (provider_payment_id IS NULL) AND (paid_at IS NULL)) OR ((status = 'paid'::text) AND (provider_order_id IS NOT NULL) AND (provider_payment_id IS NOT NULL) AND (paid_at IS NOT NULL))));
alter table private.site_publishing_orders add constraint "site_publishing_orders_amount_minor_check" CHECK ((amount_minor = ANY (ARRAY[30000, 70000, 120000])));
alter table private.site_publishing_orders add constraint "site_publishing_orders_currency_check" CHECK ((currency = 'INR'::text));
alter table private.site_publishing_orders add constraint "site_publishing_orders_duration_days_check" CHECK ((duration_days = ANY (ARRAY[30, 90, 180])));
alter table private.site_publishing_orders add constraint "site_publishing_orders_plan_id_check" CHECK ((plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text])));
alter table private.site_publishing_orders add constraint "site_publishing_orders_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'created'::text, 'paid'::text, 'failed'::text])));
alter table private.site_publishing_orders add constraint "site_publishing_orders_pkey" PRIMARY KEY (id);
alter table private.site_publishing_orders add constraint "site_publishing_orders_provider_order_id_key" UNIQUE (provider_order_id);
alter table private.site_publishing_orders add constraint "site_publishing_orders_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private.site_publishing_orders add constraint "site_publishing_orders_receipt_key" UNIQUE (receipt);
alter table private.site_test_payment_lane_settings add constraint "site_test_payment_fixture_pair_check" CHECK ((((fixture_project_id IS NULL) AND (fixture_owner_user_id IS NULL)) OR ((fixture_project_id IS NOT NULL) AND (fixture_owner_user_id IS NOT NULL))));
alter table private.site_test_payment_lane_settings add constraint "site_test_payment_lane_settings_singleton_check" CHECK ((singleton IS TRUE));
alter table private.site_test_payment_lane_settings add constraint "site_test_payment_lane_settings_pkey" PRIMARY KEY (singleton);
alter table private.site_test_payment_orders add constraint "site_test_payment_finalized_publication_pair_check" CHECK (((finalized_version_id IS NULL) = (finalized_published_at IS NULL)));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_amount_minor_check" CHECK ((amount_minor = ANY (ARRAY[30000, 70000, 120000])));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_currency_check" CHECK ((currency = 'INR'::text));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_duplicate_event_count_check" CHECK ((duplicate_event_count >= 0));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_duration_days_check" CHECK ((duration_days = ANY (ARRAY[30, 90, 180])));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_plan_id_check" CHECK ((plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text])));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'created'::text, 'paid'::text, 'failed'::text])));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_verification_status_check" CHECK ((verification_status = ANY (ARRAY['not_started'::text, 'pending'::text, 'verified'::text, 'failed'::text])));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_webhook_status_check" CHECK ((webhook_status = ANY (ARRAY['not_received'::text, 'received'::text, 'processed'::text, 'failed'::text])));
alter table private.site_test_payment_orders add constraint "site_test_payment_paid_evidence_check" CHECK ((((status = 'paid'::text) AND (provider_payment_id IS NOT NULL) AND (paid_at IS NOT NULL) AND (verification_status = 'verified'::text)) OR ((status <> 'paid'::text) AND (paid_at IS NULL))));
alter table private.site_test_payment_orders add constraint "site_test_payment_plan_amount_check" CHECK ((((plan_id = 'publish_1_month'::text) AND (amount_minor = 30000) AND (duration_days = 30)) OR ((plan_id = 'publish_3_months'::text) AND (amount_minor = 70000) AND (duration_days = 90)) OR ((plan_id = 'publish_6_months'::text) AND (amount_minor = 120000) AND (duration_days = 180))));
alter table private.site_test_payment_orders add constraint "site_test_payment_provider_refs_check" CHECK ((((status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'failed'::text])) AND (paid_at IS NULL)) OR ((status = ANY (ARRAY['created'::text, 'paid'::text])) AND (provider_order_id IS NOT NULL))));
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_pkey" PRIMARY KEY (id);
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_owner_user_id_project_id_client_re_key" UNIQUE (owner_user_id, project_id, client_request_id);
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_provider_order_id_key" UNIQUE (provider_order_id);
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_receipt_key" UNIQUE (receipt);
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_amount_due_minor_check" CHECK ((amount_due_minor > 0));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_source_amount_minor_check" CHECK ((source_amount_minor = ANY (ARRAY[30000, 70000, 120000])));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_source_plan_id_check" CHECK ((source_plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text])));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_status_check" CHECK ((status = ANY (ARRAY['reserved'::text, 'provider_unknown'::text, 'created'::text, 'paid'::text, 'failed'::text])));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_target_amount_minor_check" CHECK ((target_amount_minor = ANY (ARRAY[30000, 70000, 120000])));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_target_duration_days_check" CHECK ((target_duration_days = ANY (ARRAY[30, 90, 180])));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_target_plan_id_check" CHECK ((target_plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text])));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_unused_credit_minor_check" CHECK ((unused_credit_minor >= 0));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_upgrade_amounts_consistent" CHECK (((amount_due_minor = ((target_amount_minor)::bigint - unused_credit_minor)) AND (unused_credit_minor < target_amount_minor) AND (target_amount_minor > source_amount_minor) AND (((source_plan_id = 'publish_1_month'::text) AND (source_amount_minor = 30000)) OR ((source_plan_id = 'publish_3_months'::text) AND (source_amount_minor = 70000)) OR ((source_plan_id = 'publish_6_months'::text) AND (source_amount_minor = 120000))) AND (((target_plan_id = 'publish_1_month'::text) AND (target_amount_minor = 30000) AND (target_duration_days = 30)) OR ((target_plan_id = 'publish_3_months'::text) AND (target_amount_minor = 70000) AND (target_duration_days = 90)) OR ((target_plan_id = 'publish_6_months'::text) AND (target_amount_minor = 120000) AND (target_duration_days = 180)))));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_upgrade_paid_evidence" CHECK ((((status = 'paid'::text) AND (provider_order_id IS NOT NULL) AND (provider_payment_id IS NOT NULL) AND (paid_at IS NOT NULL)) OR ((status <> 'paid'::text) AND (paid_at IS NULL))));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_upgrade_period_consistent" CHECK (((source_period_end > source_period_start) AND (quote_expires_at > quote_as_of)));
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_pkey" PRIMARY KEY (id);
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_ord_owner_user_id_project_id_clie_key" UNIQUE (owner_user_id, project_id, client_request_id);
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_provider_order_id_key" UNIQUE (provider_order_id);
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_receipt_key" UNIQUE (receipt);
alter table private.site_test_payment_upgrade_webhook_events add constraint "site_test_payment_upgrade_webhook_eve_verification_source_check" CHECK ((verification_source = ANY (ARRAY['webhook'::text, 'checkout_api'::text, 'reconciliation_api'::text])));
alter table private.site_test_payment_upgrade_webhook_events add constraint "site_test_payment_upgrade_webhook_event_processing_status_check" CHECK ((processing_status = ANY (ARRAY['pending'::text, 'processed'::text, 'retryable_failure'::text])));
alter table private.site_test_payment_upgrade_webhook_events add constraint "site_test_payment_upgrade_webhook_events_check" CHECK (((processing_status = 'processed'::text) = (processed_at IS NOT NULL)));
alter table private.site_test_payment_upgrade_webhook_events add constraint "site_test_payment_upgrade_webhook_events_delivery_count_check" CHECK ((delivery_count >= 1));
alter table private.site_test_payment_upgrade_webhook_events add constraint "site_test_payment_upgrade_webhook_events_payload_sha256_check" CHECK ((payload_sha256 ~ '^[0-9a-f]{64}$'::text));
alter table private.site_test_payment_upgrade_webhook_events add constraint "site_test_payment_upgrade_webhook_events_pkey" PRIMARY KEY (id);
alter table private.site_test_payment_upgrade_webhook_events add constraint "site_test_payment_upgrade_webhook_events_provider_event_id_key" UNIQUE (provider_event_id);
alter table private.site_test_payment_webhook_events add constraint "site_test_payment_webhook_events_delivery_count_check" CHECK ((delivery_count > 0));
alter table private.site_test_payment_webhook_events add constraint "site_test_payment_webhook_events_payload_sha256_check" CHECK ((payload_sha256 ~ '^[0-9a-f]{64}$'::text));
alter table private.site_test_payment_webhook_events add constraint "site_test_payment_webhook_events_processing_status_check" CHECK ((processing_status = ANY (ARRAY['received'::text, 'processed'::text, 'failed'::text])));
alter table private.site_test_payment_webhook_events add constraint "site_test_payment_webhook_events_verification_source_check" CHECK ((verification_source = ANY (ARRAY['webhook'::text, 'checkout_api'::text, 'reconciliation_api'::text])));
alter table private.site_test_payment_webhook_events add constraint "site_test_payment_webhook_events_pkey" PRIMARY KEY (provider_event_id);
alter table public.site_billing_accounts add constraint "site_billing_accounts_amount_minor_check" CHECK ((amount_minor = ANY (ARRAY[30000, 70000, 120000])));
alter table public.site_billing_accounts add constraint "site_billing_accounts_billing_status_check" CHECK ((billing_status = ANY (ARRAY['trialing'::text, 'authorization_required'::text, 'authorized'::text, 'active'::text, 'grace'::text, 'paused'::text, 'cancelled'::text, 'completed'::text, 'legacy_review'::text])));
alter table public.site_billing_accounts add constraint "site_billing_accounts_currency_check" CHECK ((currency = 'INR'::text));
alter table public.site_billing_accounts add constraint "site_billing_accounts_plan_id_check" CHECK (((billing_plan_id IS NULL) OR (billing_plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text]))));
alter table public.site_billing_accounts add constraint "site_billing_accounts_tax_treatment_check" CHECK ((tax_treatment = ANY (ARRAY['unconfirmed'::text, 'inclusive'::text, 'exclusive'::text])));
alter table public.site_billing_accounts add constraint "site_billing_trial_window_check" CHECK ((((billing_status = 'legacy_review'::text) AND (first_published_at IS NULL) AND (trial_ends_at IS NULL)) OR ((billing_status = 'active'::text) AND (billing_period_end IS NOT NULL) AND (((first_published_at IS NULL) AND (trial_ends_at IS NULL)) OR ((first_published_at IS NOT NULL) AND (trial_ends_at = (first_published_at + '24:00:00'::interval))))) OR ((billing_status = 'trialing'::text) AND (first_published_at IS NOT NULL) AND (trial_ends_at = (first_published_at + '24:00:00'::interval))) OR ((billing_status <> ALL (ARRAY['legacy_review'::text, 'active'::text, 'trialing'::text])) AND (((first_published_at IS NULL) AND (trial_ends_at IS NULL)) OR ((first_published_at IS NOT NULL) AND (trial_ends_at = (first_published_at + '24:00:00'::interval)))))));
alter table public.site_billing_accounts add constraint "site_billing_accounts_pkey" PRIMARY KEY (project_id);
alter table public.site_billing_accounts add constraint "site_billing_accounts_razorpay_subscription_id_key" UNIQUE (razorpay_subscription_id);
alter table public.site_drafts add constraint "site_drafts_document_check" CHECK ((jsonb_typeof(document) = 'object'::text));
alter table public.site_drafts add constraint "site_drafts_revision_check" CHECK ((revision >= 1));
alter table public.site_drafts add constraint "site_drafts_schema_version_check" CHECK ((schema_version > 0));
alter table public.site_drafts add constraint "site_drafts_pkey" PRIMARY KEY (id);
alter table public.site_drafts add constraint "site_drafts_project_id_key" UNIQUE (project_id);
alter table public.site_package_releases add constraint "site_package_releases_schema_version_check" CHECK ((schema_version > 0));
alter table public.site_package_releases add constraint "site_package_releases_pkey" PRIMARY KEY (package_id, package_version, schema_version);
alter table public.site_projects add constraint "site_projects_name_check" CHECK (((char_length(name) >= 1) AND (char_length(name) <= 80)));
alter table public.site_projects add constraint "site_projects_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])));
alter table public.site_projects add constraint "site_projects_pkey" PRIMARY KEY (id);
alter table public.site_projects add constraint "site_projects_slug_key" UNIQUE (slug);
alter table public.site_publications add constraint "site_publications_pkey" PRIMARY KEY (project_id);
alter table public.site_versions add constraint "site_versions_document_check" CHECK ((jsonb_typeof(document) = 'object'::text));
alter table public.site_versions add constraint "site_versions_version_number_check" CHECK ((version_number > 0));
alter table public.site_versions add constraint "site_versions_pkey" PRIMARY KEY (id);
alter table public.site_versions add constraint "site_versions_project_id_version_number_key" UNIQUE (project_id, version_number);
CREATE UNIQUE INDEX site_billing_accounts_razorpay_order_uidx ON public.site_billing_accounts USING btree (razorpay_order_id) WHERE (razorpay_order_id IS NOT NULL);
CREATE UNIQUE INDEX site_billing_accounts_razorpay_payment_uidx ON public.site_billing_accounts USING btree (razorpay_payment_id) WHERE (razorpay_payment_id IS NOT NULL);
CREATE UNIQUE INDEX site_publishing_orders_intent_uidx ON private.site_publishing_orders USING btree (owner_user_id, project_id, client_request_id) WHERE (client_request_id IS NOT NULL);
CREATE UNIQUE INDEX site_publishing_orders_one_active_per_project_uidx ON private.site_publishing_orders USING btree (project_id) WHERE (status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'created'::text]));
CREATE UNIQUE INDEX site_test_payment_one_open_intent_uidx ON private.site_test_payment_orders USING btree (owner_user_id, project_id) WHERE (status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'created'::text]));
CREATE UNIQUE INDEX site_test_payment_one_open_upgrade_uidx ON private.site_test_payment_upgrade_orders USING btree (owner_user_id, project_id) WHERE (status = ANY (ARRAY['reserved'::text, 'provider_unknown'::text, 'created'::text]));
alter table private.site_test_payment_lane_settings add constraint "site_test_payment_lane_settings_fixture_project_id_fkey" FOREIGN KEY (fixture_project_id) REFERENCES site_projects(id) ON DELETE RESTRICT;
alter table private.site_test_payment_orders add constraint "site_test_payment_orders_replaced_by_fkey" FOREIGN KEY (replaced_by) REFERENCES private.site_test_payment_orders(id) ON DELETE SET NULL;
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE RESTRICT;
alter table private.site_test_payment_upgrade_orders add constraint "site_test_payment_upgrade_orders_published_version_id_fkey" FOREIGN KEY (published_version_id) REFERENCES site_versions(id) ON DELETE RESTRICT;
alter table private.site_test_payment_upgrade_webhook_events add constraint "site_test_payment_upgrade_webhook_events_upgrade_order_id_fkey" FOREIGN KEY (upgrade_order_id) REFERENCES private.site_test_payment_upgrade_orders(id) ON DELETE RESTRICT;
alter table private.site_test_payment_webhook_events add constraint "site_test_payment_webhook_events_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.site_test_payment_orders(id) ON DELETE RESTRICT;
alter table public.site_billing_accounts add constraint "site_billing_accounts_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.site_billing_accounts add constraint "site_billing_accounts_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE CASCADE;
alter table public.site_drafts add constraint "site_drafts_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.site_drafts add constraint "site_drafts_package_id_package_version_schema_version_fkey" FOREIGN KEY (package_id, package_version, schema_version) REFERENCES site_package_releases(package_id, package_version, schema_version);
alter table public.site_drafts add constraint "site_drafts_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE CASCADE;
alter table public.site_projects add constraint "site_projects_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.site_publications add constraint "site_publications_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.site_publications add constraint "site_publications_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE CASCADE;
alter table public.site_publications add constraint "site_publications_version_id_fkey" FOREIGN KEY (version_id) REFERENCES site_versions(id);
alter table public.site_versions add constraint "site_versions_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.site_versions add constraint "site_versions_package_id_package_version_schema_version_fkey" FOREIGN KEY (package_id, package_version, schema_version) REFERENCES site_package_releases(package_id, package_version, schema_version);
alter table public.site_versions add constraint "site_versions_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE CASCADE;
CREATE OR REPLACE FUNCTION private.is_active_account()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and (u.banned_until is null or u.banned_until <= now())
      and coalesce(u.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
      and not exists (
        select 1
        from private.account_deletion_jobs job
        where job.user_id = u.id
      )
  );
$function$;
CREATE OR REPLACE FUNCTION private.is_active_account_for_write()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return false;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  return coalesce((select private.is_active_account()), false);
end;
$function$;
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
CREATE OR REPLACE FUNCTION private.create_site_billing_trial_on_first_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_claim record;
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
CREATE OR REPLACE FUNCTION public.create_site_test_payment_order(p_project_id uuid, p_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(order_id uuid, receipt text, amount_minor integer, currency text, duration_days integer, order_status text, provider_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_amount integer;
  v_days integer;
  v_row private.site_test_payment_orders%rowtype;
  v_settings private.site_test_payment_lane_settings%rowtype;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;

  -- Fail closed before creating a provider order. The finalizer repeats this
  -- gate after provider verification, but checkout must not accept payment
  -- while private asset delivery and Preview publication are unreleased.
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;

  -- Match the account-suspension and deletion-race guard used by the normal
  -- publishing-order RPC. This helper serializes writes against deletion.
  if not coalesce((select private.is_active_account_for_write()), false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;

  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_request_required' using errcode='22023';
  end if;

  select * into v_settings
    from private.site_test_payment_lane_settings
   where singleton=true;
  if not found or not coalesce(v_settings.enabled,false) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  if p_plan_id='publish_1_month' then
    v_amount:=30000; v_days:=30;
  elsif p_plan_id='publish_3_months' then
    v_amount:=70000; v_days:=90;
  elsif p_plan_id='publish_6_months' then
    v_amount:=120000; v_days:=180;
  else
    raise exception 'unsupported_publishing_plan' using errcode='22023';
  end if;

  -- Share one transaction-scoped serialization key with the finalizer.
  -- Acquire it before project/order row locks to keep both RPCs deadlock-safe.
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text, 0));

  perform 1
    from public.site_projects p
   where p.id=p_project_id and p.owner_user_id=v_owner and p.status='draft'
   for update;
  if not found then
    raise exception 'test_payment_site_not_available' using errcode='42501';
  end if;

  perform 1
    from public.site_drafts d
    join public.site_package_releases r
      on r.package_id=d.package_id
     and r.package_version=d.package_version
     and r.schema_version=d.schema_version
   where d.project_id=p_project_id
   for share of d;
  if not found then
    raise exception 'test_payment_template_not_registered' using errcode='42501';
  end if;

  if exists (
    select 1 from public.site_publications p
     where p.project_id=p_project_id and p.is_published=true
  ) or exists (
    select 1 from public.site_billing_accounts b
     where b.project_id=p_project_id
  ) then
    raise exception 'test_payment_site_has_billing_or_publication_history'
      using errcode='55000';
  end if;

  -- A paid ledger row is never a reason to create another order. It must first
  -- pass the trusted provider re-fetch + exact-payment reconciliation path.
  if exists (
    select 1 from private.site_test_payment_orders o
     where o.owner_user_id=v_owner and o.project_id=p_project_id
       and o.status='paid'
  ) then
    raise exception 'test_payment_paid_order_reconciliation_required'
      using errcode='55000';
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  select o.* into v_row
    from private.site_test_payment_orders o
   where o.owner_user_id=v_owner
     and o.project_id=p_project_id
     and o.status in ('pending','requesting','provider_unknown','created')
   order by o.created_at desc
   limit 1
   for update;
  if found then
    if v_row.plan_id <> p_plan_id then
      raise exception 'test_payment_order_plan_change_blocked' using errcode='55000';
    end if;
    if v_row.status in ('requesting','provider_unknown') then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    if v_row.status='created' and v_row.provider_order_id is null then
      raise exception 'test_payment_order_reconciliation_pending' using errcode='55000';
    end if;
    return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
      v_row.duration_days,v_row.status,v_row.provider_order_id;
    return;
  end if;

  insert into private.site_test_payment_orders(
    project_id,owner_user_id,client_request_id,plan_id,amount_minor,
    currency,duration_days,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,p_plan_id,v_amount,
    'INR',v_days,'test_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_row;

  return query select v_row.id,v_row.receipt,v_row.amount_minor,v_row.currency,
    v_row.duration_days,v_row.status,v_row.provider_order_id;
end;
$function$;
CREATE OR REPLACE FUNCTION public.complete_site_test_payment_order(p_provider_order_id text, p_provider_payment_id text, p_amount_minor integer, p_currency text)
 RETURNS TABLE(applied boolean, order_id uuid, project_id uuid, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order private.site_test_payment_orders%rowtype;
  v_project public.site_projects%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_version public.site_versions%rowtype;
  v_draft public.site_drafts%rowtype;
  v_has_billing boolean := false;
  v_has_publication boolean := false;
  v_trial_conversion boolean := false;
  v_paused_trial_restore boolean := false;
  v_paid_retry boolean := false;
  v_now timestamptz;
  v_period_end timestamptz;
  v_version_id uuid;
  v_version_number integer;
  v_lock_project_id uuid;
  v_lock_owner_id uuid;
begin
  if p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null
     or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_test_payment_reference' using errcode='22023';
  end if;

  -- Probe the immutable project association without locking the order,
  -- then serialize all checkout/finalizer operations for this project before
  -- taking the order row lock. The checkout RPC takes this same advisory lock
  -- before it locks the project or any existing order.
  select o.project_id, o.owner_user_id
    into v_lock_project_id, v_lock_owner_id
    from private.site_test_payment_orders o
   where o.provider_order_id=p_provider_order_id;
  if not found then
    raise exception 'test_payment_order_not_found' using errcode='P0002';
  end if;

  -- Match account-deletion preparation's per-user lock before the project
  -- mutex. Reject finalization once deletion is pending or the Auth user is
  -- unavailable; this prevents Auth cascades racing the publication rows.
  perform pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0));
  if not exists (
    select 1 from auth.users account
     where account.id = v_lock_owner_id
       and (account.banned_until is null or account.banned_until <= now())
       and coalesce(account.raw_app_meta_data ->> 'account_suspended', 'false') <> 'true'
       and not exists (
         select 1 from private.account_deletion_jobs deletion_job
          where deletion_job.user_id = account.id
       )
  ) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || v_lock_project_id::text, 0));

  select o.* into v_order
    from private.site_test_payment_orders o
   where o.provider_order_id=p_provider_order_id
   for update;
  if not found
     or v_order.project_id is distinct from v_lock_project_id
     or v_order.owner_user_id is distinct from v_lock_owner_id then
    raise exception 'test_payment_order_not_found' using errcode='P0002';
  end if;
  if v_order.amount_minor is distinct from p_amount_minor
     or v_order.currency is distinct from p_currency
     or not (
       (v_order.plan_id='publish_1_month' and v_order.amount_minor=30000 and v_order.duration_days=30)
       or (v_order.plan_id='publish_3_months' and v_order.amount_minor=70000 and v_order.duration_days=90)
       or (v_order.plan_id='publish_6_months' and v_order.amount_minor=120000 and v_order.duration_days=180)
     ) then
    raise exception 'test_payment_amount_or_reference_collision' using errcode='23514';
  end if;

  if v_order.status='paid' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id
       or v_order.verification_status is distinct from 'verified'
       or v_order.paid_at is null then
      raise exception 'test_payment_payment_id_collision' using errcode='23514';
    end if;
    v_paid_retry:=true;
    v_now:=v_order.paid_at;
  elsif v_order.status='created' and v_order.verification_status='pending' then
    -- A created/pending order must not already carry provider-payment evidence.
    -- Only this finalizer may persist the verified payment identity and anchor.
    if v_order.provider_payment_id is not null
       or v_order.paid_at is not null
       or v_order.checkout_verified_at is not null then
      raise exception 'test_payment_created_order_has_payment_artifacts' using errcode='23514';
    end if;
    -- One transaction-stable anchor is persisted with all entitlement writes.
    v_now:=transaction_timestamp();
  else
    raise exception 'test_payment_order_not_created' using errcode='55000';
  end if;

  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;
  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton=true and settings.enabled=true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  -- Match the publication entitlement trigger's lock order:
  -- publication -> billing -> project. The project advisory lock above
  -- serializes all supported publication, expiry, checkout and finalizer RPCs.
  select pub.* into v_publication
    from public.site_publications pub
   where pub.project_id=v_order.project_id
   for update;
  v_has_publication:=found;

  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id=v_order.project_id
     and b.owner_user_id=v_order.owner_user_id
   for update;
  v_has_billing:=found;

  -- The project lock serializes distinct payment orders for a project,
  -- including the no-billing/no-publication first-purchase case. Re-read the
  -- child rows after acquiring it: a concurrent finalizer may have created
  -- them while this transaction waited for the project lock.
  select p.* into v_project
    from public.site_projects p
   where p.id=v_order.project_id
     and p.owner_user_id=v_order.owner_user_id
   for update;
  if not found or v_project.status not in ('draft','published') then
    raise exception 'test_payment_site_not_publishable' using errcode='42501';
  end if;

  select pub.* into v_publication
    from public.site_publications pub
   where pub.project_id=v_order.project_id
   for update;
  v_has_publication:=found;

  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id=v_order.project_id
     and b.owner_user_id=v_order.owner_user_id
   for update;
  v_has_billing:=found;

  if v_has_publication then
    if v_publication.owner_user_id is distinct from v_order.owner_user_id then
      raise exception 'test_payment_publication_owner_mismatch' using errcode='23514';
    end if;
    select version.* into v_version
      from public.site_versions version
     where version.id=v_publication.version_id
       and version.project_id=v_order.project_id
       and version.owner_user_id=v_order.owner_user_id;
    if not found then
      raise exception 'test_payment_publication_version_mismatch' using errcode='23514';
    end if;
  end if;

  v_period_end:=v_now+make_interval(days=>v_order.duration_days);

  if v_paid_retry then
    -- First prefer the fully applied state. A retry must be a no-op and must
    -- preserve the exact persisted payment anchor and publication identity.
    if v_has_billing
       and v_billing.billing_status='active'
       and v_billing.billing_plan_id=v_order.plan_id
       and v_billing.amount_minor=v_order.amount_minor
       and v_billing.currency=v_order.currency
       and v_billing.razorpay_order_id=v_order.provider_order_id
       and v_billing.razorpay_payment_id=p_provider_payment_id
       and v_billing.razorpay_subscription_id is null
       and v_billing.razorpay_plan_id is null
       and v_billing.razorpay_subscription_status is null
       and v_billing.grace_ends_at is null
       and v_billing.cancel_at_period_end is false
       and v_billing.cancellation_requested_at is null
       and v_billing.cancelled_at is null
       and v_billing.billing_period_start=v_now
       and v_billing.billing_period_end=v_period_end
       and v_billing.billing_period_end>transaction_timestamp()
       and v_billing.last_payment_at=v_now
       and v_has_publication
       and v_publication.is_published=true
       and v_project.status='published'
       and v_order.finalized_version_id is not null
       and v_order.finalized_version_id=v_publication.version_id
       and v_order.finalized_published_at=v_publication.published_at then
      return query select false,v_order.id,v_order.project_id,v_project.slug,v_publication.published_at;
      return;
    end if;
    -- An interrupted legacy finalization may have committed the paid ledger
    -- row before the entitlement/publication transaction. Repair only a clean
    -- no-history draft or one of the exact trial-only states below. Never
    -- restart an already expired paid term.
    if v_period_end<=transaction_timestamp() then
      raise exception 'test_payment_paid_order_entitlement_expired' using errcode='55000';
    end if;
    if v_has_billing and v_billing.billing_status not in ('trialing','paused') then
      raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
    end if;
    if not v_has_billing and (v_has_publication or v_project.status<>'draft') then
      raise exception 'test_payment_paid_order_reconciliation_required' using errcode='55000';
    end if;
  end if;

  if v_has_billing then
    -- Trial-only rows are eligible for in-place conversion only when every
    -- payment, subscription, paid-period, grace and cancellation reference is
    -- absent. This deliberately rejects partially migrated billing rows.
    if v_billing.billing_status in ('trialing','paused')
       and v_billing.first_published_at is not null
       and v_billing.trial_ends_at=v_billing.first_published_at+interval '24 hours'
       and v_billing.trial_ends_at<=v_now
       and v_billing.billing_plan_id is null
       and v_billing.razorpay_order_id is null
       and v_billing.razorpay_payment_id is null
       and v_billing.razorpay_subscription_id is null
       and v_billing.razorpay_plan_id is null
       and v_billing.razorpay_subscription_status is null
       and v_billing.billing_period_start is null
       and v_billing.billing_period_end is null
       and v_billing.grace_ends_at is null
       and v_billing.last_payment_at is null
       and v_billing.cancel_at_period_end is false
       and v_billing.cancellation_requested_at is null
       and v_billing.cancelled_at is null then
      if not v_has_publication then
        raise exception 'test_payment_trial_publication_missing' using errcode='55000';
      end if;
      if v_billing.billing_status='trialing'
         and v_project.status='published'
         and v_publication.is_published then
        v_trial_conversion:=true;
      elsif v_billing.billing_status='paused'
         and v_project.status='draft'
         and not v_publication.is_published then
        v_paused_trial_restore:=true;
      else
        raise exception 'test_payment_trial_publication_state_mismatch' using errcode='55000';
      end if;
    else
      raise exception 'test_payment_site_has_unreconciled_billing_history' using errcode='55000';
    end if;
  else
    if v_has_publication or v_project.status<>'draft' then
      raise exception 'test_payment_site_has_publication_history' using errcode='55000';
    end if;
  end if;

  if not v_trial_conversion and not v_paused_trial_restore then
    select d.* into v_draft
      from public.site_drafts d
      join public.site_package_releases r
        on r.package_id=d.package_id
       and r.package_version=d.package_version
       and r.schema_version=d.schema_version
     where d.project_id=v_order.project_id
       and d.owner_user_id=v_order.owner_user_id
     order by d.updated_at desc,d.id
     limit 1
     for update of d;
    if not found then
      raise exception 'test_payment_registered_draft_required' using errcode='55000';
    end if;

    select coalesce(max(version.version_number),0)+1
      into v_version_number
      from public.site_versions version
     where version.project_id=v_order.project_id
       and version.owner_user_id=v_order.owner_user_id;
    insert into public.site_versions(
      project_id,owner_user_id,version_number,
      package_id,package_version,schema_version,document
    ) values (
      v_order.project_id,v_order.owner_user_id,v_version_number,
      v_draft.package_id,v_draft.package_version,v_draft.schema_version,v_draft.document
    ) returning id into v_version_id;

    insert into public.site_publications as publication(
      project_id,version_id,owner_user_id,is_published,published_at,updated_at
    ) values (
      v_order.project_id,v_version_id,v_order.owner_user_id,true,v_now,v_now
    )
    on conflict on constraint site_publications_pkey
    do update set version_id=excluded.version_id,is_published=true,
                  published_at=excluded.published_at,updated_at=excluded.updated_at;
  elsif v_paused_trial_restore then
    -- Restore the retained publication in place. Never select the latest draft,
    -- replace the version pointer, reset the original publication timestamp,
    -- or insert a new version during recovery.
    update public.site_publications as publication
       set is_published=true,updated_at=v_now
     where publication.project_id=v_order.project_id
       and publication.owner_user_id=v_order.owner_user_id
       and publication.version_id=v_publication.version_id
       and publication.is_published=false;
    if not found then
      raise exception 'test_payment_trial_publication_restore_conflict' using errcode='55000';
    end if;
  end if;

  if v_has_billing then
    update public.site_billing_accounts as billing set
      billing_status='active',
      amount_minor=v_order.amount_minor,
      currency=v_order.currency,
      pricing_version='dimw-test-one-time-v1',
      billing_plan_id=v_order.plan_id,
      razorpay_order_id=v_order.provider_order_id,
      razorpay_payment_id=p_provider_payment_id,
      razorpay_subscription_id=null,
      razorpay_plan_id=null,
      razorpay_subscription_status=null,
      billing_period_start=v_now,
      billing_period_end=v_period_end,
      grace_ends_at=null,
      cancel_at_period_end=false,
      cancellation_requested_at=null,
      cancelled_at=null,
      last_payment_at=v_now,
      updated_at=v_now
     where billing.project_id=v_order.project_id
       and billing.owner_user_id=v_order.owner_user_id;
  else
    insert into public.site_billing_accounts(
      project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,
      amount_minor,currency,pricing_version,billing_plan_id,
      razorpay_order_id,razorpay_payment_id,billing_period_start,
      billing_period_end,last_payment_at
    ) values (
      v_order.project_id,v_order.owner_user_id,'active',null,null,
      v_order.amount_minor,v_order.currency,'dimw-test-one-time-v1',v_order.plan_id,
      v_order.provider_order_id,p_provider_payment_id,v_now,v_period_end,v_now
    );
  end if;

  update public.site_projects
     set status='published',updated_at=v_now
   where id=v_order.project_id and owner_user_id=v_order.owner_user_id;

  select pub.* into v_publication
    from public.site_publications pub
   where pub.project_id=v_order.project_id
     and pub.owner_user_id=v_order.owner_user_id
     and pub.is_published=true;
  if not found
     or v_publication.version_id is null
     or v_publication.published_at is null then
    raise exception 'test_payment_final_publication_missing' using errcode='55000';
  end if;

  update private.site_test_payment_orders
     set status='paid',
         provider_payment_id=p_provider_payment_id,
         verification_status='verified',
         checkout_verified_at=coalesce(checkout_verified_at,v_now),
         paid_at=coalesce(paid_at,v_now),
         finalized_version_id=v_publication.version_id,
         finalized_published_at=v_publication.published_at,
         updated_at=v_now
   where id=v_order.id;

  return query select true,v_order.id,v_order.project_id,v_project.slug,v_publication.published_at;
end;
$function$;
CREATE OR REPLACE FUNCTION public.claim_site_test_payment_provider_request(p_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update private.site_test_payment_orders
     set status='requesting',updated_at=now()
   where id=p_order_id and status='pending';
  return found;
end;
$function$;
CREATE OR REPLACE FUNCTION public.fulfill_site_test_payment_webhook_evidence(p_event_id text)
 RETURNS TABLE(applied boolean, order_id uuid, project_id uuid, slug text, published_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_event private.site_test_payment_webhook_events%rowtype;
  v_order private.site_test_payment_orders%rowtype;
  v_project_id uuid;
  v_owner_id uuid;
  v_applied boolean;
  v_order_id uuid;
  v_result_project_id uuid;
  v_slug text;
  v_published_at timestamptz;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128 then
    raise exception 'invalid_test_payment_webhook_event_id' using errcode = '22023';
  end if;

  select o.project_id, o.owner_user_id
    into v_project_id, v_owner_id
    from private.site_test_payment_webhook_events e
    join private.site_test_payment_orders o on o.id = e.order_id
   where e.provider_event_id = btrim(p_event_id);
  if not found then
    raise exception 'test_payment_webhook_evidence_not_found' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text, 0));
  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || v_project_id::text, 0)
  );

  select o.* into v_order
    from private.site_test_payment_orders o
    join private.site_test_payment_webhook_events e on e.order_id = o.id
   where e.provider_event_id = btrim(p_event_id)
   for update of o;
  if not found
     or v_order.project_id is distinct from v_project_id
     or v_order.owner_user_id is distinct from v_owner_id then
    raise exception 'test_payment_webhook_order_mismatch' using errcode = '23514';
  end if;

  select e.* into v_event
    from private.site_test_payment_webhook_events e
   where e.provider_event_id = btrim(p_event_id)
   for update;
  if not found or v_event.order_id is distinct from v_order.id then
    raise exception 'test_payment_webhook_evidence_invalid' using errcode = '23514';
  end if;

  select result.applied, result.order_id, result.project_id, result.slug, result.published_at
    into v_applied, v_order_id, v_result_project_id, v_slug, v_published_at
    from public.complete_site_test_payment_order(
      v_order.provider_order_id,
      v_event.provider_payment_id,
      v_order.amount_minor,
      v_order.currency
    ) result;

  update private.site_test_payment_orders
     set webhook_status = 'processed',
         webhook_received_at = coalesce(webhook_received_at, statement_timestamp()),
         webhook_processed_at = coalesce(webhook_processed_at, statement_timestamp()),
         updated_at = statement_timestamp()
   where id = v_order.id;

  update private.site_test_payment_webhook_events
     set processing_status = 'processed',
         processed_at = coalesce(processed_at, statement_timestamp())
   where provider_event_id = btrim(p_event_id);

  return query select v_applied, v_order_id, v_result_project_id, v_slug, v_published_at;
end;
$function$;
CREATE OR REPLACE FUNCTION public.reserve_site_test_payment_upgrade_order(p_project_id uuid, p_target_plan_id text, p_client_request_id uuid)
 RETURNS TABLE(upgrade_order_id uuid, receipt text, target_plan_id text, amount_minor bigint, currency text, duration_days integer, order_status text, provider_order_id text, quote_expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_existing private.site_test_payment_upgrade_orders%rowtype;
  v_quote record;
  v_expires timestamptz := statement_timestamp() + interval '10 minutes';
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode='28000';
  end if;
  if p_project_id is null or p_client_request_id is null then
    raise exception 'test_payment_upgrade_request_required' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:' || p_project_id::text,0));

  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.client_request_id=p_client_request_id
   for update;
  if found then
    if v_existing.target_plan_id is distinct from p_target_plan_id then
      raise exception 'test_payment_upgrade_idempotency_conflict' using errcode='23505';
    end if;
    return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
      v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
      v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
    return;
  end if;

  -- Release/account gates apply only to creating a new payable order. An
  -- idempotent retry must still retrieve its existing order after checkout is
  -- disabled or an account's new-write gate changes.
  if not coalesce(private.is_active_account_for_write(),false) then
    raise exception 'account_unavailable' using errcode='42501';
  end if;
  if not coalesce(private.site_preview_publishing_release_ready(),false) then
    raise exception 'site_publishing_entitlements_not_released' using errcode='42501';
  end if;
  if not coalesce(private.site_studio_schema_installation_ready(),false) then
    raise exception 'site_studio_schema_not_ready' using errcode='55000';
  end if;
  if not exists (
    select 1 from private.site_test_payment_lane_settings settings
     where settings.singleton=true and settings.enabled=true
  ) then
    raise exception 'test_payment_lane_not_enabled' using errcode='42501';
  end if;

  select o.* into v_existing
    from private.site_test_payment_upgrade_orders o
   where o.owner_user_id=v_owner and o.project_id=p_project_id
     and o.status in ('reserved','provider_unknown','created')
   order by o.created_at desc limit 1
   for update;
  if found then
    raise exception 'test_payment_upgrade_reconciliation_required' using errcode='55000';
  end if;

  select * into v_quote
    from public.get_site_test_payment_upgrade_quote(p_project_id,p_target_plan_id);
  if not found then
    raise exception 'test_payment_upgrade_quote_unavailable' using errcode='55000';
  end if;
  if v_quote.amount_due_minor <= 0 then
    raise exception 'test_payment_upgrade_no_amount_due' using errcode='55000';
  end if;

  insert into private.site_test_payment_upgrade_orders(
    project_id,owner_user_id,client_request_id,
    source_plan_id,source_amount_minor,source_period_start,source_period_end,
    source_razorpay_order_id,source_razorpay_payment_id,
    target_plan_id,target_amount_minor,target_duration_days,
    unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,
    package_id,package_version,schema_version,published_version_id,receipt
  ) values (
    p_project_id,v_owner,p_client_request_id,
    v_quote.source_plan_id,v_quote.source_amount_minor,v_quote.source_period_start,v_quote.source_period_end,
    (select b.razorpay_order_id from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner),
    (select b.razorpay_payment_id from public.site_billing_accounts b where b.project_id=p_project_id and b.owner_user_id=v_owner),
    v_quote.target_plan_id,v_quote.target_amount_minor,v_quote.target_duration_days,
    v_quote.unused_credit_minor,v_quote.amount_due_minor,v_quote.quote_as_of,v_expires,
    v_quote.package_id,v_quote.package_version,v_quote.schema_version,v_quote.published_version_id,
    'upg_'||replace(gen_random_uuid()::text,'-','')
  ) returning * into v_existing;

  return query select v_existing.id,v_existing.receipt,v_existing.target_plan_id,
    v_existing.amount_due_minor,'INR'::text,v_existing.target_duration_days,
    v_existing.status,v_existing.provider_order_id,v_existing.quote_expires_at;
end;
$function$;
CREATE OR REPLACE FUNCTION public.get_my_site_publishing_entitlement(p_project_id uuid)
 RETURNS TABLE(entitlement_status text, entitlement_type text, starts_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_project_owner uuid;
  v_project_status text;
  v_billing_status text;
  v_first_published_at timestamptz;
  v_trial_ends_at timestamptz;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_grace_end timestamptz;
  v_last_payment_at timestamptz;
  v_subscription_id text;
  v_order_id text;
  v_payment_id text;
  v_claim private.site_account_trial_claims%rowtype;
  v_now timestamptz := statement_timestamp();
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null then
    raise exception 'publishing_project_required' using errcode = '22023';
  end if;

  select project.owner_user_id, project.status
    into v_project_owner, v_project_status
    from public.site_projects project
   where project.id = p_project_id;
  if not found or v_project_owner is distinct from v_owner then
    raise exception 'site_operation_not_authorized' using errcode = '42501';
  end if;

  select billing.billing_status, billing.first_published_at,
         billing.trial_ends_at, billing.billing_period_start,
         billing.billing_period_end, billing.grace_ends_at,
         billing.last_payment_at, billing.razorpay_subscription_id,
         billing.razorpay_order_id, billing.razorpay_payment_id
    into v_billing_status, v_first_published_at, v_trial_ends_at,
         v_period_start, v_period_end, v_grace_end, v_last_payment_at,
         v_subscription_id, v_order_id, v_payment_id
    from public.site_billing_accounts billing
   where billing.project_id = p_project_id
     and billing.owner_user_id = v_owner;

  if found then
    if v_billing_status = 'trialing' then
      if v_first_published_at is null
         or v_trial_ends_at is null
         or v_trial_ends_at <> v_first_published_at + interval '24 hours' then
        return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      elsif v_trial_ends_at > v_now then
        return query select 'active'::text, 'trial'::text, v_first_published_at, v_trial_ends_at;
      else
        return query select 'expired'::text, 'trial'::text, v_first_published_at, v_trial_ends_at;
      end if;
      return;
    elsif v_billing_status = 'active' then
      if v_last_payment_at is null
         or v_period_start is null
         or v_period_end is null
         or v_period_end <= v_period_start
         or v_subscription_id is not null
         or v_order_id is null
         or v_payment_id is null then
        return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      elsif v_period_end > v_now then
        return query select 'active'::text, 'paid'::text, v_period_start, v_period_end;
      else
        return query select 'expired'::text, 'paid'::text, v_period_start, v_period_end;
      end if;
      return;
    elsif v_billing_status = 'grace' then
      if v_last_payment_at is null
         or v_period_start is null
         or v_period_end is null
         or v_period_end <= v_period_start
         or v_subscription_id is not null
         or v_order_id is null
         or v_payment_id is null
         or v_grace_end is null then
        return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      elsif v_grace_end > v_now then
        return query select 'active'::text, 'grace'::text, v_period_start, v_grace_end;
      else
        return query select 'expired'::text, 'grace'::text, v_period_start, v_grace_end;
      end if;
      return;
    elsif v_billing_status = 'paused' then
      if v_last_payment_at is not null
         and v_period_start is not null
         and v_period_end is not null
         and v_period_end > v_period_start
         and v_subscription_id is null
         and v_order_id is not null
         and v_payment_id is not null
         and v_period_end <= v_now then
        return query select 'expired'::text, 'paid'::text, v_period_start, v_period_end;
      elsif v_last_payment_at is null
         and v_first_published_at is not null
         and v_trial_ends_at is not null
         and v_trial_ends_at = v_first_published_at + interval '24 hours'
         and v_trial_ends_at <= v_now then
        return query select 'expired'::text, 'trial'::text, v_first_published_at, v_trial_ends_at;
      else
        return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      end if;
      return;
    elsif v_billing_status in ('cancelled', 'completed')
       and v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null
       and v_period_end <= v_now then
      return query select 'expired'::text, 'paid'::text, v_period_start, v_period_end;
      return;
    else
      -- legacy_review, authorization_required, malformed active rows and
      -- unknown states never imply trial eligibility or public access.
      return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
      return;
    end if;
  end if;

  select claim.* into v_claim
    from private.site_account_trial_claims claim
   where claim.owner_user_id = v_owner;
  if found then
    if v_claim.claimed_project_id is distinct from p_project_id then
      return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
    elsif v_claim.trial_ends_at > v_now then
      return query select 'active'::text, 'trial'::text, v_claim.claimed_at, v_claim.trial_ends_at;
    else
      return query select 'expired'::text, 'trial'::text, v_claim.claimed_at, v_claim.trial_ends_at;
    end if;
    return;
  end if;

  -- Existing billing history, an earlier publication pointer, or an inactive
  -- account requires reconciliation. Only a genuinely new draft is eligible.
  if exists (
    select 1 from public.site_billing_accounts billing
     where billing.owner_user_id = v_owner
  ) or exists (
    select 1 from public.site_publications publication
     where publication.project_id = p_project_id
  ) or exists (
    select 1
      from public.site_projects other_project
      join public.site_publications other_publication
        on other_publication.project_id = other_project.id
     where other_project.owner_user_id = v_owner
       and other_project.id <> p_project_id
  ) or v_project_status is distinct from 'draft'
     or not coalesce((select private.is_active_account()), false) then
    return query select 'unavailable'::text, null::text, null::timestamptz, null::timestamptz;
    return;
  end if;

  return query select 'eligible'::text, 'trial'::text, null::timestamptz, null::timestamptz;
end;
$function$;
create trigger site_billing_trial_timestamps_immutable before update on public.site_billing_accounts for each row execute function private.prevent_site_billing_trial_reset();
create trigger site_billing_trial_on_first_publication after insert or update of is_published,project_id,owner_user_id,version_id on public.site_publications for each row execute function private.create_site_billing_trial_on_first_publication();

-- Public entitlement setting is projected for this focused fixture.
create table private.site_billing_enforcement_settings(singleton boolean primary key,public_enforcement_enabled boolean not null);
insert into private.site_billing_enforcement_settings values(true,true);
CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_project_status text;
  v_project_owner uuid;
  v_status text;
  v_first_published_at timestamptz;
  v_trial_ends_at timestamptz;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_grace_end timestamptz;
  v_last_payment_at timestamptz;
  v_subscription_id text;
  v_order_id text;
  v_payment_id text;
begin
  if p_project_id is null then return false; end if;

  select project.status, project.owner_user_id
    into v_project_status, v_project_owner
    from public.site_projects project
   where project.id = p_project_id;
  if not found or v_project_status is distinct from 'published' then return false; end if;

  -- Public visibility must use the same owner binding as the parent project.
  -- This also fails closed for any legacy publication row with mismatched ownership.
  if not exists (
    select 1
      from public.site_publications publication
      join public.site_versions version
        on version.id = publication.version_id
       and version.project_id = publication.project_id
     where publication.project_id = p_project_id
       and publication.owner_user_id = v_project_owner
       and publication.is_published = true
       and version.owner_user_id = v_project_owner
  ) then
    return false;
  end if;


  select billing.billing_status, billing.first_published_at, billing.trial_ends_at,
         billing.billing_period_start, billing.billing_period_end, billing.grace_ends_at,
         billing.last_payment_at, billing.razorpay_subscription_id,
         billing.razorpay_order_id, billing.razorpay_payment_id
    into v_status, v_first_published_at, v_trial_ends_at, v_period_start,
         v_period_end, v_grace_end, v_last_payment_at,
         v_subscription_id, v_order_id, v_payment_id
    from public.site_billing_accounts billing
   where billing.project_id = p_project_id
     and billing.owner_user_id = v_project_owner;

  if not found then return false; end if;

  -- Preserve all sites explicitly awaiting legacy reconciliation.
  -- Do not change this branch until grandfathering policy is approved.
  if v_status = 'legacy_review' then return true; end if;

  if v_status = 'trialing' then
    return v_first_published_at is not null
       and v_trial_ends_at is not null
       and v_trial_ends_at = v_first_published_at + interval '24 hours'
       and v_trial_ends_at > statement_timestamp();
  elsif v_status = 'active' then
    return coalesce((v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_period_end > statement_timestamp()
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null), false);
  elsif v_status = 'grace' then
    return coalesce((v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null
       and v_grace_end is not null
       and v_grace_end > statement_timestamp()), false);
  end if;

  -- authorization_required, authorized, paused, cancelled, unknown states and missing periods fail closed.
  return false;
end;
$function$;
CREATE OR REPLACE FUNCTION public.site_project_has_public_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_enabled boolean;
  v_project_status text;
  v_project_owner uuid;
  v_status text;
  v_first_published_at timestamptz;
  v_trial_ends_at timestamptz;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_grace_end timestamptz;
  v_last_payment_at timestamptz;
  v_subscription_id text;
  v_order_id text;
  v_payment_id text;
begin
  if p_project_id is null then return false; end if;

  select project.status, project.owner_user_id
    into v_project_status, v_project_owner
    from public.site_projects project
   where project.id = p_project_id;
  if not found or v_project_status is distinct from 'published' then return false; end if;

  -- Public visibility must use the same owner binding as the parent project.
  -- This also fails closed for any legacy publication row with mismatched ownership.
  if not exists (
    select 1
      from public.site_publications publication
      join public.site_versions version
        on version.id = publication.version_id
       and version.project_id = publication.project_id
     where publication.project_id = p_project_id
       and publication.owner_user_id = v_project_owner
       and publication.is_published = true
       and version.owner_user_id = v_project_owner
  ) then
    return false;
  end if;

  select settings.public_enforcement_enabled
    into v_enabled
    from private.site_billing_enforcement_settings settings
   where settings.singleton = true;

  -- Safe rollout switch: no change to existing public behavior until approved.
  if not coalesce(v_enabled, false) then return true; end if;

  select billing.billing_status, billing.first_published_at, billing.trial_ends_at,
         billing.billing_period_start, billing.billing_period_end, billing.grace_ends_at,
         billing.last_payment_at, billing.razorpay_subscription_id,
         billing.razorpay_order_id, billing.razorpay_payment_id
    into v_status, v_first_published_at, v_trial_ends_at, v_period_start,
         v_period_end, v_grace_end, v_last_payment_at,
         v_subscription_id, v_order_id, v_payment_id
    from public.site_billing_accounts billing
   where billing.project_id = p_project_id
     and billing.owner_user_id = v_project_owner;

  if not found then return false; end if;

  -- Preserve all sites explicitly awaiting legacy reconciliation.
  -- Do not change this branch until grandfathering policy is approved.
  if v_status = 'legacy_review' then return true; end if;

  if v_status = 'trialing' then
    return v_first_published_at is not null
       and v_trial_ends_at is not null
       and v_trial_ends_at = v_first_published_at + interval '24 hours'
       and v_trial_ends_at > statement_timestamp();
  elsif v_status = 'active' then
    return coalesce((v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_period_end > statement_timestamp()
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null), false);
  elsif v_status = 'grace' then
    return coalesce((v_last_payment_at is not null
       and v_period_start is not null
       and v_period_end is not null
       and v_period_end > v_period_start
       and v_subscription_id is null
       and v_order_id is not null
       and v_payment_id is not null
       and v_grace_end is not null
       and v_grace_end > statement_timestamp()), false);
  end if;

  -- authorization_required, authorized, paused, cancelled, unknown states and missing periods fail closed.
  return false;
end;
$function$;

-- Minimal legacy cleanup dependencies for exercising the actual deletion RPC.
-- These are synthetic shape-only fixture tables, not a reconstruction of their full schema.
create function auth.role() returns text language sql stable as $$select auth.jwt()->>'role'$$;
create schema storage;
create table public.profiles(id uuid primary key,platform_role text);
create table public.organizers(id uuid primary key,owner_user_id uuid);
create table public.events(id uuid primary key,organizer_id uuid);
create table public.registrations(id uuid primary key,organizer_id uuid,event_id uuid);
create table public.payment_evidence(id uuid primary key,organizer_id uuid,registration_id uuid,private_object_path text,reviewed_by uuid);
create table public.organizer_event_access(event_id uuid,user_id uuid,granted_by uuid);
create table public.audit_logs(organizer_id uuid,actor_user_id uuid);
create table public.organizer_applications(applicant_user_id uuid,reviewed_by uuid);
create table storage.objects(bucket_id text,name text);
CREATE OR REPLACE FUNCTION public.prepare_account_deletion(p_user_id uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth'
AS $function$
declare
  v_paths text[];
  v_existing private.account_deletion_jobs%rowtype;
  v_organizer_ids uuid[];
  v_event_ids uuid[];
  v_registration_ids uuid[];
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'target user is required' using errcode = '22004';
  end if;

  -- Serialize concurrent retries for the same account so no caller can
  -- observe an empty path list while another request is preparing the job.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  if exists (
    select 1 from public.profiles
    where id = p_user_id and platform_role = 'owner'
  ) then
    raise exception 'platform owner accounts are protected' using errcode = '42501';
  end if;

  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'target account does not exist' using errcode = 'P0002';
  end if;

  select * into v_existing
  from private.account_deletion_jobs
  where user_id = p_user_id
  for update;

  if found then
    return v_existing.object_paths;
  end if;

  select coalesce(array_agg(id), '{}'::uuid[])
  into v_organizer_ids
  from public.organizers
  where owner_user_id = p_user_id;

  select coalesce(array_agg(id), '{}'::uuid[])
  into v_event_ids
  from public.events
  where organizer_id = any(v_organizer_ids);

  select coalesce(array_agg(distinct r.id), '{}'::uuid[])
  into v_registration_ids
  from public.registrations r
  where r.organizer_id = any(v_organizer_ids)
     or r.event_id = any(v_event_ids);

  -- Include both metadata-linked evidence and any orphaned objects left
  -- behind by a failed compensating upload cleanup.
  select coalesce(array_agg(distinct object_path), '{}'::text[])
  into v_paths
  from (
    select pe.private_object_path as object_path
    from public.payment_evidence pe
    where (pe.organizer_id = any(v_organizer_ids)
       or pe.registration_id = any(v_registration_ids))
      and exists (
        select 1
        from unnest(v_organizer_ids) as owned_organizer_id
        where left(pe.private_object_path, length(owned_organizer_id::text) + 1)
          = owned_organizer_id::text || '/'
      )
    union
    select so.name as object_path
    from storage.objects so
    cross join unnest(v_organizer_ids) as organizer_id
    where so.bucket_id = 'payment-evidence'
      and left(so.name, length(organizer_id::text) + 1) = organizer_id::text || '/'
  ) collected_paths;

  insert into private.account_deletion_jobs(user_id, object_paths)
  values (p_user_id, v_paths);

  -- All relational cleanup below is one PostgreSQL transaction.
  delete from public.payment_evidence
  where organizer_id = any(v_organizer_ids)
     or registration_id = any(v_registration_ids);

  delete from public.registrations
  where id = any(v_registration_ids);

  delete from public.organizer_event_access
  where event_id = any(v_event_ids)
     or user_id = p_user_id
     or granted_by = p_user_id;

  delete from public.audit_logs
  where organizer_id = any(v_organizer_ids);

  delete from public.organizer_applications
  where applicant_user_id = p_user_id;

  update public.organizer_applications
  set reviewed_by = null
  where reviewed_by = p_user_id;

  update public.payment_evidence
  set reviewed_by = null
  where reviewed_by = p_user_id;

  update public.audit_logs
  set actor_user_id = null
  where actor_user_id = p_user_id;

  delete from public.events
  where id = any(v_event_ids);

  delete from public.organizers
  where id = any(v_organizer_ids);

  return v_paths;
end;
$function$;

-- Actual hosted Test upgrade functions, captured as schema only.
CREATE OR REPLACE FUNCTION private.calculate_site_upgrade_proration(p_source_amount_minor bigint, p_source_duration_seconds bigint, p_remaining_seconds bigint, p_target_amount_minor bigint)
 RETURNS TABLE(unused_credit_minor bigint, amount_due_minor bigint, remaining_seconds bigint)
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_remaining bigint;
  v_credit bigint;
begin
  if p_source_amount_minor is null or p_source_amount_minor <= 0
     or p_source_duration_seconds is null or p_source_duration_seconds <= 0
     or p_remaining_seconds is null or p_remaining_seconds < 0
     or p_target_amount_minor is null or p_target_amount_minor <= 0 then
    raise exception 'invalid_site_upgrade_proration_input' using errcode = '22023';
  end if;

  v_remaining := least(p_remaining_seconds, p_source_duration_seconds);
  -- All money is integer paise. Floor the credit; never over-credit.
  v_credit := least(
    p_target_amount_minor,
    (p_source_amount_minor * v_remaining) / p_source_duration_seconds
  );

  return query select v_credit, p_target_amount_minor - v_credit, v_remaining;
end;
$function$;
CREATE OR REPLACE FUNCTION public.fulfill_site_test_payment_upgrade_evidence(p_event_id text)
 RETURNS TABLE(applied boolean, upgrade_order_id uuid, project_id uuid, billing_period_start timestamp with time zone, billing_period_end timestamp with time zone, target_plan_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_event private.site_test_payment_upgrade_webhook_events%rowtype;
  v_order private.site_test_payment_upgrade_orders%rowtype;
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_version public.site_versions%rowtype;
  v_owner uuid;
  v_project uuid;
  v_now timestamptz := statement_timestamp();
  v_period_end timestamptz;
begin
  if p_event_id is null or length(btrim(p_event_id)) not between 1 and 128 then
    raise exception 'invalid_test_payment_upgrade_event_id' using errcode='22023';
  end if;

  select o.owner_user_id,o.project_id
    into v_owner,v_project
    from private.site_test_payment_upgrade_webhook_events e
    join private.site_test_payment_upgrade_orders o on o.id=e.upgrade_order_id
   where e.provider_event_id=btrim(p_event_id);
  if not found then
    raise exception 'test_payment_upgrade_evidence_not_found' using errcode='P0002';
  end if;

  -- Match account-deletion, checkout, and payment lock order.
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_project::text,0));

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
    join private.site_test_payment_upgrade_webhook_events e on e.upgrade_order_id=o.id
   where e.provider_event_id=btrim(p_event_id)
   for update of o;
  if not found or v_order.owner_user_id is distinct from v_owner
     or v_order.project_id is distinct from v_project then
    raise exception 'test_payment_upgrade_order_mismatch' using errcode='23514';
  end if;

  select e.* into v_event
    from private.site_test_payment_upgrade_webhook_events e
   where e.provider_event_id=btrim(p_event_id)
   for update;
  if not found or v_event.upgrade_order_id is distinct from v_order.id then
    raise exception 'test_payment_upgrade_evidence_invalid' using errcode='23514';
  end if;

  -- Idempotent replay: the exact already-finalized payment is a no-op.
  if v_order.status='paid' then
    if v_order.provider_payment_id is distinct from v_event.provider_payment_id then
      raise exception 'test_payment_upgrade_payment_id_collision' using errcode='23514';
    end if;
    -- A second verified delivery for the same already-paid order is a valid
    -- idempotent replay; mark this evidence row consumed as well.
    update private.site_test_payment_upgrade_webhook_events
       set processing_status='processed',
           processed_at=coalesce(processed_at,v_now)
     where provider_event_id=btrim(p_event_id)
       and processing_status in ('pending','retryable_failure');
    return query select false,v_order.id,v_order.project_id,
      v_order.paid_at,
      v_order.paid_at + make_interval(days=>v_order.target_duration_days),
      v_order.target_plan_id;
    return;
  end if;

  if v_order.status<>'created'
     or v_order.provider_order_id is null
     or v_order.amount_due_minor<=0
     or v_order.provider_payment_id is not null then
    raise exception 'test_payment_upgrade_order_not_created' using errcode='55000';
  end if;

  -- New-order release switches are checked at reservation time. A captured
  -- payment must still be fulfilled if an operator disables new Test Mode
  -- checkout after the provider has already captured the customer's payment.

  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id=v_order.project_id
     and b.owner_user_id=v_order.owner_user_id
   for update;
  if not found
     or v_billing.billing_status<>'active'
     or v_billing.billing_plan_id is distinct from v_order.source_plan_id
     or v_billing.amount_minor is distinct from v_order.source_amount_minor
     or v_billing.billing_period_start is distinct from v_order.source_period_start
     or v_billing.billing_period_end is distinct from v_order.source_period_end
     or v_billing.razorpay_order_id is distinct from v_order.source_razorpay_order_id
     or v_billing.razorpay_payment_id is distinct from v_order.source_razorpay_payment_id
     or v_billing.billing_period_end<=v_now then
    raise exception 'test_payment_upgrade_source_entitlement_changed' using errcode='55000';
  end if;

  if v_billing.razorpay_subscription_id is not null
     or v_billing.razorpay_plan_id is not null
     or v_billing.razorpay_subscription_status is not null then
    raise exception 'test_payment_upgrade_source_not_one_time' using errcode='55000';
  end if;

  select p.* into v_publication
    from public.site_publications p
   where p.project_id=v_order.project_id
     and p.owner_user_id=v_order.owner_user_id
     and p.is_published=true
   for update;
  if not found then
    raise exception 'test_payment_upgrade_published_site_missing' using errcode='55000';
  end if;

  select version.* into v_version
    from public.site_versions version
   where version.id=v_publication.version_id
     and version.project_id=v_order.project_id
     and version.owner_user_id=v_order.owner_user_id;
  if not found
     or v_version.package_id is distinct from v_order.package_id then
    raise exception 'test_payment_upgrade_template_identity_changed' using errcode='55000';
  end if;

  -- Check event evidence is tied to this exact provider order and payment.
  if v_event.provider_payment_id is null
     or v_event.processing_status not in ('pending','retryable_failure') then
    raise exception 'test_payment_upgrade_evidence_already_consumed' using errcode='55000';
  end if;

  -- The full target duration begins at successful finalization. Old unused
  -- value was already deducted from the checkout amount; it is not added to
  -- the new period.
  v_period_end := v_now + make_interval(days=>v_order.target_duration_days);

  update public.site_billing_accounts as billing
     set billing_status='active',
         amount_minor=v_order.target_amount_minor,
         currency='INR',
         pricing_version='dimw-test-one-time-v1',
         billing_plan_id=v_order.target_plan_id,
         razorpay_order_id=v_order.provider_order_id,
         razorpay_payment_id=v_event.provider_payment_id,
         billing_period_start=v_now,
         billing_period_end=v_period_end,
         grace_ends_at=null,
         cancel_at_period_end=false,
         cancellation_requested_at=null,
         cancelled_at=null,
         last_payment_at=v_now,
         razorpay_subscription_id=null,
         razorpay_plan_id=null,
         razorpay_subscription_status=null,
         updated_at=v_now
   where billing.project_id=v_order.project_id
     and billing.owner_user_id=v_order.owner_user_id;

  update private.site_test_payment_upgrade_orders
     set status='paid',
         provider_payment_id=v_event.provider_payment_id,
         paid_at=v_now,
         updated_at=v_now
   where id=v_order.id;

  update private.site_test_payment_upgrade_webhook_events
     set processing_status='processed',
         processed_at=v_now
   where provider_event_id=btrim(p_event_id);

  return query select true,v_order.id,v_order.project_id,v_now,v_period_end,v_order.target_plan_id;
end;
$function$;
CREATE OR REPLACE FUNCTION public.get_site_test_payment_upgrade_quote(p_project_id uuid, p_target_plan_id text)
 RETURNS TABLE(source_plan_id text, source_amount_minor integer, source_period_start timestamp with time zone, source_period_end timestamp with time zone, target_plan_id text, target_amount_minor integer, target_duration_days integer, unused_credit_minor bigint, amount_due_minor bigint, quote_as_of timestamp with time zone, package_id text, package_version text, schema_version integer, published_version_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_billing public.site_billing_accounts%rowtype;
  v_publication public.site_publications%rowtype;
  v_version public.site_versions%rowtype;
  v_now timestamptz := statement_timestamp();
  v_target_amount integer;
  v_target_days integer;
  v_source_days integer;
  v_expected_source_amount integer;
begin
  if v_owner is null then
    raise exception 'site_authentication_required' using errcode = '28000';
  end if;
  if p_project_id is null then
    raise exception 'test_payment_request_required' using errcode = '22023';
  end if;
  if not coalesce(private.is_active_account_for_write(), false) then
    raise exception 'account_unavailable' using errcode = '42501';
  end if;

  if p_target_plan_id = 'publish_1_month' then
    v_target_amount := 30000; v_target_days := 30;
  elsif p_target_plan_id = 'publish_3_months' then
    v_target_amount := 70000; v_target_days := 90;
  elsif p_target_plan_id = 'publish_6_months' then
    v_target_amount := 120000; v_target_days := 180;
  else
    raise exception 'unsupported_publishing_plan' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('site-test-payment:' || p_project_id::text, 0)
  );

  select b.* into v_billing
    from public.site_billing_accounts b
   where b.project_id = p_project_id
     and b.owner_user_id = v_owner
   for share;
  if not found
     or v_billing.billing_status <> 'active'
     or v_billing.razorpay_subscription_id is not null
     or v_billing.razorpay_plan_id is not null
     or v_billing.razorpay_subscription_status is not null
     or v_billing.billing_plan_id not in (
       'publish_1_month','publish_3_months','publish_6_months'
     )
     or v_billing.billing_period_start is null
     or v_billing.billing_period_end is null
     or v_billing.last_payment_at is null
     or v_billing.razorpay_order_id is null
     or v_billing.razorpay_payment_id is null then
    raise exception 'test_payment_upgrade_source_not_eligible' using errcode = '55000';
  end if;

  v_source_days := case v_billing.billing_plan_id
    when 'publish_1_month' then 30
    when 'publish_3_months' then 90
    when 'publish_6_months' then 180
  end;
  v_expected_source_amount := case v_billing.billing_plan_id
    when 'publish_1_month' then 30000
    when 'publish_3_months' then 70000
    when 'publish_6_months' then 120000
  end;

  -- A billing row alone is not sufficient proof of the source purchase.
  -- Accept the exact captured order from either the legacy one-time publishing
  -- ledger, the Test Mode first-purchase ledger plus its processed payment
  -- evidence, or a prior paid Test Mode upgrade. Test Mode first purchases do
  -- not live in site_publishing_orders, so that ledger alone is insufficient.
  if not exists (
    select 1
      from private.site_publishing_orders source_order
     where source_order.project_id = p_project_id
       and source_order.owner_user_id = v_owner
       and source_order.status = 'paid'
       and source_order.plan_id = v_billing.billing_plan_id
       and source_order.amount_minor = v_billing.amount_minor
       and source_order.currency = 'INR'
       and source_order.duration_days = v_source_days
       and source_order.provider_order_id = v_billing.razorpay_order_id
       and source_order.provider_payment_id = v_billing.razorpay_payment_id
       and source_order.paid_at is not null
       and source_order.paid_at <= v_now
  ) and not exists (
    select 1
      from private.site_test_payment_orders source_test_order
     where source_test_order.project_id = p_project_id
       and source_test_order.owner_user_id = v_owner
       and source_test_order.status = 'paid'
       and source_test_order.verification_status = 'verified'
       and source_test_order.plan_id = v_billing.billing_plan_id
       and source_test_order.amount_minor = v_billing.amount_minor
       and source_test_order.currency = 'INR'
       and source_test_order.duration_days = v_source_days
       and source_test_order.provider_order_id = v_billing.razorpay_order_id
       and source_test_order.provider_payment_id = v_billing.razorpay_payment_id
       and source_test_order.paid_at is not null
       and source_test_order.paid_at <= v_now
       and exists (
         select 1
           from private.site_test_payment_webhook_events source_evidence
          where source_evidence.order_id = source_test_order.id
            and source_evidence.provider_payment_id = source_test_order.provider_payment_id
            and source_evidence.processing_status = 'processed'
            and source_evidence.processed_at is not null
            and source_evidence.processed_at <= v_now
            and source_evidence.verification_source in ('checkout_api','webhook','reconciliation_api')
       )
  ) and not exists (
    -- A prior upgrade is also a valid source purchase for a later upgrade.
    -- The upgrade ledger records the target plan's full entitlement price,
    -- while amount_due_minor records only the prior upgrade's prorated charge.
    select 1
      from private.site_test_payment_upgrade_orders prior_upgrade
     where prior_upgrade.project_id = p_project_id
       and prior_upgrade.owner_user_id = v_owner
       and prior_upgrade.status = 'paid'
       and prior_upgrade.target_plan_id = v_billing.billing_plan_id
       and prior_upgrade.target_amount_minor = v_billing.amount_minor
       and prior_upgrade.target_duration_days = v_source_days
       and prior_upgrade.provider_order_id = v_billing.razorpay_order_id
       and prior_upgrade.provider_payment_id = v_billing.razorpay_payment_id
       and prior_upgrade.paid_at is not null
       and prior_upgrade.paid_at <= v_now
  ) then
    raise exception 'test_payment_upgrade_source_payment_evidence_missing' using errcode = '55000';
  end if;

  if v_billing.amount_minor is distinct from v_expected_source_amount
     or v_billing.billing_period_end
       is distinct from v_billing.billing_period_start + make_interval(days => v_source_days)
     or v_billing.billing_period_end <= v_now
     or v_target_amount <= v_billing.amount_minor then
    raise exception 'test_payment_upgrade_not_available' using errcode = '55000';
  end if;

  perform 1
    from public.site_projects project
   where project.id = p_project_id
     and project.owner_user_id = v_owner
     and project.status = 'published'
   for share;
  if not found then
    raise exception 'test_payment_upgrade_site_not_published' using errcode = '55000';
  end if;

  select p.* into v_publication
    from public.site_publications p
   where p.project_id = p_project_id
     and p.owner_user_id = v_owner
     and p.is_published = true
   for share;
  if not found then
    raise exception 'test_payment_upgrade_publication_required' using errcode = '55000';
  end if;

  select version.* into v_version
    from public.site_versions version
   where version.id = v_publication.version_id
     and version.project_id = p_project_id
     and version.owner_user_id = v_owner;
  if not found then
    raise exception 'test_payment_upgrade_template_identity_missing' using errcode = '55000';
  end if;

  return query
  select
    v_billing.billing_plan_id,
    v_billing.amount_minor,
    v_billing.billing_period_start,
    v_billing.billing_period_end,
    p_target_plan_id,
    v_target_amount,
    v_target_days,
    calculation.unused_credit_minor,
    calculation.amount_due_minor,
    v_now,
    v_version.package_id,
    v_version.package_version,
    v_version.schema_version,
    v_publication.version_id
  from private.calculate_site_upgrade_proration(
    v_billing.amount_minor::bigint,
    (extract(epoch from (v_billing.billing_period_end - v_billing.billing_period_start)))::bigint,
    greatest(0, floor(extract(epoch from (v_billing.billing_period_end - v_now)))::bigint),
    v_target_amount::bigint
  ) calculation;
end;
$function$;
CREATE OR REPLACE FUNCTION public.reconcile_site_test_payment_upgrade_provider_order(p_upgrade_order_id uuid, p_provider_order_id text, p_receipt text, p_amount_minor bigint, p_currency text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order private.site_test_payment_upgrade_orders%rowtype;
begin
  if p_upgrade_order_id is null
     or p_provider_order_id is null
     or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_receipt is null or p_amount_minor is null
     or p_currency is distinct from 'INR' then
    raise exception 'invalid_test_payment_upgrade_reconciliation' using errcode='22023';
  end if;

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found then
    raise exception 'test_payment_upgrade_order_not_found' using errcode='P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_order.owner_user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_order.project_id::text,0));

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id
   for update;

  if v_order.receipt is distinct from p_receipt
     or v_order.amount_due_minor is distinct from p_amount_minor then
    raise exception 'test_payment_upgrade_provider_order_mismatch' using errcode='23514';
  end if;

  if v_order.status='created' and v_order.provider_order_id=p_provider_order_id then
    return true;
  end if;
  if v_order.status not in ('reserved','provider_unknown')
     or (v_order.provider_order_id is not null and v_order.provider_order_id<>p_provider_order_id) then
    raise exception 'test_payment_upgrade_reconciliation_state_conflict' using errcode='55000';
  end if;

  update private.site_test_payment_upgrade_orders
     set provider_order_id=p_provider_order_id,status='created',updated_at=statement_timestamp()
   where id=v_order.id;
  return true;
end;
$function$;
CREATE OR REPLACE FUNCTION public.record_site_test_payment_upgrade_evidence(p_upgrade_order_id uuid, p_event_id text, p_provider_order_id text, p_provider_payment_id text, p_amount_minor bigint, p_currency text, p_event_created_at timestamp with time zone, p_payload_sha256 text, p_verification_source text DEFAULT 'checkout_api'::text)
 RETURNS TABLE(recorded boolean, duplicate_event boolean, upgrade_order_id uuid, duplicate_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order private.site_test_payment_upgrade_orders%rowtype;
  v_event private.site_test_payment_upgrade_webhook_events%rowtype;
  v_inserted integer := 0;
  v_duplicate boolean := false;
begin
  if p_upgrade_order_id is null
     or p_event_id is null or length(btrim(p_event_id)) not between 1 and 128
     or p_provider_order_id is null or p_provider_order_id !~ '^order_[A-Za-z0-9_-]{1,120}$'
     or p_provider_payment_id is null or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]{1,120}$'
     or p_amount_minor is null or p_amount_minor <= 0
     or p_currency is distinct from 'INR'
     or p_event_created_at is null
     or p_payload_sha256 is null or p_payload_sha256 !~ '^[0-9a-f]{64}$'
     or p_verification_source not in ('webhook','checkout_api','reconciliation_api') then
    raise exception 'invalid_test_payment_upgrade_evidence' using errcode='22023';
  end if;

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found
     or v_order.provider_order_id is distinct from p_provider_order_id
     or v_order.amount_due_minor is distinct from p_amount_minor
     or v_order.status not in ('created','paid') then
    raise exception 'test_payment_upgrade_evidence_order_mismatch' using errcode='23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_order.owner_user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||v_order.project_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('razorpay-payment:'||p_provider_payment_id,0));

  select o.* into v_order
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id
   for update;
  if not found or v_order.provider_order_id is distinct from p_provider_order_id
     or v_order.amount_due_minor is distinct from p_amount_minor then
    raise exception 'test_payment_upgrade_evidence_order_mismatch' using errcode='23514';
  end if;

  if exists (
    select 1 from private.site_test_payment_upgrade_webhook_events e
     where e.provider_payment_id=p_provider_payment_id
       and e.upgrade_order_id<>v_order.id
  ) then
    raise exception 'test_payment_upgrade_payment_collision' using errcode='23514';
  end if;

  insert into private.site_test_payment_upgrade_webhook_events(
    provider_event_id,upgrade_order_id,provider_payment_id,payload_sha256,
    event_created_at,verification_source
  ) values (
    btrim(p_event_id),v_order.id,p_provider_payment_id,p_payload_sha256,
    p_event_created_at,p_verification_source
  ) on conflict(provider_event_id) do nothing;
  get diagnostics v_inserted=row_count;

  select e.* into v_event
    from private.site_test_payment_upgrade_webhook_events e
   where e.provider_event_id=btrim(p_event_id)
   for update;
  if not found or v_event.upgrade_order_id is distinct from v_order.id
     or v_event.provider_payment_id is distinct from p_provider_payment_id
     or v_event.event_created_at is distinct from p_event_created_at
     or v_event.verification_source is distinct from p_verification_source
     or (p_verification_source='webhook' and v_event.payload_sha256 is distinct from p_payload_sha256) then
    raise exception 'test_payment_upgrade_event_collision' using errcode='23514';
  end if;

  if v_inserted=0 then
    update private.site_test_payment_upgrade_webhook_events
       set delivery_count=delivery_count+1
     where provider_event_id=btrim(p_event_id);
    v_duplicate:=true;
  end if;

  return query
  select true,v_duplicate,v_order.id,e.delivery_count
    from private.site_test_payment_upgrade_webhook_events e
   where e.provider_event_id=btrim(p_event_id);
end;
$function$;

-- PG17 disposable only; run after base constraints and before evidence seeds.
-- Direct external FK parents and their recursive FK targets, exact columns
-- and constraints. The existing auth.users fixture remains synthetic.
do $$begin if current_database()<>'bringmyweb_acl_fixture' or current_setting('server_version_num')::int not between 170000 and 179999 or to_regclass('private.finance_v2_refunds') is null then raise exception 'Disposable financial parent required';end if;end$$;
create table private."commercial_test_flex_prices" (
"package_id" text not null,
"revision" integer not null,
"daily_minor" integer not null,
"changed_by" uuid,
"reason" text not null,
"created_at" timestamp with time zone default clock_timestamp() not null,
"campaign_base_revision" integer,
"campaign_title" text,
"campaign_starts_at" timestamp with time zone,
"campaign_ends_at" timestamp with time zone
);
create table private."commercial_test_monthly_catalogue" (
"package_id" text not null,
"revision" integer not null,
"amount_minor" integer not null,
"created_at" timestamp with time zone default clock_timestamp() not null,
"changed_by" uuid,
"reason" text,
"campaign_base_revision" integer,
"campaign_title" text,
"campaign_starts_at" timestamp with time zone,
"campaign_ends_at" timestamp with time zone
);
create table private."commercial_test_upgrade_clearances" (
"id" uuid default gen_random_uuid() not null,
"reservation_id" uuid not null,
"verified_at" timestamp with time zone not null,
"facts" jsonb not null,
"evidence_digest" text not null
);
create table private."commercial_test_upgrade_submission_intents" (
"reservation_id" uuid not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_price_revisions" (
"package_id" text not null,
"days" integer not null,
"revision" integer not null,
"standard_minor" integer not null,
"first_minor" integer not null,
"created_at" timestamp with time zone default now() not null,
"changed_by" uuid
);
create table private."finance_v2_plan_revisions" (
"plan_id" uuid not null,
"revision" integer not null,
"label" text not null,
"days" integer not null,
"amount_minor" integer not null,
"first_amount_minor" integer,
"affiliate_bps" integer not null,
"enabled" boolean not null,
"reason" text not null,
"changed_by" uuid not null,
"changed_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_test_upgrade_reservations" (
"id" uuid default gen_random_uuid() not null,
"account_id" uuid not null,
"project_id" uuid not null,
"request_id" uuid not null,
"source_order_id" uuid not null,
"package_id" text not null,
"target_days" integer not null,
"target_revision" integer not null,
"target_amount_minor" integer not null,
"credit_minor" integer not null,
"amount_due_minor" integer not null,
"review" jsonb not null,
"created_at" timestamp with time zone not null,
"expires_at" timestamp with time zone not null
);
create table private."finance_v2_plans" (
"id" uuid default gen_random_uuid() not null,
"package_id" text not null,
"created_by" uuid not null,
"created_at" timestamp with time zone default clock_timestamp() not null
);
create table private."commercial_test_checkout_release" (
"singleton" boolean default true not null,
"enabled" boolean default false not null,
"pilot_account_id" uuid,
"pilot_until" timestamp with time zone
);
create table private."commercial_test_exception_checkout_release" (
"singleton" boolean default true not null,
"enabled" boolean default false not null
);
create table private."commercial_test_flex_release" (
"singleton" boolean default true not null,
"enabled" boolean default false not null
);
create table private."commercial_test_monthly_release" (
"singleton" boolean default true not null,
"enabled" boolean default false not null
);
create table private."finance_v2_billing_snapshot_release" (
"singleton" boolean default true not null,
"required" boolean default false not null
);
create table private."finance_v2_billing_snapshots" (
"order_id" uuid not null,
"billing_name" text not null,
"country_code" text not null,
"state_code" text not null,
"verified_email" text not null,
"profile_revision" bigint not null,
"recorded_at" timestamp with time zone default clock_timestamp() not null
);
create table private."finance_v2_refund_release" (
"singleton" boolean default true not null,
"target" text default 'Testing001'::text not null,
"enabled" boolean default false not null,
"withdrawal_cutover_ready" boolean default false not null,
"publishing_cutover_ready" boolean default false not null,
"provider_acceptance_ready" boolean default false not null,
"retention_ready" boolean default false not null,
"policy_ready" boolean default false not null,
"intake_ready" boolean default false not null
);
create table private."finance_v2_refund_policy_acceptances" (
"account_id" uuid not null,
"request_key" uuid not null,
"draft_id" uuid not null,
"plan_id" uuid not null,
"plan_revision" integer not null,
"draft_revision" bigint not null,
"amount_minor" integer not null,
"policy_version" text not null,
"accepted_at" timestamp with time zone default clock_timestamp() not null
);
alter table private."commercial_price_revisions" add constraint "commercial_price_revisions_check" CHECK (first_minor >= 50000 AND first_minor <= standard_minor);
alter table private."commercial_price_revisions" add constraint "commercial_price_revisions_days_check" CHECK (days = ANY (ARRAY[90, 365]));
alter table private."commercial_price_revisions" add constraint "commercial_price_revisions_package_id_check" CHECK (package_id = ANY (ARRAY['tpl_biostudio_v1'::text, 'tpl_skillbridge_education_v1'::text]));
alter table private."commercial_price_revisions" add constraint "commercial_price_revisions_pkey" PRIMARY KEY (package_id, days, revision);
alter table private."commercial_price_revisions" add constraint "commercial_price_revisions_revision_check" CHECK (revision > 0);
alter table private."commercial_price_revisions" add constraint "commercial_price_revisions_standard_minor_check" CHECK (standard_minor >= 50000 AND standard_minor <= 10000000);
alter table private."commercial_test_checkout_release" add constraint "commercial_checkout_pilot_pair" CHECK ((pilot_account_id IS NULL) = (pilot_until IS NULL));
alter table private."commercial_test_checkout_release" add constraint "commercial_test_checkout_release_pkey" PRIMARY KEY (singleton);
alter table private."commercial_test_checkout_release" add constraint "commercial_test_checkout_release_singleton_check" CHECK (singleton);
alter table private."commercial_test_exception_checkout_release" add constraint "commercial_test_exception_checkout_release_pkey" PRIMARY KEY (singleton);
alter table private."commercial_test_exception_checkout_release" add constraint "commercial_test_exception_checkout_release_singleton_check" CHECK (singleton);
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_check" CHECK ((revision = 1) = (changed_by IS NULL));
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_check1" CHECK (campaign_base_revision IS NULL AND campaign_title IS NULL AND campaign_starts_at IS NULL AND campaign_ends_at IS NULL OR campaign_base_revision IS NOT NULL AND campaign_base_revision < revision AND campaign_title IS NOT NULL AND length(campaign_title) >= 3 AND length(campaign_title) <= 80 AND campaign_starts_at IS NOT NULL AND campaign_ends_at IS NOT NULL AND campaign_ends_at > campaign_starts_at);
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_daily_minor_check" CHECK (daily_minor >= 1000 AND daily_minor <= 10000);
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_package_id_check" CHECK (package_id = ANY (ARRAY['tpl_biostudio_v1'::text, 'tpl_skillbridge_education_v1'::text]));
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_package_id_revision_daily_minor_key" UNIQUE (package_id, revision, daily_minor);
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_pkey" PRIMARY KEY (package_id, revision);
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_reason_check" CHECK (length(btrim(reason)) >= 8 AND length(btrim(reason)) <= 500);
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_revision_check" CHECK (revision > 0);
alter table private."commercial_test_flex_release" add constraint "commercial_test_flex_release_pkey" PRIMARY KEY (singleton);
alter table private."commercial_test_flex_release" add constraint "commercial_test_flex_release_singleton_check" CHECK (singleton);
alter table private."commercial_test_monthly_catalogue" add constraint "commercial_monthly_revision_audit" CHECK (revision = 1 AND changed_by IS NULL AND reason IS NULL OR changed_by IS NOT NULL AND reason IS NOT NULL AND length(btrim(reason)) >= 8 AND length(btrim(reason)) <= 500);
alter table private."commercial_test_monthly_catalogue" add constraint "commercial_test_monthly_catal_package_id_revision_amount_mi_key" UNIQUE (package_id, revision, amount_minor);
alter table private."commercial_test_monthly_catalogue" add constraint "commercial_test_monthly_catalogue_amount_minor_check" CHECK (amount_minor >= 1000 AND amount_minor <= 10000000);
alter table private."commercial_test_monthly_catalogue" add constraint "commercial_test_monthly_catalogue_check" CHECK (campaign_base_revision IS NULL AND campaign_title IS NULL AND campaign_starts_at IS NULL AND campaign_ends_at IS NULL OR campaign_base_revision IS NOT NULL AND campaign_base_revision < revision AND campaign_title IS NOT NULL AND length(campaign_title) >= 3 AND length(campaign_title) <= 80 AND campaign_starts_at IS NOT NULL AND campaign_ends_at IS NOT NULL AND campaign_ends_at > campaign_starts_at);
alter table private."commercial_test_monthly_catalogue" add constraint "commercial_test_monthly_catalogue_package_id_check" CHECK (package_id = ANY (ARRAY['tpl_biostudio_v1'::text, 'tpl_skillbridge_education_v1'::text]));
alter table private."commercial_test_monthly_catalogue" add constraint "commercial_test_monthly_catalogue_pkey" PRIMARY KEY (package_id, revision);
alter table private."commercial_test_monthly_catalogue" add constraint "commercial_test_monthly_catalogue_revision_check" CHECK (revision > 0);
alter table private."commercial_test_monthly_release" add constraint "commercial_test_monthly_release_pkey" PRIMARY KEY (singleton);
alter table private."commercial_test_monthly_release" add constraint "commercial_test_monthly_release_singleton_check" CHECK (singleton);
alter table private."commercial_test_upgrade_clearances" add constraint "commercial_test_upgrade_clearances_evidence_digest_check" CHECK (evidence_digest ~ '^[0-9a-f]{64}$'::text);
alter table private."commercial_test_upgrade_clearances" add constraint "commercial_test_upgrade_clearances_facts_check" CHECK (jsonb_typeof(facts) = 'array'::text);
alter table private."commercial_test_upgrade_clearances" add constraint "commercial_test_upgrade_clearances_pkey" PRIMARY KEY (id);
alter table private."commercial_test_upgrade_clearances" add constraint "commercial_test_upgrade_clearances_verified_at_check" CHECK (isfinite(verified_at));
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_account_id_request_id_key" UNIQUE (account_id, request_id);
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_amount_due_minor_check" CHECK (amount_due_minor > 0);
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_check" CHECK (amount_due_minor = (target_amount_minor - credit_minor));
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_check1" CHECK (expires_at > created_at AND expires_at <= (created_at + '00:10:00'::interval));
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_credit_minor_check" CHECK (credit_minor > 0);
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_pkey" PRIMARY KEY (id);
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_review_check" CHECK (jsonb_typeof(review) = 'object'::text);
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_target_amount_minor_check" CHECK (target_amount_minor >= 50000 AND target_amount_minor <= 10000000);
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_target_days_check" CHECK (target_days = ANY (ARRAY[90, 365]));
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_target_revision_check" CHECK (target_revision > 0);
alter table private."commercial_test_upgrade_submission_intents" add constraint "commercial_test_upgrade_submission_intents_pkey" PRIMARY KEY (reservation_id);
alter table private."finance_v2_billing_snapshot_release" add constraint "finance_v2_billing_snapshot_release_pkey" PRIMARY KEY (singleton);
alter table private."finance_v2_billing_snapshot_release" add constraint "finance_v2_billing_snapshot_release_singleton_check" CHECK (singleton);
alter table private."finance_v2_billing_snapshots" add constraint "finance_v2_billing_snapshots_billing_name_check" CHECK (char_length(billing_name) >= 1 AND char_length(billing_name) <= 120 AND billing_name = btrim(billing_name) AND billing_name !~ '[[:cntrl:]]'::text);
alter table private."finance_v2_billing_snapshots" add constraint "finance_v2_billing_snapshots_country_code_check" CHECK (country_code = 'IN'::text);
alter table private."finance_v2_billing_snapshots" add constraint "finance_v2_billing_snapshots_pkey" PRIMARY KEY (order_id);
alter table private."finance_v2_billing_snapshots" add constraint "finance_v2_billing_snapshots_profile_revision_check" CHECK (profile_revision > 0);
alter table private."finance_v2_billing_snapshots" add constraint "finance_v2_billing_snapshots_state_code_check" CHECK (state_code = ANY (ARRAY['01'::text, '02'::text, '03'::text, '04'::text, '05'::text, '06'::text, '07'::text, '08'::text, '09'::text, '10'::text, '11'::text, '12'::text, '13'::text, '14'::text, '15'::text, '16'::text, '17'::text, '18'::text, '19'::text, '20'::text, '21'::text, '22'::text, '23'::text, '24'::text, '26'::text, '27'::text, '29'::text, '30'::text, '31'::text, '32'::text, '33'::text, '34'::text, '35'::text, '36'::text, '37'::text, '38'::text]));
alter table private."finance_v2_billing_snapshots" add constraint "finance_v2_billing_snapshots_verified_email_check" CHECK (char_length(verified_email) >= 3 AND char_length(verified_email) <= 320 AND verified_email !~ '[[:cntrl:]]'::text);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_affiliate_bps_check" CHECK (affiliate_bps >= 0 AND affiliate_bps <= 5000);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_amount_minor_check" CHECK (amount_minor >= 1000 AND amount_minor <= 10000000);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_check" CHECK (first_amount_minor >= 1000 AND first_amount_minor <= amount_minor);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_days_check" CHECK (days >= 1 AND days <= 3650);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_label_check" CHECK (char_length(btrim(label)) >= 2 AND char_length(btrim(label)) <= 60);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_pkey" PRIMARY KEY (plan_id, revision);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_reason_check" CHECK (char_length(btrim(reason)) >= 8 AND char_length(btrim(reason)) <= 500);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_revision_check" CHECK (revision > 0);
alter table private."finance_v2_plans" add constraint "finance_v2_plans_package_id_check" CHECK (package_id = ANY (ARRAY['tpl_biostudio_v1'::text, 'tpl_skillbridge_education_v1'::text]));
alter table private."finance_v2_plans" add constraint "finance_v2_plans_pkey" PRIMARY KEY (id);
alter table private."finance_v2_refund_policy_acceptances" add constraint "finance_v2_refund_policy_acceptances_amount_minor_check" CHECK (amount_minor > 0);
alter table private."finance_v2_refund_policy_acceptances" add constraint "finance_v2_refund_policy_acceptances_pkey" PRIMARY KEY (account_id, request_key);
alter table private."finance_v2_refund_policy_acceptances" add constraint "finance_v2_refund_policy_acceptances_policy_version_check" CHECK (policy_version = ANY (ARRAY['refund-v1-72h'::text, 'refund-v2-72h-owner-exception'::text]));
alter table private."finance_v2_refund_release" add constraint "finance_v2_refund_release_check" CHECK (NOT enabled OR withdrawal_cutover_ready AND publishing_cutover_ready AND provider_acceptance_ready AND retention_ready AND policy_ready);
alter table private."finance_v2_refund_release" add constraint "finance_v2_refund_release_pkey" PRIMARY KEY (singleton);
alter table private."finance_v2_refund_release" add constraint "finance_v2_refund_release_singleton_check" CHECK (singleton);
alter table private."finance_v2_refund_release" add constraint "finance_v2_refund_release_target_check" CHECK (target = 'Testing001'::text);
alter table private."commercial_test_flex_prices" add constraint "commercial_test_flex_prices_package_id_campaign_base_revis_fkey" FOREIGN KEY (package_id, campaign_base_revision) REFERENCES private.commercial_test_flex_prices(package_id, revision);
alter table private."commercial_test_monthly_catalogue" add constraint "commercial_test_monthly_catal_package_id_campaign_base_rev_fkey" FOREIGN KEY (package_id, campaign_base_revision) REFERENCES private.commercial_test_monthly_catalogue(package_id, revision);
alter table private."commercial_test_upgrade_clearances" add constraint "commercial_test_upgrade_clearances_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_captures(reservation_id);
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reser_package_id_target_days_targe_fkey" FOREIGN KEY (package_id, target_days, target_revision) REFERENCES private.commercial_price_revisions(package_id, days, revision);
alter table private."commercial_test_upgrade_reservations" add constraint "commercial_test_upgrade_reservations_source_order_id_fkey" FOREIGN KEY (source_order_id) REFERENCES private.commercial_test_order_terms(order_id);
alter table private."commercial_test_upgrade_submission_intents" add constraint "commercial_test_upgrade_submission_intents_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_reservations(id);
alter table private."finance_v2_billing_snapshots" add constraint "finance_v2_billing_snapshots_order_id_fkey" FOREIGN KEY (order_id) REFERENCES private.finance_v2_orders(id);
alter table private."finance_v2_plan_revisions" add constraint "finance_v2_plan_revisions_plan_id_fkey" FOREIGN KEY (plan_id) REFERENCES private.finance_v2_plans(id);
alter table private."commercial_test_order_terms" add constraint "commercial_terms_flex_catalog_fk" FOREIGN KEY (package_id, flex_revision, flex_daily_minor) REFERENCES private.commercial_test_flex_prices(package_id, revision, daily_minor);
alter table private."commercial_test_order_terms" add constraint "commercial_terms_monthly_catalog_fk" FOREIGN KEY (package_id, monthly_revision, amount_minor) REFERENCES private.commercial_test_monthly_catalogue(package_id, revision, amount_minor);
alter table private."commercial_test_upgrade_activations" add constraint "commercial_test_upgrade_activations_clearance_id_fkey" FOREIGN KEY (clearance_id) REFERENCES private.commercial_test_upgrade_clearances(id);
alter table private."commercial_test_upgrade_provider_orders" add constraint "commercial_test_upgrade_provider_orders_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_submission_intents(reservation_id);
alter table private."commercial_test_upgrade_settlements" add constraint "commercial_test_upgrade_settl_package_id_target_days_targe_fkey" FOREIGN KEY (package_id, target_days, target_revision) REFERENCES private.commercial_price_revisions(package_id, days, revision);
alter table private."finance_v2_orders" add constraint "finance_v2_orders_plan_id_plan_revision_fkey" FOREIGN KEY (plan_id, plan_revision) REFERENCES private.finance_v2_plan_revisions(plan_id, revision);
alter table private."site_test_payment_orders" add constraint "site_test_order_owner_retention_fk" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table private."site_test_payment_orders" add constraint "site_test_order_project_retention_fk" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE SET NULL;
alter table private."site_test_payment_orders" add constraint "site_test_order_version_retention_fk" FOREIGN KEY (finalized_version_id) REFERENCES site_versions(id) ON DELETE SET NULL;
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_project_id_fkey" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE SET NULL;
alter table private."site_test_payment_upgrade_orders" add constraint "site_test_payment_upgrade_orders_published_version_id_fkey" FOREIGN KEY (published_version_id) REFERENCES site_versions(id) ON DELETE SET NULL;
insert into private.finance_v2_plans(id,package_id,created_by) values('84000000-0000-4000-8000-000000000002','tpl_skillbridge_education_v1','10000000-0000-4000-8000-000000000002');
insert into private.finance_v2_plan_revisions(plan_id,revision,label,days,amount_minor,first_amount_minor,affiliate_bps,enabled,reason,changed_by) values('84000000-0000-4000-8000-000000000002',1,'Synthetic plan',90,90000,null,0,true,'Synthetic plan revision','10000000-0000-4000-8000-000000000002');
\echo FINANCIAL_EXTERNAL_FK_DEPENDENCIES_PREPARED

-- Catalog-derived parent authorization must persist outside the quote test
-- savepoint; otherwise its rollback removes the RLS/ACL preparation.
do $financial_parent_acl$
declare n text; role_name text; obj oid;
begin
 foreach n in array array['commercial_test_flex_prices','commercial_test_monthly_catalogue','commercial_test_upgrade_clearances','commercial_test_upgrade_submission_intents','commercial_price_revisions','finance_v2_plan_revisions','commercial_test_upgrade_reservations','finance_v2_plans','commercial_test_checkout_release','commercial_test_exception_checkout_release','commercial_test_flex_release','commercial_test_monthly_release','finance_v2_billing_snapshot_release','finance_v2_billing_snapshots','finance_v2_refund_release','finance_v2_refund_policy_acceptances'] loop
  execute format('alter table private.%I enable row level security',n);
  execute format('revoke all on table private.%I from public,anon,authenticated,service_role',n);
  obj:=format('private.%I',n)::regclass;
  if not exists(select 1 from pg_class c where c.oid=obj and pg_get_userbyid(c.relowner)='postgres' and c.relacl::text='{postgres=arwdDxtm/postgres}' and c.relrowsecurity and not c.relforcerowsecurity)
    or exists(select 1 from pg_policy where polrelid=obj)
    or exists(select 1 from pg_attribute where attrelid=obj and attnum>0 and not attisdropped and attacl is not null)
  then raise exception 'Financial parent authorization parity mismatch: %',n;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,obj,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') or has_any_column_privilege(role_name,obj,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'Financial parent direct privilege: % %',n,role_name;end if;
  end loop;
 end loop;
end $financial_parent_acl$;

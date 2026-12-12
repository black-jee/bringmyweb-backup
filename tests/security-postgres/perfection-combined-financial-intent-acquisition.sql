-- Disposable PostgreSQL 17 only; direct dependency replay after write guards.
savepoint intent_acquisition_guard_replay;
create table private."bmw_affiliate_attributions" (
"referred_user_id" uuid not null,
"affiliate_id" uuid not null,
"attributed_at" timestamp with time zone default now() not null,
"expires_at" timestamp with time zone not null
);
alter table private."bmw_affiliate_attributions" enable row level security;
revoke all on private."bmw_affiliate_attributions" from public,anon,authenticated,service_role;
create table private."bmw_affiliate_program_settings" (
"singleton" boolean default true not null,
"enabled" boolean default false not null,
"withdrawals_enabled" boolean default false not null,
"operator_enabled" boolean default false not null
);
alter table private."bmw_affiliate_program_settings" enable row level security;
revoke all on private."bmw_affiliate_program_settings" from public,anon,authenticated,service_role;
create table private."bmw_affiliates" (
"id" uuid default gen_random_uuid() not null,
"owner_user_id" uuid not null,
"referral_code" text not null,
"status" text default 'pending'::text not null,
"created_at" timestamp with time zone default now() not null
);
alter table private."bmw_affiliates" enable row level security;
revoke all on private."bmw_affiliates" from public,anon,authenticated,service_role;
create table private."commercial_test_acquisitions" (
"account_id" uuid not null,
"order_id" uuid not null,
"purchase_kind" text not null,
"paid_at" timestamp with time zone,
"captured_affiliate_id" uuid,
"needs_review" boolean default false not null,
"rate_bps" integer default 2000 not null
);
alter table private."commercial_test_acquisitions" enable row level security;
revoke all on private."commercial_test_acquisitions" from public,anon,authenticated,service_role;
create table private."commercial_test_exception_rate_release" (
"singleton" boolean default true not null,
"enabled" boolean default false not null
);
alter table private."commercial_test_exception_rate_release" enable row level security;
revoke all on private."commercial_test_exception_rate_release" from public,anon,authenticated,service_role;
create table private."commercial_test_partner_rates" (
"id" bigint generated always as identity not null,
"affiliate_id" uuid not null,
"rate_bps" integer not null,
"starts_at" timestamp with time zone default clock_timestamp() not null,
"ends_at" timestamp with time zone,
"changed_by" uuid not null
);
alter table private."commercial_test_partner_rates" enable row level security;
revoke all on private."commercial_test_partner_rates" from public,anon,authenticated,service_role;
create table private."commercial_test_upgrade_reservation_cancels" (
"reservation_id" uuid not null,
"cancelled_at" timestamp with time zone default clock_timestamp() not null
);
alter table private."commercial_test_upgrade_reservation_cancels" enable row level security;
revoke all on private."commercial_test_upgrade_reservation_cancels" from public,anon,authenticated,service_role;
create table private."site_publishing_orders" (
"id" uuid default gen_random_uuid() not null,
"project_id" uuid,
"owner_user_id" uuid,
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
alter table private."site_publishing_orders" enable row level security;
revoke all on private."site_publishing_orders" from public,anon,authenticated,service_role;
create table private."commercial_test_exception_revocations" (
"kind" text not null,
"exception_id" uuid not null,
"revoked_by" uuid not null,
"revoked_at" timestamp with time zone not null,
"reason" text not null
);
alter table private."commercial_test_exception_revocations" enable row level security;
revoke all on private."commercial_test_exception_revocations" from public,anon,authenticated,service_role;
create table private."commercial_test_quotes" (
"id" uuid default gen_random_uuid() not null,
"account_id" uuid not null,
"project_id" uuid not null,
"draft_id" uuid not null,
"package_id" text not null,
"days" integer not null,
"revision" integer not null,
"due_minor" integer not null,
"renewal_minor" integer not null,
"price_reason" text not null,
"offer_id" uuid,
"created_at" timestamp with time zone not null,
"expires_at" timestamp with time zone not null,
"flex_daily_minor" integer,
"flex_revision" integer generated always as (
CASE
    WHEN (flex_daily_minor IS NOT NULL) THEN revision
    ELSE NULL::integer
END) stored,
"exception_discount_bps" integer,
"regular_days" integer generated always as (
CASE
    WHEN ((flex_daily_minor IS NULL) AND (price_reason <> 'monthly'::text)) THEN days
    ELSE NULL::integer
END) stored,
"regular_revision" integer generated always as (
CASE
    WHEN ((flex_daily_minor IS NULL) AND (price_reason <> 'monthly'::text)) THEN revision
    ELSE NULL::integer
END) stored,
"monthly_revision" integer generated always as (
CASE
    WHEN (price_reason = 'monthly'::text) THEN revision
    ELSE NULL::integer
END) stored
);
alter table private."commercial_test_quotes" enable row level security;
revoke all on private."commercial_test_quotes" from public,anon,authenticated,service_role;
create table private."commercial_test_reservations" (
"id" uuid default gen_random_uuid() not null,
"account_id" uuid not null,
"quote_id" uuid not null,
"request_id" uuid not null,
"status" text not null,
"created_at" timestamp with time zone default clock_timestamp() not null,
"expires_at" timestamp with time zone not null
);
alter table private."commercial_test_reservations" enable row level security;
revoke all on private."commercial_test_reservations" from public,anon,authenticated,service_role;
alter table private."bmw_affiliate_attributions" add constraint "bmw_affiliate_attributions_check" CHECK (expires_at > attributed_at AND expires_at <= (attributed_at + '30 days'::interval));
alter table private."bmw_affiliate_attributions" add constraint "bmw_affiliate_attributions_pkey" PRIMARY KEY (referred_user_id);
alter table private."bmw_affiliate_program_settings" add constraint "bmw_affiliate_program_settings_pkey" PRIMARY KEY (singleton);
alter table private."bmw_affiliate_program_settings" add constraint "bmw_affiliate_program_settings_singleton_check" CHECK (singleton);
alter table private."bmw_affiliate_program_settings" add constraint "bmw_affiliate_withdrawal_requires_program" CHECK (NOT withdrawals_enabled OR enabled);
alter table private."bmw_affiliates" add constraint "bmw_affiliates_owner_user_id_key" UNIQUE (owner_user_id);
alter table private."bmw_affiliates" add constraint "bmw_affiliates_pkey" PRIMARY KEY (id);
alter table private."bmw_affiliates" add constraint "bmw_affiliates_referral_code_check" CHECK (referral_code ~ '^[A-Z0-9]{12,32}$'::text);
alter table private."bmw_affiliates" add constraint "bmw_affiliates_referral_code_key" UNIQUE (referral_code);
alter table private."bmw_affiliates" add constraint "bmw_affiliates_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'active'::text, 'suspended'::text, 'closed'::text]));
alter table private."commercial_test_acquisitions" add constraint "commercial_test_acquisitions_pkey" PRIMARY KEY (account_id);
alter table private."commercial_test_acquisitions" add constraint "commercial_test_acquisitions_purchase_kind_check" CHECK (purchase_kind = ANY (ARRAY['publish'::text, 'upgrade'::text]));
alter table private."commercial_test_acquisitions" add constraint "commercial_test_acquisitions_rate_bps_check" CHECK (rate_bps >= 100 AND rate_bps <= 5000);
alter table private."commercial_test_exception_rate_release" add constraint "commercial_test_exception_rate_release_pkey" PRIMARY KEY (singleton);
alter table private."commercial_test_exception_rate_release" add constraint "commercial_test_exception_rate_release_singleton_check" CHECK (singleton);
alter table private."commercial_test_partner_rates" add constraint "commercial_test_partner_rates_check" CHECK (ends_at IS NULL OR ends_at > starts_at);
alter table private."commercial_test_partner_rates" add constraint "commercial_test_partner_rates_pkey" PRIMARY KEY (id);
alter table private."commercial_test_partner_rates" add constraint "commercial_test_partner_rates_rate_bps_check" CHECK (rate_bps >= 100 AND rate_bps <= 3000);
alter table private."commercial_test_upgrade_reservation_cancels" add constraint "commercial_test_upgrade_reservation_cancels_pkey" PRIMARY KEY (reservation_id);
alter table private."site_publishing_orders" add constraint "site_legacy_order_terminal_detachment" CHECK ((status = ANY (ARRAY['paid'::text, 'failed'::text])) OR owner_user_id IS NOT NULL AND project_id IS NOT NULL);
alter table private."site_publishing_orders" add constraint "site_publishing_order_plan_amount_check" CHECK (plan_id = 'publish_1_month'::text AND amount_minor = 30000 AND duration_days = 30 OR plan_id = 'publish_3_months'::text AND amount_minor = 70000 AND duration_days = 90 OR plan_id = 'publish_6_months'::text AND amount_minor = 120000 AND duration_days = 180);
alter table private."site_publishing_orders" add constraint "site_publishing_order_provider_refs_check" CHECK ((status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'failed'::text])) AND provider_order_id IS NULL AND provider_payment_id IS NULL AND paid_at IS NULL OR status = 'created'::text AND provider_order_id IS NOT NULL AND provider_payment_id IS NULL AND paid_at IS NULL OR status = 'paid'::text AND provider_order_id IS NOT NULL AND provider_payment_id IS NOT NULL AND paid_at IS NOT NULL);
alter table private."site_publishing_orders" add constraint "site_publishing_orders_amount_minor_check" CHECK (amount_minor = ANY (ARRAY[30000, 70000, 120000]));
alter table private."site_publishing_orders" add constraint "site_publishing_orders_currency_check" CHECK (currency = 'INR'::text);
alter table private."site_publishing_orders" add constraint "site_publishing_orders_duration_days_check" CHECK (duration_days = ANY (ARRAY[30, 90, 180]));
alter table private."site_publishing_orders" add constraint "site_publishing_orders_pkey" PRIMARY KEY (id);
alter table private."site_publishing_orders" add constraint "site_publishing_orders_plan_id_check" CHECK (plan_id = ANY (ARRAY['publish_1_month'::text, 'publish_3_months'::text, 'publish_6_months'::text]));
alter table private."site_publishing_orders" add constraint "site_publishing_orders_provider_order_id_key" UNIQUE (provider_order_id);
alter table private."site_publishing_orders" add constraint "site_publishing_orders_provider_payment_id_key" UNIQUE (provider_payment_id);
alter table private."site_publishing_orders" add constraint "site_publishing_orders_receipt_key" UNIQUE (receipt);
alter table private."site_publishing_orders" add constraint "site_publishing_orders_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'requesting'::text, 'provider_unknown'::text, 'created'::text, 'paid'::text, 'failed'::text]));
alter table private."commercial_test_exception_revocations" add constraint "commercial_test_exception_revocations_kind_check" CHECK (kind = ANY (ARRAY['offer'::text, 'rate'::text]));
alter table private."commercial_test_exception_revocations" add constraint "commercial_test_exception_revocations_pkey" PRIMARY KEY (kind, exception_id);
alter table private."commercial_test_exception_revocations" add constraint "commercial_test_exception_revocations_reason_check" CHECK (length(btrim(reason)) >= 8 AND length(btrim(reason)) <= 500);
alter table private."commercial_test_quotes" add constraint "commercial_quote_exact_kind" CHECK ((price_reason = ANY (ARRAY['personal'::text, 'introductory'::text, 'standard'::text])) AND flex_daily_minor IS NULL AND exception_discount_bps IS NULL AND (days = ANY (ARRAY[90, 365])) AND due_minor >= 50000 OR price_reason = 'flex'::text AND exception_discount_bps IS NULL AND flex_daily_minor IS NOT NULL AND flex_daily_minor >= 1000 AND flex_daily_minor <= 10000 AND days >= 1 AND days <= 30 AND due_minor = (days * flex_daily_minor) AND renewal_minor = due_minor AND offer_id IS NULL OR price_reason = 'exceptional'::text AND flex_daily_minor IS NULL AND (days = ANY (ARRAY[90, 365])) AND exception_discount_bps IS NOT NULL AND exception_discount_bps >= 1 AND exception_discount_bps <= 9000 AND renewal_minor >= 50000 AND renewal_minor <= 10000000 AND due_minor::numeric = ceil(renewal_minor::numeric * (10000 - exception_discount_bps)::numeric / 10000::numeric) OR price_reason = 'monthly'::text AND days = 30 AND flex_daily_minor IS NULL AND exception_discount_bps IS NULL AND offer_id IS NULL AND due_minor = renewal_minor AND due_minor >= 1000 AND due_minor <= 10000000);
alter table private."commercial_test_quotes" add constraint "commercial_quote_offer_identity" CHECK ((price_reason = ANY (ARRAY['personal'::text, 'exceptional'::text])) = (offer_id IS NOT NULL));
alter table private."commercial_test_quotes" add constraint "commercial_test_quotes_check" CHECK (renewal_minor >= due_minor);
alter table private."commercial_test_quotes" add constraint "commercial_test_quotes_check1" CHECK (expires_at > created_at);
alter table private."commercial_test_quotes" add constraint "commercial_test_quotes_pkey" PRIMARY KEY (id);
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_account_id_request_id_key" UNIQUE (account_id, request_id);
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_pkey" PRIMARY KEY (id);
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_status_check" CHECK (status = ANY (ARRAY['reserved'::text, 'cancelled'::text, 'expired'::text, 'submitted'::text]));
alter table private."bmw_affiliate_attributions" add constraint "bmw_affiliate_attributions_affiliate_id_fkey" FOREIGN KEY (affiliate_id) REFERENCES private.bmw_affiliates(id);
alter table private."commercial_test_partner_rates" add constraint "commercial_test_partner_rates_affiliate_id_fkey" FOREIGN KEY (affiliate_id) REFERENCES private.bmw_affiliates(id);
alter table private."commercial_test_upgrade_reservation_cancels" add constraint "commercial_test_upgrade_reservation_cancels_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES private.commercial_test_upgrade_reservations(id);
alter table private."site_publishing_orders" add constraint "site_legacy_order_owner_retention_fk" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table private."site_publishing_orders" add constraint "site_legacy_order_project_retention_fk" FOREIGN KEY (project_id) REFERENCES site_projects(id) ON DELETE SET NULL;
alter table private."commercial_test_quotes" add constraint "commercial_quote_flex_catalog_fk" FOREIGN KEY (package_id, flex_revision, flex_daily_minor) REFERENCES private.commercial_test_flex_prices(package_id, revision, daily_minor);
alter table private."commercial_test_quotes" add constraint "commercial_quote_monthly_catalog_fk" FOREIGN KEY (package_id, monthly_revision, due_minor) REFERENCES private.commercial_test_monthly_catalogue(package_id, revision, amount_minor);
alter table private."commercial_test_quotes" add constraint "commercial_quote_regular_catalog_fk" FOREIGN KEY (package_id, regular_days, regular_revision) REFERENCES private.commercial_price_revisions(package_id, days, revision);
alter table private."commercial_test_quotes" add constraint "commercial_test_quotes_account_id_fkey" FOREIGN KEY (account_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_account_id_fkey" FOREIGN KEY (account_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table private."commercial_test_reservations" add constraint "commercial_test_reservations_quote_id_fkey" FOREIGN KEY (quote_id) REFERENCES private.commercial_test_quotes(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX commercial_test_one_reservation ON private.commercial_test_reservations USING btree (account_id) WHERE (status = 'reserved'::text);
CREATE OR REPLACE FUNCTION private.commercial_test_assert_new_intent(p_owner uuid, p_project uuid, p_reservation uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_bound_here boolean; v_has_history boolean;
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

 if exists(select 1 from private.commercial_test_access_bindings b where b.account_id=p_owner and b.project_id<>p_project) then
   raise exception 'access_account_already_bound' using errcode='55000';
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

 -- Never bind a new site when this account has paid/trial/publication history elsewhere.
 -- Grandfather existing bound sites: no deletion, cancellation or forced migration of historic sites.
 select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner and c.claimed_project_id=p_project)
 or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner and b.project_id=p_project)
 or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner and pub.project_id=p_project)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.project_id=p_project and o.status='paid')
 into v_bound_here;
 if not v_bound_here then
   select exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
   or exists(select 1 from public.site_billing_accounts b where b.owner_user_id=p_owner)
   or exists(select 1 from public.site_publications pub where pub.owner_user_id=p_owner)
   or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=p_owner and o.status='paid')
   or exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner)
   into v_has_history;
   if v_has_history then raise exception 'commercial_account_already_bound_to_site' using errcode='55000'; end if;
 end if;
end $function$;
revoke all on function private.commercial_test_assert_new_intent(p_owner uuid, p_project uuid, p_reservation uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_exception_rate_at(p_affiliate uuid, p_at timestamp with time zone)
 RETURNS TABLE(exception_id uuid, rate_bps integer)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select e.id,e.rate_bps from private.commercial_test_exception_rates e
 where e.affiliate_id=p_affiliate and e.starts_at<=p_at and (e.ends_at is null or p_at<e.ends_at)
 and not exists(select 1 from private.commercial_test_exception_revocations r where r.kind='rate' and r.exception_id=e.id and r.revoked_at<=p_at)
 order by e.starts_at desc,e.id desc limit 1
$function$;
revoke all on function private.commercial_test_exception_rate_at(p_affiliate uuid, p_at timestamp with time zone) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_rate_at(partner uuid, at_time timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce((select r.rate_bps from private.commercial_test_partner_rates r where r.affiliate_id=partner
   and r.starts_at<=at_time and (r.ends_at is null or at_time<r.ends_at)
   order by r.starts_at desc,r.id desc limit 1),2000);
$function$;
revoke all on function private.commercial_test_rate_at(partner uuid, at_time timestamp with time zone) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_record_test_acquisition()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare kind text:=tg_argv[0]; partner uuid; needs_manual_review boolean; snap private.commercial_test_affiliate_snapshots%rowtype; first_evidence timestamptz; observed_payments int;
begin
 if new.status is distinct from 'paid' or new.owner_user_id is null then return new; end if;
 needs_manual_review:=new.paid_at is null;
 if kind='publish' then
   if new.commercial_terms_id is not null then
     select * into strict snap from private.commercial_test_affiliate_snapshots s
       where s.order_id=new.id and s.account_id=new.owner_user_id;
     partner:=snap.affiliate_id;
     select min(e.event_created_at),count(distinct e.provider_payment_id)::int into first_evidence,observed_payments
       from private.site_test_payment_webhook_events e where e.order_id=new.id
       and e.verification_source in ('webhook','checkout_api','reconciliation_api')
       and e.processing_status in ('received','processed');
     -- Event observation is not a guaranteed provider capture timestamp. An event after
     -- referral expiry or before attribution requires review rather than automatic credit.
     if snap.eligibility='referred' and (first_evidence is null or observed_payments<>1
       or first_evidence<snap.attribution_at or first_evidence>snap.attribution_expires_at
       or first_evidence>new.paid_at) then needs_manual_review:=true; end if;
   else
     select affiliate_id into partner from private.bmw_affiliate_attributions
       where referred_user_id=new.owner_user_id and attributed_at<=new.created_at and new.paid_at<=expires_at;
   end if;
 end if;
 insert into private.commercial_test_acquisitions as a(account_id,order_id,purchase_kind,paid_at,captured_affiliate_id,needs_review)
 values(new.owner_user_id,new.id,kind,new.paid_at,partner,needs_manual_review)
 on conflict(account_id) do update set needs_review=true
 where not a.needs_review and (a.order_id,a.purchase_kind)<>(excluded.order_id,excluded.purchase_kind)
 and (excluded.paid_at is null or excluded.paid_at<=a.paid_at);
 return new;
end $function$;
revoke all on function private.commercial_record_test_acquisition() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_freeze_affiliate()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare partner uuid; rate int; exceptional uuid; attributed timestamptz; expires timestamptz; eligibility text:='direct';
begin
 -- Same owner barrier as acquisition and referral writes. No attribution lookup at fulfillment.
 perform pg_advisory_xact_lock(hashtextextended(new.account_id::text,0));
 if exists(select 1 from private.commercial_test_acquisitions a where a.account_id=new.account_id)
 or exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=new.account_id and o.status='paid')
 or exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=new.account_id and o.status='paid')
 or exists(select 1 from private.site_publishing_orders o where o.owner_user_id=new.account_id and o.status='paid') then
   eligibility:='prior_purchase';
 else
   if exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
     select a.id,t.attributed_at,t.expires_at into partner,attributed,expires
     from private.bmw_affiliate_attributions t join private.bmw_affiliates a on a.id=t.affiliate_id
     join auth.users u on u.id=a.owner_user_id
     where t.referred_user_id=new.account_id and t.attributed_at<=new.frozen_at and t.expires_at>new.frozen_at
      and a.owner_user_id<>new.account_id and a.status='active'
      and (u.banned_until is null or u.banned_until<=new.frozen_at)
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
      and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id)
     for share of t,a;
   end if;
   if partner is not null then
     perform pg_advisory_xact_lock(hashtextextended('commercial-exception-rate:'||partner::text,0));
     if exists(select 1 from private.commercial_test_exception_rate_release where singleton and enabled) then
       select e.exception_id,e.rate_bps into exceptional,rate from private.commercial_test_exception_rate_at(partner,new.frozen_at) e;
     end if;
     if exceptional is null then rate:=private.commercial_test_rate_at(partner,new.frozen_at);end if;
     eligibility:='referred';
   end if;
 end if;
 insert into private.commercial_test_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,attribution_at,attribution_expires_at,frozen_at,eligibility,exception_rate_id)
 values(new.order_id,new.account_id,partner,rate,attributed,expires,new.frozen_at,eligibility,exceptional);
 return new;
end $function$;
revoke all on function private.commercial_test_freeze_affiliate() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.commercial_test_guard_new_order()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare open_new boolean; open_old boolean; r_id uuid; t private.commercial_test_order_terms%rowtype;
begin
 open_new:=case tg_argv[0] when 'upgrade' then new.status in ('reserved','provider_unknown','created')
   else new.status in ('pending','requesting','provider_unknown','created') end;
 if tg_op='UPDATE' then
   open_old:=case tg_argv[0] when 'upgrade' then old.status in ('reserved','provider_unknown','created')
     else old.status in ('pending','requesting','provider_unknown','created') end;
   if open_old and open_new then
     if new.owner_user_id is distinct from old.owner_user_id or new.project_id is distinct from old.project_id then
       raise exception 'commercial_open_intent_identity_immutable' using errcode='23514';
     end if;
     return new; -- provider attachment, reconciliation, and ordinary retries remain allowed.
   end if;
   if open_new and not open_old then
     raise exception 'commercial_terminal_intent_cannot_reopen' using errcode='55000';
   end if;
   return new;
 end if;
 if not open_new then return new; end if;
 if tg_argv[0]='test' then
   -- Only the exact frozen commercial order may convert its own reservation.
   if new.commercial_terms_id is not null then
     select * into strict t from private.commercial_test_order_terms ct where ct.order_id=new.commercial_terms_id;
     if t.order_id is distinct from new.id or t.account_id is distinct from new.owner_user_id
       or t.project_id is distinct from new.project_id or t.request_id is distinct from new.client_request_id then
       raise exception 'commercial_intent_terms_mismatch' using errcode='23514';
     end if;
     r_id:=t.reservation_id;
   end if;
 end if;
 perform private.commercial_test_assert_new_intent(new.owner_user_id,new.project_id,r_id);
 return new;
end $function$;
revoke all on function private.commercial_test_guard_new_order() from public,anon,authenticated,service_role;
CREATE TRIGGER commercial_test_freeze_affiliate AFTER INSERT ON private.commercial_test_order_terms FOR EACH ROW EXECUTE FUNCTION private.commercial_test_freeze_affiliate();
CREATE TRIGGER commercial_test_first_publish AFTER INSERT OR UPDATE OF status ON private.site_test_payment_orders FOR EACH ROW WHEN (new.status = 'paid'::text) EXECUTE FUNCTION private.commercial_record_test_acquisition('publish');
CREATE TRIGGER commercial_test_guard_new_order BEFORE INSERT OR UPDATE OF status, owner_user_id, project_id ON private.site_test_payment_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_new_order('test');
CREATE TRIGGER commercial_test_first_upgrade AFTER INSERT OR UPDATE OF status ON private.site_test_payment_upgrade_orders FOR EACH ROW WHEN (new.status = 'paid'::text) EXECUTE FUNCTION private.commercial_record_test_acquisition('upgrade');
CREATE TRIGGER commercial_test_guard_new_order BEFORE INSERT OR UPDATE OF status, owner_user_id, project_id ON private.site_test_payment_upgrade_orders FOR EACH ROW EXECUTE FUNCTION private.commercial_test_guard_new_order('upgrade');
insert into private.site_studio_schema_installation_state(singleton,ready,verified_at,verification_reference) values(true,true,now(),'disposable fixture');
do $intent_acquisition$
declare
 u uuid:='10000000-0000-4000-8000-000000000003';other uuid:='10000000-0000-4000-8000-000000000002';partner_owner uuid:='10000000-0000-4000-8000-000000000004';
 p uuid:='20000000-0000-4000-8000-000000000002';foreign_project uuid:='20000000-0000-4000-8000-000000000001';v uuid:='30000000-0000-4000-8000-000000000002';pkg text:='tpl_biostudio_v1';
 affiliate uuid:='84000000-0000-4000-8000-000000000050';rate_id uuid:='84000000-0000-4000-8000-000000000051';o uuid:='84000000-0000-4000-8000-000000000052';up uuid:='84000000-0000-4000-8000-000000000053';
 q uuid:=gen_random_uuid();r uuid:=gen_random_uuid();req uuid:=gen_random_uuid();paid timestamptz:=now();prior_paid timestamptz:=now()-interval '1 minute';
begin
 begin
  insert into private.site_test_payment_orders(project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(foreign_project,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-intent-foreign');
  raise exception 'Foreign project order accepted';
 exception when insufficient_privilege then if sqlerrm<>'commercial_intent_project_not_owned' then raise;end if;end;
 begin
  insert into private.site_test_payment_orders(project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(foreign_project,other,gen_random_uuid(),'publish_1_month',30000,30,'fixture-intent-open-upgrade');
  raise exception 'Unresolved submitted upgrade did not block new order';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'commercial_upgrade_submission_requires_resolution' then raise;end if;end;
 -- The earlier owner-authorization fixture deliberately suspended actor 001.
 -- Keep that denial state intact and use a distinct active synthetic partner.
 if not exists(select 1 from auth.users where id='10000000-0000-4000-8000-000000000001' and raw_app_meta_data->>'account_suspended'='true') then raise exception 'Suspended owner fixture not preserved';end if;
 insert into auth.users(id,raw_app_meta_data) values(partner_owner,'{}'::jsonb);
 if not exists(select 1 from auth.users where id=partner_owner and banned_until is null and coalesce(raw_app_meta_data->>'account_suspended','false')='false') or exists(select 1 from private.account_deletion_jobs where user_id=partner_owner) then raise exception 'Active referral partner fixture unavailable';end if;
 insert into private.bmw_affiliate_program_settings(singleton,enabled) values(true,true);
 insert into private.bmw_affiliates(id,owner_user_id,referral_code,status) values(affiliate,partner_owner,'SYNTHETICFIXTURE50','active');
 insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at) values(u,affiliate,now()-interval '1 day',now()+interval '1 day');
 if private.commercial_test_rate_at(affiliate,now())<>2000 then raise exception 'Default affiliate rate mismatch';end if;
 insert into private.commercial_test_exception_rate_release(singleton,enabled) values(true,true);
 insert into private.commercial_test_exception_rates(id,affiliate_id,rate_bps,reason,created_by,starts_at,ends_at) values(rate_id,affiliate,3500,'Synthetic exception rate',partner_owner,now()-interval '1 day',now()+interval '1 day');
 insert into private.commercial_price_revisions(package_id,days,revision,standard_minor,first_minor) values(pkg,90,1,90000,90000);
 insert into private.commercial_test_quotes(id,account_id,project_id,draft_id,package_id,days,revision,due_minor,renewal_minor,price_reason,created_at,expires_at) values(q,u,p,v,pkg,90,1,90000,90000,'standard',now(),now()+interval '5 minutes');
 insert into private.commercial_test_reservations(id,account_id,quote_id,request_id,status,expires_at) values(r,u,q,req,'reserved',now()+interval '5 minutes');
 begin
  insert into private.site_test_payment_orders(project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-intent-other-reservation');
  raise exception 'Unrelated open reservation did not block legacy order';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'commercial_existing_reservation_requires_resolution' then raise;end if;end;
 set constraints private.commercial_test_order_terms_order_id_fkey deferred;
 insert into private.commercial_test_order_terms(order_id,reservation_id,quote_id,request_id,account_id,project_id,draft_id,package_id,revision,plan_id,duration_days,amount_minor,renewal_minor,currency,payment_mode,price_reason,frozen_at) values(o,r,q,req,u,p,v,pkg,1,'commercial_test_90d',90,90000,90000,'INR','test','standard',now());
 if not exists(select 1 from private.commercial_test_affiliate_snapshots s where s.order_id=o and s.account_id=u and s.affiliate_id=affiliate and s.eligibility='referred' and s.rate_bps=3500 and s.exception_rate_id=rate_id) then raise exception 'Exact frozen attribution missing';end if;
 insert into private.site_test_payment_orders(id,project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt,commercial_terms_id) values(o,p,u,req,'commercial_test_90d',90000,90,'fixture-acquisition-source',o);
 set constraints private.commercial_test_order_terms_order_id_fkey immediate;
 update private.commercial_test_reservations set status='submitted' where id=r;
 begin
  insert into private.site_test_payment_orders(project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-intent-duplicate');
  raise exception 'Duplicate open order accepted';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'commercial_existing_order_requires_resolution' then raise;end if;end;
 begin
  update private.site_test_payment_orders set project_id=foreign_project where id=o;
  raise exception 'Open order rebound to another project';
 exception when check_violation then if sqlerrm<>'commercial_open_intent_identity_immutable' then raise;end if;end;
 insert into private.commercial_test_exception_revocations(kind,exception_id,revoked_by,revoked_at,reason) values('rate',rate_id,partner_owner,now(),'Synthetic revocation');
 if exists(select 1 from private.commercial_test_exception_rate_at(affiliate,now())) then raise exception 'Revoked exception rate still active';end if;
 update private.site_test_payment_orders set status='requesting' where id=o;
 update private.site_test_payment_orders set status='created',provider_order_id='order_fixture_acquisition' where id=o;
 insert into private.commercial_test_settlements(order_id,provider_order_id,provider_payment_id,version_id,duration_days,starts_at,expires_at,paid_at,coverage_starts_at) values(o,'order_fixture_acquisition','pay_fixture_acquisition',v,90,paid,paid+interval '2160 hours',paid,paid);
 insert into private.site_test_payment_webhook_events(provider_event_id,order_id,provider_payment_id,payload_sha256,event_created_at,processing_status,verification_source,processed_at) values('evt_fixture_acquisition',o,'pay_fixture_acquisition',repeat('d',64),paid,'processed','webhook',paid);
 update private.site_test_payment_orders set status='paid',provider_payment_id='pay_fixture_acquisition',verification_status='verified',webhook_status='processed',paid_at=paid,finalized_version_id=v,finalized_published_at=paid where id=o;
 if not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=u and a.order_id=o and a.purchase_kind='publish' and a.captured_affiliate_id=affiliate and not a.needs_review and a.paid_at=paid) then raise exception 'First verified purchase acquisition absent';end if;
 if not exists(select 1 from private.commercial_test_affiliate_snapshots s where s.order_id=o and s.rate_bps=3500 and s.exception_rate_id=rate_id) then raise exception 'Frozen attribution changed after revocation';end if;
 begin
  update private.site_test_payment_orders set status='pending',paid_at=null where id=o;
  raise exception 'Terminal base order reopened';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'commercial_terminal_intent_cannot_reopen' then raise;end if;end;
 -- Isolate competing legacy acquisition case; retain clean source for full activation replay.
 begin
 insert into private.site_test_payment_upgrade_orders(id,project_id,owner_user_id,client_request_id,source_plan_id,source_amount_minor,source_period_start,source_period_end,source_razorpay_order_id,source_razorpay_payment_id,target_plan_id,target_amount_minor,target_duration_days,unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,package_id,package_version,schema_version,published_version_id,receipt) values(up,p,u,gen_random_uuid(),'publish_1_month',30000,now()-interval '1 day',now()+interval '29 days','order_fixture_acq_old','pay_fixture_acq_old','publish_3_months',70000,90,10000,60000,now(),now()+interval '5 minutes',pkg,'1.0.0',1,v,'fixture-acquisition-upgrade');
 begin
  insert into private.site_test_payment_orders(project_id,owner_user_id,client_request_id,plan_id,amount_minor,duration_days,receipt) values(p,u,gen_random_uuid(),'publish_1_month',30000,30,'fixture-intent-upgrade-open');
  raise exception 'Existing legacy upgrade did not block base order';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'commercial_existing_order_requires_resolution' then raise;end if;end;
 update private.site_test_payment_upgrade_orders set status='created',provider_order_id='order_fixture_acq_upgrade' where id=up;
 update private.site_test_payment_upgrade_orders set status='paid',provider_payment_id='pay_fixture_acq_upgrade',paid_at=prior_paid where id=up;
 if not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=u and a.order_id=o and a.purchase_kind='publish' and a.needs_review and a.captured_affiliate_id=affiliate) then raise exception 'Competing earlier upgrade replaced or failed to flag original acquisition';end if;
 begin
  update private.site_test_payment_upgrade_orders set status='reserved',paid_at=null where id=up;
  raise exception 'Terminal upgrade reopened';
 exception when object_not_in_prerequisite_state then if sqlerrm<>'commercial_terminal_intent_cannot_reopen' then raise;end if;end;
 raise exception using errcode='P7101',message='rollback competing synthetic upgrade';
 exception when sqlstate 'P7101' then null;end;
 if not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=u and a.order_id=o and not a.needs_review) or exists(select 1 from private.site_test_payment_upgrade_orders where id=up) then raise exception 'Competing acquisition fixture failed to roll back';end if;
end $intent_acquisition$;
-- Independent Testing001 authorization parity, catalog-only evidence.
-- Assert the replay has no implicit PUBLIC, application-role, or column grants.
do $intent_acl$
declare n text; role_name text; obj oid; matches integer;
begin
 foreach n in array array['bmw_affiliate_attributions','bmw_affiliate_program_settings','bmw_affiliates','commercial_test_acquisitions','commercial_test_exception_rate_release','commercial_test_partner_rates','commercial_test_upgrade_reservation_cancels','site_publishing_orders','commercial_test_exception_revocations','commercial_test_quotes','commercial_test_reservations'] loop
  select c.oid into strict obj from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='private' and c.relname=n and c.relkind='r';
  if not exists(select 1 from pg_class c where c.oid=obj and pg_get_userbyid(c.relowner)='postgres'
    and c.relacl::text='{postgres=arwdDxtm/postgres}' and c.relrowsecurity and not c.relforcerowsecurity)
    or exists(select 1 from pg_policy where polrelid=obj)
    or exists(select 1 from pg_attribute where attrelid=obj and attnum>0 and not attisdropped and attacl is not null)
  then raise exception 'Intent parent authorization parity mismatch: %',n; end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,obj,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
      or has_any_column_privilege(role_name,obj,'SELECT,INSERT,UPDATE,REFERENCES')
   then raise exception 'Intent parent role privilege: % %',n,role_name; end if;
  end loop;
 end loop;
 foreach n in array array['commercial_test_assert_new_intent','commercial_test_exception_rate_at','commercial_test_rate_at','commercial_record_test_acquisition','commercial_test_freeze_affiliate','commercial_test_guard_new_order'] loop
  select count(*) into matches from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='private' and p.proname=n;
  if matches<>1 then raise exception 'Missing or ambiguous intent function: %',n;end if;
  select p.oid into strict obj from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='private' and p.proname=n;
  if not exists(select 1 from pg_proc p where p.oid=obj and pg_get_userbyid(p.proowner)='postgres' and p.proacl::text='{postgres=X/postgres}')
  then raise exception 'Intent function ACL mismatch: %',n;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,obj,'EXECUTE') then raise exception 'Intent function role privilege: % %',n,role_name;end if;
  end loop;
 end loop;
end $intent_acl$;
\ir perfection-combined-financial-upgrade-activation.sql
rollback to savepoint intent_acquisition_guard_replay;
\echo INTENT_FREEZE_AND_ACQUISITION_GUARDS_PREPARED

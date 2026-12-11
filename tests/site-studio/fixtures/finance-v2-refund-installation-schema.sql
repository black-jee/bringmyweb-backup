-- Schema-only snapshot for isolated candidate installation tests; Testing001, 2026-12-11.
-- No data, credentials, actual auth records, triggers, defaults or preexisting FK/check constraints.
-- Existing definitions are copied to check replacement fingerprints; baseline
-- body checking disabled ONLY during fixture setup, since other old dependencies
-- are intentionally not restored. New candidate SQL compiles with checks enabled.
create schema private;
create schema auth;
create schema storage;
create role anon;
create role authenticated;
create role service_role;
create table auth.users (instance_id uuid, id uuid, aud character varying(255), role character varying(255), email character varying(255), encrypted_password character varying(255), email_confirmed_at timestamp with time zone, invited_at timestamp with time zone, confirmation_token character varying(255), confirmation_sent_at timestamp with time zone, recovery_token character varying(255), recovery_sent_at timestamp with time zone, email_change_token_new character varying(255), email_change character varying(255), email_change_sent_at timestamp with time zone, last_sign_in_at timestamp with time zone, raw_app_meta_data jsonb, raw_user_meta_data jsonb, is_super_admin boolean, created_at timestamp with time zone, updated_at timestamp with time zone, phone text, phone_confirmed_at timestamp with time zone, phone_change text, phone_change_token character varying(255), phone_change_sent_at timestamp with time zone, confirmed_at timestamp with time zone, email_change_token_current character varying(255), email_change_confirm_status smallint, banned_until timestamp with time zone, reauthentication_token character varying(255), reauthentication_sent_at timestamp with time zone, is_sso_user boolean, deleted_at timestamp with time zone, is_anonymous boolean, UNIQUE (phone), PRIMARY KEY (id));
create table private.account_deletion_jobs (user_id uuid, object_paths text[], created_at timestamp with time zone, site_asset_paths text[], storage_cleanup_completed_at timestamp with time zone, storage_cleanup_manifest_md5 text, PRIMARY KEY (user_id));
create table private.bmw_affiliate_payouts (id uuid, affiliate_id uuid, amount_minor bigint, currency text, status text, requested_at timestamp with time zone, paid_at timestamp with time zone, bank_reference text, UNIQUE (bank_reference), UNIQUE (id, affiliate_id), PRIMARY KEY (id));
create table private.bmw_affiliates (id uuid, owner_user_id uuid, referral_code text, status text, created_at timestamp with time zone, UNIQUE (owner_user_id), PRIMARY KEY (id), UNIQUE (referral_code));
create table private.bmw_test_affiliate_destinations (affiliate_id uuid, vpa text, status text, updated_at timestamp with time zone, reviewed_by uuid, PRIMARY KEY (affiliate_id));
create table private.bmw_test_affiliate_payouts (id uuid, affiliate_id uuid, vpa text, amount_minor bigint, status text, requested_at timestamp with time zone, paid_at timestamp with time zone, reviewed_by uuid, reference text, PRIMARY KEY (id), UNIQUE (reference));
create table private.finance_v2_captures (order_id uuid, provider_order_id text, provider_payment_id text, amount_minor integer, currency text, provider_created_at timestamp with time zone, evidence_sha256 text, recorded_at timestamp with time zone, PRIMARY KEY (order_id), UNIQUE (provider_order_id), UNIQUE (provider_payment_id));
create table private.finance_v2_checkout_release (singleton boolean, enabled boolean, pilot_account_id uuid, pilot_until timestamp with time zone, provider_ready boolean, fulfillment_ready boolean, cutover_ready boolean, legacy_new_orders_retired boolean, legacy_renewal_ready boolean, global_customer_checkout boolean, owner_switch_revision integer, PRIMARY KEY (singleton));
create table private.finance_v2_commission_cost_reviews (order_id uuid, revision integer, captured_minor integer, sales_tax_minor integer, gateway_cost_minor integer, rate_bps integer, net_base_minor integer, commission_minor bigint, evidence_reference text, reason text, reviewed_by uuid, reviewed_at timestamp with time zone, PRIMARY KEY (order_id, revision));
create table private.finance_v2_first_acquisitions (account_id uuid, order_id uuid, affiliate_id uuid, rate_bps integer, eligibility text, captured_minor integer, capture_at timestamp with time zone, recorded_at timestamp with time zone, UNIQUE (order_id), PRIMARY KEY (account_id));
create table private.finance_v2_legacy_bindings (order_id uuid, account_id uuid, project_id uuid, package_id text, source_order_id uuid, anchor jsonb, prior_billing jsonb, order_snapshot jsonb, bound_at timestamp with time zone, PRIMARY KEY (order_id));
create table private.finance_v2_legacy_carryovers (order_id uuid, source_order_id uuid, observation_id uuid, PRIMARY KEY (order_id), UNIQUE (source_order_id));
create table private.finance_v2_legacy_observations (id uuid, order_id uuid, evidence_hash text, observed_at timestamp with time zone, UNIQUE (order_id, id), PRIMARY KEY (id));
create table private.finance_v2_offer_bindings (order_id uuid, account_id uuid, plan_id uuid, offer_revision_id uuid, amount_minor integer, bound_at timestamp with time zone, PRIMARY KEY (order_id));
create table private.finance_v2_orders (id uuid, account_id uuid, project_id uuid, draft_id uuid, draft_revision bigint, package_id text, plan_id uuid, plan_revision integer, request_id uuid, plan_label text, duration_days integer, amount_minor integer, regular_minor integer, price_reason text, affiliate_bps integer, currency text, payment_mode text, created_at timestamp with time zone, status text, cancelled_at timestamp with time zone, UNIQUE (account_id, request_id), PRIMARY KEY (id));
create table private.finance_v2_payment_review (order_id uuid, captured_minor integer, refunded_minor bigint, remaining_minor bigint, refund_count bigint, review_status text, has_dispute_history boolean, review_required boolean);
create table private.finance_v2_pending_disputes (event_id text, order_id uuid, dispute_id text, provider_order_id text, provider_payment_id text, captured_minor integer, disputed_minor integer, deducted_minor integer, currency text, event_kind text, provider_status text, provider_event_at timestamp with time zone, payload_sha256 text, recorded_at timestamp with time zone, PRIMARY KEY (event_id));
create table private.finance_v2_plan_revisions (plan_id uuid, revision integer, label text, days integer, amount_minor integer, first_amount_minor integer, affiliate_bps integer, enabled boolean, reason text, changed_by uuid, changed_at timestamp with time zone, PRIMARY KEY (plan_id, revision));
create table private.finance_v2_provider_orders (order_id uuid, receipt text, status text, provider_order_id text, claimed_at timestamp with time zone, PRIMARY KEY (order_id), UNIQUE (provider_order_id), UNIQUE (receipt));
create table private.finance_v2_provider_review_observations (order_id uuid, reason text, evidence_sha256 text, observed_at timestamp with time zone, PRIMARY KEY (order_id, reason, evidence_sha256));
create table private.finance_v2_publication_recovery_consents (order_id uuid, draft_revision bigint, account_id uuid, project_id uuid, draft_id uuid, confirmed_at timestamp with time zone, PRIMARY KEY (order_id, draft_revision));
create table private.finance_v2_refunds (refund_id text, order_id uuid, provider_payment_id text, amount_minor integer, currency text, provider_created_at timestamp with time zone, evidence_sha256 text, recorded_at timestamp with time zone, PRIMARY KEY (refund_id));
create table private.finance_v2_settlements (order_id uuid, account_id uuid, project_id uuid, package_id text, version_id uuid, starts_at timestamp with time zone, expires_at timestamp with time zone, coverage_starts_at timestamp with time zone, fulfilled_at timestamp with time zone, prior_order_id uuid, PRIMARY KEY (order_id));
create table private.finance_v2_test_payout_approvals (order_id uuid, approval_revision integer, cost_revision integer, affiliate_id uuid, amount_minor bigint, test_destination text, approved_by uuid, approved_at timestamp with time zone, PRIMARY KEY (order_id, approval_revision));
create table private.finance_v2_test_payout_receipts (order_id uuid, approval_revision integer, reference text, amount_minor bigint, recorded_by uuid, recorded_at timestamp with time zone, PRIMARY KEY (order_id), UNIQUE (reference));
create table private.finance_v2_withdrawal_items (request_id uuid, order_id uuid, cost_revision integer, amount_minor bigint, approval_revision integer, released_at timestamp with time zone, PRIMARY KEY (request_id, order_id));
create table private.finance_v2_withdrawal_requests (id uuid, affiliate_id uuid, amount_minor bigint, destination text, status text, requested_at timestamp with time zone, approved_at timestamp with time zone, reviewed_by uuid, closed_at timestamp with time zone, reference text, reason text, PRIMARY KEY (id), UNIQUE (reference));
create table private.platform_problem_report_events (id bigint, report_id uuid, site_project_id uuid, published_version_id uuid, event_type text, previous_status text, new_status text, actor_user_id uuid, created_at timestamp with time zone, expires_at timestamp with time zone, PRIMARY KEY (id));
create table private.platform_problem_report_rate_limits (scope text, bucket_key text, window_started_at timestamp with time zone, request_count integer, site_project_id uuid, expires_at timestamp with time zone, PRIMARY KEY (scope, bucket_key, window_started_at));
create table private.platform_problem_reports (id uuid, site_project_id uuid, published_version_id uuid, site_slug_snapshot text, category text, page_path text, description text, contact_email text, status text, created_at timestamp with time zone, updated_at timestamp with time zone, resolved_at timestamp with time zone, retention_expires_at timestamp with time zone, PRIMARY KEY (id));
create table private.site_account_trial_claims (owner_user_id uuid, claimed_project_id uuid, claimed_at timestamp with time zone, trial_ends_at timestamp with time zone, created_at timestamp with time zone, PRIMARY KEY (owner_user_id));
create table private.site_billing_agreements (id uuid, project_id uuid, owner_user_id uuid, agreement_version text, agreement_sha256 text, pricing_version text, amount_minor integer, currency text, tax_treatment text, representative_role text, representative_confirmation boolean, accepted_at timestamp with time zone, created_at timestamp with time zone, UNIQUE (project_id, owner_user_id, agreement_version, agreement_sha256), PRIMARY KEY (id));
create table private.site_customer_review_rate_limits (project_id uuid, window_started_at timestamp with time zone, request_count integer, PRIMARY KEY (project_id, window_started_at));
create table private.site_customer_reviews (id uuid, project_id uuid, owner_user_id uuid, site_slug_snapshot text, author_name text, author_email text, rating smallint, review_text text, status text, created_at timestamp with time zone, moderated_at timestamp with time zone, moderated_by uuid, PRIMARY KEY (id));
create table private.site_customer_support_tickets (id uuid, owner_user_id uuid, project_id uuid, project_name_snapshot text, project_slug_snapshot text, category text, subject text, message text, status text, created_at timestamp with time zone, updated_at timestamp with time zone, resolved_at timestamp with time zone, test_refund_payment_id text, PRIMARY KEY (id), UNIQUE (test_refund_payment_id));
create table private.site_enquiry_rate_limits (project_id uuid, window_started_at timestamp with time zone, request_count integer, PRIMARY KEY (project_id, window_started_at));
create table private.site_entitlement_notifications (id bigint, owner_user_id uuid, project_id uuid, event_key text, entitlement_expires_at timestamp with time zone, title text, message text, source text, created_at timestamp with time zone, read_at timestamp with time zone, created_by uuid, PRIMARY KEY (id));
create table private.site_form_rate_limits (project_id uuid, window_started_at timestamp with time zone, request_count integer, PRIMARY KEY (project_id, window_started_at));
create table private.site_legal_acceptances (owner_user_id uuid, project_id uuid, draft_id uuid, revision bigint, policy_version text, policy_sha256 text, accepted_at timestamp with time zone, PRIMARY KEY (owner_user_id, project_id, draft_id, revision, policy_version));
create table private.site_legal_cases (case_id uuid, project_id uuid, reason_code text, receipt_reference text, received_at timestamp with time zone, registered_at timestamp with time zone, registered_by uuid, review_deadline timestamp with time zone, review_status text, review_revision bigint, UNIQUE (case_id, project_id, reason_code), PRIMARY KEY (case_id), UNIQUE (receipt_reference));
create table private.site_legal_publication_holds (version_id uuid, project_id uuid, held_at timestamp with time zone, reason text, PRIMARY KEY (version_id));
create table private.site_legal_restrictions (case_id uuid, project_id uuid, reason_code text, opened_by uuid, opened_at timestamp with time zone, decision_reference text, released_by uuid, released_at timestamp with time zone, release_reference text, PRIMARY KEY (case_id));
create table private.site_publishing_orders (id uuid, project_id uuid, owner_user_id uuid, plan_id text, amount_minor integer, currency text, duration_days integer, receipt text, provider_order_id text, provider_payment_id text, status text, created_at timestamp with time zone, provider_order_created_at timestamp with time zone, paid_at timestamp with time zone, client_request_id uuid, provider_request_started_at timestamp with time zone, PRIMARY KEY (id), UNIQUE (provider_order_id), UNIQUE (provider_payment_id), UNIQUE (receipt));
create table private.site_r2_abandoned_retry (project_id uuid, asset_id text, last_attempt_at timestamp with time zone, PRIMARY KEY (project_id, asset_id));
create table private.site_r2_asset_reservations (project_id uuid, asset_id text, owner_user_id uuid, reserved_bytes bigint, state text, cleanup_claim uuid, created_at timestamp with time zone, stored_at timestamp with time zone, PRIMARY KEY (project_id, asset_id));
create table private.site_r2_orphan_jobs (project_id uuid, asset_id text, last_attempt_at timestamp with time zone, claim uuid, PRIMARY KEY (project_id, asset_id));
create table private.site_r2_permanent_fences (project_id uuid, asset_id text, claim uuid, confirmed boolean, UNIQUE (claim), PRIMARY KEY (project_id, asset_id));
create table private.site_r2_retired_keys (project_id uuid, asset_id text, PRIMARY KEY (project_id, asset_id));
create table private.site_test_payment_lane_settings (singleton boolean, enabled boolean, fixture_project_id uuid, fixture_owner_user_id uuid, updated_at timestamp with time zone, PRIMARY KEY (singleton));
create table private.site_test_payment_orders (id uuid, project_id uuid, owner_user_id uuid, client_request_id uuid, plan_id text, amount_minor integer, currency text, duration_days integer, receipt text, provider_order_id text, provider_payment_id text, status text, verification_status text, webhook_status text, duplicate_event_count integer, created_at timestamp with time zone, updated_at timestamp with time zone, provider_order_created_at timestamp with time zone, checkout_verified_at timestamp with time zone, webhook_received_at timestamp with time zone, webhook_processed_at timestamp with time zone, paid_at timestamp with time zone, finalized_version_id uuid, finalized_published_at timestamp with time zone, replaced_by uuid, commercial_terms_id uuid, UNIQUE (owner_user_id, project_id, client_request_id), PRIMARY KEY (id), UNIQUE (provider_order_id), UNIQUE (provider_payment_id), UNIQUE (receipt));
create table private.site_test_payment_upgrade_orders (id uuid, project_id uuid, owner_user_id uuid, client_request_id uuid, source_plan_id text, source_amount_minor integer, source_period_start timestamp with time zone, source_period_end timestamp with time zone, source_razorpay_order_id text, source_razorpay_payment_id text, target_plan_id text, target_amount_minor integer, target_duration_days integer, unused_credit_minor bigint, amount_due_minor bigint, quote_as_of timestamp with time zone, quote_expires_at timestamp with time zone, package_id text, package_version text, schema_version integer, published_version_id uuid, receipt text, provider_order_id text, status text, provider_payment_id text, paid_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone, UNIQUE (owner_user_id, project_id, client_request_id), PRIMARY KEY (id), UNIQUE (provider_order_id), UNIQUE (provider_payment_id), UNIQUE (receipt));
create table public.site_billing_accounts (project_id uuid, owner_user_id uuid, billing_status text, first_published_at timestamp with time zone, trial_ends_at timestamp with time zone, amount_minor integer, currency text, pricing_version text, tax_treatment text, razorpay_subscription_id text, razorpay_plan_id text, razorpay_subscription_status text, billing_period_start timestamp with time zone, billing_period_end timestamp with time zone, grace_ends_at timestamp with time zone, cancel_at_period_end boolean, cancellation_requested_at timestamp with time zone, cancelled_at timestamp with time zone, last_payment_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone, last_webhook_event_at timestamp with time zone, last_webhook_event_id text, last_webhook_event_priority smallint, completed_at timestamp with time zone, billing_plan_id text, razorpay_order_id text, razorpay_payment_id text, PRIMARY KEY (project_id), UNIQUE (razorpay_subscription_id));
create table public.site_drafts (id uuid, project_id uuid, owner_user_id uuid, revision bigint, package_id text, package_version text, schema_version integer, document jsonb, created_at timestamp with time zone, updated_at timestamp with time zone, PRIMARY KEY (id), UNIQUE (project_id));
create table public.site_enquiries (id uuid, project_id uuid, version_id uuid, owner_user_id uuid, sender_name text, sender_email text, sender_phone text, message text, created_at timestamp with time zone, PRIMARY KEY (id));
create table public.site_form_submissions (id uuid, project_id uuid, site_version_id uuid, owner_user_id uuid, privacy_config_version_id uuid, form_id text, form_version text, form_title_snapshot text, answers_snapshot jsonb, summary_snapshot jsonb, consent_choices jsonb, submission_key text, status text, submitted_at timestamp with time zone, expires_at timestamp with time zone, retention_anchor_pending boolean, PRIMARY KEY (id), UNIQUE (project_id, submission_key));
create table public.site_package_releases (package_id text, package_version text, schema_version integer, is_active boolean, created_at timestamp with time zone, PRIMARY KEY (package_id, package_version, schema_version));
create table public.site_privacy_config_versions (id uuid, project_id uuid, site_version_id uuid, owner_user_id uuid, form_id text, form_version text, notice_version text, config_snapshot jsonb, config_hash text, created_at timestamp with time zone, PRIMARY KEY (id), UNIQUE (site_version_id, form_id, form_version));
create table public.site_privacy_draft_configs (id uuid, project_id uuid, owner_user_id uuid, form_id text, form_version text, config jsonb, updated_at timestamp with time zone, PRIMARY KEY (id), UNIQUE (project_id, form_id, form_version));
create table public.site_projects (id uuid, owner_user_id uuid, name text, slug text, status text, created_at timestamp with time zone, updated_at timestamp with time zone, PRIMARY KEY (id), UNIQUE (slug));
create table public.site_publications (project_id uuid, version_id uuid, owner_user_id uuid, is_published boolean, published_at timestamp with time zone, updated_at timestamp with time zone, PRIMARY KEY (project_id));
create table public.site_versions (id uuid, project_id uuid, owner_user_id uuid, version_number integer, package_id text, package_version text, schema_version integer, document jsonb, created_at timestamp with time zone, PRIMARY KEY (id), UNIQUE (project_id, version_number));
create table storage.objects (id uuid, bucket_id text, name text, owner uuid, created_at timestamp with time zone, updated_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb, path_tokens text[], version text, owner_id text, user_metadata jsonb, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean, PRIMARY KEY (id));
set check_function_bodies=off;
CREATE OR REPLACE FUNCTION auth.jwt()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select 
    coalesce(
        nullif(current_setting('request.jwt.claim', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')
    )::jsonb
$function$;

CREATE OR REPLACE FUNCTION auth.uid()
 RETURNS uuid
 LANGUAGE sql
 STABLE
AS $function$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$function$;

CREATE OR REPLACE FUNCTION private.bmw_test_affiliate_my_active()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid;
begin
 if not coalesce(private.is_active_account_for_write(),false) or not exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 select id into a from private.bmw_affiliates where owner_user_id=auth.uid() and status='active';
 if a is null then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('bmw-affiliate:'||a::text,0));
 if not exists(select 1 from private.bmw_affiliates where id=a and status='active') then raise exception 'test_affiliate_access_denied' using errcode='42501';end if;
 return a;
end $function$;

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

CREATE OR REPLACE FUNCTION private.commercial_test_has_access_pass(p_account uuid, p_project uuid, p_package text, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.commercial_test_access_claims c
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id
 join public.site_projects s on s.id=c.project_id and s.owner_user_id=c.account_id
 join auth.users u on u.id=c.account_id
 where c.account_id=p_account and c.project_id=p_project and c.package_id=p_package
 and (u.banned_until is null or u.banned_until<=p_at) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
 and not exists(select 1 from private.account_deletion_jobs j where j.user_id=c.account_id)
 and t.starts_at<=p_at and t.expires_at>p_at
 and not exists(select 1 from private.commercial_test_access_revocations r where r.pass_id=c.pass_id and r.revoked_at<=p_at))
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
 if exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status in ('pending','requesting','provider_unknown','created')
 and not (
   -- Different site, already acquired account, and no local payment evidence.
   -- An old payable order is NOT cancelled: it remains recoverable on its original site.
   o.project_id is not null and o.project_id<>p_project and o.status='created'
   and o.provider_order_id is not null and o.verification_status='pending'
   and o.provider_payment_id is null and o.paid_at is null and o.checkout_verified_at is null and o.replaced_by is null
   and not exists(select 1 from private.site_test_payment_webhook_events e where e.order_id=o.id)
   and exists(select 1 from public.site_projects s where s.id=o.project_id and s.owner_user_id=p_owner)
   and exists(select 1 from private.finance_v2_checkout_release r where r.singleton and r.legacy_new_orders_retired)
   and private.finance_v2_prior_acquisition(p_owner,null)
 ))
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

 -- First acquisition, uncertain submissions and same-site payment fences remain.
end $function$;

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

CREATE OR REPLACE FUNCTION private.finance_v2_bind_legacy_order(p_order uuid, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION private.finance_v2_freeze_affiliate(p_order uuid, p_account uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; s private.finance_v2_affiliate_snapshots%rowtype;
 partner uuid; override_row private.finance_v2_affiliate_rate_revisions%rowtype; attributed timestamptz; expires timestamptz; rate int:=0; eligibility text:='direct'; at_time timestamptz;
begin
 if p_account is null then raise exception 'finance_v2_affiliate_identity_required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_account::text,0));
 select * into o from private.finance_v2_orders where id=p_order and account_id=p_account for update;
 if not found then raise exception 'finance_v2_affiliate_order_not_owned' using errcode='42501';end if;
 select * into s from private.finance_v2_affiliate_snapshots where order_id=o.id;
 if found then return to_jsonb(s);end if;
 if o.status<>'reserved' or o.payment_mode<>'test' or exists(select 1 from private.finance_v2_provider_orders where order_id=o.id) then raise exception 'finance_v2_affiliate_freeze_before_provider' using errcode='55000';end if;
 at_time:=clock_timestamp();
 if private.finance_v2_prior_acquisition(p_account,o.id) then eligibility:='prior_purchase';
 elsif exists(select 1 from private.bmw_affiliate_program_settings where singleton and enabled) then
  select a.id,t.attributed_at,t.expires_at into partner,attributed,expires
  from private.bmw_affiliate_attributions t join private.bmw_affiliates a on a.id=t.affiliate_id join auth.users u on u.id=a.owner_user_id
  where t.referred_user_id=p_account and t.attributed_at<=at_time and t.expires_at>at_time
  and a.owner_user_id<>p_account and a.status='active'
  and (u.banned_until is null or u.banned_until<=at_time)
  and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  and not exists(select 1 from private.account_deletion_jobs j where j.user_id=a.owner_user_id)
  for share of t,a;
  if partner is not null then
   perform pg_advisory_xact_lock(hashtextextended('finance_v2_affiliate_rate:'||partner::text,0));
   at_time:=clock_timestamp();
   if expires<=at_time then partner:=null;attributed:=null;expires:=null;
   else
    select * into override_row from private.finance_v2_affiliate_rate_revisions where affiliate_id=partner order by revision desc limit 1;
    rate:=o.affiliate_bps;
    if override_row.enabled and override_row.expires_at>at_time then rate:=override_row.rate_bps;else override_row.id:=null;end if;
    if rate>0 then eligibility:='referred';else partner:=null;attributed:=null;expires:=null;override_row.id:=null;end if;
   end if;
  end if;
 end if;
 insert into private.finance_v2_affiliate_snapshots(order_id,account_id,affiliate_id,rate_bps,eligibility,attribution_at,attribution_expires_at,frozen_at,override_revision_id)
 values(o.id,p_account,partner,rate,eligibility,attributed,expires,at_time,override_row.id) returning * into s;
 return to_jsonb(s);
end $function$;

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

CREATE OR REPLACE FUNCTION private.finance_v2_legacy_bound_window(p_order uuid, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION private.finance_v2_legacy_eligible(p_project uuid, p_actor uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select exists(select 1 from private.finance_v2_checkout_release where singleton and legacy_renewal_ready)
 and coalesce(private.finance_v2_legacy_anchor(p_project,p_actor,clock_timestamp())->>'source_kind'='fixed_purchase',false);
$function$;

CREATE OR REPLACE FUNCTION private.finance_v2_order_view(o private.finance_v2_orders)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object('id',o.id,'project_id',o.project_id,'draft_id',o.draft_id,'draft_revision',o.draft_revision,'plan_id',o.plan_id,'revision',o.plan_revision,'label',o.plan_label,'days',o.duration_days,'amount_minor',o.amount_minor,'regular_minor',o.regular_minor,'price_reason',o.price_reason,'currency',o.currency,'payment_mode',o.payment_mode,'status',o.status,'created_at',o.created_at)
$function$;

CREATE OR REPLACE FUNCTION private.finance_v2_other_checkout_blocks(p_account uuid, p_project uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select exists(
  select 1 from private.finance_v2_orders o
  left join private.finance_v2_provider_orders p on p.order_id=o.id
  where o.account_id=p_account and o.project_id is distinct from p_project and o.status='reserved'
  and (o.payment_mode is distinct from 'test'
   or o.price_reason is distinct from 'regular' and o.price_reason is distinct from 'personal_offer'
   or (p.order_id is not null and (p.status is distinct from 'created' or p.provider_order_id is null))
   or exists(select 1 from private.finance_v2_captures c where c.order_id=o.id)
   or not exists(select 1 from public.site_projects s where s.id=o.project_id and s.owner_user_id=p_account))
 )
$function$;

CREATE OR REPLACE FUNCTION private.finance_v2_pilot_allowed(p_actor uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce((select enabled and provider_ready and fulfillment_ready and cutover_ready and (global_customer_checkout or (pilot_account_id=p_actor and pilot_until>clock_timestamp())) and exists(select 1 from auth.users u where u.id=p_actor and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=clock_timestamp()) and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' and not exists(select 1 from private.account_deletion_jobs j where j.user_id=u.id)) from private.finance_v2_checkout_release where singleton),false)
$function$;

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
 -- Do not grant an additional first-purchase quote while a different site already has a payable reservation.
 -- The account advisory lock in reserve_order serializes the actual price binding.
 first_purchase:=not private.finance_v2_prior_acquisition(p_actor,null)
 and not exists(select 1 from private.finance_v2_orders o where o.account_id=p_actor and o.project_id<>d.project_id and o.status='reserved');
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

CREATE OR REPLACE FUNCTION private.finance_v2_require_owner()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid();
begin
 if actor is null or not coalesce(private.is_platform_owner(),false) or (auth.jwt()->>'aal') is distinct from 'aal2' then
  raise exception 'finance_v2_owner_mfa_required' using errcode='42501';
 end if;
 return actor;
end $function$;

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

CREATE OR REPLACE FUNCTION private.finance_v2_withdrawable_test_items(p_affiliate uuid)
 RETURNS TABLE(order_id uuid, account_id uuid, cost_revision integer, amount_minor bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select a.order_id,a.account_id,c.revision,c.commission_minor
 from private.finance_v2_first_acquisitions a
 join lateral(select cr.revision,cr.commission_minor from private.finance_v2_commission_cost_reviews cr where cr.order_id=a.order_id order by revision desc limit 1)c on true
 where a.affiliate_id=p_affiliate and a.eligibility='referred' and a.rate_bps>0 and c.commission_minor>0
 and coalesce(private.finance_v2_commission_hold_until(a.order_id)<=statement_timestamp(),false)
 and not private.finance_v2_account_payment_review(a.account_id)
 and not private.finance_v2_affiliate_risk_required(a.order_id)
 and not exists(select 1 from private.finance_v2_test_payout_receipts r where r.order_id=a.order_id)
 and not exists(select 1 from private.finance_v2_withdrawal_items i where i.order_id=a.order_id and i.released_at is null)
 and not exists(select 1 from private.finance_v2_test_payout_approvals v where v.order_id=a.order_id
   and not exists(select 1 from private.finance_v2_test_payout_cancellations z where z.order_id=v.order_id and z.approval_revision=v.approval_revision))
$function$;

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

CREATE OR REPLACE FUNCTION private.site_deletion_classification(p_project_id uuid, p_owner uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.site_projects%rowtype;
begin
 select * into p from public.site_projects where id=p_project_id and owner_user_id=p_owner;
 if not found then raise exception 'site_operation_not_authorized' using errcode='42501';end if;
 -- Billing history, including failed/cancelled orders and agreements, stays attached.
 if exists(select 1 from public.site_billing_accounts where project_id=p_project_id)
 or exists(select 1 from private.site_publishing_orders where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_orders where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_upgrade_orders where project_id=p_project_id)
 or exists(select 1 from private.site_account_trial_claims where claimed_project_id=p_project_id)
 or exists(select 1 from private.site_billing_agreements where project_id=p_project_id)
 or exists(select 1 from private.site_test_payment_lane_settings where fixture_project_id=p_project_id)
 then return 'financial_history';end if;
 -- Unpublish changes the project status to draft, so that status alone is never sufficient.
 if p.status<>'draft' or exists(select 1 from public.site_versions where project_id=p_project_id)
 or exists(select 1 from public.site_publications where project_id=p_project_id)
 then return 'publication_history';end if;
 if exists(select 1 from private.site_legal_cases where project_id=p_project_id)
 or exists(select 1 from private.site_legal_restrictions where project_id=p_project_id)
 or exists(select 1 from private.site_legal_acceptances where project_id=p_project_id)
 or exists(select 1 from private.site_legal_publication_holds where project_id=p_project_id)
 or exists(select 1 from private.platform_problem_reports where site_project_id=p_project_id)
 or exists(select 1 from private.platform_problem_report_events where site_project_id=p_project_id)
 or exists(select 1 from private.platform_problem_report_rate_limits where site_project_id=p_project_id)
 or exists(select 1 from private.site_customer_support_tickets where project_id=p_project_id)
 or exists(select 1 from public.site_enquiries where project_id=p_project_id)
 or exists(select 1 from public.site_form_submissions where project_id=p_project_id)
 or exists(select 1 from public.site_privacy_config_versions where project_id=p_project_id)
 or exists(select 1 from private.site_enquiry_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_form_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_customer_reviews where project_id=p_project_id)
 or exists(select 1 from private.site_customer_review_rate_limits where project_id=p_project_id)
 or exists(select 1 from private.site_entitlement_notifications where project_id=p_project_id)
 then return 'dependent_history';end if;
 -- There is no cross-storage cleanup transaction yet. Do not orphan assets or discard pending reservations.
 if exists(select 1 from storage.objects where bucket_id in ('site-studio-assets','site-studio-assets-private') and split_part(name,'/',1)=p_project_id::text)
 or exists(select 1 from private.site_r2_asset_reservations where project_id=p_project_id)
 or exists(select 1 from private.site_r2_abandoned_retry where project_id=p_project_id)
 or exists(select 1 from private.site_r2_orphan_jobs where project_id=p_project_id)
 or exists(select 1 from private.site_r2_permanent_fences where project_id=p_project_id)
 or exists(select 1 from private.site_r2_retired_keys where project_id=p_project_id)
 or exists(select 1 from public.site_drafts where project_id=p_project_id and document::text ~ '"ast_[A-Za-z0-9_-]+"')
 then return 'asset_cleanup_required';end if;
 if not exists(select 1 from public.site_drafts where project_id=p_project_id and owner_user_id=p_owner)
 or exists(select 1 from public.site_privacy_draft_configs where project_id=p_project_id and owner_user_id<>p_owner)
 then return 'dependent_history';end if;
 return 'eligible';
end $function$;

CREATE OR REPLACE FUNCTION private.site_legal_action_allowed(p_owner uuid, p_project uuid, p_draft uuid, p_revision bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_enabled boolean;v_version text;v_hash text;v_draft uuid;v_revision bigint;
begin
 -- Call only after the canonical account/project locks. Disabled is an
 -- explicit singleton state; missing or malformed settings fail closed.
 if current_setting('transaction_isolation') <> 'read committed' then return false;end if;
 select enabled,current_version into v_enabled,v_version from private.site_legal_acceptance_settings where singleton for share;
 if not found then return false;end if;
 if not v_enabled then return true;end if;
 if p_owner is null or p_project is null or (p_draft is null)<>(p_revision is null) then return false;end if;
 select b.content_sha256 into v_hash from private.site_legal_policy_bundles b
 join private.site_legal_policy_texts t on (t.version,t.content_sha256)=(b.version,b.content_sha256)
 where b.version=v_version and b.effective_at<=statement_timestamp() for share of b,t;
 if not found then return false;end if;
 select d.id,d.revision into v_draft,v_revision from public.site_drafts d
 join public.site_projects p on p.id=d.project_id and p.owner_user_id=d.owner_user_id
 where d.project_id=p_project and d.owner_user_id=p_owner
 and (p_draft is null or (d.id=p_draft and d.revision=p_revision)) for share of d;
 if not found then return false;end if;
 return exists(select 1 from private.site_legal_acceptances a where a.owner_user_id=p_owner and a.project_id=p_project and a.draft_id=v_draft and a.revision=v_revision and a.policy_version=v_version and a.policy_sha256=v_hash);
end $function$;

CREATE OR REPLACE FUNCTION private.site_legal_public_access_allowed(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select p_project_id is not null and not exists(
 select 1 from private.site_legal_restrictions r where r.project_id=p_project_id and r.released_at is null);
$function$;

CREATE OR REPLACE FUNCTION private.site_legal_version_access_allowed(p_project uuid, p_version uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select p_project is not null and p_version is not null and not exists(
 select 1 from private.site_legal_publication_holds h where h.version_id=p_version);
$function$;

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

CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 left join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (private.commercial_test_has_access_pass(p.owner_user_id,p.id,v.package_id,statement_timestamp())
 or b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and not private.commercial_test_full_refund_read_hold(p.owner_user_id,p.id,statement_timestamp()) and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp()))));
$function$;

CREATE OR REPLACE FUNCTION private.site_studio_schema_installation_ready()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((
    select s.ready and s.verified_at is not null
      from private.site_studio_schema_installation_state s
     where s.singleton = true
  ), false);
$function$;

CREATE OR REPLACE FUNCTION private.test_billing_has_trial_proof(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_billing_accounts b join private.site_account_trial_claims c on c.owner_user_id=b.owner_user_id and c.claimed_project_id=b.project_id
 where b.project_id=p_project and b.owner_user_id=p_owner and b.billing_status in ('trialing','paused')
 and c.claimed_at=b.first_published_at and c.trial_ends_at=b.trial_ends_at and c.trial_ends_at=c.claimed_at+interval '24 hours' and c.claimed_at<=p_at
 and (b.billing_status='trialing' or c.trial_ends_at<=p_at)
 and b.billing_plan_id is null and b.last_payment_at is null and b.razorpay_order_id is null and b.razorpay_payment_id is null
 and b.razorpay_subscription_id is null and b.razorpay_plan_id is null and b.razorpay_subscription_status is null
 and b.billing_period_start is null and b.billing_period_end is null and b.grace_ends_at is null and not b.cancel_at_period_end and b.cancellation_requested_at is null and b.cancelled_at is null);
$function$;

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

CREATE OR REPLACE FUNCTION private.test_checkout_state(p_project uuid, p_owner uuid, p_at timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare b public.site_billing_accounts%rowtype; p public.site_projects%rowtype;
begin
 select * into p from public.site_projects s where s.id=p_project and s.owner_user_id=p_owner;
 if not found or p.status not in ('draft','published') then return 'review'; end if;
 if not exists(select 1 from public.site_drafts d join public.site_package_releases r on (r.package_id,r.package_version,r.schema_version)=(d.package_id,d.package_version,d.schema_version)
 where d.project_id=p_project and d.owner_user_id=p_owner and r.is_active) then return 'review'; end if;
 if exists(select 1 from private.site_publishing_orders o where o.project_id=p_project and o.status in ('pending','requesting','provider_unknown','created','paid')) then return 'review'; end if;
 select * into b from public.site_billing_accounts s where s.project_id=p_project and s.owner_user_id=p_owner;
 if not found then
 if p.status='draft' and not exists(select 1 from public.site_publications s where s.project_id=p_project)
 and not exists(select 1 from public.site_billing_accounts s where s.project_id=p_project)
 and not exists(select 1 from private.site_test_payment_orders o where o.project_id=p_project and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.project_id=p_project and o.status='paid') then return 'new'; end if;
 -- A published or paused complimentary-only site is not an orphaned billing record.
 if exists(select 1 from private.commercial_test_access_bindings bnd join private.commercial_test_access_claims c on c.account_id=bnd.account_id and c.project_id=bnd.project_id and c.package_id=bnd.package_id
 join private.commercial_test_access_periods t on t.pass_id=c.pass_id and t.kind='activation'
 join public.site_publications s on s.project_id=c.project_id and s.owner_user_id=c.account_id
 join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id and v.package_id=c.package_id
 join public.site_drafts d on d.project_id=s.project_id and d.owner_user_id=s.owner_user_id and (d.package_id,d.package_version,d.schema_version)=(v.package_id,v.package_version,v.schema_version)
 where c.account_id=p_owner and c.project_id=p_project and ((p.status='published' and s.is_published) or (p.status='draft' and not s.is_published)))
 and not exists(select 1 from private.site_account_trial_claims c where c.owner_user_id=p_owner)
 and not exists(select 1 from private.site_test_payment_orders o where o.owner_user_id=p_owner and o.status='paid')
 and not exists(select 1 from private.site_test_payment_upgrade_orders o where o.owner_user_id=p_owner and o.status='paid')
 and not exists(select 1 from private.commercial_test_acquisitions a where a.account_id=p_owner) then return 'complimentary';end if;
 return 'review'; end if;
 if not exists(select 1 from public.site_publications s join public.site_versions v on v.id=s.version_id and v.project_id=s.project_id and v.owner_user_id=s.owner_user_id
 join public.site_drafts d on d.project_id=s.project_id and d.owner_user_id=s.owner_user_id
 where s.project_id=p_project and s.owner_user_id=p_owner and (d.package_id,d.package_version,d.schema_version)=(v.package_id,v.package_version,v.schema_version)
 and ((p.status='published' and s.is_published) or (p.status='draft' and not s.is_published))) then return 'review'; end if;
 if private.test_billing_has_trial_proof(p_project,p_owner,p_at) then return 'trial'; end if;
 if private.test_billing_has_verified_capture(p_project,p_owner,p_at) then
 if b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>p_at then return 'active'; end if;
 if b.billing_status in ('active','paused','cancelled','completed') and b.billing_period_end<=p_at then return 'renewal'; end if;
 end if;
 return 'review';
end;
$function$;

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
CREATE OR REPLACE FUNCTION private.finance_v2_record_processed_refund(p_order uuid, p_refund text, p_payment text, p_amount integer, p_currency text, p_created timestamp with time zone, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; existing private.finance_v2_refunds%rowtype; total bigint;
begin
 if p_refund is null or p_refund !~ '^rfnd_[A-Za-z0-9_-]{1,120} p_amount is null or p_amount<=0 or p_created is null or not isfinite(p_created) or p_hash is null or p_hash !~ '^[a-f0-9]{64} raise exception 'finance_v2_refund_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 -- Consistent with fulfillment account/project lock ordering. The capture
 -- row serializes multiple refund events against the same original charge.
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into c from private.finance_v2_captures where order_id=p_order for update;
 if not found or p_payment is distinct from c.provider_payment_id or p_currency is distinct from c.currency or p_amount>c.amount_minor or p_created<c.provider_created_at or p_created>clock_timestamp()+interval '5 minutes' then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 if exists(select 1 from private.commercial_test_verified_refunds r where r.refund_id=p_refund) or exists(select 1 from private.commercial_test_upgrade_verified_refunds r where r.refund_id=p_refund) then raise exception 'finance_v2_refund_legacy_collision' using errcode='23505';end if;
 select * into existing from private.finance_v2_refunds where refund_id=p_refund;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=p_order;
 if found and existing.refund_id is not null then
  if (existing.order_id,existing.provider_payment_id,existing.amount_minor,existing.currency,existing.provider_created_at,existing.evidence_sha256) is distinct from (p_order,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_refund_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'refunded_minor',total,'remaining_minor',c.amount_minor-total);
 end if;
 if total+p_amount>c.amount_minor then raise exception 'finance_v2_refund_exceeds_capture' using errcode='23514';end if;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256)
 values(p_refund,p_order,p_payment,p_amount,p_currency,p_created,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'refunded_minor',total+p_amount,'remaining_minor',c.amount_minor-total-p_amount);
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_ingest_processed_refund(p_order uuid, p_refund text, p_payment text, p_provider_order text, p_amount integer, p_capture_amount integer, p_currency text, p_created timestamp with time zone, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=p_order for update;
 if (c.provider_payment_id,c.provider_order_id,c.amount_minor,c.currency) is distinct from (p_payment,p_provider_order,p_capture_amount,p_currency) then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 return private.finance_v2_record_processed_refund(p_order,p_refund,p_payment,p_amount,p_currency,p_created,p_hash)||jsonb_build_object('order_id',p_order);
end $function$;
set check_function_bodies=on;
 or p_amount is null or p_amount<=0 or p_created is null or not isfinite(p_created) or p_hash is null or p_hash !~ '^[a-f0-9]{64} then raise exception 'finance_v2_refund_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 -- Consistent with fulfillment account/project lock ordering. The capture
 -- row serializes multiple refund events against the same original charge.
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into c from private.finance_v2_captures where order_id=p_order for update;
 if not found or p_payment is distinct from c.provider_payment_id or p_currency is distinct from c.currency or p_amount>c.amount_minor or p_created<c.provider_created_at or p_created>clock_timestamp()+interval '5 minutes' then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 if exists(select 1 from private.commercial_test_verified_refunds r where r.refund_id=p_refund) or exists(select 1 from private.commercial_test_upgrade_verified_refunds r where r.refund_id=p_refund) then raise exception 'finance_v2_refund_legacy_collision' using errcode='23505';end if;
 select * into existing from private.finance_v2_refunds where refund_id=p_refund;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=p_order;
 if found and existing.refund_id is not null then
  if (existing.order_id,existing.provider_payment_id,existing.amount_minor,existing.currency,existing.provider_created_at,existing.evidence_sha256) is distinct from (p_order,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_refund_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'refunded_minor',total,'remaining_minor',c.amount_minor-total);
 end if;
 if total+p_amount>c.amount_minor then raise exception 'finance_v2_refund_exceeds_capture' using errcode='23514';end if;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256)
 values(p_refund,p_order,p_payment,p_amount,p_currency,p_created,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'refunded_minor',total+p_amount,'remaining_minor',c.amount_minor-total-p_amount);
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_ingest_processed_refund(p_order uuid, p_refund text, p_payment text, p_provider_order text, p_amount integer, p_capture_amount integer, p_currency text, p_created timestamp with time zone, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=p_order for update;
 if (c.provider_payment_id,c.provider_order_id,c.amount_minor,c.currency) is distinct from (p_payment,p_provider_order,p_capture_amount,p_currency) then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 return private.finance_v2_record_processed_refund(p_order,p_refund,p_payment,p_amount,p_currency,p_created,p_hash)||jsonb_build_object('order_id',p_order);
end $function$;
set check_function_bodies=on;
 then raise exception 'finance_v2_refund_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 -- Consistent with fulfillment account/project lock ordering. The capture
 -- row serializes multiple refund events against the same original charge.
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into c from private.finance_v2_captures where order_id=p_order for update;
 if not found or p_payment is distinct from c.provider_payment_id or p_currency is distinct from c.currency or p_amount>c.amount_minor or p_created<c.provider_created_at or p_created>clock_timestamp()+interval '5 minutes' then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 if exists(select 1 from private.commercial_test_verified_refunds r where r.refund_id=p_refund) or exists(select 1 from private.commercial_test_upgrade_verified_refunds r where r.refund_id=p_refund) then raise exception 'finance_v2_refund_legacy_collision' using errcode='23505';end if;
 select * into existing from private.finance_v2_refunds where refund_id=p_refund;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=p_order;
 if found and existing.refund_id is not null then
  if (existing.order_id,existing.provider_payment_id,existing.amount_minor,existing.currency,existing.provider_created_at,existing.evidence_sha256) is distinct from (p_order,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_refund_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'refunded_minor',total,'remaining_minor',c.amount_minor-total);
 end if;
 if total+p_amount>c.amount_minor then raise exception 'finance_v2_refund_exceeds_capture' using errcode='23514';end if;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256)
 values(p_refund,p_order,p_payment,p_amount,p_currency,p_created,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'refunded_minor',total+p_amount,'remaining_minor',c.amount_minor-total-p_amount);
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_ingest_processed_refund(p_order uuid, p_refund text, p_payment text, p_provider_order text, p_amount integer, p_capture_amount integer, p_currency text, p_created timestamp with time zone, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=p_order for update;
 if (c.provider_payment_id,c.provider_order_id,c.amount_minor,c.currency) is distinct from (p_payment,p_provider_order,p_capture_amount,p_currency) then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 return private.finance_v2_record_processed_refund(p_order,p_refund,p_payment,p_amount,p_currency,p_created,p_hash)||jsonb_build_object('order_id',p_order);
end $function$;
set check_function_bodies=on;
 or p_amount is null or p_amount<=0 or p_created is null or not isfinite(p_created) or p_hash is null or p_hash !~ '^[a-f0-9]{64} raise exception 'finance_v2_refund_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 -- Consistent with fulfillment account/project lock ordering. The capture
 -- row serializes multiple refund events against the same original charge.
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into c from private.finance_v2_captures where order_id=p_order for update;
 if not found or p_payment is distinct from c.provider_payment_id or p_currency is distinct from c.currency or p_amount>c.amount_minor or p_created<c.provider_created_at or p_created>clock_timestamp()+interval '5 minutes' then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 if exists(select 1 from private.commercial_test_verified_refunds r where r.refund_id=p_refund) or exists(select 1 from private.commercial_test_upgrade_verified_refunds r where r.refund_id=p_refund) then raise exception 'finance_v2_refund_legacy_collision' using errcode='23505';end if;
 select * into existing from private.finance_v2_refunds where refund_id=p_refund;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=p_order;
 if found and existing.refund_id is not null then
  if (existing.order_id,existing.provider_payment_id,existing.amount_minor,existing.currency,existing.provider_created_at,existing.evidence_sha256) is distinct from (p_order,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_refund_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'refunded_minor',total,'remaining_minor',c.amount_minor-total);
 end if;
 if total+p_amount>c.amount_minor then raise exception 'finance_v2_refund_exceeds_capture' using errcode='23514';end if;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256)
 values(p_refund,p_order,p_payment,p_amount,p_currency,p_created,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'refunded_minor',total+p_amount,'remaining_minor',c.amount_minor-total-p_amount);
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_ingest_processed_refund(p_order uuid, p_refund text, p_payment text, p_provider_order text, p_amount integer, p_capture_amount integer, p_currency text, p_created timestamp with time zone, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=p_order for update;
 if (c.provider_payment_id,c.provider_order_id,c.amount_minor,c.currency) is distinct from (p_payment,p_provider_order,p_capture_amount,p_currency) then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 return private.finance_v2_record_processed_refund(p_order,p_refund,p_payment,p_amount,p_currency,p_created,p_hash)||jsonb_build_object('order_id',p_order);
end $function$;
set check_function_bodies=on;
 then raise exception 'finance_v2_refund_invalid' using errcode='22023';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 -- Consistent with fulfillment account/project lock ordering. The capture
 -- row serializes multiple refund events against the same original charge.
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into c from private.finance_v2_captures where order_id=p_order for update;
 if not found or p_payment is distinct from c.provider_payment_id or p_currency is distinct from c.currency or p_amount>c.amount_minor or p_created<c.provider_created_at or p_created>clock_timestamp()+interval '5 minutes' then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 if exists(select 1 from private.commercial_test_verified_refunds r where r.refund_id=p_refund) or exists(select 1 from private.commercial_test_upgrade_verified_refunds r where r.refund_id=p_refund) then raise exception 'finance_v2_refund_legacy_collision' using errcode='23505';end if;
 select * into existing from private.finance_v2_refunds where refund_id=p_refund;
 select coalesce(sum(amount_minor),0) into total from private.finance_v2_refunds where order_id=p_order;
 if found and existing.refund_id is not null then
  if (existing.order_id,existing.provider_payment_id,existing.amount_minor,existing.currency,existing.provider_created_at,existing.evidence_sha256) is distinct from (p_order,p_payment,p_amount,p_currency,p_created,p_hash) then raise exception 'finance_v2_refund_conflict' using errcode='23505';end if;
  return jsonb_build_object('recorded',true,'duplicate',true,'refunded_minor',total,'remaining_minor',c.amount_minor-total);
 end if;
 if total+p_amount>c.amount_minor then raise exception 'finance_v2_refund_exceeds_capture' using errcode='23514';end if;
 insert into private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256)
 values(p_refund,p_order,p_payment,p_amount,p_currency,p_created,p_hash);
 return jsonb_build_object('recorded',true,'duplicate',false,'refunded_minor',total+p_amount,'remaining_minor',c.amount_minor-total-p_amount);
end $function$;

CREATE OR REPLACE FUNCTION public.finance_v2_ingest_processed_refund(p_order uuid, p_refund text, p_payment text, p_provider_order text, p_amount integer, p_capture_amount integer, p_currency text, p_created timestamp with time zone, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise exception 'finance_v2_service_required' using errcode='42501';end if;
 select * into strict o from private.finance_v2_orders where id=p_order;
 perform pg_advisory_xact_lock(hashtextextended(o.account_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended(o.project_id::text,0));
 select * into strict c from private.finance_v2_captures where order_id=p_order for update;
 if (c.provider_payment_id,c.provider_order_id,c.amount_minor,c.currency) is distinct from (p_payment,p_provider_order,p_capture_amount,p_currency) then raise exception 'finance_v2_refund_capture_mismatch' using errcode='23514';end if;
 return private.finance_v2_record_processed_refund(p_order,p_refund,p_payment,p_amount,p_currency,p_created,p_hash)||jsonb_build_object('order_id',p_order);
end $function$;
set check_function_bodies=on;

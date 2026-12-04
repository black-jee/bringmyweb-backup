import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql", import.meta.url),
  "utf8"
);
const expiryMigration = await readFile(
  new URL("../../supabase/migrations/20261126105145_site_studio_entitlement_expiry_idempotency.sql", import.meta.url),
  "utf8"
);
const publicAccess = await readFile(
  new URL("../../supabase/migrations/20261111014506_site_studio_publication_access_hardening.sql", import.meta.url),
  "utf8"
);
const enquiry = await readFile(
  new URL("../../supabase/migrations/20261111022156_site_studio_public_enquiry_submission.sql", import.meta.url),
  "utf8"
);
const forms = await readFile(
  new URL("../../supabase/migrations/20261124055917_site_studio_unified_forms_privacy.sql", import.meta.url),
  "utf8"
);
const assets = await readFile(
  new URL("../../supabase/migrations/20261111022807_site_studio_public_asset_storage.sql", import.meta.url),
  "utf8"
);
const reviews = await readFile(
  new URL("../../supabase/migrations/20261125125535_site_studio_public_customer_reviews.sql", import.meta.url),
  "utf8"
);
const publishGuard = await readFile(
  new URL("../../supabase/validation/site_studio_publish_rpc_entitlement_guard_proposal.sql", import.meta.url),
  "utf8"
);
const trialClaim = await readFile(
  new URL("../../supabase/validation/site_studio_account_trial_claim_proposal.sql", import.meta.url),
  "utf8"
);
const publicApp = await readFile(
  new URL("../../src/site-studio/SiteStudioPublicApp.jsx", import.meta.url),
  "utf8"
);
const trialPublicationTrigger = await readFile(
  new URL("../../supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql", import.meta.url),
  "utf8"
);
const publishBoundary = await readFile(
  new URL("../../supabase/migrations/20261111015013_site_studio_rpc_write_boundary.sql", import.meta.url),
  "utf8"
);
const activeAccountWriteGuard = await readFile(
  new URL("../../supabase/migrations/20261113100000_site_studio_active_account_write_guards.sql", import.meta.url),
  "utf8"
);
const oneTimeOrders = await readFile(
  new URL("../../supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql", import.meta.url),
  "utf8"
);

test("paid-only billing rows remain valid through pause and cancellation", () => {
  assert.match(oneTimeOrders, /billing_status in \\('paused', 'cancelled', 'completed'\\)[\\s\\S]*first_published_at is null[\\s\\S]*trial_ends_at is null/i);
  assert.match(oneTimeOrders, /billing_status not in \('legacy_review', 'active'\)[\s\S]*first_published_at is not null[\s\S]*trial_ends_at = first_published_at \+ interval '24 hours'/i);
});

test("publish guard requires payment evidence for grace access", () => {
  assert.match(publishGuard, /v_billing_status = 'grace'[\s\S]*v_grace_ends_at > statement_timestamp\(\)[\s\S]*v_last_payment_at is not null/i);
});

test("public reads and republishing require the canonical exact 24-hour trial window", () => {
  assert.match(proposal, /v_first_published_at is not null[\s\S]*v_trial_ends_at is not null[\s\S]*v_trial_ends_at = v_first_published_at \+ interval '24 hours'[\s\S]*v_trial_ends_at > statement_timestamp\(\)/i);
  assert.match(publishGuard, /v_first_published_at is not null[\s\S]*v_trial_ends_at = v_first_published_at \+ interval '24 hours'/i);
});

test("public enforcement is explicitly feature-flagged off by default", () => {
  assert.match(proposal, /public_enforcement_enabled boolean not null default false/i);
  assert.match(proposal, /values \(true, false\)/i);
  assert.match(proposal, /if not coalesce\(v_enabled, false\) then return true/i);
  assert.match(proposal, /select project\.status[\s\S]*v_project_status is distinct from 'published'/i);
});

test("one canonical predicate handles all entitlement states and preserves legacy review", () => {
  assert.match(proposal, /create or replace function public\.site_project_has_public_entitlement\(p_project_id uuid\)/i);
  assert.match(proposal, /if v_status = 'legacy_review' then return true/i);
  assert.match(proposal, /v_status = 'trialing'[\s\S]*v_trial_ends_at > statement_timestamp\(\)/i);
  assert.match(proposal, /v_status = 'active'[\s\S]*v_last_payment_at is not null[\s\S]*v_period_end > statement_timestamp\(\)/i);
  assert.match(proposal, /v_status = 'grace'[\s\S]*v_last_payment_at is not null[\s\S]*v_grace_end > statement_timestamp\(\)/i);
  assert.match(proposal, /if not found then return false/i);
  assert.match(proposal, /billing\.owner_user_id = v_project_owner/i);
  assert.match(proposal, /join public\.site_versions version[\s\S]*version\.project_id = publication\.project_id/i);
  assert.match(proposal, /publication\.owner_user_id = v_project_owner/i);
  assert.match(proposal, /version\.owner_user_id = v_project_owner/i);
  assert.match(proposal, /publication\.owner_user_id = v_project_owner/i);
  assert.match(proposal, /version\.owner_user_id = v_project_owner/i);
  assert.match(proposal, /grant execute on function public\.site_project_has_public_entitlement\(uuid\) to anon, authenticated, service_role/i);
  assert.match(proposal, /authorization_required, authorized, paused, cancelled, unknown states and missing periods fail closed/i);
});

test("direct public RLS reads and the published-site RPC share the canonical gate", () => {
  assert.match(proposal, /on public\.site_projects for select to anon, authenticated[\s\S]*site_project_has_public_entitlement\(id\)/i);
  assert.match(proposal, /on public\.site_publications for select to anon, authenticated[\s\S]*site_project_has_public_entitlement\(project_id\)/i);
  assert.match(proposal, /on public\.site_versions for select to anon, authenticated[\s\S]*site_project_has_public_entitlement\(publication\.project_id\)/i);
  assert.match(proposal, /on public\.site_privacy_config_versions for select to anon, authenticated[\s\S]*site_project_has_public_entitlement\(publication\.project_id\)/i);
  assert.match(proposal, /create or replace function public\.get_published_site\(p_slug text\)[\s\S]*site_project_has_public_entitlement\(project\.id\)/i);
  assert.match(publicAccess, /grant select \(id, name, slug, status\) on public\.site_projects to anon/i);
});

test("legacy and unified public form submissions are gated at the database write boundary", () => {
  assert.match(proposal, /create or replace function private\.enforce_site_submission_entitlement\(\)/i);
  assert.match(proposal, /create trigger site_enquiries_entitlement_gate[\s\S]*before insert on public\.site_enquiries/i);
  assert.match(proposal, /create trigger site_form_submissions_entitlement_gate[\s\S]*before insert on public\.site_form_submissions/i);
  assert.match(enquiry, /private\.submit_site_enquiry_internal/i);
  assert.match(forms, /private\.submit_site_form_internal/i);
});

test("public entitlement proposal preserves the existing scheduled expiry worker contract", () => {
  assert.doesNotMatch(proposal, /create or replace function public\.expire_site_publication_entitlements/i);
  assert.match(expiryMigration, /create or replace function public\.expire_site_publication_entitlements\([\s\S]*returns integer/i);
  assert.match(expiryMigration, /for update skip locked/i);
  assert.match(expiryMigration, /billing_status = 'paused'[\s\S]*project\.status <> 'draft'/i);
  assert.match(expiryMigration, /billing_status in \('active', 'cancelled', 'completed'\)[\s\S]*billing_period_end <= p_now/i);
  assert.match(expiryMigration, /billing_status = 'grace'[\s\S]*grace_ends_at <= p_now/i);
  assert.match(expiryMigration, /revoke all on function public\.expire_site_publication_entitlements\(timestamptz, integer\)[\s\S]*from public, anon, authenticated/i);
  assert.match(expiryMigration, /grant execute on function public\.expire_site_publication_entitlements\(timestamptz, integer\)[\s\S]*to service_role/i);
  assert.match(proposal, /missing billing rows fail closed/i);
  assert.doesNotMatch(proposal, /auth\.role\(\)/i);
});

test("storage privacy remains a separate activation blocker", () => {
  assert.match(assets, /'site-studio-assets',[\s\S]*true,/i);
  assert.match(proposal, /does not privatize storage/i);
  assert.match(proposal, /private-bucket public asset proxy before activation/i);
});

test("customer review listing and submission share the public entitlement gate", () => {
  assert.match(reviews, /private\.submit_site_customer_review/i);
  assert.match(proposal, /create or replace function private\.enforce_site_review_entitlement\(\)/i);
  assert.match(proposal, /before insert on private\.site_customer_reviews/i);
  assert.match(proposal, /new\.owner_user_id[\s\S]*site_project_has_public_entitlement\(project\.id\)/i);
  assert.match(proposal, /create or replace function private\.list_public_site_reviews\([\s\S]*site_project_has_public_entitlement\(project\.id\)/i);
  assert.match(reviews, /create or replace function public\.list_public_site_reviews/i);
});


test("account trial claim is owner-bound, private, immutable-by-client and single-claim serialized", () => {
  assert.match(trialClaim, /owner_user_id uuid primary key references auth\.users\(id\)/i);
  assert.match(trialClaim, /claimed_project_id uuid not null references public\.site_projects\(id\)/i);
  assert.match(trialClaim, /trial_ends_at = claimed_at \+ interval '24 hours'/i);
  assert.match(trialClaim, /alter table private\.site_account_trial_claims enable row level security/i);
  assert.match(trialClaim, /revoke all on table private\.site_account_trial_claims[\s\S]*from public, anon, authenticated, service_role/i);
  assert.match(trialClaim, /v_owner uuid := auth\.uid\(\)/i);
  assert.match(trialClaim, /v_project_owner is distinct from v_owner/i);
  assert.match(trialClaim, /on conflict \(owner_user_id\) do nothing/i);
  assert.match(trialClaim, /select c\.\* into v_claim[\s\S]*where c\.owner_user_id = v_owner[\s\S]*for update/i);
  assert.match(trialClaim, /v_claim\.claimed_project_id is distinct from p_project_id/i);
  assert.match(trialClaim, /revoke all on function private\.claim_site_account_trial\(uuid\)[\s\S]*from public, anon, authenticated, service_role/i);
});

test("first-publication trigger binds the claim to the authenticated selected site", () => {
  assert.match(trialPublicationTrigger, /new\.owner_user_id is distinct from auth\.uid\(\)/i);
  assert.match(trialPublicationTrigger, /private\.claim_site_account_trial\(new\.project_id\)/i);
  assert.match(trialPublicationTrigger, /v_claim\.claimed_project_id is distinct from new\.project_id/i);
  assert.match(trialPublicationTrigger, /on conflict \(project_id\) do nothing/i);
  assert.match(trialPublicationTrigger, /select b\.owner_user_id, b\.billing_status, b\.first_published_at[\s\S]*where b\.project_id = new\.project_id[\s\S]*for update/i);
  assert.match(trialPublicationTrigger, /v_result_status = 'trialing'[\s\S]*v_result_first_published_at = v_claim\.claimed_at[\s\S]*v_result_trial_ends_at = v_claim\.trial_ends_at/i);
  assert.match(trialPublicationTrigger, /v_result_status = 'active'[\s\S]*v_result_last_payment_at is not null[\s\S]*v_result_order_id is not null[\s\S]*v_result_payment_id is not null/i);
  assert.match(trialPublicationTrigger, /if tg_op = 'UPDATE' and old\.is_published is true[\s\S]*raise exception 'account_trial_reconciliation_required'/i);
  assert.match(trialPublicationTrigger, /v_existing_status = 'active'[\s\S]*v_existing_last_payment_at is not null[\s\S]*v_existing_order_id is not null[\s\S]*v_existing_payment_id is not null[\s\S]*return new/i);
  assert.match(trialPublicationTrigger, /revoke all on function private\.create_site_billing_trial_on_first_publication\(\)[\s\S]*from public, anon, authenticated, service_role/i);
});

test("paid and grace access requires complete one-time payment evidence with no subscription", () => {
  assert.match(proposal, /v_period_start is not null[\s\S]*v_period_end > v_period_start[\s\S]*v_subscription_id is null[\s\S]*v_order_id is not null[\s\S]*v_payment_id is not null/i);
  assert.match(publishGuard, /v_billing_period_start is not null[\s\S]*v_razorpay_subscription_id is null[\s\S]*v_razorpay_order_id is not null[\s\S]*v_razorpay_payment_id is not null/i);
  assert.match(trialClaim, /v_period_start is not null[\s\S]*v_subscription_id is null[\s\S]*v_order_id is not null[\s\S]*v_payment_id is not null/i);
  assert.match(trialPublicationTrigger, /v_existing_period_start is not null[\s\S]*v_existing_order_id is not null[\s\S]*v_existing_payment_id is not null/i);
  assert.match(trialPublicationTrigger, /v_result_period_start is not null[\s\S]*v_result_order_id is not null[\s\S]*v_result_payment_id is not null/i);
});


test("authenticated publish RPC preserves owner identity through the definer trigger chain", () => {
  assert.match(publishBoundary, /create or replace function public\.publish_site_version[\s\S]*security invoker[\s\S]*private\.publish_site_version_internal/i);
  assert.match(publishBoundary, /grant execute on function public\.publish_site_version\(uuid,bigint\) to authenticated/i);
  assert.match(activeAccountWriteGuard, /create or replace function private\.publish_site_version_internal[\s\S]*security definer[\s\S]*v_owner uuid := auth\.uid\(\)/i);
  assert.match(activeAccountWriteGuard, /if v_owner is null then[\s\S]*site_authentication_required/i);
  assert.match(trialPublicationTrigger, /security definer[\s\S]*set search_path = ''[\s\S]*new\.owner_user_id is distinct from auth\.uid\(\)/i);
  assert.match(trialClaim, /alter table private\.site_account_trial_claims enable row level security/i);
  assert.match(trialClaim, /revoke all on table private\.site_account_trial_claims[\s\S]*from public, anon, authenticated, service_role/i);
  assert.match(trialClaim, /revoke all on function private\.claim_site_account_trial\(uuid\)[\s\S]*from public, anon, authenticated, service_role/i);
  assert.match(trialClaim, /grant execute on function public\.get_my_site_publishing_entitlement\(uuid\) to authenticated/i);
  assert.match(proposal, /grant execute on function public\.site_project_has_public_entitlement\(uuid\) to anon, authenticated, service_role/i);
});


test("publication rows and draft projects are explicitly owner-bound", () => {
  assert.match(trialPublicationTrigger, /new\.owner_user_id is distinct from auth\.uid\(\)[\s\S]*public\.site_projects project[\s\S]*project\.owner_user_id = new\.owner_user_id/i);
  assert.match(publishGuard, /project\.id = v_draft\.project_id[\s\S]*project\.owner_user_id = v_owner/i);
});


test("public entitlement refuses a publication row owned by someone other than its project owner", () => {
  assert.match(proposal, /publication\.owner_user_id = v_project_owner[\s\S]*publication\.is_published = true/i);
  assert.match(trialPublicationTrigger, /project\.owner_user_id = new\.owner_user_id/i);
});


test("publication pointers must reference a version owned by the same project owner", () => {
  assert.match(trialPublicationTrigger, /version\.project_id = new\.project_id[\s\S]*version\.owner_user_id = new\.owner_user_id/i);
  assert.match(proposal, /join public\.site_versions version[\s\S]*version\.project_id = publication\.project_id/i);
  assert.match(proposal, /publication\.owner_user_id = v_project_owner/i);
  assert.match(proposal, /version\.owner_user_id = v_project_owner/i);
});



test("public entitlement proposal preserves the installed five-column published-site RPC contract", async () => {
  const privacyMigration = await readFile(
    new URL("../../supabase/migrations/20261124055917_site_studio_unified_forms_privacy.sql", import.meta.url),
    "utf8"
  );
  const fiveColumnShape = /returns table\s*\(\s*project_id uuid,\s*project_name text,\s*document jsonb,\s*published_at timestamptz,\s*privacy_configs jsonb\s*\)/i;
  assert.match(privacyMigration, /drop function public\.get_published_site\(text\);[\s\S]*create function public\.get_published_site\(p_slug text\)/i);
  assert.match(privacyMigration, fiveColumnShape);
  assert.match(proposal, /create or replace function public\.get_published_site\(p_slug text\)/i);
  assert.match(proposal, fiveColumnShape);
  assert.doesNotMatch(proposal, /drop function public\.get_published_site\(text\)/i);
});

test("public site rendering uses the public entitlement RPC, never the owner Preview entitlement", () => {
  assert.match(publicApp, /\.rpc\("get_published_site", \{ p_slug: slug \}\)/);
  assert.doesNotMatch(publicApp, /get_preview_published_site/);
});

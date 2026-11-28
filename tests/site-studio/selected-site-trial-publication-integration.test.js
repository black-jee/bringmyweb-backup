import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const integration = await readFile(
  new URL("../../supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql", import.meta.url),
  "utf8"
);
const claim = await readFile(
  new URL("../../supabase/validation/site_studio_account_trial_claim_proposal.sql", import.meta.url),
  "utf8"
);
const billingFoundation = await readFile(
  new URL("../../supabase/migrations/20261124091448_site_studio_billing_trial_foundation.sql", import.meta.url),
  "utf8"
);
const publishFoundation = await readFile(
  new URL("../../supabase/migrations/20261113100000_site_studio_active_account_write_guards.sql", import.meta.url),
  "utf8"
);
const publicAccess = await readFile(
  new URL("../../supabase/migrations/20261111014506_site_studio_publication_access_hardening.sql", import.meta.url),
  "utf8"
);
const assetStorage = await readFile(
  new URL("../../supabase/migrations/20261111022807_site_studio_public_asset_storage.sql", import.meta.url),
  "utf8"
);

test("first-publication integration binds the trial to the authenticated project owner", () => {
  assert.match(integration, /security definer[\s\S]*set search_path = ''/i);
  assert.match(integration, /new\.owner_user_id is distinct from auth\.uid\(\)/);
  assert.match(integration, /private\.claim_site_account_trial\(new\.project_id\)/);
  assert.match(integration, /v_claim\.claimed_project_id is distinct from new\.project_id/);
});

test("billing trial row uses the immutable account-claim timestamps and preserves existing rows", () => {
  assert.match(integration, /'trialing',[\s\S]*v_claim\.claimed_at,[\s\S]*v_claim\.trial_ends_at/);
  assert.match(integration, /on conflict \(project_id\) do nothing/i);
  assert.match(billingFoundation, /create trigger site_billing_trial_on_first_publication[\s\S]*after insert on public\.site_publications/i);
});

test("republishing does not create a new trial claim or reset the trial clock", () => {
  assert.match(publishFoundation, /insert into public\.site_publications[\s\S]*on conflict on constraint site_publications_pkey[\s\S]*do update/i);
  assert.match(billingFoundation, /after insert on public\.site_publications/i);
  assert.match(claim, /claimed_project_id is distinct from p_project_id/);
  assert.match(claim, /trial_ends_at = claimed_at \+ interval '24 hours'/);
});

test("publication entitlement trigger handles only initial insert or false-to-true transitions", () => {
  assert.match(integration, /drop trigger if exists site_billing_trial_on_first_publication on public\.site_publications/i);
  assert.match(integration, /create trigger site_billing_trial_on_first_publication[\s\S]*after insert or update of is_published, project_id, owner_user_id, version_id on public\.site_publications/i);
  assert.match(integration, /if new\.owner_user_id is distinct from auth\.uid\(\) then[\s\S]*raise exception 'site_operation_not_authorized'/i);
  assert.match(integration, /if tg_op = 'UPDATE' and old\.is_published is true then[\s\S]*raise exception 'account_trial_reconciliation_required'/i);
});

test("publication rows cannot be rebound to another project or owner", () => {
  assert.match(integration, /elsif tg_op = 'UPDATE'[\s\S]*new\.project_id is distinct from old\.project_id[\s\S]*new\.owner_user_id is distinct from old\.owner_user_id[\s\S]*raise exception 'site_publication_identity_immutable'/i);
});

test("same-site republishing reuses only the exact still-active immutable trial claim", () => {
  assert.match(integration, /if tg_op = 'UPDATE' and v_existing_status = 'trialing' then[\s\S]*from private\.site_account_trial_claims c[\s\S]*c\.owner_user_id = new\.owner_user_id[\s\S]*v_claim\.claimed_project_id = new\.project_id[\s\S]*v_claim\.claimed_at = v_existing_first_published_at[\s\S]*v_claim\.trial_ends_at = v_existing_trial_ends_at[\s\S]*v_claim\.trial_ends_at = v_claim\.claimed_at \+ interval '24 hours'[\s\S]*v_claim\.trial_ends_at > statement_timestamp\(\)[\s\S]*return new/i);
  assert.match(integration, /if tg_op = 'UPDATE' and old\.is_published is true then[\s\S]*raise exception 'account_trial_reconciliation_required'[\s\S]*private\.claim_site_account_trial/i);
  assert.doesNotMatch(integration, /update public\.site_publications/i);
});

test("the authenticated publish path already checks active-account state before publication", () => {
  assert.match(publishFoundation, /private\.publish_site_version_internal[\s\S]*private\.is_active_account_for_write\(\)/);
});

test("public expiry enforcement remains a blocker and is not silently activated by this proposal", () => {
  assert.match(publicAccess, /is_published = true/);
  assert.doesNotMatch(publicAccess, /site_billing_accounts|trial_ends_at|billing_period_end/);
  assert.match(assetStorage, /'site-studio-assets',[\s\S]*true,/);
  assert.match(integration, /do not activate until all public read\/asset paths/i);
});

test("both paid trigger paths require a valid billing period start and end", () => {
  assert.ok(integration.includes("v_existing_period_start is not null"));
  assert.ok(integration.includes("v_existing_period_end > v_existing_period_start"));
  assert.ok(integration.includes("v_result_period_start is not null"));
  assert.ok(integration.includes("v_result_period_end > v_result_period_start"));
});

test("both paid trigger fast paths accept only fully evidenced active or grace rows", () => {
  assert.ok(integration.includes("v_existing_status = 'active'"));
  assert.ok(integration.includes("v_existing_status = 'grace'"));
  assert.ok(integration.includes("v_existing_grace_ends_at > statement_timestamp()"));
  assert.ok(integration.includes("v_result_status = 'active'"));
  assert.ok(integration.includes("v_result_status = 'grace'"));
  assert.ok(integration.includes("v_result_grace_ends_at > statement_timestamp()"));
});


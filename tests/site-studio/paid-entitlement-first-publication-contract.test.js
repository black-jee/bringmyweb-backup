import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql", import.meta.url),
  "utf8"
);

test("first publication preserves an already-paid one-time entitlement", () => {
  const paidBranch = proposal.indexOf("A customer may buy a one-time plan before first publication");
  const trialClaim = proposal.indexOf("private.claim_site_account_trial(new.project_id)");
  assert.ok(paidBranch >= 0 && trialClaim > paidBranch);
  assert.match(proposal, /v_existing_status = 'active'[\s\S]*v_existing_period_end > statement_timestamp\(\)/);
  assert.match(proposal, /v_existing_last_payment_at is not null/);
  assert.match(proposal, /v_existing_subscription_id is null/);
  assert.match(proposal, /if found then[\s\S]*return new;[\s\S]*account_trial_reconciliation_required/);
  assert.match(proposal, /v_claim\.trial_ends_at <= statement_timestamp\(\)[\s\S]*publishing_entitlement_expired/);
});

test("paid publish bypass remains bound to the publication owner", () => {
  assert.match(proposal, /new\.owner_user_id is distinct from auth\.uid\(\)/);
  assert.match(proposal, /v_existing_owner is distinct from new\.owner_user_id/);
});

test("unverified, expired, subscription-backed and legacy billing rows never receive a free trial implicitly", () => {
  assert.match(proposal, /raise exception 'account_trial_reconciliation_required'/);
  assert.match(proposal, /v_existing_status = 'active'[\s\S]*v_existing_period_end is not null[\s\S]*v_existing_last_payment_at is not null[\s\S]*v_existing_subscription_id is null/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/validation/site_studio_account_trial_claim_proposal.sql", import.meta.url),
  "utf8"
);
const design = await readFile(
  new URL("../../docs/SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md", import.meta.url),
  "utf8"
);
const activeAccountGuard = await readFile(
  new URL("../../supabase/migrations/20261113100000_site_studio_active_account_write_guards.sql", import.meta.url),
  "utf8"
);
const publishGuard = await readFile(
  new URL("../../supabase/validation/site_studio_publish_rpc_entitlement_guard_proposal.sql", import.meta.url),
  "utf8"
);

test("account trial claim has a unique owner key and immutable 24-hour window", () => {
  assert.match(proposal, /owner_user_id uuid primary key/);
  assert.match(proposal, /trial_ends_at = claimed_at \+ interval '24 hours'/);
  assert.match(proposal, /on conflict \(owner_user_id\) do nothing/i);
  assert.match(proposal, /v_inserted = 1/);
});

test("claim is authenticated and verifies project ownership server-side", () => {
  assert.match(proposal, /v_owner uuid := auth\.uid\(\)/);
  assert.match(proposal, /v_project_owner is distinct from v_owner/);
  assert.match(proposal, /site_operation_not_authorized/);
  assert.match(proposal, /set search_path = ''/);
});

test("first trial claims use the canonical active-account write guard", () => {
  assert.match(proposal, /private\.is_active_account_for_write\(\)/);
  assert.match(activeAccountGuard, /create or replace function private\.is_active_account_for_write\(\)/);
  assert.match(activeAccountGuard, /pg_catalog\.pg_advisory_xact_lock/);
});

test("first trial claims reconcile any prior billing row", () => {
  assert.match(proposal, /select 1 from public\.site_billing_accounts b\s+where b\.owner_user_id = v_owner/);
  assert.match(proposal, /account_trial_reconciliation_required/);
});

test("an existing claim is idempotent only for its original site and precedes eligibility/history checks", () => {
  const claimFunctionStart = proposal.indexOf("create or replace function private.claim_site_account_trial");
  const statusFunctionStart = proposal.indexOf("create or replace function public.get_my_site_publishing_entitlement");
  const claimFunction = proposal.slice(claimFunctionStart, statusFunctionStart);
  const existingClaimLookup = claimFunction.indexOf("select c.* into v_claim");
  const existingClaimReturn = claimFunction.indexOf("return query select v_claim.claimed_project_id", existingClaimLookup);
  const activeCheck = claimFunction.indexOf("private.is_active_account_for_write()");
  const historyCheck = claimFunction.indexOf("select 1 from public.site_billing_accounts b");
  assert.ok(existingClaimLookup >= 0 && existingClaimReturn > existingClaimLookup);
  assert.ok(activeCheck > existingClaimReturn);
  assert.ok(historyCheck > activeCheck);
  const postInsertLookup = claimFunction.indexOf("select c.* into v_claim", existingClaimLookup + 1);
  const postInsertProjectGuard = claimFunction.indexOf("claimed_project_id is distinct from p_project_id", postInsertLookup);
  assert.ok(postInsertLookup > existingClaimLookup);
  assert.ok(postInsertProjectGuard > postInsertLookup);
  assert.equal((claimFunction.match(/claimed_project_id is distinct from p_project_id/g) || []).length, 2);
  assert.match(proposal, /account_trial_already_claimed_for_another_site/);
  assert.match(proposal, /return query select v_claim\.claimed_project_id, v_claim\.claimed_at,[\s\S]*false/);
  assert.match(proposal, /on conflict \(owner_user_id\) do nothing/i);
});
test("claim ledger and privileged routine are not directly executable by client roles", () => {
  assert.match(proposal, /alter table private\.site_account_trial_claims enable row level security/);
  assert.match(proposal, /from public, anon, authenticated, service_role/);
  assert.match(proposal, /revoke all on function private\.claim_site_account_trial\(uuid\)/);
});

test("approved trial scope is one selected site per account", () => {
  assert.match(design, /one selected website per account/i);
  assert.match(design, /a second site must not inherit the first site's trial/i);
});

test("publish RPC blocks expired resume and second-site republish without a current entitlement", () => {
  assert.match(publishGuard, /publishing_entitlement_required/);
  assert.match(publishGuard, /v_billing_status = 'trialing'[\s\S]*v_trial_ends_at > statement_timestamp\(\)/);
  assert.match(publishGuard, /v_billing_status = 'active'[\s\S]*v_billing_period_end > statement_timestamp\(\)/);
  assert.match(publishGuard, /v_billing_status = 'grace'[\s\S]*v_grace_ends_at > statement_timestamp\(\)/);
  assert.match(publishGuard, /v_billing_status = 'legacy_review'/);
  assert.match(publishGuard, /if v_has_publication then[\s\S]*publishing_entitlement_required/);
  assert.match(publishGuard, /for update/);
});

test("owner-scoped status RPC distinguishes eligible, active, expired and unavailable without activating access", () => {
  assert.match(proposal, /create or replace function public\.get_my_site_publishing_entitlement\(p_project_id uuid\)/);
  assert.match(proposal, /v_owner uuid := auth\.uid\(\)/);
  assert.match(proposal, /v_project_owner is distinct from v_owner/);
  assert.match(proposal, /return query select 'eligible'::text/);
  assert.match(proposal, /return query select 'active'::text/);
  assert.match(proposal, /return query select 'expired'::text/);
  assert.match(proposal, /return query select 'unavailable'::text/);
  assert.match(proposal, /statement_timestamp\(\)/);
  assert.match(proposal, /grant execute on function public\.get_my_site_publishing_entitlement\(uuid\) to authenticated/);
  assert.match(proposal, /does not activate or extend a trial/i);
});

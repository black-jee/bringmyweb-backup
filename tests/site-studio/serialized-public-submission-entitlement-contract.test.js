import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/proposals/20261204120000_serialized_public_submission_entitlement.sql", import.meta.url),
  "utf8",
);

test("public submission triggers take owner then project mutex before entitlement reads", () => {
  const submissionStart = proposal.indexOf("create or replace function private.enforce_site_submission_entitlement");
  const reviewStart = proposal.indexOf("create or replace function private.enforce_site_review_entitlement");
  const commitStart = proposal.lastIndexOf("commit;");
  const submission = proposal.slice(submissionStart, reviewStart);
  const review = proposal.slice(reviewStart, commitStart);

  for (const body of [submission, review]) {
    const ownerLookup = body.indexOf("select project.owner_user_id");
    const ownerLock = body.indexOf("hashtextextended(v_owner_user_id::text, 0)");
    const projectLock = body.indexOf("site-test-payment:");
    const postLockGate = body.indexOf("site_project_has_public_entitlement_at");
    assert.ok(ownerLookup >= 0 && ownerLock > ownerLookup);
    assert.ok(projectLock > ownerLock && postLockGate > projectLock);
    assert.match(body, /clock_timestamp\(\)/);
    assert.match(body, /current_setting\('transaction_isolation'\) <> 'read committed'/i);
    assert.match(body, /site_submission_requires_read_committed/);
    assert.match(body, /publication\.owner_user_id = project\.owner_user_id/);
    assert.match(body, /project\.owner_user_id = v_owner_user_id/);
    assert.match(body, /project\.owner_user_id = new\.owner_user_id/);
    assert.match(body, /set search_path = ''/i);
  }
});

test("timestamp-aware predicate preserves canonical state policy and uses Production release settings", () => {
  assert.match(proposal, /private\.site_asset_release_settings/i);
  assert.match(proposal, /site_project_has_public_entitlement_at\([\s\S]*p_checked_at timestamptz/i);
  assert.match(proposal, /v_trial_ends_at > p_checked_at/i);
  assert.match(proposal, /v_period_end > p_checked_at/i);
  assert.match(proposal, /v_grace_end > p_checked_at/i);
  assert.match(proposal, /v_status = 'legacy_review' then return true/i);
  assert.match(proposal, /language sql\s+volatile/i);
  assert.match(proposal, /statement_timestamp\(\)/);
  assert.match(proposal, /clock_timestamp\(\)/);
  assert.match(proposal, /revoke all on function private\.site_project_has_public_entitlement_at\(uuid, timestamptz\)[\s\S]*from public, anon, authenticated, service_role/i);
});

test("existing insert triggers are retained and release switches are not enabled", () => {
  assert.doesNotMatch(proposal, /drop trigger/i);
  assert.doesNotMatch(proposal, /update private\.site_asset_release_settings/i);
  assert.match(proposal, /Existing triggers are intentionally retained/i);
  assert.match(proposal, /submission-release switches are untouched/i);
});

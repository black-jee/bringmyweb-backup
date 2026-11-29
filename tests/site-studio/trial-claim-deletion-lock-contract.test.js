import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130040000_serialize_site_trial_claim_with_account_deletion.sql", import.meta.url),
  "utf8"
);

const functionBody = migration.slice(
  migration.indexOf("create or replace function private.claim_site_account_trial"),
  migration.indexOf("revoke all on function private.claim_site_account_trial")
);

test("trial claim acquires the active-account write/deletion barrier before reading a claim", () => {
  const barrier = functionBody.indexOf("private.is_active_account_for_write()");
  const existingClaimRead = functionBody.indexOf("from private.site_account_trial_claims c");
  assert.notEqual(barrier, -1);
  assert.notEqual(existingClaimRead, -1);
  assert.ok(barrier < existingClaimRead, "owner lock and deletion-state check must precede the idempotent claim lookup");
});

test("the existing publishing release gate remains enforced", () => {
  assert.match(functionBody, /private\\.site_preview_publishing_release_ready\\(\\)/);
  assert.match(functionBody, /site_publishing_entitlements_not_released/);
});

test("an existing claim cannot bypass a pending account deletion", () => {
  const barrier = functionBody.indexOf("private.is_active_account_for_write()");
  const existingReturn = functionBody.indexOf("return query select v_claim.claimed_project_id");
  assert.ok(barrier >= 0 && existingReturn > barrier);
  assert.match(functionBody, /raise exception 'account_unavailable'/);
});

test("new claims retain one-owner uniqueness and one-project idempotency", () => {
  assert.match(functionBody, /on conflict \(owner_user_id\) do nothing/i);
  assert.match(functionBody, /account_trial_already_claimed_for_another_site/);
  assert.match(functionBody, /v_claim\.claimed_project_id is distinct from p_project_id/);
});

test("the privileged helper remains unavailable to client and service roles", () => {
  assert.match(migration, /revoke all on function private\.claim_site_account_trial\(uuid\)\s+from public, anon, authenticated, service_role/i);
});

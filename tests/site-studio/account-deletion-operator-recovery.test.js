import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130094254_account_deletion_operator_recovery.sql", import.meta.url),
  "utf8",
);
const helper = await readFile(
  new URL("../../supabase/functions/_shared/account-deletion.ts", import.meta.url),
  "utf8",
);
const endpoint = await readFile(
  new URL("../../supabase/functions/manage-user-accounts/index.ts", import.meta.url),
  "utf8",
);

test("recovery discovery is service-role-only and lists only jobs whose Auth identity is absent", () => {
  assert.match(migration, /auth\.jwt\(\) ->> 'role'\) is distinct from 'service_role'/);
  assert.match(migration, /not exists\s*\(\s*select 1 from auth\.users account where account\.id = job\.user_id\s*\)/i);
  assert.match(migration, /returns table\(user_id uuid, created_at timestamptz\)/i);
  assert.match(migration, /revoke all on function public\.list_pending_account_deletion_recovery_jobs\(integer\)/i);
  assert.match(migration, /grant execute on function public\.list_pending_account_deletion_recovery_jobs\(integer\)\s+to service_role/i);
  assert.match(migration, /account_deletion_recovery_discovery_acl_invalid/);
});

test("resume helper requires the durable server-side manifest and never deletes Auth", () => {
  const start = helper.indexOf("export async function resumeAccountDeletion");
  const end = helper.indexOf("export async function completeAccountDeletion", start);
  const resume = helper.slice(start, end);
  assert.match(resume, /resume_account_deletion_storage/);
  assert.match(resume, /payment_evidence_paths/);
  assert.match(resume, /site_asset_paths/);
  assert.match(resume, /paymentEvidencePaths/);
  assert.match(resume, /siteAssetPaths/);
  assert.match(resume, /removeDeletionStorageManifests/);
  assert.match(helper, /from\("payment-evidence"\)\.remove/);
  assert.match(helper, /from\("site-studio-assets-private"\)\.remove/);
  assert.match(helper, /async function confirmStorageCleanup[\s\S]*mark_account_deletion_storage_cleanup_complete/);
  assert.match(resume, /complete_account_deletion_storage/);
  assert.doesNotMatch(resume, /deleteUser|prepare_account_deletion/);
  assert.match(resume, /await removeDeletionStorageManifests\([\s\S]*await confirmStorageCleanup\(admin, userId\)[\s\S]*complete_account_deletion_storage/);
  assert.ok(resume.indexOf("removeDeletionStorageManifests") < resume.indexOf("confirmStorageCleanup"));
  assert.ok(resume.indexOf("confirmStorageCleanup") < resume.indexOf("complete_account_deletion_storage"));
});

test("operator recovery remains owner-only, fresh-authenticated, explicit and idempotently retryable", () => {
  assert.match(endpoint, /actorProfile\?\.platform_role !== "owner"/);
  assert.match(endpoint, /hasRecentAuthentication\(token\)/);
  assert.match(endpoint, /action === "pending-deletions"/);
  assert.match(endpoint, /action === "resume-deletion"/);
  assert.match(endpoint, /body\.confirmation !== "RESUME"/);
  assert.match(endpoint, /resumeAccountDeletion\(admin, body\.userId, cleanupR2\)/);
  assert.match(endpoint, /list_pending_account_deletion_recovery_jobs/);
});

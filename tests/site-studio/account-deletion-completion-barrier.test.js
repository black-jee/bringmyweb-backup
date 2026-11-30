import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130020000_harden_account_deletion_completion_barrier.sql", import.meta.url),
  "utf8"
);
const receiptMigration = await readFile(
  new URL("../../supabase/migrations/20261130140000_require_storage_cleanup_receipt_for_account_deletion.sql", import.meta.url),
  "utf8"
);
const deletionHelper = await readFile(
  new URL("../../supabase/functions/_shared/account-deletion.ts", import.meta.url),
  "utf8"
);

test("deletion completion requires service role, a non-null target and the shared owner lock", () => {
  assert.match(migration, /auth\\.role\\(\\) is distinct from 'service_role'/);
  assert.match(migration, /p_user_id is null/);
  assert.match(migration, /pg_advisory_xact_lock\\(hashtextextended\\(p_user_id::text, 0\\)\\)/);
});

test("the original completion barrier refuses to clear while Auth identity exists", () => {
  assert.match(migration, /if exists \\(select 1 from auth\\.users where id = p_user_id\\)/);
  assert.match(migration, /Auth identity still exists; deletion barrier retained/);
  assert.match(migration, /create or replace function public\\.complete_account_deletion_storage/);
  assert.doesNotMatch(migration, /drop function/i);
});

test("the forward receipt migration binds Storage acknowledgement to the stored manifests", () => {
  assert.match(receiptMigration, /mark_account_deletion_storage_cleanup_complete/);
  assert.match(receiptMigration, /md5\\(\\s*jsonb_build_array\\(v_object_paths, v_site_asset_paths\\)::text/);
  assert.match(receiptMigration, /Storage cleanup is not confirmed for the current manifests/);
  assert.match(receiptMigration, /grant execute on function public\\.mark_account_deletion_storage_cleanup_complete\\(uuid\\)\\s+to service_role/i);
  assert.match(receiptMigration, /has_function_privilege\\(\\s*'authenticated'/);
});

test("both normal deletion and Auth-absent recovery acknowledge Storage before clearing the job", () => {
  assert.equal((deletionHelper.match(/confirmStorageCleanup\\(admin, userId\\)/g) ?? []).length, 2);
  assert.match(deletionHelper, /await removeDeletionStorageManifests[\\s\\S]*await confirmStorageCleanup\\(admin, userId\\)[\\s\\S]*complete_account_deletion_storage/);
  assert.match(deletionHelper, /await admin\\.auth\\.admin\\.deleteUser\\(userId\\)[\\s\\S]*await confirmStorageCleanup\\(admin, userId\\)/);
});

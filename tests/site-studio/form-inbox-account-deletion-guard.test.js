import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261129230000_site_form_submission_account_deletion_write_guard.sql", import.meta.url),
  "utf8",
);

test("form inbox status updates retain owner/project scope and use the deletion barrier", () => {
  assert.match(migration, /create policy "owners update inbox status only"/i);
  assert.match(migration, /for update\s+to authenticated/i);
  assert.equal((migration.match(/private\.is_active_account_for_write\(\)/gi) ?? []).length, 3,
    "USING, WITH CHECK, and the post-create verification must all reference the shared helper");
  assert.match(migration, /owner_user_id = \(select auth\.uid\(\)\)/i);
  assert.match(migration, /project\.owner_user_id = \(select auth\.uid\(\)\)/i);
  assert.match(migration, /has_function_privilege\([\\s\\S]*authenticated[\\s\\S]*private\\.is_active_account_for_write\(\)[\\s\\S]*EXECUTE/i);\n  assert.match(migration, /site_form_submission_account_write_barrier_missing/);
});

test("migration does not broaden authenticated inbox update column privileges", () => {
  assert.doesNotMatch(migration, /grant\s+update\s+on\s+public\.site_form_submissions/i);
  assert.doesNotMatch(migration, /grant\s+all\s+on\s+public\.site_form_submissions/i);
  assert.doesNotMatch(migration, /grant\s+update\s*\(/i);
});

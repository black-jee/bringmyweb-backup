import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130020000_harden_account_deletion_completion_barrier.sql", import.meta.url),
  "utf8"
);

test("deletion completion requires service role and a non-null target", () => {
  assert.match(migration, /auth\.role\(\) is distinct from 'service_role'/);
  assert.match(migration, /p_user_id is null/);
});

test("deletion completion serializes on the same per-user advisory lock as preparation", () => {
  assert.match(migration, /pg_advisory_xact_lock\(hashtextextended\(p_user_id::text, 0\)\)/);
});

test("deletion completion refuses to clear the job while Auth identity exists", () => {
  assert.match(migration, /if exists \(select 1 from auth\.users where id = p_user_id\)/);
  assert.match(migration, /Auth identity still exists; deletion barrier retained/);
  assert.match(migration, /delete from private\.account_deletion_jobs[\s\S]*where user_id = p_user_id/);
  assert.ok(
    migration.indexOf("if exists (select 1 from auth.users where id = p_user_id)") <
      migration.indexOf("delete from private.account_deletion_jobs"),
    "Auth absence must be checked before the deletion-job row is removed"
  );
});

test("the forward migration replaces the existing UUID RPC without dropping its ACL", () => {
  assert.match(migration, /create or replace function public\.complete_account_deletion_storage\(p_user_id uuid\)/i);
  assert.doesNotMatch(migration, /drop function/i);
  assert.doesNotMatch(migration, /revoke all/i);
  assert.doesNotMatch(migration, /grant execute/i);
});

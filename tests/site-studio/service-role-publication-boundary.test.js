import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql", import.meta.url),
  "utf8",
);

test("service role cannot bypass guarded Site Studio publication writers", () => {
  assert.match(migration, /revoke all privileges on table public\.site_publications from service_role/i);
  assert.match(migration, /grant select on table public\.site_publications to service_role/i);
  assert.doesNotMatch(migration, /grant\s+(?:insert|update|delete|all\s+privileges)[^;]*site_publications[^;]*to\s+service_role/i);
});

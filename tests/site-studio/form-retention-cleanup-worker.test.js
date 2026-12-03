import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(
  new URL("../../supabase/functions/site-form-retention-cleanup/index.ts", import.meta.url),
  "utf8"
);

test("form retention worker is server-to-server and requires a strong dedicated secret", () => {
  assert.match(worker, /SITE_FORM_RETENTION_CLEANUP_TOKEN/);
  assert.match(worker, /expectedToken\.length < 32/);
  assert.match(worker, /constantTimeEqual\(suppliedToken, expectedToken\)/);
  assert.match(worker, /req\.headers\.has\("origin"\)/);
});

test("form retention worker calls only the bounded service-role cleanup RPC", () => {
  assert.match(worker, /purge_expired_site_form_submissions/);
  assert.match(worker, /p_limit: BATCH_LIMIT/);
  assert.match(worker, /const BATCH_LIMIT = 500/);
  assert.match(worker, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(worker, /Number\.isInteger\(data\)/);
  assert.doesNotMatch(worker, /Access-Control-Allow-Origin/);
});

const migration = await readFile(
  new URL("../../supabase/migrations/20261201100000_site_form_submission_retention_purge.sql", import.meta.url),
  "utf8"
);

test("database retention RPC is bounded, deletion-serialized, and preserves manual anchors", () => {
  assert.match(migration, /auth\.role\(\).*service_role/s);
  assert.match(migration, /p_limit < 1 or p_limit > 500/i);
  assert.match(migration, /limit p_limit/i);
  assert.match(migration, /pg_advisory_xact_lock/i);
  assert.match(migration, /hashtextextended\(v_owner_id::text, 0\)/i);
  assert.match(migration, /private\.account_deletion_jobs/i);
  assert.match(migration, /expires_at <= v_now/i);
  assert.match(migration, /retention_anchor_pending = false/i);
  assert.match(migration, /grant execute .* to service_role/is);
  assert.match(migration, /from public, anon, authenticated/is);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sqlRecovery = await readFile(
  new URL("../../supabase/tests/site_studio_account_deletion_storage_recovery.test.sql", import.meta.url),
  "utf8",
);
const storageApi = await readFile(
  new URL("../../scripts/test-storage-api-security.mjs", import.meta.url),
  "utf8",
);

test("SQL account-deletion recovery contract never deletes Storage rows directly", () => {
  assert.doesNotMatch(
    sqlRecovery,
    /\bdelete\s+from\s+storage\.(?:objects|buckets)\b/i,
    "Supabase Storage object deletion must go through the Storage HTTP API",
  );
});

test("real Storage integration removes objects through the Storage HTTP API", () => {
  assert.match(storageApi, /\/storage\/v1\/object\/["']\s*\+\s*bucket/);
  assert.match(storageApi, /method:\s*["']DELETE["']/);
  assert.match(storageApi, /key:\s*serviceKey/);
  assert.match(storageApi, /remainingDeletionObjects/);
  assert.match(storageApi, /Storage API returned success but deletion objects remain/);
});

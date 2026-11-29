import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(
  new URL("../../scripts/migrate-site-studio-assets.mjs", import.meta.url),
  "utf8"
);

test("asset migration is Testing001-only and dry-run by default", () => {
  assert.match(script, /EXPECTED_PROJECT_REF = "vctyqqzedytovfsayqae"/);
  assert.match(script, /parsedUrl\\.hostname !== EXPECTED_PROJECT_REF \\+ "\\.supabase\\.co"/);
  assert.match(script, /const isApply = args\\.has\\("--apply"\\)/);
  assert.match(script, /Copy mode requires --confirm-copy-to-private-bucket/);
});

test("asset inventory covers all document and privacy reference stores", () => {
  assert.match(script, /\\["site_drafts", "document"\\]/);
  assert.match(script, /\\["site_versions", "document"\\]/);
  assert.match(script, /\\["site_privacy_config_versions", "config_snapshot"\\]/);
  assert.match(script, /\\["site_privacy_draft_configs", "config"\\]/);
});

test("copy verifies image signatures, size and SHA-256 without overwriting", () => {
  assert.match(script, /MAX_BYTES = 3 \\* 1024 \\* 1024/);
  assert.match(script, /imageSignatureMatches/);
  assert.match(script, /createHash\\("sha256"\\)/);
  assert.match(script, /upsert: false/);
  assert.match(script, /copied\\.sha256 !== source\\.sha256/);
});

test("rollback is limited to manifest-created objects and rechecks source and destination hashes", () => {
  assert.match(script, /--confirm-rollback-private-copies/);
  assert.match(script, /if \\(!item\\.copiedByThisRun \\|\\| !item\\.sha256 \\|\\| !item\\.path\\) continue/);
  assert.match(script, /source\\.sha256 !== item\\.sha256/);
  assert.match(script, /destination\\.sha256 !== item\\.sha256/);
  assert.match(script, /Rollback refused because private copies are still referenced/);
});

test("copy workflow does not mutate document references or bucket visibility", () => {
  assert.doesNotMatch(script, /supabase\\.from\\([^)]*\\)\\.update\\(/);
  assert.doesNotMatch(script, /supabase\\.from\\([^)]*\\)\\.delete\\(/);
  assert.doesNotMatch(script, /updateBucket|\\.updateBucket\\(/);
});

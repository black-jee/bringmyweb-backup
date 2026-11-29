import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(
  new URL("../../scripts/migrate-site-studio-assets.mjs", import.meta.url),
  "utf8"
);

test("asset migration is Testing001-only and dry-run by default", () => {
  assert.ok(script.includes('EXPECTED_PROJECT_REF = "vctyqqzedytovfsayqae"'));
  assert.ok(script.includes('parsedUrl.hostname !== EXPECTED_PROJECT_REF + ".supabase.co"'));
  assert.ok(script.includes('args.has("--apply")'));
  assert.ok(script.includes("Copy mode requires --confirm-copy-to-private-bucket"));
});

test("asset inventory covers all document and privacy reference stores", () => {
  for (const entry of [
    '["site_drafts", "document"]',
    '["site_versions", "document"]',
    '["site_privacy_config_versions", "config_snapshot"]',
    '["site_privacy_draft_configs", "config"]',
  ]) assert.ok(script.includes(entry), "missing inventory source: " + entry);
});

test("migration refuses bucket configuration drift before inventory or copy", () => {
  for (const invariant of [
    "async function assertBucketConfiguration()",
    "supabase.storage.getBucket(expected.id)",
    "bucket.public !== expected.public",
    "Number(bucket.file_size_limit) !== expected.sizeLimit",
    "bucket.allowed_mime_types",
    "await assertBucketConfiguration();",
  ]) assert.ok(script.includes(invariant), "missing bucket preflight safeguard: " + invariant);
});

test("copy verifies image signatures, size and SHA-256 without overwriting", () => {
  for (const invariant of [
    "MAX_BYTES = 3 * 1024 * 1024",
    "imageSignatureMatches",
    'createHash("sha256")',
    "upsert: false",
    "copied.sha256 !== source.sha256",
  ]) assert.ok(script.includes(invariant), "missing copy safeguard: " + invariant);
});

test("rollback is limited to manifest-created objects and rechecks source and destination hashes", () => {
  for (const invariant of [
    "--confirm-rollback-private-copies",
    "!item.copiedByThisRun",
    "source.sha256 !== item.sha256",
    "destination.sha256 !== item.sha256",
    "Rollback refused because private copies are still referenced",
  ]) assert.ok(script.includes(invariant), "missing rollback safeguard: " + invariant);
});

test("copy workflow does not mutate document references or bucket visibility", () => {
  assert.equal(script.includes(".updateBucket("), false);
  assert.equal(/supabase\\.from\\([^)]*\\)\\.update\\(/.test(script), false);
  assert.equal(/supabase\\.from\\([^)]*\\)\\.(insert|upsert|delete)\\(/.test(script), false);
  assert.equal(script.includes(".delete("), false);
});

test("copy intent is persisted before upload and unresolved attempts are not rollback-eligible", () => {
  assert.ok(script.includes('recoveryStatus: "upload-pending"'));
  assert.ok(script.includes("await persistAttempt(attempt);"));
  assert.ok(script.includes('attempt.recoveryStatus = "uploaded-awaiting-verification"'));
  assert.ok(script.includes('attempt.recoveryStatus = "upload-error"'));
  assert.ok(script.includes("!item.copiedByThisRun"));
});

test("dry-run reports unexpected legacy Storage entries and blocks copying", () => {
  assert.ok(script.includes("unexpectedEntries"));
  assert.ok(script.includes('"nested-folder-not-supported"'));
  assert.ok(script.includes('"unrecognized-asset-id"'));
  assert.ok(script.includes("unexpectedEntries.length"));
  assert.ok(script.includes("refusing any copy"));
});

test("default execution reaches the read-only dry-run exit before copy mode", () => {
  const dryRunGate = script.indexOf("if (!isApply)");
  const copyLoop = script.indexOf("for (const source of verifiedSources)");
  assert.ok(dryRunGate >= 0);
  assert.ok(copyLoop > dryRunGate);
  assert.ok(script.indexOf("await copyOne(source", copyLoop) > copyLoop);
  assert.ok(script.includes('mode: isApply ? "apply-copy-only" : "dry-run"'));
});

test("upload intent is durably recorded before the Storage upload call", () => {
  const attemptPersist = script.indexOf("await persistAttempt(attempt);");
  const uploadCall = script.indexOf('.upload(source.path, source.bytes');
  assert.ok(attemptPersist >= 0 && uploadCall > attemptPersist);
});

test("rollback validates manifest scope, paths, hashes, sizes, MIME, and duplicate records", () => {
  assert.ok(script.includes("function validateManifest(manifest)"));
  assert.ok(script.includes("manifest.version !== 1"));
  assert.ok(script.includes("item.path !== expectedPath"));
  assert.ok(script.includes("!Number.isInteger(item.size)"));
  assert.ok(script.includes("!/^[a-f0-9]{64}$/.test(item.sha256 || \"\")"));
  assert.ok(script.includes("seenPaths.has(item.path)"));
  assert.ok(script.includes("validateManifest(manifest)"));
});

test("manifest updates use same-directory atomic rename", () => {
  assert.ok(script.includes('import { mkdir, readFile, rename, writeFile } from "node:fs/promises"'));
  assert.ok(script.includes('const temporaryPath = manifestPath + ".tmp-" + process.pid'));
  assert.ok(script.includes("await writeFile(temporaryPath"));
  assert.ok(script.includes("await rename(temporaryPath, manifestPath)"));
});

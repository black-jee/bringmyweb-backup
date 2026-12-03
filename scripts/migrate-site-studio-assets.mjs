#!/usr/bin/env node
/**
 * Hash-verified, additive migration helper for Site Studio legacy assets.
 *
 * Default mode is read-only. It inventories all legacy bucket objects and all
 * known JSON document references, downloads each source object, validates its
 * image signature and SHA-256, and reports the copy plan.
 *
 * --apply copies verified objects to the private bucket without changing any
 * document references, bucket visibility, or database rows. A manifest records
 * only objects created by this run.
 *
 * --rollback removes only manifest-listed destination objects whose hashes
 * still match the verified source and whose legacy source object still exists.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const EXPECTED_PROJECT_REF = "vctyqqzedytovfsayqae";
const LEGACY_BUCKET = "site-studio-assets";
const PRIVATE_BUCKET = "site-studio-assets-private";
const MAX_BYTES = 3 * 1024 * 1024;
const PAGE_SIZE = 500;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const ASSET_ID = /^ast_[A-Za-z0-9_-]{8,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const args = new Set(process.argv.slice(2));
const isApply = args.has("--apply");
const isRollback = args.has("--rollback");
const manifestArg = process.argv.find((value) => value.startsWith("--manifest="));
const manifestPath = manifestArg?.slice("--manifest=".length) || join(tmpdir(), "bringmyweb-site-asset-copy-manifest.json");

if (isApply && isRollback) throw new Error("Choose either --apply or --rollback, not both.");
if (isApply && !args.has("--confirm-copy-to-private-bucket")) {
  throw new Error("Copy mode requires --confirm-copy-to-private-bucket.");
}
if (isRollback && !args.has("--confirm-rollback-private-copies")) {
  throw new Error("Rollback requires --confirm-rollback-private-copies.");
}

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the process environment; never put credentials in this script.");
}
const parsedUrl = new URL(supabaseUrl);
if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== EXPECTED_PROJECT_REF + ".supabase.co") {
  throw new Error("Refusing to run: SUPABASE_URL must target the approved Testing001 project.");
}
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function assertBucketConfiguration() {
  const expectedMimeTypes = [...ALLOWED_TYPES].sort();
  const expectations = [
    { id: LEGACY_BUCKET, public: true, sizeLimit: 5 * 1024 * 1024 },
    { id: PRIVATE_BUCKET, public: false, sizeLimit: MAX_BYTES },
  ];
  for (const expected of expectations) {
    const { data: bucket, error } = await supabase.storage.getBucket(expected.id);
    if (error || !bucket) {
      throw new Error("Could not verify Storage bucket configuration for " + expected.id + ": " + (error?.message || "missing bucket"));
    }
    const actualMimeTypes = Array.isArray(bucket.allowed_mime_types) ? [...bucket.allowed_mime_types].sort() : [];
    if (
      bucket.id !== expected.id ||
      bucket.public !== expected.public ||
      Number(bucket.file_size_limit) !== expected.sizeLimit ||
      JSON.stringify(actualMimeTypes) !== JSON.stringify(expectedMimeTypes)
    ) {
      throw new Error("Storage bucket configuration drift detected for " + expected.id + "; refusing to continue.");
    }
  }
}

function storageObjectSize(info) {
  const value = info?.size ?? info?.metadata?.size ?? info?.metadata?.contentLength;
  return value === undefined || value === null ? undefined : Number(value);
}

function storageObjectType(info) {
  return info?.contentType || info?.mimetype || info?.metadata?.mimetype || info?.metadata?.contentType || "";
}

function collectAssetIds(value, output = new Set()) {
  if (Array.isArray(value)) {
    for (const child of value) collectAssetIds(child, output);
    return output;
  }
  if (!value || typeof value !== "object") return output;
  for (const [key, child] of Object.entries(value)) {
    if (/asset_?id$/i.test(key) && typeof child === "string" && ASSET_ID.test(child)) {
      output.add(child);
    } else if (key === "treeJson" && typeof child === "string") {
      try { collectAssetIds(JSON.parse(child), output); } catch { /* malformed imported trees cannot authorize asset access */ }
    } else {
      collectAssetIds(child, output);
    }
  }
  return output;
}

function imageSignatureMatches(bytes, contentType) {
  const ascii = (start, end) => bytes.subarray(start, end).toString("ascii");
  if (contentType === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/png") return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (contentType === "image/webp") return bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
  if (contentType === "image/avif") {
    if (bytes.length < 16 || ascii(4, 8) !== "ftyp") return false;
    for (let offset = 8; offset + 4 <= Math.min(bytes.length, 32); offset += 4) {
      if (["avif", "avis"].includes(ascii(offset, offset + 4))) return true;
    }
  }
  return false;
}

async function readAllRows(table, column) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase.from(table).select("id,project_id," + column).order("project_id").order("id").range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error("Could not inventory " + table + "." + column + ": " + error.message);
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

async function inventoryReferences() {
  const sources = [
    ["site_drafts", "document"],
    ["site_versions", "document"],
    ["site_privacy_config_versions", "config_snapshot"],
    ["site_privacy_draft_configs", "config"],
  ];
  const refs = new Map();
  for (const [table, column] of sources) {
    const rows = await readAllRows(table, column);
    for (const row of rows) {
      if (!UUID.test(row.project_id || "")) continue;
      for (const assetId of collectAssetIds(row[column])) {
        const key = row.project_id + "/" + assetId;
        if (!refs.has(key)) refs.set(key, new Set());
        refs.get(key).add(table + "." + column);
      }
    }
  }
  return refs;
}

async function listLegacyObjects() {
  const folders = [];
  const unexpectedEntries = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(LEGACY_BUCKET).list("", { limit: 1000, offset });
    if (error) throw new Error("Could not list legacy bucket roots: " + error.message);
    for (const item of data || []) {
      if (item.id === null && UUID.test(item.name)) folders.push(item);
      else unexpectedEntries.push({ path: item.name, reason: item.id === null ? "unexpected-root-folder" : "unexpected-root-object" });
    }
    if (!data || data.length < 1000) break;
  }

  const objects = [];
  for (const folder of folders) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.storage.from(LEGACY_BUCKET).list(folder.name, { limit: 1000, offset });
      if (error) throw new Error("Could not list legacy assets for project " + folder.name + ": " + error.message);
      for (const item of data || []) {
        const path = folder.name + "/" + item.name;
        if (item.id === null) {
          unexpectedEntries.push({ path, reason: "nested-folder-not-supported" });
          continue;
        }
        if (!ASSET_ID.test(item.name)) {
          unexpectedEntries.push({ path, reason: "unrecognized-asset-id" });
          continue;
        }
        objects.push({ projectId: folder.name, assetId: item.name, path });
      }
      if (!data || data.length < 1000) break;
    }
  }
  return { objects, unexpectedEntries };
}

async function downloadAndVerify(bucket, path, expectedSize, expectedType) {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data) throw new Error("Could not download " + bucket + "/" + path + ": " + (error?.message || "empty response"));
  const bytes = Buffer.from(await data.arrayBuffer());
  if (bytes.length < 1 || bytes.length > MAX_BYTES) throw new Error("Object size is outside the 1..3 MiB policy: " + path);
  if (expectedSize !== null && expectedSize !== undefined && Number(expectedSize) !== bytes.length) {
    throw new Error("Object size does not match Storage metadata: " + path);
  }
  const contentType = String(expectedType || data.type || "").toLowerCase().split(";")[0].trim();
  if (!ALLOWED_TYPES.has(contentType) || !imageSignatureMatches(bytes, contentType)) {
    throw new Error("Object MIME type/signature validation failed: " + path);
  }
  return { bytes, contentType, size: bytes.length, sha256: sha256(bytes) };
}

async function inspectSource(object) {
  const { data: info, error: infoError } = await supabase.storage.from(LEGACY_BUCKET).info(object.path);
  if (infoError || !info) throw new Error("Missing legacy source object: " + object.path);
  const verified = await downloadAndVerify(LEGACY_BUCKET, object.path, storageObjectSize(info), storageObjectType(info));
  return { ...object, ...verified };
}

async function copyOne(source, persistAttempt) {
  const { data: existingInfo, error: existingError } = await supabase.storage.from(PRIVATE_BUCKET).info(source.path);
  if (!existingError && existingInfo) {
    const existing = await downloadAndVerify(PRIVATE_BUCKET, source.path, storageObjectSize(existingInfo), storageObjectType(existingInfo));
    if (existing.sha256 !== source.sha256) throw new Error("Private destination exists with different bytes: " + source.path);
    return { ...source, copiedByThisRun: false, destinationVerified: true };
  }
  if (existingError && String(existingError.statusCode || existingError.status || "") !== "404") {
    throw new Error("Could not safely inspect private destination " + source.path + ": " + existingError.message);
  }

  // Persist intent before the network write. If the process is interrupted
  // during upload, the manifest retains an unresolved attempt for manual review.
  const attempt = {
    path: source.path,
    projectId: source.projectId,
    assetId: source.assetId,
    size: source.size,
    contentType: source.contentType,
    sha256: source.sha256,
    copiedByThisRun: false,
    uploadAttempted: true,
    destinationVerified: false,
    recoveryStatus: "upload-pending",
  };
  await persistAttempt(attempt);

  const { error: uploadError } = await supabase.storage.from(PRIVATE_BUCKET).upload(source.path, source.bytes, {
    cacheControl: "31536000",
    contentType: source.contentType,
    upsert: false,
  });
  if (uploadError) {
    attempt.recoveryStatus = "upload-error";
    attempt.uploadError = uploadError.message;
    await persistAttempt(attempt);
    throw new Error("Private copy failed for " + source.path + ": " + uploadError.message);
  }
  attempt.copiedByThisRun = true;
  attempt.recoveryStatus = "uploaded-awaiting-verification";
  await persistAttempt(attempt);

  const { data: copiedInfo, error: copiedInfoError } = await supabase.storage.from(PRIVATE_BUCKET).info(source.path);
  if (copiedInfoError || !copiedInfo) throw new Error("Could not verify copied destination metadata: " + source.path);
  const copied = await downloadAndVerify(PRIVATE_BUCKET, source.path, storageObjectSize(copiedInfo), storageObjectType(copiedInfo));
  if (copied.sha256 !== source.sha256) throw new Error("SHA-256 mismatch after copy: " + source.path);
  return { ...source, bytes: undefined, copiedByThisRun: true, destinationVerified: true };
}

function validateManifest(manifest) {
  if (
    !manifest ||
    manifest.version !== 1 ||
    manifest.projectRef !== EXPECTED_PROJECT_REF ||
    manifest.sourceBucket !== LEGACY_BUCKET ||
    manifest.destinationBucket !== PRIVATE_BUCKET ||
    !Array.isArray(manifest.objects)
  ) {
    throw new Error("Rollback manifest structure or scope is invalid.");
  }
  const seenPaths = new Set();
  for (const item of manifest.objects) {
    if (!item || typeof item !== "object") throw new Error("Rollback manifest contains an invalid object record.");
    const expectedPath = UUID.test(item.projectId || "") && ASSET_ID.test(item.assetId || "")
      ? item.projectId + "/" + item.assetId
      : "";
    if (
      !expectedPath ||
      item.path !== expectedPath ||
      !Number.isInteger(item.size) ||
      item.size < 1 ||
      item.size > MAX_BYTES ||
      !ALLOWED_TYPES.has(item.contentType) ||
      !/^[a-f0-9]{64}$/.test(item.sha256 || "") ||
      typeof item.copiedByThisRun !== "boolean"
    ) {
      throw new Error("Rollback manifest contains an invalid or out-of-scope object record.");
    }
    if (seenPaths.has(item.path)) throw new Error("Rollback manifest contains duplicate paths.");
    seenPaths.add(item.path);
  }
}

async function rollback(manifest) {
  const results = [];
  for (const item of manifest.objects) {
    if (!item.copiedByThisRun) continue;
    const source = await downloadAndVerify(LEGACY_BUCKET, item.path, item.size, item.contentType);
    if (source.sha256 !== item.sha256) throw new Error("Legacy source changed; refusing rollback for " + item.path);
    const { data: info, error: infoError } = await supabase.storage.from(PRIVATE_BUCKET).info(item.path);
    if (infoError && String(infoError.statusCode || infoError.status || "") !== "404") {
      throw new Error("Could not safely inspect rollback destination " + item.path + ": " + infoError.message);
    }
    if (!info) {
      results.push({ path: item.path, status: "already-absent" });
      continue;
    }
    const destination = await downloadAndVerify(PRIVATE_BUCKET, item.path, storageObjectSize(info), storageObjectType(info));
    if (destination.sha256 !== item.sha256) throw new Error("Private destination changed; refusing rollback for " + item.path);
    const { error: removeError } = await supabase.storage.from(PRIVATE_BUCKET).remove([item.path]);
    if (removeError) throw new Error("Rollback remove failed for " + item.path + ": " + removeError.message);
    results.push({ path: item.path, status: "removed" });
  }
  return results;
}

if (isRollback) {
  await assertBucketConfiguration();
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  validateManifest(manifest);
  const currentReferences = await inventoryReferences();
  const stillReferenced = (manifest.objects || [])
    .filter((item) => item.copiedByThisRun && currentReferences.has(item.path))
    .map((item) => item.path);
  if (stillReferenced.length) {
    throw new Error("Rollback refused because private copies are still referenced: " + stillReferenced.join(", "));
  }
  const results = await rollback(manifest);
  console.log(JSON.stringify({ mode: "rollback", manifestPath, results }, null, 2));
  process.exit(0);
}

await assertBucketConfiguration();
const [references, storageInventory] = await Promise.all([inventoryReferences(), listLegacyObjects()]);
const listedObjects = storageInventory.objects;
const unexpectedEntries = storageInventory.unexpectedEntries;
const objectsByPath = new Map(listedObjects.map((item) => [item.path, item]));
const missingReferencedObjects = [...references.keys()].filter((path) => !objectsByPath.has(path));
const verifiedSources = [];
const failures = [];
for (const object of listedObjects) {
  try { verifiedSources.push(await inspectSource(object)); }
  catch (error) { failures.push({ path: object.path, error: error.message }); }
}
const sourcePaths = new Set(verifiedSources.map((item) => item.path));
const unreferencedObjects = verifiedSources.filter((item) => !references.has(item.path)).map((item) => item.path);
const report = {
  projectRef: EXPECTED_PROJECT_REF,
  mode: isApply ? "apply-copy-only" : "dry-run",
  sourceBucket: LEGACY_BUCKET,
  destinationBucket: PRIVATE_BUCKET,
  sourceObjectCount: listedObjects.length,
  verifiedObjectCount: verifiedSources.length,
  referencedObjectCount: [...references.keys()].filter((path) => sourcePaths.has(path)).length,
  missingReferencedObjects,
  unreferencedObjects,
  unexpectedEntries,
  failures,
  note: "No references, bucket visibility, database rows, or source objects are changed by this workflow.",
};
console.log(JSON.stringify(report, null, 2));
if (failures.length || missingReferencedObjects.length || unexpectedEntries.length) {
  throw new Error("Inventory is incomplete or contains unrecognized Storage entries; refusing any copy.");
}
if (!isApply) {
  console.log("Dry run only. To copy after review, use --apply --confirm-copy-to-private-bucket.");
  process.exit(0);
}

const copied = [];
const manifest = {
  version: 1,
  projectRef: EXPECTED_PROJECT_REF,
  sourceBucket: LEGACY_BUCKET,
  destinationBucket: PRIVATE_BUCKET,
  createdAt: new Date().toISOString(),
  objects: copied,
};
await mkdir(dirname(manifestPath), { recursive: true });
const persistManifest = async () => {
  const temporaryPath = manifestPath + ".tmp-" + process.pid;
  await writeFile(temporaryPath, JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
  await rename(temporaryPath, manifestPath);
};
await persistManifest();

await assertBucketConfiguration();
for (const source of verifiedSources) {
  const result = await copyOne(source, async (attemptRecord) => {
    const existingIndex = copied.findIndex((item) => item.path === attemptRecord.path);
    if (existingIndex >= 0) copied[existingIndex] = attemptRecord;
    else copied.push(attemptRecord);
    await persistManifest();
  });
  const record = {
    path: result.path,
    projectId: result.projectId,
    assetId: result.assetId,
    size: result.size,
    contentType: result.contentType,
    sha256: result.sha256,
    copiedByThisRun: result.copiedByThisRun,
    destinationVerified: result.destinationVerified,
  };
  const existingIndex = copied.findIndex((item) => item.path === result.path);
  if (existingIndex >= 0) copied[existingIndex] = record;
  else copied.push(record);
  await persistManifest();
}
const finalManifestPath = manifestPath;
console.log(JSON.stringify({
  mode: "apply-copy-only",
  copiedObjectCount: copied.filter((item) => item.copiedByThisRun).length,
  alreadyVerifiedObjectCount: copied.filter((item) => !item.copiedByThisRun).length,
  manifestPath: finalManifestPath,
  next: "Review hashes and references before any separate document-reference update or legacy bucket visibility change.",
}, null, 2));

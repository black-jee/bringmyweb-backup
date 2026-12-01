import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../../supabase/functions/site-public-asset/index.ts", import.meta.url),
  "utf8",
);

test("public asset proxy uses the canonical public-site entitlement contract", () => {
  assert.match(source, /admin\.rpc\(\s*"site_project_has_public_entitlement"/);
  assert.doesNotMatch(source, /site_project_has_preview_entitlement/);
  assert.match(source, /const PRIVATE_ASSET_BUCKET = "site-studio-assets-private"/);
  assert.doesNotMatch(source, /site-studio-assets(?=["'])/);
  assert.doesNotMatch(source, /LEGACY_PUBLIC_ASSET_BUCKET/);
});

test("public asset proxy checks release and entitlement before budgets or Storage", () => {
  const release = source.indexOf('"site_public_asset_delivery_is_enabled"');
  const entitlement = source.indexOf('"site_project_has_public_entitlement"');
  const requestBudget = source.indexOf('"reserve_site_public_asset_request_budget"');
  const projectRead = source.indexOf('.from("site_projects")');
  const storageRead = source.indexOf('.from(PRIVATE_ASSET_BUCKET)');
  assert.ok(release >= 0 && entitlement > release);
  assert.ok(requestBudget > entitlement);
  assert.ok(projectRead > requestBudget);
  assert.ok(storageRead > projectRead);
});

test("public asset proxy rejects unreferenced and oversized assets before download", () => {
  assert.match(source, /collectReferencedAssetIds\(version\.document\)\.has\(assetId\)/);
  assert.match(source, /assetSize > MAX_SITE_PUBLIC_ASSET_BYTES/);
  assert.match(source, /\.download\(assetPath\)/);
  assert.match(source, /objectSize !== assetSize \|\| objectSize > MAX_SITE_PUBLIC_ASSET_BYTES/);
});

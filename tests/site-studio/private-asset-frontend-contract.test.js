import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const publicApp = await readFile(new URL("../../src/site-studio/SiteStudioPublicApp.jsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url), "utf8");
const entitlementMigration = await readFile(new URL("../../supabase/migrations/20261128190836_site_studio_public_entitlement_enforcement.sql", import.meta.url), "utf8");

test("private asset delivery is opt-in and the current public bucket path remains the default", () => {
  assert.match(publicApp, /VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY === "true"/);
  assert.match(workspace, /VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY === "true"/);
  assert.match(workspace, /PRIVATE_ASSET_BUCKET = "site-studio-assets-private"/);
  assert.match(workspace, /ASSET_BUCKET = PRIVATE_ASSET_DELIVERY_ENABLED \? PRIVATE_ASSET_BUCKET : LEGACY_ASSET_BUCKET/);
  assert.match(publicApp, /rpc\("get_published_site"/);
  assert.doesNotMatch(publicApp, /get_preview_published_site/);
  assert.match(entitlementMigration, /and public\.site_project_has_public_entitlement\(project\.id\)/);
  assert.match(publicApp, /resolvePublicSiteAssetUrls\(publicSupabase/);
  assert.match(workspace, /resolveOwnerSiteAssetUrls\(supabase[\s\S]*bucketName: ASSET_BUCKET/);
  assert.match(publicApp, /resolveSiteAssetUrls\(nextRecord\.document, nextRecord\.project_id\)/);
});

test("editor upload size follows the active storage delivery mode", () => {
  assert.match(workspace, /MAX_ASSET_UPLOAD_BYTES = 3 \* 1024 \* 1024/);
  assert.match(workspace, /optimized\.size > MAX_ASSET_UPLOAD_BYTES/);
});

test("private editor uploads use signed URLs and public rendering uses the gated issuer", () => {
  assert.match(workspace, /if \(PRIVATE_ASSET_DELIVERY_ENABLED\)[\s\S]*createSignedUrl\(path, 3600\)/);
  assert.match(publicApp, /preloadPublicHeroImage\(nextRecord, packageId, resolvedAssetUrls\)/);
  assert.match(publicApp, /assetUrls=\{assetUrls\}/);
  assert.doesNotMatch(publicApp, /getPublicUrl\(/);
});

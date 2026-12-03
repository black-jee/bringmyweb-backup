import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync("src/site-studio/SiteStudioWorkspace.jsx", "utf8");

test("new image uploads remain closed until private delivery and upload release are both enabled", () => {
  assert.match(workspace, /VITE_SITE_STUDIO_PRIVATE_ASSET_BUCKET_RELEASED === "true"/);
  assert.match(workspace, /PRIVATE_ASSET_DELIVERY_ENABLED = PRIVATE_ASSET_BUCKET_RELEASED && import\.meta\.env\.VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY === "true"/);
  assert.match(workspace, /PRIVATE_ASSET_UPLOADS_RELEASED = PRIVATE_ASSET_BUCKET_RELEASED && import\.meta\.env\.VITE_SITE_STUDIO_PRIVATE_ASSET_UPLOADS_RELEASED === "true"/);
  assert.match(workspace, /if \(!PRIVATE_ASSET_DELIVERY_ENABLED \|\| !PRIVATE_ASSET_UPLOADS_RELEASED\)/);
  assert.match(workspace, /Secure image uploads are temporarily unavailable/);
});

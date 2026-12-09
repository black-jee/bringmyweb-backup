import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const root=new URL("../../supabase/proposals/legal-protection/testing001-public-asset/",import.meta.url);
const before=readFileSync(new URL("rollback-v10/site-public-asset/index.ts",root),"utf8");
const after=readFileSync(new URL("candidate/site-public-asset/index.ts",root),"utf8");
test("Testing001 candidate preserves exact legacy fallback, budgets, Preview entitlement and output headers",()=>{
 const importLine='import { confirmCurrentPublicAssetAccess } from "../_shared/public-asset-final-access.mjs";\n';
 const added=after.slice(after.indexOf("  // Recheck exact publication"),after.indexOf("  return new Response(object, {"));
 assert.ok(added.includes("confirmCurrentPublicAssetAccess"));
 assert.ok(added.includes('"site_project_has_preview_entitlement"'));
 assert.ok(added.includes('result.data === true'));
 assert.equal(after.replace(importLine,"").replace(added,""),before);
 assert.ok(after.indexOf("const stillAvailable")>after.indexOf(".download(assetPath)"));
 assert.ok(after.includes('const LEGACY_PUBLIC_ASSET_BUCKET = "site-studio-assets";'));
});

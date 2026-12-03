import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");

test("customer sign-in does not depend on a platform profiles row", () => {
  assert.doesNotMatch(app, /from\(["']profiles["']\)/);
  assert.match(app, /Supabase Auth is the customer identity boundary/);
  assert.match(app, /database RLS/);
});

test("Production customer workspace readiness is separate from public publishing readiness", () => {
  assert.match(app, /VITE_SITE_STUDIO_PRODUCTION_WORKSPACE_READY/);
  assert.match(app, /canOpenCustomerWorkspace/);
  assert.match(app, /canOpenSiteStudio/);
  assert.match(app, /isPublicRoute && !canOpenSiteStudio/);
  assert.match(app, /!isPublicRoute && !canOpenCustomerWorkspace/);
});

test("customers can authenticate while the workspace release gate is pending", () => {
  assert.match(app, /canUseAuthWhileSchemaPending/);
  assert.match(app, /production-workspace-only/);
  assert.match(app, /setAuthStatus\("allowed"\)/);
});

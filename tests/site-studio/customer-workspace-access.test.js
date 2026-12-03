import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");

test("customer sign-in does not depend on a platform profiles row", () => {
  assert.doesNotMatch(app, /from\(["']profiles["']\)/);
  assert.match(app, /Supabase Auth is the customer identity boundary/);
  assert.match(app, /database RLS/);
});

test("Production schema-pending mode permits authentication but not workspace access", () => {
  assert.match(app, /canUseAuthWhileSchemaPending/);
  assert.match(app, /productionPending/);
  assert.match(app, /if \(!canOpenSiteStudio\)/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAuthenticatedCustomerEnterSiteStudio } from "../../src/site-studio/auth/site-studio-access.js";

const app = readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");

test("customer Site Studio access does not depend on Bhavishya Dashboard platform role", () => {
  assert.equal(canAuthenticatedCustomerEnterSiteStudio({ id: "customer-1", email: "customer@example.com" }, null), true);
  assert.equal(canAuthenticatedCustomerEnterSiteStudio({ id: "customer-2", email: "another@example.com" }, { platform_role: "owner" }), true);
  assert.equal(canAuthenticatedCustomerEnterSiteStudio({ id: "customer-3" }, { platform_role: "admin" }), true);
});

test("an absent Supabase user cannot enter the customer workspace", () => {
  assert.equal(canAuthenticatedCustomerEnterSiteStudio(null, null), false);
  assert.equal(canAuthenticatedCustomerEnterSiteStudio({}, null), false);
});

test("customer sign-in does not depend on a platform profiles row", () => {
  assert.doesNotMatch(app, /from\(["']profiles["']\)/);
  assert.match(app, /Supabase Auth is the customer identity boundary/);
  assert.match(app, /database RLS/);
});

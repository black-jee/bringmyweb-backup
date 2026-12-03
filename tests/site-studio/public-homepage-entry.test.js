import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const entry = readFileSync(new URL("../../src/main.jsx", import.meta.url), "utf8");
const authApp = readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");

test("public root opens the customer signup experience directly", () => {
  assert.doesNotMatch(entry, /isMarketingHomeRoute|BringMyWebLanding/);
  assert.match(entry, /: import\("\.\/site-studio\/SiteStudioApp\.jsx"\)/);
  assert.match(authApp, /if \(isPublicHomeRoute\) return <SiteStudioAuthExperience mode="signup"/);
});

test("customer signup and login routes remain handled by the authentication experience", () => {
  assert.match(authApp, /const isAuthRoute = \["\/login", "\/signup", "\/forgot-password", "\/reset-password"\]/);
  assert.match(authApp, /<SiteStudioAuthExperience mode=\{authMode\}/);
});

test("published websites and the deferred Bhavishya dashboard retain separate entry points", () => {
  assert.match(entry, /isPublishedSiteRoute\s*\? import\("\.\/site-studio\/SiteStudioPublicApp\.jsx"\)/);
  assert.match(entry, /isBhavishyaDashboardRoute/);
  assert.match(entry, /import\("\.\/site-studio\/BhavishyaDashboardApp\.jsx"\)/);
});

test("customer dashboard and templates are not imported from the public root entry", () => {
  assert.doesNotMatch(entry, /SiteStudioWorkspace|SITE_STUDIO_TEMPLATE_REGISTRY/);
  assert.match(authApp, /import\("\.\/SiteStudioWorkspace\.jsx"\)/);
});

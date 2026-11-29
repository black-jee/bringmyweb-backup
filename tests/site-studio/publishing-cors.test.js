import test from "node:test";
import assert from "node:assert/strict";
import {
  SITE_PUBLISHING_ALLOWED_ORIGINS,
  getSitePublishingCorsHeaders,
  isAllowedSitePublishingOrigin,
} from "../../supabase/functions/_shared/site-publishing-cors.js";

const backupPreview = "https://bringmyweb-backup-git-fix-pglite-test-dollar-quoting-black-jee.vercel.app";
const stableProduction = "https://bringmyweb-backup.vercel.app";
const stableProductionAlias = "https://bringmyweb-backup-black-jee.vercel.app";
const temporaryRender = "https://bringmyweb-backup.onrender.com";

test("payment endpoints allow stable Production aliases, retained Preview origins, and only this Vercel project", () => {
  assert.ok(SITE_PUBLISHING_ALLOWED_ORIGINS.includes(stableProduction));
  assert.ok(SITE_PUBLISHING_ALLOWED_ORIGINS.includes(stableProductionAlias));
  assert.ok(SITE_PUBLISHING_ALLOWED_ORIGINS.includes("https://bringmyweb-razorpay-test.onrender.com"));
  assert.ok(SITE_PUBLISHING_ALLOWED_ORIGINS.includes("https://bringmyweb-unified-platform-preview.onrender.com"));
  assert.ok(SITE_PUBLISHING_ALLOWED_ORIGINS.includes(temporaryRender));
  assert.equal(isAllowedSitePublishingOrigin(stableProduction), true);
  assert.equal(isAllowedSitePublishingOrigin(stableProductionAlias), true);
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb-razorpay-test.onrender.com"), true);
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb-unified-platform-preview.onrender.com"), true);
  assert.equal(isAllowedSitePublishingOrigin(temporaryRender), true);
  assert.equal(isAllowedSitePublishingOrigin(backupPreview), true);
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb-backup-1ne6s9z3i-black-jee.vercel.app"), true);
  assert.equal(isAllowedSitePublishingOrigin("http://bringmyweb-backup-git-fix-pglite-test-dollar-quoting-black-jee.vercel.app"), false);
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb-backup-git-fix-pglite-test-black-jee.vercel.app.attacker.example"), false);
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb.com"), false);
  assert.equal(isAllowedSitePublishingOrigin("https://attacker.example"), false);
  assert.equal(isAllowedSitePublishingOrigin(""), true, "non-browser server calls may omit Origin");
});

test("CORS reflects only an allowed origin", () => {
  assert.equal(getSitePublishingCorsHeaders(backupPreview)["Access-Control-Allow-Origin"], backupPreview);
  assert.equal(getSitePublishingCorsHeaders(stableProduction)["Access-Control-Allow-Origin"], stableProduction);
  assert.equal(getSitePublishingCorsHeaders(stableProductionAlias)["Access-Control-Allow-Origin"], stableProductionAlias);
  assert.equal(getSitePublishingCorsHeaders(temporaryRender)["Access-Control-Allow-Origin"], temporaryRender);
  assert.equal(
    getSitePublishingCorsHeaders("https://bringmyweb-razorpay-test.onrender.com")["Access-Control-Allow-Origin"],
    "https://bringmyweb-razorpay-test.onrender.com",
  );
  assert.equal(getSitePublishingCorsHeaders("https://attacker.example")["Access-Control-Allow-Origin"], undefined);
});

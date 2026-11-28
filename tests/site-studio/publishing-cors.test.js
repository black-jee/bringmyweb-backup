import test from "node:test";
import assert from "node:assert/strict";
import {
  SITE_PUBLISHING_PREVIEW_ORIGINS,
  getSitePublishingCorsHeaders,
  isAllowedSitePublishingOrigin,
} from "../../supabase/functions/_shared/site-publishing-cors.js";

test("payment endpoints allow only the exact current and retained Preview origins", () => {
  assert.ok(SITE_PUBLISHING_PREVIEW_ORIGINS.includes("https://bringmyweb-razorpay-test.onrender.com"));
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb-razorpay-test.onrender.com"), true);
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb-unified-platform-preview.onrender.com"), true);
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb.com"), false);
  assert.equal(isAllowedSitePublishingOrigin("https://attacker.example"), false);
  assert.equal(isAllowedSitePublishingOrigin(""), true, "non-browser server calls may omit Origin");
});

test("CORS never reflects an untrusted origin", () => {
  assert.equal(
    getSitePublishingCorsHeaders("https://bringmyweb-razorpay-test.onrender.com")["Access-Control-Allow-Origin"],
    "https://bringmyweb-razorpay-test.onrender.com",
  );
  assert.equal(
    getSitePublishingCorsHeaders("https://attacker.example")["Access-Control-Allow-Origin"],
    undefined,
  );
});

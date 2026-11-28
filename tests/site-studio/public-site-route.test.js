import test from "node:test";
import assert from "node:assert/strict";
import { getPublicSiteSlug } from "../../src/site-studio/public-site-route.js";

test("public site route decodes a normal slug", () => {
  assert.equal(getPublicSiteSlug("/site/my-studio"), "my-studio");
});

test("public site route safely decodes encoded characters", () => {
  assert.equal(getPublicSiteSlug("/site/caf%C3%A9"), "café");
});

test("malformed encoded slugs fail closed instead of throwing during app render", () => {
  assert.equal(getPublicSiteSlug("/site/%E0%A4%A"), "");
  assert.equal(getPublicSiteSlug("/site/%"), "");
});

test("non-public paths do not produce a public site slug", () => {
  assert.equal(getPublicSiteSlug("/studio"), "");
  assert.equal(getPublicSiteSlug("/site"), "");
});

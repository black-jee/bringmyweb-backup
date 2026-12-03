import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isAllowedSitePublishingOrigin } from "../../supabase/functions/_shared/site-publishing-cors.js";

const edgeFunction = await readFile(
  new URL("../../supabase/functions/delete-account/index.ts", import.meta.url),
  "utf8"
);

test("account deletion uses the shared allowlist including the verified Production Vercel domain", () => {
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb-backup.vercel.app"), true);
  assert.equal(isAllowedSitePublishingOrigin("https://bringmyweb-backup-black-jee.vercel.app"), true);
  assert.match(edgeFunction, /getSitePublishingCorsHeaders/);
  assert.match(edgeFunction, /isAllowedSitePublishingOrigin\(origin\)/);
  assert.doesNotMatch(edgeFunction, /const allowedOrigins\s*=/);
});

test("account deletion does not reflect an arbitrary Origin", () => {
  assert.equal(isAllowedSitePublishingOrigin("https://attacker.example"), false);
});

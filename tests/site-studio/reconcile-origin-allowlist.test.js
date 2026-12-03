import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const functionSource = readFileSync(
  new URL("../../supabase/functions/reconcile-site-test-payment-order/index.ts", import.meta.url),
  "utf8",
);

function getHostnamePatterns(source) {
  return source.split("\n")
    .filter((line) => line.includes(".test(url.hostname)"))
    .map((line) => line.match(/\/\^.*\/(?=\.test\(url\.hostname\))/)?.[0])
    .filter(Boolean)
    .map((literal) => new RegExp(literal.slice(1, literal.lastIndexOf("/"))));
}

test("reconciliation CORS accepts the supported Vercel Preview hostnames", () => {
  const patterns = getHostnamePatterns(functionSource);
  assert.equal(patterns.length, 3, "keep all three documented Vercel Preview patterns");

  const allowed = [
    "bringmyweb-123456789-bhavishyacodzs-projects.vercel.app",
    "bringmyweb-git-feature-payment-m-abc123-bhavishyacodzs-projects.vercel.app",
    "bringmyweb-backup-git-fix-razorpay-testing001-f8a5f3-black-jee.vercel.app",
  ];
  for (const hostname of allowed) {
    assert.ok(patterns.some((pattern) => pattern.test(hostname)), hostname);
  }
});

test("reconciliation CORS rejects lookalike and attacker-controlled hostnames", () => {
  const patterns = getHostnamePatterns(functionSource);
  const rejected = [
    "bringmyweb-backup.vercel.app.attacker.example",
    "bringmyweb-backup-git-fix-razorpay-testing001-f8a5f3-attacker.vercel.app",
    "attacker-bringmyweb-backup-black-jee.vercel.app",
  ];
  for (const hostname of rejected) {
    assert.equal(patterns.some((pattern) => pattern.test(hostname)), false, hostname);
  }
});


test("reconciliation CORS explicitly includes the temporary Render Static Site origin", () => {
  const explicitOrigins = functionSource.match(/const SITE_PUBLISHING_ALLOWED_ORIGINS = Object\.freeze\(\[([\s\S]*?)\]\);/);
  assert.ok(explicitOrigins, "explicit reconciliation origin allowlist must remain present");
  assert.match(explicitOrigins[1], /"https:\/\/bringmyweb-backup\.onrender\.com"/);
});

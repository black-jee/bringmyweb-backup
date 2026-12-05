import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const modules = [
  ["supabase/proposals/production-payment-mode-boundary.sql", "41c24d085515a49eaab83adee29ba63f2b78e6a9fd7d2a1851f466139705f036"],
  ["supabase/proposals/production-payment-legacy-mode-guards.sql", "ddb61dae68dfb05d7629bdfa264d68ce09f9464ebd33561b6f70d70a74f36f16"],
  ["supabase/proposals/production-payment-live-rpcs.sql", "fe74fdf1fef430b32e249c36f5159c19fd836f8ee1c750b08d9bcdfc265b13e9"],
  ["supabase/proposals/production-payment-live-upgrades.sql", "da1d35180b2c072a82676a188e1cf8ad7bc14b70e62b7c887612a32b3b6c062d"],
  ["supabase/proposals/production-payment-live-history-refund-review.sql", "a44956fe362d2600f0f9daa6f45e5c2595dfbe62f2befa735f16fc341ab4aad1"],
  ["supabase/proposals/production-payment-live-upgrade-claim.sql", "a0e30e606d8e9c1aa31f232561ddb532f6d9a9e53155ef8d7317571374f4c58c"],
];

test("Live payment installation manifest pins the reviewed module order and bytes", async () => {
  const manifest = await read("supabase/production-packages/live-payment-v1/MANIFEST.md");
  let lastIndex = -1;
  for (const [path, expectedHash] of modules) {
    const source = await read(path);
    assert.equal(createHash("sha256").update(source).digest("hex"), expectedHash, `${path} changed`);
    const index = manifest.indexOf(path);
    assert.ok(index > lastIndex, `${path} is missing or incorrectly ordered`);
    assert.match(manifest, new RegExp(expectedHash));
    lastIndex = index;
  }
  assert.match(manifest, /outside `supabase\/migrations`/);
  assert.match(manifest, /release flags false/);
});

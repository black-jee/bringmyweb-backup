import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const edge = await readFile(
  new URL("../../supabase/functions/site-public-asset/index.ts", import.meta.url),
  "utf8",
);
const budget = await readFile(
  new URL("../../supabase/functions/_shared/site-public-asset-budget.ts", import.meta.url),
  "utf8",
);
const budgetMigration = await readFile(
  new URL("../../supabase/migrations/20261129150000_site_studio_public_asset_abuse_budget.sql", import.meta.url),
  "utf8",
);
const legacyBudgetMigration = await readFile(
  new URL("../../supabase/migrations/20261129150000_site_public_asset_proxy_budget.sql", import.meta.url),
  "utf8",
);

test("public asset proxy serves at most 3 MiB but reserves the full 5 MiB legacy bucket ceiling", () => {
  assert.match(edge, /MAX_SITE_PUBLIC_ASSET_BYTES/);
  assert.match(budget, /MAX_SITE_PUBLIC_ASSET_BYTES\\s*=\\s*3\\s*\\*\\s*1024\\s*\\*\\s*1024/);
  assert.match(budget, /MAX_SITE_PUBLIC_ASSET_RESERVATION_BYTES\\s*=\\s*5\\s*\\*\\s*1024\\s*\\*\\s*1024/);
  assert.match(edge, /p_bytes:\\s*MAX_SITE_PUBLIC_ASSET_RESERVATION_BYTES/);
  assert.match(edge, /from\\(PRIVATE_ASSET_BUCKET\\)[\\s\\S]*from\\(LEGACY_PUBLIC_ASSET_BUCKET\\)/);
  assert.match(budgetMigration, /p_bytes\\s*>\\s*5242880/);
});

test("the duplicate 3 MiB draft budget migration is incompatible with the 5 MiB caller reservation", () => {
  assert.match(legacyBudgetMigration, /p_bytes\\s*>\\s*3145728/);
  assert.doesNotMatch(legacyBudgetMigration, /p_bytes\\s*>\\s*5242880/);
});

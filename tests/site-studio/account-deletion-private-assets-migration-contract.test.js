import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261129200000_site_studio_account_deletion_private_assets.sql", import.meta.url),
  "utf8"
);
const receiptMigration = await readFile(
  new URL("../../supabase/migrations/20261130094259_require_storage_cleanup_receipt_for_account_deletion.sql", import.meta.url),
  "utf8"
);
const worker = await readFile(
  new URL("../../supabase/functions/_shared/account-deletion.ts", import.meta.url),
  "utf8"
);
const sharedCors = await readFile(
  new URL("../../supabase/functions/_shared/site-publishing-cors.js", import.meta.url),
  "utf8"
);

test("account deletion manifest includes legacy and private Site Studio bucket paths", () => {
  assert.match(migration, /bucket_id = 'site-studio-assets'/);
  assert.match(migration, /bucket_id = 'site-studio-assets-private'/);
  assert.match(migration, /'private:' \|\| so\.name/);
  assert.match(migration, /sp\.owner_user_id = p_user_id/);
  assert.match(migration, /set site_asset_paths = v_paths/);
});


test("forward deletion manifest captures orphaned Site Studio objects by Storage owner metadata", () => {
  assert.ok(receiptMigration.includes("create or replace function public.prepare_site_asset_deletion"));
  assert.ok(receiptMigration.includes("so.owner_id = p_user_id::text"));
  assert.ok(receiptMigration.includes("so.owner = p_user_id"));
  assert.ok(receiptMigration.includes("bucket_id = 'site-studio-assets'"));
  assert.ok(receiptMigration.includes("bucket_id = 'site-studio-assets-private'"));
  assert.ok(receiptMigration.includes("grant execute on function public.prepare_site_asset_deletion(uuid)"));
});
test("account deletion worker routes private-prefixed manifest entries to the private bucket", () => {
  assert.match(worker, /startsWith\("private:"\)/);
  assert.match(worker, /from\("site-studio-assets-private"\)\.remove/);
  assert.match(worker, /from\("site-studio-assets"\)\.remove/);
});

const endpoint = await readFile(
  new URL("../../supabase/functions/delete-account/index.ts", import.meta.url),
  "utf8"
);

test("account deletion delegates origin checks to the shared verified deployment allowlist", () => {
  assert.match(endpoint, /site-publishing-cors\.js/);
  assert.match(endpoint, /isAllowedSitePublishingOrigin\(origin\)/);
  assert.match(endpoint, /getSitePublishingCorsHeaders\(origin\)/);
  assert.match(sharedCors, /https:\/\/bringmyweb-backup\.onrender\.com/);
  assert.match(sharedCors, /https:\/\/bringmyweb-backup\.vercel\.app/);
  assert.doesNotMatch(endpoint, /company-001\.vercel\.app/);
});

test("account deletion endpoint retains strict bearer token parsing", () => {
  assert.match(endpoint, /authorization\.match\(\/\^Bearer\\s\+\(\.\+\)\$\/i\)/);
});

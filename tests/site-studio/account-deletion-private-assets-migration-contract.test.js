import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261129200000_site_studio_account_deletion_private_assets.sql", import.meta.url),
  "utf8"
);
const receiptMigration = await readFile(
  new URL("../../supabase/migrations/20261130140000_require_storage_cleanup_receipt_for_account_deletion.sql", import.meta.url),
  "utf8"
);
const worker = await readFile(
  new URL("../../supabase/functions/_shared/account-deletion.ts", import.meta.url),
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
  assert.match(receiptMigration, /create or replace function public\\.prepare_site_asset_deletion/);
  assert.match(receiptMigration, /so\\.owner_id = p_user_id::text/);
  assert.match(receiptMigration, /so\\.owner = p_user_id/);
  assert.match(receiptMigration, /bucket_id = 'site-studio-assets'/);
  assert.match(receiptMigration, /bucket_id = 'site-studio-assets-private'/);
  assert.match(receiptMigration, /left\\(so\\.name, length\\(sp\\.id::text\\) \\+ 1\\)/);
  assert.match(receiptMigration, /grant execute on function public\\.prepare_site_asset_deletion\\(uuid\\)\\s+to service_role/i);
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

test("account deletion endpoint allows the active Render origin without dropping the legacy origin", () => {
  assert.match(endpoint, /https:\/\/bringmyweb-backup\.onrender\.com/);
  assert.match(endpoint, /https:\/\/company-001\.vercel\.app/);
  assert.match(endpoint, /if \(origin && !allowedOrigins\.includes\(origin\)\)/);
});

test("account deletion endpoint retains strict bearer token parsing", () => {
  assert.match(endpoint, /authorization\.match\(\/\^Bearer\\s\+\(\.\+\)\$\/i\)/);
});

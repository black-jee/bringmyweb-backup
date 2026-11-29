import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261129200000_site_studio_account_deletion_private_assets.sql", import.meta.url),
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

test("account deletion worker routes private-prefixed manifest entries to the private bucket", () => {
  assert.match(worker, /startsWith\("private:"\)/);
  assert.match(worker, /from\("site-studio-assets-private"\)\.remove/);
  assert.match(worker, /from\("site-studio-assets"\)\.remove/);
});

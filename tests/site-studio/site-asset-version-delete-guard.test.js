import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261129210000_site_studio_version_asset_delete_guard.sql", import.meta.url),
  "utf8"
);
const deletionWorker = await readFile(
  new URL("../../supabase/functions/_shared/account-deletion.ts", import.meta.url),
  "utf8"
);

test("browser Storage delete policies are removed for both Site Studio buckets", () => {
  assert.match(migration, /drop policy if exists "site studio owners delete assets for their own sites" on storage\.objects/i);
  assert.match(migration, /drop policy if exists "site studio owners delete private assets for their own sites" on storage\.objects/i);
  assert.match(migration, /site_studio_browser_asset_delete_policy_still_exists/);
});

test("server-side account deletion retains service-role Storage removal for both buckets", () => {
  assert.match(deletionWorker, /from\("site-studio-assets"\)\.remove/);
  assert.match(deletionWorker, /from\("site-studio-assets-private"\)\.remove/);
});

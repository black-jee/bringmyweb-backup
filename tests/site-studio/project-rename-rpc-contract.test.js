import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130010000_site_studio_owner_scoped_project_rename.sql", import.meta.url),
  "utf8",
);
const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);

test("project rename is exposed only through a narrow authenticated RPC", () => {
  assert.match(migration, /create or replace function public\.rename_site_project\s*\(\s*p_project_id uuid,\s*p_name text/is);
  assert.match(migration, /security definer\s+set search_path = ''/i);
  assert.match(migration, /auth\.uid\(\)/i);
  assert.match(migration, /private\.is_active_account_for_write\(\)/i);
  assert.match(migration, /project\.owner_user_id = v_owner/i);
  assert.match(migration, /char_length\(btrim\(p_name\)\) not between 1 and 80/i);
  assert.match(migration, /revoke all on function public\.rename_site_project\(uuid, text\)\s+from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.rename_site_project\(uuid, text\)\s+to authenticated/i);
  assert.match(migration, /site_projects_direct_update_must_remain_revoked/i);
});

test("workspace calls rename RPC and does not attempt direct table UPDATE", () => {
  assert.match(workspace, /supabase\.rpc\("rename_site_project"/);
  assert.doesNotMatch(workspace, /from\("site_projects"\)\s*\.update\(\{\s*name\s*\}/);
  assert.match(workspace, /renamedProject\??\.project_id/);
  assert.match(workspace, /renamedProject\.name/);
});

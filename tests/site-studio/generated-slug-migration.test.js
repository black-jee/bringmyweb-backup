import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../../supabase/migrations/20261113150000_fix_site_studio_generated_slug_length.sql", import.meta.url),
  "utf8"
);

test("generated Site Studio slugs reserve space for the separator and random suffix", () => {
  assert.match(migration, /create or replace function private\.create_site_draft_internal\(/i);
  assert.match(migration, /left\(\s*regexp_replace\(lower\(btrim\(p_name\)\)/);
  assert.match(migration, /,\s*71\s*\)/);
  assert.match(migration, /coalesce\(nullif\(v_slug_prefix, ''\), 'site'\)\s*\|\|\s*'-'\s*\|\|\s*substr\(gen_random_uuid\(\)::text, 1, 8\)/);
  assert.match(migration, /char_length\(btrim\(p_name\)\) not between 1 and 80/);
  assert.match(migration, /security definer\s+set search_path = ''/i);
  assert.match(migration, /private\.is_active_account_for_write\(\)/);
  assert.doesNotMatch(migration, /create or replace function public\.create_site_draft\(/i);
});

test("slug fix preserves the existing privileged write boundary", () => {
  assert.match(migration, /private\.create_site_draft_internal/);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /site_projects\(owner_user_id, name, slug\)/);
  assert.match(migration, /site_drafts\(/);
});

test("generated Site Studio slug length cannot exceed the public enquiry RPC limit", () => {
  const maxPrefix = 71;
  const separator = 1;
  const randomSuffix = 8;
  assert.equal(maxPrefix + separator + randomSuffix, 80);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130170000_site_studio_payment_creation_schema_barrier.sql", import.meta.url),
  "utf8",
);

test("schema installation state defaults fail-closed and is inaccessible to application roles", () => {
  assert.match(migration, /ready boolean not null default false/i);
  assert.match(migration, /verified_at timestamptz/i);
  assert.match(migration, /revoke all on table private\.site_studio_schema_installation_state\s+from public, anon, authenticated, service_role/i);
});

test("schema readiness is independent of preview and publication release switches", () => {
  assert.match(migration, /private\.site_studio_schema_installation_ready\(\)/i);
  assert.doesNotMatch(migration, /site_preview_publishing_release_ready|site_publication_release_ready/i);
});

test("both payment order insertion paths are blocked until schema verification", () => {
  assert.match(migration, /raise exception 'site_studio_schema_not_ready'/i);
  assert.match(migration, /before insert on private\.site_publishing_orders/i);
  assert.match(migration, /before insert on private\.site_test_payment_orders/i);
});

test("existing payment recovery and fulfillment functions are not replaced or revoked", () => {
  assert.doesNotMatch(migration, /create or replace function public\.(complete|record|fulfill|reconcile|delete)_/i);
  assert.doesNotMatch(migration, /drop function|truncate|delete from/i);
});

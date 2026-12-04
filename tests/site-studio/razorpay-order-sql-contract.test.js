import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [orderMigration, checkoutMigration, paymentMigration] = await Promise.all([
  readFile(new URL("../../supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql", import.meta.url), "utf8"),
]);
const proposal = [orderMigration, checkoutMigration, paymentMigration].join("\\n");

test("provider order attachment retries are idempotent for the same order reference", () => {
  const start = proposal.indexOf("create or replace function public.attach_site_publishing_provider_order(");
  const end = proposal.indexOf("$$;", start);
  assert.ok(start >= 0 && end > start, "provider order attach RPC must exist");
  const attachFunction = proposal.slice(start, end);
  const duplicateBranch = attachFunction.slice(attachFunction.indexOf("if exists ("));
  assert.ok(duplicateBranch.includes("o.provider_order_id = p_provider_order_id"));
  assert.ok(duplicateBranch.includes("return true;"), "same provider order retry must return success");
  assert.ok(!duplicateBranch.includes("return false;"), "same provider order retry must not be rejected");
});

test("payment finalization remains restricted to service role", () => {
  const revoke = proposal.indexOf("revoke all on function public.complete_site_publishing_order(");
  const grant = proposal.indexOf("grant execute on function public.complete_site_publishing_order(");
  assert.ok(revoke >= 0 && grant > revoke);
  const accessPolicy = proposal.slice(revoke, grant + 300);
  assert.ok(accessPolicy.includes("from public, anon, authenticated;"));
  assert.ok(accessPolicy.includes("to service_role;"));
});

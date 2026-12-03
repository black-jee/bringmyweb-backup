import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/proposals/20261204180000_anonymize_site_publishing_orders_on_account_deletion.sql", import.meta.url),
  "utf8",
);

test("retained publishing orders detach from Auth and project cascades without deleting financial evidence", () => {
  assert.match(proposal, /alter column project_id drop not null/i);
  assert.match(proposal, /alter column owner_user_id drop not null/i);
  assert.match(proposal, /foreign key \(project_id\) references public\.site_projects\(id\) on delete set null/i);
  assert.match(proposal, /foreign key \(owner_user_id\) references auth\.users\(id\) on delete set null/i);
  assert.match(proposal, /private\.guard_site_publishing_order_anonymization/);
  assert.match(proposal, /old\.owner_user_id is null and new\.owner_user_id is not null/i);
  assert.match(proposal, /old\.project_id is null and new\.project_id is not null/i);
  assert.match(proposal, /create trigger site_publishing_orders_anonymization_guard/i);
  assert.doesNotMatch(proposal, /delete from private\.site_publishing_orders/i);
  assert.doesNotMatch(proposal, /delete from private\.site_publishing_payment_evidence/i);
});

test("association anonymization is one-way and leaves order/evidence primary keys intact", () => {
  assert.match(proposal, /new\.owner_user_id is distinct from old\.owner_user_id/i);
  assert.match(proposal, /new\.project_id is distinct from old\.project_id/i);
  assert.doesNotMatch(proposal, /drop constraint[^;]*site_publishing_orders_pkey/i);
  assert.doesNotMatch(proposal, /drop constraint[^;]*site_publishing_payment_evidence/i);
});

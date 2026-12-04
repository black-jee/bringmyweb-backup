import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const read = (relative) => readFile(new URL(relative, import.meta.url), "utf8");

test("atomic install package exactly matches the three reviewed proposal files", async () => {
  const [order, quote, history, installPackage] = await Promise.all([
    read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql"),
    read("../../supabase/validation/site_test_payment_upgrade_quote_proposal.sql"),
    read("../../supabase/validation/site_publishing_payment_history_rpc_proposal.sql"),
    read("../../supabase/validation/site_payment_upgrade_install_package.sql"),
  ]);
  const expected = [
    "-- APPROVAL-GATED INSTALL PACKAGE ONLY.",
    "-- Apply only after explicit approval for the selected Supabase environment.",
    "-- This transaction creates the upgrade ledger/RPCs, quote RPC, and combined payment history RPC.",
    "-- It does not enable live Razorpay payments, deploy Edge Functions, or change provider secrets.",
    "begin;",
    order.trimEnd(),
    quote.trimEnd(),
    history.trimEnd(),
    "commit;",
    "",
  ].join("\n\n");
  assert.equal(installPackage, expected);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);

test("Production does not call Test Mode payment history RPC unless the sandbox lane is enabled", () => {
  const loaderStart = workspace.indexOf("const loadTestPaymentTransactions = useCallback");
  const rpcCall = workspace.indexOf('supabase.rpc("get_my_site_test_payment_transactions"', loaderStart);
  const guard = workspace.indexOf("if (!SITE_TEST_PAYMENT_LANE_ENABLED)", loaderStart);
  const guardReturn = workspace.indexOf("return;", guard);
  assert.ok(loaderStart >= 0, "payment history loader must exist");
  assert.ok(guard > loaderStart && guard < rpcCall, "sandbox gate must run before the RPC call");
  assert.ok(guardReturn > guard && guardReturn < rpcCall, "disabled sandbox lane must return before the RPC call");
  assert.match(workspace, /const SITE_TEST_PAYMENT_LANE_ENABLED = import\.meta\.env\.VITE_SITE_TEST_PAYMENT_LANE_ENABLED === "true"/);
});

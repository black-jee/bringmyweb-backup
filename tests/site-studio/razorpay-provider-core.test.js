import test from "node:test";
import assert from "node:assert/strict";
import { requestRazorpayApi } from "../../supabase/functions/_shared/razorpay-provider-core.js";

const keyId = "rzp_test_unit123";
const keySecret = "unit-test-secret";

function response(body, ok = true, status = 200) {
  return { ok, status, json: async () => body };
}

test("Razorpay transport permits only immutable-order creation and required reconciliation reads", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return response({ id: "order_unit_123" });
  };

  const paths = [
    ["orders", "POST", { amount: 10000, currency: "INR", receipt: "upg_" + "a".repeat(32) }],
    ["orders/order_unit_123", "GET", undefined],
    ["orders/order_unit_123/payments", "GET", undefined],
    ["orders?count=100", "GET", undefined],
    ["orders?count=100&receipt=upg_" + "a".repeat(32), "GET", undefined],
    ["payments/pay_unit_123", "GET", undefined],
  ];
  for (const [path, method, body] of paths) {
    const result = await requestRazorpayApi({ path, method, body, keyId, keySecret, fetchImpl });
    assert.equal(result.ok, true);
  }
  assert.equal(calls.length, paths.length);
  assert.ok(calls.every((call) => call.url.startsWith("https://api.razorpay.com/v1/")));
  assert.ok(calls.every((call) => call.init.redirect === "error" && call.init.cache === "no-store"));
});

test("Razorpay transport rejects unbounded paths, wrong methods and non-Test credentials", async () => {
  const fetchImpl = async () => { throw new Error("must_not_fetch"); };
  for (const path of [
    "orders/order_unit_123/refunds",
    "orders?receipt=other_receipt&count=100",
    "orders?count=100&receipt=other_receipt",
    "orders?count=100&receipt=upg_" + "g".repeat(32),
    "orders?count=101",
    "payments/pay_unit_123/capture",
    "https://attacker.example/",
  ]) {
    await assert.rejects(
      requestRazorpayApi({ path, method: "GET", keyId, keySecret, fetchImpl }),
      /razorpay_api_path_not_allowed/,
    );
  }
  await assert.rejects(
    requestRazorpayApi({ path: "orders", method: "GET", keyId, keySecret, fetchImpl }),
    /razorpay_api_path_not_allowed/,
  );
  await assert.rejects(
    requestRazorpayApi({ path: "orders", method: "POST", body: {}, keyId: "rzp_live_bad", keySecret, fetchImpl }),
    /razorpay_test_credentials_required/,
  );
});

test("explicit live mode accepts only live credentials and retains path restrictions", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return response({ id: "order_unit_123" }); };
  const options = { path: "orders/order_unit_123", keySecret, fetchImpl };
  await assert.rejects(requestRazorpayApi({ ...options, mode: "live", keyId }), /razorpay_live_credentials_required/);
  await assert.rejects(requestRazorpayApi({ ...options, mode: "unknown", keyId }), /razorpay_invalid_mode/);
  await assert.rejects(requestRazorpayApi({ ...options, mode: "live", keyId: "rzp_live_unit123", path: "payments/pay_unit_123/capture" }), /razorpay_api_path_not_allowed/);
  assert.equal(calls, 0);
  assert.equal((await requestRazorpayApi({ ...options, mode: "live", keyId: "rzp_live_unit123" })).ok, true);
  assert.equal(calls, 1);
});

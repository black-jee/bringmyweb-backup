import test from "node:test";
import assert from "node:assert/strict";
import { requestRazorpayApi } from "../../supabase/functions/_shared/razorpay-provider-core.js";

function response(body, status = 200) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("mock provider creates a test order and retrieves a captured payment without network access", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith("/orders")) {
      return response({
        id: "order_mock_123",
        status: "created",
        amount: 70000,
        currency: "INR",
        receipt: "dimw_mock_receipt",
      }, 200);
    }
    if (url.endsWith("/payments/pay_mock_123")) {
      return response({
        id: "pay_mock_123",
        order_id: "order_mock_123",
        amount: 70000,
        currency: "INR",
        status: "captured",
        captured: true,
      }, 200);
    }
    return response({ error: "not_found" }, 404);
  };

  const order = await requestRazorpayApi({
    path: "orders",
    method: "POST",
    body: { amount: 70000, currency: "INR", receipt: "dimw_mock_receipt" },
    keyId: "rzp_test_mock",
    keySecret: "mock-only-secret",
    fetchImpl,
  });
  assert.equal(order.ok, true);
  assert.equal(order.body.id, "order_mock_123");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(JSON.parse(calls[0].init.body).amount, 70000);
  assert.equal(calls[0].init.headers.Authorization, `Basic ${Buffer.from("rzp_test_mock:mock-only-secret").toString("base64")}`);

  const payment = await requestRazorpayApi({
    path: "payments/pay_mock_123",
    method: "GET",
    keyId: "rzp_test_mock",
    keySecret: "mock-only-secret",
    fetchImpl,
  });
  assert.equal(payment.ok, true);
  assert.equal(payment.body.status, "captured");
  assert.equal(payment.body.order_id, "order_mock_123");
  assert.equal(calls[1].init.method, "GET");
  assert.equal(calls[1].init.body, undefined);
});

test("mock provider transport rejects live keys and unsupported paths before any request", async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return response({});
  };
  await assert.rejects(
    requestRazorpayApi({ path: "orders", method: "POST", body: { amount: 70000 }, keyId: "rzp_live_mock", keySecret: "secret", fetchImpl }),
    /razorpay_test_credentials_required/,
  );
  await assert.rejects(
    requestRazorpayApi({ path: "payments/pay_mock_123?expand=all", method: "GET", keyId: "rzp_test_mock", keySecret: "secret", fetchImpl }),
    /razorpay_api_path_not_allowed/,
  );
  assert.equal(called, false);
});

test("mock provider preserves HTTP failures and treats invalid JSON as an empty response", async () => {
  const result = await requestRazorpayApi({
    path: "orders",
    method: "POST",
    body: { amount: 70000, currency: "INR", receipt: "dimw_mock_receipt" },
    keyId: "rzp_test_mock",
    keySecret: "mock-only-secret",
    fetchImpl: async () => response("upstream unavailable", 502),
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 502);
  assert.equal(result.body, null);
});

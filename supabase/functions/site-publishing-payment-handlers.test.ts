import { handleRequest as createOrder } from "./create-site-publishing-order/index.ts";
import { handleRequest as verifyPayment } from "./verify-site-publishing-payment/index.ts";
import { handleRequest as webhook } from "./razorpay-site-publishing-webhook/index.ts";
import { handleRequest as reconcile } from "./reconcile-my-site-publishing-order/index.ts";

function equal(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function withEnv(values: Record<string, string | null>, run: () => Promise<void>) {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(values)) {
    previous.set(key, Deno.env.get(key));
    if (value === null) Deno.env.delete(key);
    else Deno.env.set(key, value);
  }
  try {
    await run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) Deno.env.delete(key);
      else Deno.env.set(key, value);
    }
  }
}

function post(body = "{}") {
  return new Request("https://edge-function.test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

async function assertError(response: Response, status: number, code: string) {
  equal(response.status, status, "HTTP status");
  const body = await response.json();
  equal(body.error, code, "error code");
}

Deno.test("customer payment handlers enforce their server-side fail-closed gates", async (t) => {
  const closedCheckout = {
    DIMW_BILLING_CHECKOUT_ENABLED: "false",
    DIMW_BILLING_TERMS_APPROVED: "false",
    DIMW_BILLING_TAX_APPROVED: "false",
    DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED: "false",
    DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED: "false",
    RAZORPAY_MODE: "test",
  };

  await t.step("create order refuses checkout before auth/provider work", async () => {
    await withEnv(closedCheckout, async () => {
      await assertError(await createOrder(post()), 503, "publishing_checkout_not_approved");
    });
  });

  await t.step("verify payment refuses callbacks while checkout release is closed", async () => {
    await withEnv(closedCheckout, async () => {
      await assertError(await verifyPayment(post()), 503, "publishing_checkout_not_approved");
    });
  });

  await t.step("webhook refuses non-Test-Mode operation", async () => {
    await withEnv({
      RAZORPAY_MODE: "live",
      RAZORPAY_WEBHOOK_SECRET: null,
      SUPABASE_URL: null,
      SUPABASE_SERVICE_ROLE_KEY: null,
    }, async () => {
      await assertError(await webhook(post()), 503, "razorpay_test_mode_not_configured");
    });
  });

  await t.step("webhook in Test Mode fails closed when evidence credentials are absent", async () => {
    await withEnv({
      RAZORPAY_MODE: "test",
      RAZORPAY_WEBHOOK_SECRET: null,
      SUPABASE_URL: null,
      SUPABASE_SERVICE_ROLE_KEY: null,
    }, async () => {
      await assertError(await webhook(post()), 503, "razorpay_webhook_not_configured");
    });
  });

  await t.step("reconciliation refuses non-Test-Mode operation", async () => {
    await withEnv({ RAZORPAY_MODE: "live" }, async () => {
      await assertError(await reconcile(post()), 503, "razorpay_test_mode_not_configured");
    });
  });

  await t.step("reconciliation refuses to run without configured server credentials", async () => {
    await withEnv({
      RAZORPAY_MODE: "test",
      SUPABASE_URL: null,
      SUPABASE_ANON_KEY: null,
      SUPABASE_SERVICE_ROLE_KEY: null,
      RAZORPAY_KEY_ID: null,
      RAZORPAY_KEY_SECRET: null,
    }, async () => {
      const request = new Request("https://edge-function.test", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer local-test-token",
        },
        body: "{}",
      });
      await assertError(await reconcile(request), 503, "publishing_recovery_not_configured");
    });
  });

  await t.step("webhook rejects an invalid raw-body signature before database access", async () => {
    await withEnv({
      RAZORPAY_MODE: "test",
      RAZORPAY_WEBHOOK_SECRET: "local-test-webhook-secret",
      SUPABASE_URL: "https://supabase.test",
      SUPABASE_SERVICE_ROLE_KEY: "local-service-role-key",
    }, async () => {
      const originalFetch = globalThis.fetch;
      let fetchCalls = 0;
      globalThis.fetch = async () => {
        fetchCalls += 1;
        throw new Error("database_fetch_must_not_run_for_invalid_signature");
      };
      try {
        const request = new Request("https://edge-function.test", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-razorpay-signature": "0".repeat(64),
            "x-razorpay-event-id": "evt_invalid_signature",
          },
          body: "{}",
        });
        await assertError(await webhook(request), 401, "invalid_webhook_signature");
        equal(fetchCalls, 0, "database fetch count");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  await t.step("webhook records signed payment evidence before attempting fulfillment", async () => {
    const secret = "local-test-webhook-secret";
    const eventId = "evt_handler_success_001";
    const orderId = "order_handler_success_001";
    const paymentId = "pay_handler_success_001";
    const orderRecordId = "c0ffee00-0000-4000-8000-000000000031";
    const projectId = "c0ffee00-0000-4000-8000-000000000032";
    const rawBody = JSON.stringify({
      event: "order.paid",
      created_at: Math.floor(Date.now() / 1000),
      payload: {
        order: { entity: {
          id: orderId, status: "paid", amount: 30000, amount_paid: 30000, currency: "INR",
        } },
        payment: { entity: {
          id: paymentId, order_id: orderId, status: "captured", captured: true,
          amount: 30000, currency: "INR",
        } },
      },
    });
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signatureBytes = new Uint8Array(await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(rawBody),
    ));
    const signature = Array.from(signatureBytes, (value) => value.toString(16).padStart(2, "0")).join("");
    const calls: string[] = [];
    const originalFetch = globalThis.fetch;

    await withEnv({
      RAZORPAY_MODE: "test",
      RAZORPAY_WEBHOOK_SECRET: secret,
      SUPABASE_URL: "https://supabase.test",
      SUPABASE_SERVICE_ROLE_KEY: "local-service-role-key",
    }, async () => {
      globalThis.fetch = async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        const rpc = new URL(url).pathname.split("/").at(-1) ?? "";
        const requestBody = init?.body ??
          (input instanceof Request ? await input.clone().text() : null);
        const args = typeof requestBody === "string" ? JSON.parse(requestBody) : {};
        calls.push(rpc);

        if (rpc === "record_site_publishing_payment_evidence") {
          equal(args.p_event_id, eventId, "evidence event id");
          equal(args.p_provider_order_id, orderId, "evidence provider order");
          equal(args.p_provider_payment_id, paymentId, "evidence provider payment");
          equal(args.p_amount_minor, 30000, "evidence amount");
          equal(args.p_currency, "INR", "evidence currency");
          equal(args.p_verification_source, "webhook", "evidence source");
          return new Response(JSON.stringify([{
            recorded: true,
            duplicate_event: false,
            order_id: orderRecordId,
          }]), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (rpc === "fulfill_site_publishing_payment_evidence") {
          equal(args.p_event_id, eventId, "fulfillment event id");
          return new Response(JSON.stringify([{
            applied: true,
            order_id: orderRecordId,
            project_id: projectId,
          }]), { status: 200, headers: { "content-type": "application/json" } });
        }

        throw new Error(`unexpected_supabase_rpc:${rpc}`);
      };

      try {
        const request = new Request("https://edge-function.test", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-razorpay-signature": signature,
            "x-razorpay-event-id": eventId,
          },
          body: rawBody,
        });
        const response = await webhook(request);
        equal(response.status, 200, "webhook success status");
        const body = await response.json();
        equal(body.evidenceRecorded, true, "webhook evidence result");
        equal(body.fulfilled, true, "webhook fulfillment result");
        equal(body.eventId, eventId, "webhook response event id");
        equal(calls.join(","), "record_site_publishing_payment_evidence,fulfill_site_publishing_payment_evidence", "evidence-before-fulfillment RPC order");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});

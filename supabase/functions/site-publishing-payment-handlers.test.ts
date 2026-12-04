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
  await t.step("verify handler validates a captured provider payment and records evidence before fulfillment", async () => {
    const ownerId = "c0ffee00-0000-4000-8000-000000000041";
    const orderRecordId = "c0ffee00-0000-4000-8000-000000000042";
    const projectId = "c0ffee00-0000-4000-8000-000000000043";
    const providerOrderId = "order_verify_handler_001";
    const paymentId = "pay_verify_handler_001";
    const keySecret = "local-test-razorpay-secret";
    const eventTime = Math.floor(Date.now() / 1000);
    const signingKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(keySecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signatureBytes = new Uint8Array(await crypto.subtle.sign(
      "HMAC",
      signingKey,
      new TextEncoder().encode(providerOrderId + "|" + paymentId),
    ));
    const signature = Array.from(signatureBytes, (value) => value.toString(16).padStart(2, "0")).join("");
    const calls: string[] = [];
    const originalFetch = globalThis.fetch;

    await withEnv({
      DIMW_BILLING_CHECKOUT_ENABLED: "true",
      DIMW_BILLING_TERMS_APPROVED: "true",
      DIMW_BILLING_TAX_APPROVED: "true",
      DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED: "true",
      DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED: "true",
      RAZORPAY_MODE: "test",
      SUPABASE_URL: "https://supabase.test",
      SUPABASE_ANON_KEY: "local-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "local-service-role-key",
      RAZORPAY_KEY_ID: "rzp_test_123456",
      RAZORPAY_KEY_SECRET: keySecret,
    }, async () => {
      globalThis.fetch = async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        const parsedUrl = new URL(url);
        const rpc = parsedUrl.pathname.split("/").at(-1) ?? "";
        const requestBody = init?.body ??
          (input instanceof Request ? await input.clone().text() : null);
        const args = typeof requestBody === "string" ? JSON.parse(requestBody) : {};

        if (parsedUrl.hostname === "supabase.test" && parsedUrl.pathname === "/auth/v1/user") {
          calls.push("auth.getUser");
          return new Response(JSON.stringify({ id: ownerId, aud: "authenticated", role: "authenticated" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "get_site_publishing_order_checkout_context") {
          calls.push(rpc);
          equal(args.p_order_id, orderRecordId, "checkout context order id");
          return new Response(JSON.stringify([{
            provider_order_id: providerOrderId,
            amount_minor: 30000,
            currency: "INR",
            order_status: "created",
          }]), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "api.razorpay.com" && parsedUrl.pathname === `/v1/payments/${paymentId}`) {
          calls.push("razorpay.getPayment");
          return new Response(JSON.stringify({
            id: paymentId,
            order_id: providerOrderId,
            amount: 30000,
            currency: "INR",
            status: "captured",
            captured: true,
            created_at: eventTime,
          }), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "record_site_publishing_payment_evidence") {
          calls.push(rpc);
          equal(args.p_event_id, `c_${paymentId}`, "checkout evidence event id");
          equal(args.p_provider_order_id, providerOrderId, "checkout evidence order id");
          equal(args.p_provider_payment_id, paymentId, "checkout evidence payment id");
          equal(args.p_amount_minor, 30000, "checkout evidence amount");
          equal(args.p_currency, "INR", "checkout evidence currency");
          equal(args.p_verification_source, "checkout_api", "checkout evidence source");
          return new Response(JSON.stringify([{
            recorded: true,
            duplicate_event: false,
            order_id: orderRecordId,
          }]), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "fulfill_site_publishing_payment_evidence") {
          calls.push(rpc);
          equal(args.p_event_id, `c_${paymentId}`, "checkout fulfillment event id");
          return new Response(JSON.stringify([{ applied: true }]), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        throw new Error(`unexpected_test_fetch:${parsedUrl.hostname}${parsedUrl.pathname}`);
      };

      try {
        const request = new Request("https://edge-function.test", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: "Bearer local-test-user-token",
          },
          body: JSON.stringify({
            orderRecordId,
            paymentId,
            signature,
          }),
        });
        const response = await verifyPayment(request);
        equal(response.status, 200, "verify success status");
        const body = await response.json();
        equal(body.ok, true, "verify success result");
        equal(body.alreadyFinalized, false, "verify finalization result");
        equal(
          calls.join(","),
          "auth.getUser,get_site_publishing_order_checkout_context,razorpay.getPayment,record_site_publishing_payment_evidence,fulfill_site_publishing_payment_evidence",
          "provider verification and evidence-before-fulfillment call order",
        );
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  await t.step("create handler claims one checkout request and attaches the validated Razorpay order", async () => {
    const ownerId = "c0ffee00-0000-4000-8000-000000000051";
    const projectId = "c0ffee00-0000-4000-8000-000000000052";
    const orderRecordId = "c0ffee00-0000-4000-8000-000000000053";
    const clientRequestId = "c0ffee00-0000-4000-8000-000000000054";
    const receipt = "dimw_local_checkout_receipt_001";
    const providerOrderId = "order_create_handler_001";
    const keyId = "rzp_test_123456";
    const calls: string[] = [];
    const originalFetch = globalThis.fetch;

    await withEnv({
      DIMW_BILLING_CHECKOUT_ENABLED: "true",
      DIMW_BILLING_TERMS_APPROVED: "true",
      DIMW_BILLING_TAX_APPROVED: "true",
      DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED: "true",
      DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED: "true",
      RAZORPAY_MODE: "test",
      SUPABASE_URL: "https://supabase.test",
      SUPABASE_ANON_KEY: "local-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "local-service-role-key",
      RAZORPAY_KEY_ID: keyId,
      RAZORPAY_KEY_SECRET: "local-test-razorpay-secret",
    }, async () => {
      globalThis.fetch = async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        const parsedUrl = new URL(url);
        const rpc = parsedUrl.pathname.split("/").at(-1) ?? "";
        const requestBody = init?.body ??
          (input instanceof Request ? await input.clone().text() : null);
        const args = typeof requestBody === "string" ? JSON.parse(requestBody) : {};

        if (parsedUrl.hostname === "supabase.test" && parsedUrl.pathname === "/auth/v1/user") {
          calls.push("auth.getUser");
          return new Response(JSON.stringify({ id: ownerId, aud: "authenticated", role: "authenticated" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "create_site_publishing_order") {
          calls.push(rpc);
          equal(args.p_project_id, projectId, "checkout project id");
          equal(args.p_plan_id, "publish_1_month", "checkout plan id");
          equal(args.p_client_request_id, clientRequestId, "checkout client request id");
          return new Response(JSON.stringify([{
            order_id: orderRecordId,
            receipt,
            amount_minor: 30000,
            currency: "INR",
            duration_days: 30,
            order_status: "pending",
            provider_order_id: null,
          }]), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "claim_site_publishing_provider_request") {
          calls.push(rpc);
          equal(args.p_order_id, orderRecordId, "provider claim order id");
          return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "api.razorpay.com" && parsedUrl.pathname === "/v1/orders") {
          calls.push("razorpay.createOrder");
          const providerPayload = args;
          equal(providerPayload.amount, 30000, "provider order amount");
          equal(providerPayload.currency, "INR", "provider order currency");
          equal(providerPayload.receipt, receipt, "provider order receipt");
          return new Response(JSON.stringify({
            id: providerOrderId,
            status: "created",
            amount: 30000,
            currency: "INR",
            receipt,
          }), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "attach_site_publishing_provider_order") {
          calls.push(rpc);
          equal(args.p_order_id, orderRecordId, "attach order id");
          equal(args.p_provider_order_id, providerOrderId, "attach provider order id");
          return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
        }

        throw new Error(`unexpected_test_fetch:${parsedUrl.hostname}${parsedUrl.pathname}`);
      };

      try {
        const request = new Request("https://edge-function.test", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: "Bearer local-test-user-token",
          },
          body: JSON.stringify({ projectId, planId: "publish_1_month", clientRequestId }),
        });
        const response = await createOrder(request);
        equal(response.status, 200, "create checkout status");
        const body = await response.json();
        equal(body.orderRecordId, orderRecordId, "created order record id");
        equal(body.orderId, providerOrderId, "provider order id");
        equal(body.amount, 30000, "checkout amount");
        equal(body.currency, "INR", "checkout currency");
        equal(body.keyId, keyId, "public Test Mode key id");
        equal(body.mode, "test", "checkout mode");
        equal(
          calls.join(","),
          "auth.getUser,create_site_publishing_order,claim_site_publishing_provider_request,razorpay.createOrder,attach_site_publishing_provider_order",
          "checkout creation and provider attachment order",
        );
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  await t.step("reconciliation recovers a captured payment, records evidence, and fulfills once", async () => {
    const ownerId = "c0ffee00-0000-4000-8000-000000000061";
    const orderRecordId = "c0ffee00-0000-4000-8000-000000000062";
    const projectId = "c0ffee00-0000-4000-8000-000000000063";
    const receipt = "dimw_recovery_receipt_001";
    const providerOrderId = "order_recovery_handler_001";
    const paymentId = "pay_recovery_handler_001";
    const createdAt = Math.floor(Date.now() / 1000);
    const calls: string[] = [];
    const originalFetch = globalThis.fetch;

    await withEnv({
      RAZORPAY_MODE: "test",
      SUPABASE_URL: "https://supabase.test",
      SUPABASE_ANON_KEY: "local-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "local-service-role-key",
      RAZORPAY_KEY_ID: "rzp_test_123456",
      RAZORPAY_KEY_SECRET: "local-test-razorpay-secret",
    }, async () => {
      globalThis.fetch = async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        const parsedUrl = new URL(url);
        const rpc = parsedUrl.pathname.split("/").at(-1) ?? "";
        const requestBody = init?.body ??
          (input instanceof Request ? await input.clone().text() : null);
        const args = typeof requestBody === "string" ? JSON.parse(requestBody) : {};

        if (parsedUrl.hostname === "supabase.test" && parsedUrl.pathname === "/auth/v1/user") {
          calls.push("auth.getUser");
          return new Response(JSON.stringify({ id: ownerId, aud: "authenticated", role: "authenticated" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "get_my_site_publishing_order_reconciliation_context") {
          calls.push(rpc);
          equal(args.p_order_id, orderRecordId, "recovery order reference");
          equal(args.p_project_id, null, "recovery project reference");
          equal(args.p_client_request_id, null, "recovery client request reference");
          return new Response(JSON.stringify([{
            order_id: orderRecordId,
            project_id: projectId,
            receipt,
            amount_minor: 30000,
            currency: "INR",
            order_status: "provider_unknown",
            provider_order_id: null,
          }]), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "api.razorpay.com" && parsedUrl.pathname === "/v1/orders") {
          calls.push("razorpay.listOrders");
          equal(parsedUrl.searchParams.get("receipt"), receipt, "provider receipt lookup");
          return new Response(JSON.stringify({ items: [{
            id: providerOrderId,
            receipt,
            amount: 30000,
            amount_paid: 30000,
            currency: "INR",
            status: "paid",
          }] }), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "attach_site_publishing_provider_order") {
          calls.push(rpc);
          equal(args.p_order_id, orderRecordId, "recovery provider attach order");
          equal(args.p_provider_order_id, providerOrderId, "recovery provider order");
          return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "api.razorpay.com" &&
            parsedUrl.pathname === `/v1/orders/${providerOrderId}/payments`) {
          calls.push("razorpay.listPayments");
          return new Response(JSON.stringify({ items: [{
            id: paymentId,
            order_id: providerOrderId,
            amount: 30000,
            currency: "INR",
            status: "captured",
            captured: true,
            created_at: createdAt,
          }] }), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "record_site_publishing_payment_evidence") {
          calls.push(rpc);
          equal(args.p_event_id, `r_${paymentId}`, "recovery evidence event id");
          equal(args.p_provider_order_id, providerOrderId, "recovery evidence order id");
          equal(args.p_provider_payment_id, paymentId, "recovery evidence payment id");
          equal(args.p_amount_minor, 30000, "recovery evidence amount");
          equal(args.p_currency, "INR", "recovery evidence currency");
          equal(args.p_verification_source, "reconciliation_api", "recovery evidence source");
          equal(args.p_event_created_at, new Date(createdAt * 1000).toISOString(), "recovery evidence timestamp");
          return new Response(JSON.stringify([{
            recorded: true,
            duplicate_event: false,
            order_id: orderRecordId,
          }]), { status: 200, headers: { "content-type": "application/json" } });
        }

        if (parsedUrl.hostname === "supabase.test" && rpc === "fulfill_site_publishing_payment_evidence") {
          calls.push(rpc);
          equal(args.p_event_id, `r_${paymentId}`, "recovery fulfillment event id");
          return new Response(JSON.stringify([{ applied: true, order_id: orderRecordId, project_id: projectId }]), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        throw new Error(`unexpected_recovery_fetch:${parsedUrl.hostname}${parsedUrl.pathname}`);
      };

      try {
        const request = new Request("https://edge-function.test", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://bringmyweb-backup.vercel.app",
            authorization: "Bearer local-test-user-token",
          },
          body: JSON.stringify({ orderRecordId }),
        });
        const response = await reconcile(request);
        equal(response.status, 200, "recovery success status");
        const body = await response.json();
        equal(body.ok, true, "recovery success result");
        equal(body.payment, "verified", "recovery payment result");
        equal(body.duplicate, false, "recovery fulfillment result");
        equal(
          calls.join(","),
          "auth.getUser,get_my_site_publishing_order_reconciliation_context,razorpay.listOrders,attach_site_publishing_provider_order,razorpay.listPayments,record_site_publishing_payment_evidence,fulfill_site_publishing_payment_evidence",
          "recovery provider verification and evidence-before-fulfillment call order",
        );
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

});

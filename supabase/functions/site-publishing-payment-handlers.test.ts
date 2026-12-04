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
});

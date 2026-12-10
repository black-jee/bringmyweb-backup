const RAZORPAY_API = "https://api.razorpay.com/v1";
const TEST_KEY_ID = /^rzp_test_[A-Za-z0-9]+$/;
const LIVE_KEY_ID = /^rzp_live_[A-Za-z0-9]+$/;
const PAYMENT_ID = /^pay_[A-Za-z0-9_-]{1,120}$/;

/** Explicit mode matching; never infer the mode from a supplied key. */
export function razorpayKeyMatchesMode(mode, keyId) {
  return typeof keyId === "string" && (
    (mode === "test" && TEST_KEY_ID.test(keyId)) ||
    (mode === "live" && LIVE_KEY_ID.test(keyId))
  );
}

/**
 * Small injectable Razorpay API transport. Production uses global fetch;
 * automated tests inject a fake fetch and never contact Razorpay.
 * @param {{ path: string; method?: string; body?: unknown; keyId: string; keySecret: string; mode?: "test" | "live"; fetchImpl?: typeof fetch; timeoutMs?: number }} options
 */
export async function requestRazorpayApi({
  path,
  method = "GET",
  body = undefined,
  keyId,
  keySecret,
  mode = "test",
  fetchImpl = fetch,
  timeoutMs = 12_000,
}) {
  if (mode !== "test" && mode !== "live") throw new Error("razorpay_invalid_mode");
  if (!razorpayKeyMatchesMode(mode, keyId) || typeof keySecret !== "string" || !keySecret) {
    throw new Error(mode === "test" ? "razorpay_test_credentials_required" : "razorpay_live_credentials_required");
  }

  const validOrdersRequest = path === "orders" && method === "POST" && body && typeof body === "object";
  const validPaymentRequest = typeof path === "string" && path.startsWith("payments/") &&
    PAYMENT_ID.test(path.slice("payments/".length)) && method === "GET" && body === undefined;
  const validOrderReadRequest = typeof path === "string" && method === "GET" && body === undefined && (
    /^orders\/order_[A-Za-z0-9_-]{1,120}(?:\/payments)?$/.test(path) ||
    /^orders\?count=100$/.test(path) ||
    (mode === "test" && path === "orders?count=1") ||
    /^orders\?count=100&receipt=upg_[0-9a-f]{32}$/.test(path) ||
    (mode === "test" && /^orders\?count=100&receipt=fv2_[0-9a-f]{32}$/.test(path))
  );
  const validRefundReadRequest = typeof path === "string" && /^refunds\/rfnd_[A-Za-z0-9_-]{1,120}$/.test(path) && method === "GET" && body === undefined;
  // Bounded Test Mode discovery only. No mutation, arbitrary query or Live list.
  const refundListMatch = typeof path === "string" && /^payments\/pay_[A-Za-z0-9_-]{1,120}\/refunds\?count=100&skip=(0|[1-9][0-9]{0,2})$/.exec(path);
  const validRefundListRequest = mode === "test" && refundListMatch && Number(refundListMatch[1]) % 100 === 0 && method === "GET" && body === undefined;
  // Bounded Test Mode account dispute inventory; no arbitrary query or mutation.
  const disputeListMatch = typeof path === "string" && /^disputes\?count=100&skip=(0|[1-9][0-9]{0,2})$/.exec(path);
  const validDisputeListRequest = mode === "test" && disputeListMatch && Number(disputeListMatch[1]) % 100 === 0 && method === "GET" && body === undefined;
  if (!validOrdersRequest && !validPaymentRequest && !validOrderReadRequest && !validRefundReadRequest && !validRefundListRequest && !validDisputeListRequest) throw new Error("razorpay_api_path_not_allowed");

  const headers = { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` };
  const init = {
    method,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: body === undefined ? headers : { ...headers, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }

  const response = await fetchImpl(`${RAZORPAY_API}/${path}`, init);
  let responseBody = null;
  try {
    responseBody = await response.json();
  } catch {
    // An invalid or empty provider response remains non-successful at callers.
  }
  return { ok: response.ok, status: response.status, body: responseBody };
}

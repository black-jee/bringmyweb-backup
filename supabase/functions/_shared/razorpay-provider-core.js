const RAZORPAY_API = "https://api.razorpay.com/v1";
const TEST_KEY_ID = /^rzp_test_[A-Za-z0-9]+$/;
const PAYMENT_ID = /^pay_[A-Za-z0-9_-]{1,120}$/;

/**
 * Small injectable Razorpay API transport. Production uses global fetch;
 * automated tests inject a fake fetch and never contact Razorpay.
 * @param {{ path: string; method?: string; body?: unknown; keyId: string; keySecret: string; fetchImpl?: typeof fetch; timeoutMs?: number }} options
 */
export async function requestRazorpayApi({
  path,
  method = "GET",
  body = undefined,
  keyId,
  keySecret,
  fetchImpl = fetch,
  timeoutMs = 12_000,
}) {
  if (typeof keyId !== "string" || !TEST_KEY_ID.test(keyId) || typeof keySecret !== "string" || !keySecret) {
    throw new Error("razorpay_test_credentials_required");
  }

  const validOrdersRequest = path === "orders" && method === "POST" && body && typeof body === "object";
  const validPaymentRequest = typeof path === "string" && path.startsWith("payments/") &&
    PAYMENT_ID.test(path.slice("payments/".length)) && method === "GET" && body === undefined;
  const validOrderReadRequest = typeof path === "string" && method === "GET" && body === undefined && (
    /^orders\/order_[A-Za-z0-9_-]{1,120}(?:\/payments)?$/.test(path) ||
    /^orders\?count=100$/.test(path) ||
    /^orders\?count=100&receipt=upg_[0-9a-f]{32}$/.test(path)
  );
  if (!validOrdersRequest && !validPaymentRequest && !validOrderReadRequest) throw new Error("razorpay_api_path_not_allowed");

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

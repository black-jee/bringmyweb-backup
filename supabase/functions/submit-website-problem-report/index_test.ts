import { handleRequest } from "./index.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const ORIGIN = "https://preview.example.test";
const ENDPOINT = "https://report-function.example.test";

function configure(enabled: boolean): void {
  Deno.env.set("REPORT_ALLOWED_ORIGINS", ORIGIN);
  Deno.env.set("REPORT_INTAKE_ENABLED", enabled ? "true" : "false");
  Deno.env.set("SUPABASE_URL", "https://project.example.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-placeholder");
  Deno.env.set("TURNSTILE_SECRET_KEY", "test-turnstile-secret-placeholder");
  Deno.env.set("RATE_LIMIT_PEPPER", "a-test-only-pepper-that-is-longer-than-thirty-two-bytes");
}

function request(
  method: string,
  body?: string,
  headers: Record<string, string> = {},
  origin = ORIGIN,
): Request {
  return new Request(ENDPOINT, {
    method,
    headers: { origin, ...headers },
    ...(body === undefined ? {} : { body }),
  });
}

Deno.test("problem-report handler enforces its fail-closed HTTP and payload boundary", async () => {
  configure(false);

  const deniedOrigin = await handleRequest(request("POST", "{}", {}, "https://attacker.example"));
  assert(deniedOrigin.status === 403, "unconfigured origin must be rejected");
  assert(!deniedOrigin.headers.has("access-control-allow-origin"), "denied origin must not receive CORS permission");

  const preflight = await handleRequest(request("OPTIONS"));
  assert(preflight.status === 204, "configured OPTIONS preflight should succeed");
  assert(preflight.headers.get("access-control-allow-origin") === ORIGIN, "preflight must echo only the exact configured origin");

  const wrongMethod = await handleRequest(request("PUT"));
  assert(wrongMethod.status === 405, "non-POST methods must be rejected");

  const disabled = await handleRequest(request("POST", "{}", { "content-type": "application/json" }));
  assert(disabled.status === 503, "intake must remain unavailable while the feature flag is off");

  configure(true);
  const unsupportedType = await handleRequest(request("POST", "{}", { "content-type": "text/plain" }));
  assert(unsupportedType.status === 415, "unsupported content types must be rejected");

  const oversized = await handleRequest(request(
    "POST",
    "x".repeat(8_193),
    { "content-type": "application/json" },
  ));
  assert(oversized.status === 413, "oversized request bodies must be rejected");

  const malformed = await handleRequest(request(
    "POST",
    "{",
    { "content-type": "application/json" },
  ));
  assert(malformed.status === 400, "malformed JSON must be rejected");

  const extraField = await handleRequest(request(
    "POST",
    JSON.stringify({
      slug: "test-site",
      category: "other",
      pagePath: "/contact",
      description: "A test report",
      turnstileToken: "test-token",
      unexpected: "must not be accepted",
    }),
    { "content-type": "application/json" },
  ));
  assert(extraField.status === 400, "unknown visitor-supplied fields must be rejected");

  const externalPath = await handleRequest(request(
    "POST",
    JSON.stringify({
      slug: "test-site",
      category: "other",
      pagePath: "https://attacker.example/collect",
      description: "A test report",
      turnstileToken: "test-token",
    }),
    { "content-type": "application/json" },
  ));
  assert(externalPath.status === 400, "external page URLs must be rejected");

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
  try {
    const rejectedChallenge = await handleRequest(request(
      "POST",
      JSON.stringify({
        slug: "test-site",
        category: "other",
        pagePath: "/contact?private=value#section",
        description: "A test report",
        turnstileToken: "invalid-token",
      }),
      { "content-type": "application/json" },
    ));
    assert(rejectedChallenge.status === 400, "failed Turnstile verification must reject the report");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("valid challenge reaches the database RPC with normalized, minimized visitor data", async () => {
  configure(true);
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];

  const response = await handleRequest(request(
    "POST",
    JSON.stringify({
      slug: "Test-Site",
      category: "other",
      pagePath: "/contact?private=value#section",
      description: "A test report",
      contactEmail: " TEST@EXAMPLE.COM ",
      turnstileToken: "valid-test-token",
    }),
    {
      "content-type": "application/json",
      "cf-connecting-ip": "203.0.113.10",
    },
  ), {
    fetch: async (input, init) => {
      assert(String(input) === "https://challenges.cloudflare.com/turnstile/v0/siteverify", "only the Turnstile verification endpoint may be called");
      const form = new URLSearchParams(String(init?.body ?? ""));
      assert(form.get("secret") === "test-turnstile-secret-placeholder", "Turnstile secret must be sent server-side");
      return new Response(JSON.stringify({
        success: true,
        hostname: "preview.example.test",
        action: "website_problem_report",
        challenge_ts: new Date().toISOString(),
      }), { status: 200, headers: { "content-type": "application/json" } });
    },
    createAdminClient: async (url, key) => {
      assert(url === "https://project.example.test", "RPC must use the configured project URL");
      assert(key === "test-service-role-placeholder", "RPC must use the server-side service role key");
      return {
        rpc: async (name, args) => {
          rpcCalls.push({ name, args });
          return { error: null };
        },
      };
    },
  });

  assert(response.status === 201, "accepted report should return Created");
  assert(rpcCalls.length === 1, "submit RPC must be called exactly once");
  const { name: capturedName, args: capturedArgs } = rpcCalls[0];
  assert(capturedName === "submit_platform_problem_report", "handler must call the guarded submit RPC");
  assert(capturedArgs.p_slug === "test-site", "slug must be normalized");
  assert(capturedArgs.p_page_path === "/contact", "query strings and fragments must not be persisted");
  assert(capturedArgs.p_contact_email === "test@example.com", "optional contact email must be normalized");
  assert(typeof capturedArgs.p_visitor_key === "string", "visitor bucket key must be present");
  assert(/^[a-f0-9]{64}$/.test(capturedArgs.p_visitor_key as string), "visitor bucket key must be a SHA-256 HMAC");
  assert(!Object.values(capturedArgs).includes("203.0.113.10"), "raw visitor IP must never be sent to the database");
  assert(Object.keys(capturedArgs).sort().join(",") === [
    "p_category",
    "p_contact_email",
    "p_description",
    "p_page_path",
    "p_slug",
    "p_visitor_key",
  ].sort().join(","), "only the approved report fields may be sent to the RPC");
});

Deno.test("database rate-limit sentinel maps to HTTP 429 without leaking database details", async () => {
  configure(true);
  const response = await handleRequest(request(
    "POST",
    JSON.stringify({
      slug: "test-site",
      category: "other",
      pagePath: "/contact",
      description: "A test report",
      turnstileToken: "valid-test-token",
    }),
    {
      "content-type": "application/json",
      "cf-connecting-ip": "203.0.113.11",
    },
  ), {
    fetch: async () => new Response(JSON.stringify({
      success: true,
      hostname: "preview.example.test",
      action: "website_problem_report",
      challenge_ts: new Date().toISOString(),
    }), { status: 200, headers: { "content-type": "application/json" } }),
    createAdminClient: () => ({
      rpc: async () => ({ error: { code: "P0001" } }),
    }),
  });

  assert(response.status === 429, "database rate-limit sentinel must map to Too Many Requests");
  const body = await response.json();
  assert(body.error === "Too many reports have been sent recently. Please try again later.", "response must use the safe public rate-limit message");
});

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { readBodyLimited } from "../_shared/request-body.ts";

const MAX_BODY_BYTES = 8_192;
const ALLOWED_CATEGORIES = new Set([
  "site_unavailable",
  "broken_link_or_button",
  "display_or_layout",
  "form_or_enquiry",
  "other",
]);
const TURNSTILE_ACTION = "website_problem_report";

type JsonObject = Record<string, unknown>;
type AdminRpcClient = {
  rpc: (
    functionName: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ error: { code?: string } | null }>;
};
type HandlerDependencies = {
  fetch?: typeof fetch;
  createAdminClient?: (url: string, key: string) => AdminRpcClient | Promise<AdminRpcClient>;
};

function configuredOrigins(): Set<string> {
  return new Set(
    (Deno.env.get("REPORT_ALLOWED_ORIGINS") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
}

function isCanonicalHttpsOrigin(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:"
      && parsed.origin === value
      && !parsed.username
      && !parsed.password
      && parsed.pathname === "/"
      && !parsed.search
      && !parsed.hash;
  } catch {
    return false;
  }
}

function headersFor(origin: string, allowed: boolean): Headers {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  });
  if (allowed) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, x-client-info, content-type");
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Max-Age", "600");
  }
  return headers;
}

function reply(origin: string, allowed: boolean, status: number, body: JsonObject): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: headersFor(origin, allowed),
  });
}

function readString(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized || normalized.length > max) return null;
  return normalized;
}

function normalizePagePath(value: string, origin: string): string | null {
  try {
    const parsed = new URL(value, origin);
    if (
      parsed.origin !== origin
      || parsed.protocol !== "https:"
      || parsed.username
      || parsed.password
    ) return null;
    const path = parsed.pathname || "/";
    if (
      path.length > 512
      || !path.startsWith("/")
      || path.startsWith("//")
      || path.includes("\\")
      || /[\u0000-\u001f\u007f]/.test(path)
    ) return null;
    // URL parsing deliberately drops query strings and fragments before persistence.
    return path;
  } catch {
    return null;
  }
}

async function verifyTurnstile(token: string, secret: string, expectedHostname: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  const form = new URLSearchParams({
    secret,
    response: token,
    idempotency_key: crypto.randomUUID(),
  });
  let response: Response;
  try {
    response = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    return false;
  }
  if (!response.ok) return false;

  let result: {
    success?: boolean;
    hostname?: string;
    action?: string;
    challenge_ts?: string;
  };
  try {
    result = await response.json();
  } catch {
    return false;
  }
  if (
    result.success !== true
    || result.hostname?.toLowerCase() !== expectedHostname.toLowerCase()
    || result.action !== TURNSTILE_ACTION
    || !result.challenge_ts
  ) return false;

  const challengedAt = Date.parse(result.challenge_ts);
  const age = Date.now() - challengedAt;
  return Number.isFinite(challengedAt) && age >= -30_000 && age <= 5 * 60_000;
}

async function visitorHmac(ip: string, pepper: string): Promise<string | null> {
  if (!ip || ip.length > 64 || ip.includes(",") || !pepper || new TextEncoder().encode(pepper).length < 32) {
    return null;
  }
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(pepper),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
    return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

export async function handleRequest(req: Request, dependencies: HandlerDependencies = {}): Promise<Response> {
  const origin = req.headers.get("origin") ?? "";
  const allowedOrigins = configuredOrigins();
  const canonicalOrigin = isCanonicalHttpsOrigin(origin);
  const originAllowed = canonicalOrigin && allowedOrigins.has(origin);

  if (!originAllowed) {
    return reply("", false, 403, { error: "This reporting service is not available from this website." });
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: headersFor(origin, true) });
  }
  if (req.method !== "POST") {
    return reply(origin, true, 405, { error: "Method not allowed." });
  }

  // The endpoint is intentionally inert until the complete Preview configuration is approved.
  const intakeEnabled = Deno.env.get("REPORT_INTAKE_ENABLED") === "true";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY") ?? "";
  const rateLimitPepper = Deno.env.get("RATE_LIMIT_PEPPER") ?? "";
  if (
    !intakeEnabled
    || !supabaseUrl
    || !serviceRoleKey
    || !turnstileSecret
    || new TextEncoder().encode(rateLimitPepper).length < 32
  ) {
    return reply(origin, true, 503, { error: "Reporting is temporarily unavailable." });
  }

  const contentType = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return reply(origin, true, 415, { error: "Please send the report using the supported form." });
  }

  let bodyBytes: Uint8Array | null;
  try {
    bodyBytes = await readBodyLimited(req, MAX_BODY_BYTES);
  } catch {
    return reply(origin, true, 400, { error: "Please check the report details and try again." });
  }
  if (!bodyBytes) {
    return reply(origin, true, 413, { error: "The report is too large." });
  }

  let raw: JsonObject;
  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes);
    const parsed: unknown = JSON.parse(decoded);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    raw = parsed as JsonObject;
  } catch {
    return reply(origin, true, 400, { error: "Please check the report details and try again." });
  }

  const allowedKeys = new Set(["slug", "category", "pagePath", "description", "contactEmail", "turnstileToken"]);
  if (Object.keys(raw).some((key) => !allowedKeys.has(key))) {
    return reply(origin, true, 400, { error: "Please check the report details and try again." });
  }

  const slug = readString(raw.slug, 80)?.toLowerCase() ?? "";
  const category = readString(raw.category, 40) ?? "";
  const pagePathInput = readString(raw.pagePath, 2_048) ?? "";
  const description = readString(raw.description, 1_000) ?? "";
  const contactEmail = raw.contactEmail === undefined || raw.contactEmail === null || raw.contactEmail === ""
    ? null
    : readString(raw.contactEmail, 254)?.toLowerCase() ?? "";
  const turnstileToken = readString(raw.turnstileToken, 2_048) ?? "";
  const pagePath = pagePathInput ? normalizePagePath(pagePathInput, origin) : null;

  if (
    !/^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/.test(slug)
    || !ALLOWED_CATEGORIES.has(category)
    || description.length < 1
    || description.length > 1_000
    || !pagePath
    || contactEmail === ""
    || (contactEmail !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))
    || !turnstileToken
  ) {
    return reply(origin, true, 400, { error: "Please check the report details and try again." });
  }

  const hostname = new URL(origin).hostname;
  if (!(await verifyTurnstile(turnstileToken, turnstileSecret, hostname, dependencies.fetch ?? fetch))) {
    return reply(origin, true, 400, { error: "Please complete the security check and try again." });
  }

  // Cloudflare supplies this edge-observed address. It is never sent to Postgres or logged;
  // only a short-lived HMAC is persisted as the visitor rate bucket key.
  const edgeIp = req.headers.get("cf-connecting-ip")?.trim() ?? "";
  const visitorKey = await visitorHmac(edgeIp, rateLimitPepper);
  if (!visitorKey) {
    return reply(origin, true, 503, { error: "Reporting is temporarily unavailable." });
  }

  const createAdminClient = dependencies.createAdminClient ?? (async (url: string, key: string) => {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.57.0");
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }) as unknown as AdminRpcClient;
  });
  const admin = await createAdminClient(supabaseUrl, serviceRoleKey);
  const { error } = await admin.rpc("submit_platform_problem_report", {
    p_slug: slug,
    p_category: category,
    p_page_path: pagePath,
    p_description: description,
    p_contact_email: contactEmail,
    p_visitor_key: visitorKey,
  });

  if (error) {
    if (error.code === "P0001") {
      return reply(origin, true, 429, { error: "Too many reports have been sent recently. Please try again later." });
    }
    if (error.code === "P0002" || error.code === "22023") {
      return reply(origin, true, 400, { error: "We could not accept this report. Check the details and try again." });
    }
    console.error("website_problem_report_submission_failed");
    return reply(origin, true, 503, { error: "Reporting is temporarily unavailable." });
  }

  return reply(origin, true, 201, { ok: true });
}

if (import.meta.main) {
  Deno.serve((req: Request) => handleRequest(req));
}

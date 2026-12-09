import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";
import { getRateLimitPepper, hashRateLimitIdentifier } from "../_shared/rate-limit-pepper.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const FALLBACK_SITE_ORIGIN = "https://company-001.vercel.app";
const allowedOrigins = new Set([
  FALLBACK_SITE_ORIGIN,
  "https://bringmyweb-backup.vercel.app",
  "https://bringmyweb-backup.onrender.com",
  "https://bringmyweb-bhavishyacodzs-projects.vercel.app",
  "https://bringmyweb-git-bhavishya-dashboa-897c66-bhavishyacodzs-projects.vercel.app",
  "https://bringmyweb-j0oj0yeh3-bhavishyacodzs-projects.vercel.app",
]);
const isAllowedSiteOrigin = (origin: string) => {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "https:") return false;
    if (parsed.origin !== origin) return false;
    const isBringMyWebPreviewOrigin =
      /^bringmyweb-[a-z0-9-]+-bhavishyacodzs-projects\.vercel\.app$/i.test(parsed.hostname);
    const isTestingProjectPreview = supabaseUrl === "https://vctyqqzedytovfsayqae.supabase.co" &&
      /^bringmyweb-backup-[a-z0-9-]+-black-jee\.vercel\.app$/i.test(parsed.hostname);
    return !parsed.username &&
      !parsed.password &&
      (allowedOrigins.has(parsed.origin) || isBringMyWebPreviewOrigin || isTestingProjectPreview);
  } catch {
    return false;
  }
};
function responseHeaders(origin: string) {
  const allowed = isAllowedSiteOrigin(origin);
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (allowed) headers["Access-Control-Allow-Origin"] = origin || FALLBACK_SITE_ORIGIN;
  return headers;
}
function reply(origin: string, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(origin) });
}
const str = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const validEmail = (value: string) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const allowedProjectTypes = new Set(["business-website", "landing-page", "web-app", "dashboard", "event-platform", "other", "custom-template", "portfolio", "online-store", "restaurant"]);
const allowedDays = new Set(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "any-day"]);
const allowedTimeWindows = new Set(["morning", "afternoon", "evening", "all-time"]);
const normaliseChoices = (value: unknown, allowed: Set<string>, max: number) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string" && allowed.has(item)))].slice(0, max);
};
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") {
    if (!isAllowedSiteOrigin(origin)) return new Response(null, { status: 403, headers: responseHeaders(origin) });
    return new Response(null, { status: 204, headers: responseHeaders(origin) });
  }
  if (req.method !== "POST") return reply(origin, 405, { error: "Method not allowed." });
  if (!isAllowedSiteOrigin(origin)) return reply(origin, 403, { error: "This website is not allowed to submit enquiries." });

  let bodyBytes: Uint8Array | null;
  try {
    bodyBytes = await readBodyLimited(req, 12_000);
  } catch {
    return reply(origin, 400, { error: "Please submit a valid enquiry form." });
  }
  if (!bodyBytes) return reply(origin, 413, { error: "Enquiry is too large." });

  let raw: Record<string, unknown>;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes);
    raw = JSON.parse(text);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("invalid");
  } catch {
    return reply(origin, 400, { error: "Please submit a valid enquiry form." });
  }
  if (str(raw.website, 200)) return reply(origin, 200, { ok: true });

  const name = str(raw.name, 100);
  const email = str(raw.email, 254).toLowerCase();
  const phone = str(raw.phone, 40);
  const project_type = str(raw.project_type, 40);
  const requirements = str(raw.requirements, 3000);
  const request_kind = str(raw.request_kind, 40) || "general";
  const contact_preference = str(raw.contact_preference, 20) || "email";
  const isTemplateRequest = request_kind === "template-on-demand";
  const preferred_days = normaliseChoices(raw.preferred_days, allowedDays, 7);
  const preferred_time_windows = normaliseChoices(raw.preferred_time_windows, allowedTimeWindows, 4);
  const timezone = str(raw.timezone, 80) || "Asia/Kolkata";
  let validTimezone = true;
  try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }); } catch { validTimezone = false; }
  const consultation_duration_minutes = isTemplateRequest ? 15 : 30;
  const preferred_time = isTemplateRequest
    ? preferred_time_windows.includes("all-time") ? "All time / Flexible" : preferred_time_windows.join(", ")
    : str(raw.preferred_time, 160);

  if (
    name.length < 2 || !validEmail(email) || !allowedProjectTypes.has(project_type) || !["general", "template-on-demand"].includes(request_kind) ||
    requirements.length < 15 || requirements.length > 3000 || !validTimezone ||
    !["email", "phone", "whatsapp"].includes(contact_preference) ||
    (contact_preference !== "email" && phone.replace(/\D/g, "").length < 7) ||
    (isTemplateRequest && (!preferred_days.length || !preferred_time_windows.length ||
      (preferred_days.includes("any-day") && preferred_days.length !== 1) ||
      (preferred_time_windows.includes("all-time") && preferred_time_windows.length !== 1)))
  ) {
    return reply(origin, 400, { error: "Please check your contact details, availability and project description." });
  }

  const forwarded = req.headers.get("cf-connecting-ip")?.trim()
    || req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
    || "unknown";
  const pepper = getRateLimitPepper();
  if (!pepper) {
    console.error("rate_limit_pepper_missing_or_invalid");
    return reply(origin, 503, { error: "Enquiry service is temporarily unavailable. Please try again later." });
  }
  const ipHash = await hashRateLimitIdentifier(forwarded, pepper);
  const windowStart = new Date(Math.floor(Date.now() / 600000) * 600000).toISOString();
  const { data: allowed, error: limitError } = await admin.rpc("consume_registration_rate_limit", {
    p_ip_hash: ipHash, p_window_start: windowStart, p_limit: 3
  });
  if (limitError) {
    console.error("consultation_rate_limit_check_failed");
    return reply(origin, 503, { error: "Enquiry service is temporarily unavailable. Please try again later." });
  }
  if (!allowed) return reply(origin, 429, { error: "Too many attempts. Please wait a few minutes before trying again." });

  let introAccountId: string | null = null;
  if (isTemplateRequest) {
    if (raw.contact_consent !== true) return reply(origin, 400, { error: "Contact permission is required." });
    const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return reply(origin, 401, { error: "Please sign in to request a consultation." });
    const { data: identity, error: authError } = await admin.auth.getUser(token);
    if (authError || !identity.user) return reply(origin, 401, { error: "Please sign in again." });
    introAccountId = identity.user.id;
  }
  const { data, error } = await admin.from("consultation_requests").insert({
    name, email, phone, project_type, requirements, preferred_time,
    request_kind, contact_preference, preferred_days, preferred_time_windows,
    timezone, consultation_duration_minutes, intro_account_id: introAccountId,
    contact_consent_at: isTemplateRequest ? new Date().toISOString() : null
  }).select("id").single();
  if (isTemplateRequest && error?.code === "23505") return reply(origin, 409, { error: "Introductory call already requested." });
  if (error || !data) {
    console.error("consultation_insert_failed");
    return reply(origin, 503, { error: "We could not save your enquiry right now. Please try again later." });
  }
  return reply(origin, 201, { ok: true, reference: data.id.slice(0, 8).toUpperCase() });
});

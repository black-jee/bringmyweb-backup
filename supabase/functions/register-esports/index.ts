import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { readBodyLimited } from "../_shared/request-body.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const allowedOrigins = ["https://company-001.vercel.app"];
const jsonHeaders = (origin: string) => ({
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": allowedOrigins.includes(origin) ? origin : allowedOrigins[0],
  "Vary": "Origin",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});

function reply(origin: string, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders(origin) });
}
const clean = (v: FormDataEntryValue | null, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254;
async function sha256(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function detectImage(bytes: Uint8Array) {
  if (bytes.length >= 8 && bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10") return { ext: "png", type: "image/png" };
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return { ext: "jpg", type: "image/jpeg" };
  if (bytes.length >= 12 && new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP") return { ext: "webp", type: "image/webp" };
  return null;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  // CORS headers alone do not prevent cross-origin form submissions. Reject
  // any browser-supplied origin outside the exact configured allowlist before
  // parsing a body, consuming rate limits, or writing registration data.
  if (origin && !allowedOrigins.includes(origin)) {
    return reply(origin, 403, { error: "This website origin is not allowed." });
  }
  if (req.method === "OPTIONS") return new Response("ok", { headers: jsonHeaders(origin) });
  if (req.method !== "POST") return reply(origin, 405, { error: "Method not allowed." });
  let bodyBytes: Uint8Array | null;
  try {
    bodyBytes = await readBodyLimited(req, 4_000_000);
  } catch {
    return reply(origin, 400, { error: "Invalid registration form." });
  }
  if (!bodyBytes) return reply(origin, 413, { error: "Request is too large." });

  let form: FormData;
  try {
    form = await new Request(req.url, {
      method: "POST",
      headers: req.headers,
      body: new Blob([bodyBytes.buffer as ArrayBuffer]),
    }).formData();
  } catch {
    return reply(origin, 400, { error: "Invalid registration form." });
  }

  // Honeypot for basic automated submissions.
  if (clean(form.get("website"), 200)) return reply(origin, 200, { ok: true });
  const organizerSlug = clean(form.get("organizer_slug"), 50).toLowerCase();
  const eventSlug = clean(form.get("event_slug"), 60).toLowerCase();
  const participantName = clean(form.get("participant_name"), 120);
  const participantEmail = clean(form.get("participant_email"), 254).toLowerCase();
  const gameId = clean(form.get("game_id"), 100);
  const teamName = clean(form.get("team_name"), 100);

  if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(organizerSlug) ||
      !/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(eventSlug) ||
      participantName.length < 2 || !validEmail(participantEmail)) {
    return reply(origin, 400, { error: "Please check the required registration details." });
  }

  // Prefer the edge-provided client IP. When using the gateway's forwarded
  // chain, use its rightmost address rather than a client-supplied first entry.
  const forwarded = req.headers.get("cf-connecting-ip")?.trim()
    || req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
    || "unknown";
  const ipHash = await sha256(forwarded + (Deno.env.get("RATE_LIMIT_PEPPER") ?? supabaseUrl));
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / 600000) * 600000).toISOString();
  const { data: allowed, error: limitError } = await admin.rpc("consume_registration_rate_limit", {
    p_ip_hash: ipHash, p_window_start: windowStart, p_limit: 10,
  });
  if (limitError) {
    console.error("rate_limit_check_failed");
    return reply(origin, 503, { error: "Registration is temporarily unavailable. Please try again later." });
  }
  if (!allowed) return reply(origin, 429, { error: "Too many attempts. Please wait a few minutes and try again." });

  const { data: event, error: eventError } = await admin
    .from("events")
    .select("id, organizer_id, title, category, entry_fee_minor, status, registration_closes_at, branding, organizers!inner(slug,status,owner_user_id)")
    .eq("slug", eventSlug)
    .eq("organizers.slug", organizerSlug)
    .eq("status", "published")
    .eq("organizers.status", "approved")
    .maybeSingle();

  if (eventError) {
    console.error("event_lookup_failed");
    return reply(origin, 503, { error: "Could not verify this event right now." });
  }
  if (!event) return reply(origin, 404, { error: "This registration page is not available." });
  const organizerOwnerId = (event.organizers as { owner_user_id?: string } | null)?.owner_user_id;
  if (!organizerOwnerId) return reply(origin, 503, { error: "Could not verify this event right now." });
  const { data: organizerAccountActive, error: organizerAccountStatusError } = await admin.rpc(
    "is_account_active_for_user",
    { p_user_id: organizerOwnerId },
  );
  if (organizerAccountStatusError) {
    console.error("organizer_account_check_failed");
    return reply(origin, 503, { error: "Could not verify this event right now." });
  }
  if (organizerAccountActive !== true) {
    return reply(origin, 404, { error: "This registration page is not available." });
  }
  if ((event.category ?? "esports") === "esports" && gameId.length < 2) {
    return reply(origin, 400, { error: "Enter your in-game ID to register for this eSports event." });
  }
  if (event.registration_closes_at && new Date(event.registration_closes_at).getTime() <= now) {
    return reply(origin, 409, { error: "Registration for this event has closed." });
  }

  const fee = Number(event.entry_fee_minor ?? 0);
  const configuredFields = Array.isArray((event.branding as Record<string, unknown> | null)?.registrationFields)
    ? ((event.branding as Record<string, unknown>).registrationFields as Array<Record<string, unknown>>).slice(0, 8)
    : [];
  const customFields: Record<string, string> = {};
  for (const field of configuredFields) {
    const fieldId = typeof field.id === "string" ? field.id : "";
    const label = typeof field.label === "string" ? field.label.trim().slice(0, 80) : "";
    const type = ["text", "email", "number", "tel", "date", "textarea", "select"].includes(String(field.type)) ? String(field.type) : "text";
    const required = field.required === true;
    if (!/^[a-z0-9_-]{1,40}$/.test(fieldId) || !label) continue;
    const value = clean(form.get("custom_" + fieldId), 500);
    if (required && !value) return reply(origin, 400, { error: `Please complete: ${label}.` });
    if (type === "email" && value && !validEmail(value)) return reply(origin, 400, { error: `Please enter a valid email for: ${label}.` });
    if (type === "number" && value && !Number.isFinite(Number(value))) return reply(origin, 400, { error: `Please enter a valid number for: ${label}.` });
    if (type === "date" && value) { const parsedDate = new Date(value + "T00:00:00Z"); if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value) return reply(origin, 400, { error: `Please enter a valid date for: ${label}.` }); }
    if (type === "select") {
      const options = Array.isArray(field.options) ? field.options.filter((option): option is string => typeof option === "string").map((option) => option.trim().slice(0, 80)).filter(Boolean).slice(0, 20) : [];
      if (options.length < 2) return reply(origin, 400, { error: `The organiser has not configured the choices for: ${label}.` });
      if (value && !options.includes(value)) return reply(origin, 400, { error: `Choose a valid option for: ${label}.` });
    }
    customFields[fieldId] = value;
  }
  const fileEntry = form.get("payment_screenshot");
  let imageBytes: Uint8Array | null = null;
  let imageType: { ext: string; type: string } | null = null;
  if (fee > 0) {
    if (!(fileEntry instanceof File) || fileEntry.size < 1 || fileEntry.size > 3_000_000) {
      return reply(origin, 400, { error: "Upload your payment screenshot (maximum 3 MB)." });
    }
    imageBytes = new Uint8Array(await fileEntry.arrayBuffer());
    imageType = detectImage(imageBytes);
    if (!imageType || fileEntry.type !== imageType.type) {
      return reply(origin, 400, { error: "Use a valid PNG, JPG, or WEBP screenshot." });
    }
  }

  const { data: registration, error: registrationError } = await admin
    .from("registrations")
    .insert({
      event_id: event.id,
      organizer_id: event.organizer_id,
      participant_name: participantName,
      participant_email: participantEmail,
      game_id: gameId,
      team_name: teamName,
      custom_fields: customFields,
      payment_status: fee > 0 ? "under_review" : "not_required",
      registration_status: "received",
    })
    .select("id, confirmation_reference")
    .single();

  if (registrationError || !registration) {
    console.error("registration_insert_failed");
    return reply(origin, 503, { error: "Could not save your registration. Please try again." });
  }

  if (imageBytes && imageType) {
    const objectPath = `${event.organizer_id}/${registration.id}/${crypto.randomUUID()}.${imageType.ext}`;
    const { data: uploadId, error: intentError } = await admin.rpc("begin_payment_evidence_upload", {
      p_owner_user_id: organizerOwnerId,
      p_organizer_id: event.organizer_id,
      p_registration_id: registration.id,
      p_object_path: objectPath,
      p_file_size_bytes: imageBytes.byteLength,
    });
    if (intentError || typeof uploadId !== "string") {
      // Storage has not been called yet. Settle a possibly committed intent by
      // its deterministic path before removing the incomplete registration.
      const { data: settledBeforeStorage, error: settleError } = await admin.rpc(
        "fail_payment_evidence_upload_before_storage",
        { p_owner_user_id: organizerOwnerId, p_object_path: objectPath },
      );
      if (settleError || settledBeforeStorage !== true) {
        console.error("payment_evidence_upload_intent_still_pending");
      }
      const { error: registrationCleanupError } = await admin.from("registrations")
        .delete().eq("id", registration.id);
      if (registrationCleanupError) console.error("registration_cleanup_after_intent_failure_failed");
      console.error("payment_evidence_upload_intent_failed");
      return reply(origin, 503, { error: "We could not prepare secure screenshot storage. Please contact the organiser before retrying." });
    }

    let uploadError: unknown = null;
    try {
      const result = await admin.storage.from("payment-evidence")
        .upload(objectPath, imageBytes, { contentType: imageType.type, upsert: false });
      uploadError = result.error;
    } catch {
      // A thrown transport error does not prove whether Storage accepted the
      // request. Keep the intent pending for controlled stale-intent recovery.
      console.error("payment_evidence_upload_outcome_unknown");
      return reply(origin, 503, { error: "Screenshot storage status is being checked. Please do not submit another registration yet." });
    }

    if (uploadError) {
      const { error: failError } = await admin.rpc("fail_payment_evidence_upload", {
        p_upload_id: uploadId,
        p_failure_code: "storage_upload_failed",
      });
      if (failError) console.error("payment_evidence_upload_intent_still_pending");
      const { error: registrationCleanupError } = await admin.from("registrations")
        .delete().eq("id", registration.id);
      if (registrationCleanupError) console.error("registration_cleanup_after_upload_failure_failed");
      console.error("evidence_upload_failed");
      return reply(origin, 503, { error: "We could not store the screenshot. Please contact the organiser before retrying." });
    }

    // A successful upload followed by an uncertain finalize response must
    // never be converted into cleanup_pending: the first RPC may have committed.
    const firstFinish = await admin.rpc("finish_payment_evidence_upload", { p_upload_id: uploadId });
    if (firstFinish.error) {
      const retryFinish = await admin.rpc("finish_payment_evidence_upload", { p_upload_id: uploadId });
      if (retryFinish.error || retryFinish.data !== true) {
        console.error("payment_evidence_upload_outcome_unknown");
        return reply(origin, 503, { error: "Your screenshot was stored, but registration confirmation is pending. Please do not upload it again." });
      }
    } else if (firstFinish.data !== true) {
      console.error("payment_evidence_upload_finalize_rejected");
      return reply(origin, 503, { error: "We could not confirm your screenshot. Please contact the organiser before retrying." });
    }
  }

  return reply(origin, 201, {
    ok: true,
    confirmation_reference: registration.confirmation_reference,
    event_title: event.title,
    payment_status: fee > 0 ? "under_review" : "not_required",
    message: fee > 0
      ? "Registration received. The organiser will review the payment screenshot. This screenshot is not proof of payment."
      : "Registration received successfully.",
  });
});

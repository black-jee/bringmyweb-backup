import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { collectReferencedAssetIds } from "../_shared/site-public-assets.ts";
import { budgetReservationStatus } from "../_shared/site-public-asset-budget.ts";
import { matchesAllowedImageSignature } from "../_shared/site-asset-content.ts";
import { confirmCurrentPublicAssetAccess } from "../_shared/public-asset-final-access.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET_ID = /^ast_[A-Za-z0-9_-]{8,80}$/;
const MAX_ASSET_BYTES = 3 * 1024 * 1024;
const PRIVATE_ASSET_BUCKET = "site-studio-assets-private";
const LEGACY_PUBLIC_ASSET_BUCKET = "site-studio-assets";
const MAX_ASSET_RESERVATION_BYTES = 5 * 1024 * 1024;
const PROJECT_REQUEST_LIMIT_PER_MINUTE = 120;
const GLOBAL_REQUEST_LIMIT_PER_MINUTE = 1200;
const PROJECT_BYTE_LIMIT_PER_MINUTE = 60 * 1024 * 1024;
const GLOBAL_BYTE_LIMIT_PER_MINUTE = 300 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

function reply(status: number, body: string, contentType = "text/plain; charset=utf-8", extraHeaders: Record<string, string> = {}) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store, max-age=0",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
      ...extraHeaders,
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return reply(405, "method_not_allowed");

  let projectId = "";
  let assetId = "";
  try {
    const url = new URL(req.url);
    projectId = url.searchParams.get("projectId")?.trim() ?? "";
    assetId = url.searchParams.get("assetId")?.trim() ?? "";
  } catch {
    return reply(400, "invalid_request");
  }
  if (!UUID.test(projectId) || !ASSET_ID.test(assetId)) return reply(400, "invalid_asset_reference");

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return reply(503, "asset_delivery_not_configured");

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: deliveryEnabled, error: deliveryFlagError } = await admin.rpc(
    "site_public_asset_delivery_is_enabled",
  );
  if (deliveryFlagError || deliveryEnabled !== true) {
    return reply(503, "asset_delivery_not_released");
  }

  // The Preview entitlement predicate is checked before the budget and all Storage work.
  const { data: entitled, error: entitlementError } = await admin.rpc(
    "site_project_has_preview_entitlement",
    { p_project_id: projectId },
  );
  if (entitlementError || entitled !== true) return reply(404, "site_not_available");

  // Reserve only after entitlement is confirmed, so arbitrary project IDs cannot
  // consume the global budget. RPC errors fail closed; exhausted budgets return 429.
  const { data: requestReserved, error: requestBudgetError } = await admin.rpc(
    "reserve_site_public_asset_request_budget",
    {
      p_project_id: projectId,
      p_project_request_limit: PROJECT_REQUEST_LIMIT_PER_MINUTE,
      p_global_request_limit: GLOBAL_REQUEST_LIMIT_PER_MINUTE,
    },
  );
  const requestBudgetStatus = budgetReservationStatus(requestReserved, requestBudgetError);
  if (requestBudgetStatus === "unavailable") return reply(503, "asset_request_budget_unavailable");
  if (requestBudgetStatus === "limited") return reply(429, "asset_request_budget_exceeded", undefined, { "Retry-After": "60" });

  const { data: project, error: projectError } = await admin
    .from("site_projects")
    .select("id,status")
    .eq("id", projectId)
    .maybeSingle();
  if (projectError || !project || project.status !== "published") {
    return reply(404, "site_not_available");
  }

  const { data: publication, error: publicationError } = await admin
    .from("site_publications")
    .select("version_id,is_published")
    .eq("project_id", projectId)
    .maybeSingle();
  if (publicationError || !publication || publication.is_published !== true) {
    return reply(404, "site_not_available");
  }

  const { data: version, error: versionError } = await admin
    .from("site_versions")
    .select("document")
    .eq("id", publication.version_id)
    .eq("project_id", projectId)
    .maybeSingle();
  if (versionError || !version?.document) return reply(404, "site_not_available");

  if (!collectReferencedAssetIds(version.document).has(assetId)) {
    return reply(404, "site_asset_not_available");
  }

  const assetPath = projectId + "/" + assetId;
  // Check server-side object metadata before downloading bytes. The bucket's
  // 5 MiB upload cap is a second guard; this preflight also rejects legacy
  // oversized objects before they consume proxy memory/egress.
  // New Preview uploads live in the private bucket. Fall back to the legacy
  // public bucket only for older assets that predate the Preview-only boundary.
  let assetBucket = PRIVATE_ASSET_BUCKET;
  let { data: assetInfo, error: assetInfoError } = await admin.storage
    .from(PRIVATE_ASSET_BUCKET)
    .info(assetPath);
  if (assetInfoError || assetInfo === null) {
    const legacyAsset = await admin.storage.from(LEGACY_PUBLIC_ASSET_BUCKET).info(assetPath);
    if (legacyAsset.error || legacyAsset.data === null) return reply(404, "site_asset_not_available");
    assetBucket = LEGACY_PUBLIC_ASSET_BUCKET;
    assetInfo = legacyAsset.data;
  }
  const assetSize = assetInfo.size;
  if (
    typeof assetSize !== "number" ||
    !Number.isSafeInteger(assetSize) ||
    assetSize < 1 ||
    assetSize > MAX_ASSET_BYTES
  ) {
    return reply(404, "site_asset_not_available");
  }

  // Reserve the full 5 MiB bucket upload ceiling before download. This remains safe if
  // a privileged writer changes metadata between .info() and .download(). The proxy itself serves only objects up to 3 MiB.
  const { data: bytesReserved, error: byteBudgetError } = await admin.rpc(
    "reserve_site_public_asset_bytes",
    {
      p_project_id: projectId,
      p_bytes: MAX_ASSET_RESERVATION_BYTES,
      p_project_byte_limit: PROJECT_BYTE_LIMIT_PER_MINUTE,
      p_global_byte_limit: GLOBAL_BYTE_LIMIT_PER_MINUTE,
    },
  );
  const byteBudgetStatus = budgetReservationStatus(bytesReserved, byteBudgetError);
  if (byteBudgetStatus === "unavailable") return reply(503, "asset_byte_budget_unavailable");
  if (byteBudgetStatus === "limited") return reply(429, "asset_byte_budget_exceeded", undefined, { "Retry-After": "60" });

  const { data: object, error: downloadError } = await admin.storage
    .from(assetBucket)
    .download(assetPath);
  if (downloadError) return reply(404, "site_asset_not_available");
  if (object === null) return reply(404, "site_asset_not_available");
  const objectSize = object.size;
  if (objectSize !== assetSize || objectSize > MAX_ASSET_BYTES) {
    return reply(404, "site_asset_not_available");
  }
  const contentType = object.type.toLowerCase().split(";")[0].trim();
  if (!ALLOWED_TYPES.has(contentType)) return reply(415, "unsupported_asset_type");
  const signature = new Uint8Array(await object.slice(0, 32).arrayBuffer());
  if (!matchesAllowedImageSignature(signature, contentType)) return reply(415, "asset_content_type_mismatch");

  // Recheck exact publication and Preview entitlement after retrieving bytes.
  const stillAvailable = await confirmCurrentPublicAssetAccess({
    expectedVersionId: publication.version_id,
    readRelease: async () => {
      const result = await admin.rpc("site_public_asset_delivery_is_enabled");
      return !result.error && result.data === true;
    },
    readPublication: async () => {
      const result = await admin.from("site_publications")
        .select("version_id,is_published").eq("project_id", projectId).maybeSingle();
      return result.error ? null : result.data;
    },
    readEntitlement: async () => {
      const result = await admin.rpc("site_project_has_preview_entitlement", { p_project_id: projectId });
      return !result.error && result.data === true;
    },
  });
  if (!stillAvailable) return reply(404, "site_asset_not_available");

  return new Response(object, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(object.size),
      "Cache-Control": "private, no-store, max-age=0",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
    },
  });
});

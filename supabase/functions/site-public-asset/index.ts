// @ts-nocheck -- the handler is intentionally hard-disabled below until the public asset release gate is approved.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { collectReferencedAssetIds } from "../_shared/site-public-assets.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET_ID = /^ast_[A-Za-z0-9_-]{8,80}$/;
const MAX_ASSET_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

function reply(status: number, body: string, contentType = "text/plain; charset=utf-8") {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store, max-age=0",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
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

  // HARD RELEASE GATE: public delivery stays disabled until request and byte
  // reservations are integrated, runtime-tested, and the hosted Storage cap is
  // verified for every writer. Do not remove this guard as a standalone change.
  return reply(503, "asset_delivery_not_released");

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return reply(503, "asset_delivery_not_configured");

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // This RPC is part of the inert entitlement proposal. Until that SQL is
  // validated and deployed, the endpoint fails closed.
  const { data: entitled, error: entitlementError } = await admin.rpc(
    "site_project_has_public_entitlement",
    { p_project_id: projectId },
  );
  if (entitlementError || entitled !== true) return reply(404, "site_not_available");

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
  // 3 MiB upload cap is a second guard; this preflight also rejects legacy
  // oversized objects before they consume proxy memory/egress.
  const { data: assetInfo, error: assetInfoError } = await admin.storage
    .from("site-studio-assets-private")
    .info(assetPath);
  if (assetInfoError) return reply(404, "site_asset_not_available");
  if (assetInfo === null) return reply(404, "site_asset_not_available");
  const assetSize = assetInfo.size;
  if (
    typeof assetSize !== "number" ||
    !Number.isSafeInteger(assetSize) ||
    assetSize < 1 ||
    assetSize > MAX_ASSET_BYTES
  ) {
    return reply(404, "site_asset_not_available");
  }

  const { data: object, error: downloadError } = await admin.storage
    .from("site-studio-assets-private")
    .download(assetPath);
  if (downloadError) return reply(404, "site_asset_not_available");
  if (object === null) return reply(404, "site_asset_not_available");
  const objectSize = object.size;
  if (objectSize !== assetSize || objectSize > MAX_ASSET_BYTES) {
    return reply(404, "site_asset_not_available");
  }
  const contentType = object.type.toLowerCase().split(";")[0].trim();
  if (!ALLOWED_TYPES.has(contentType)) return reply(415, "unsupported_asset_type");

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

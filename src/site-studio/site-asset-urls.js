import { collectSiteAssetIds } from "./site-asset-identifiers.js";

export function assertPrivateSiteAssetDelivery(options = {}) {
  const environment = options.deploymentEnvironment || "development";
  if (["preview", "production"].includes(environment) && options.privateAssetDelivery !== true) {
    throw new Error("Private website asset delivery is required in hosted Preview and Production.");
  }
}

function publicUrls(client, projectId, assetIds, bucketName = "site-studio-assets") {
  const storage = client.storage.from(bucketName);
  return Object.fromEntries(assetIds.map((assetId) => [
    assetId,
    storage.getPublicUrl(projectId + "/" + assetId).data.publicUrl
  ]));
}

async function signedUrls(client, projectId, assetIds, bucketName, expiresInSeconds) {
  const paths = assetIds.map((assetId) => projectId + "/" + assetId);
  const { data, error } = await client.storage.from(bucketName).createSignedUrls(paths, expiresInSeconds);
  if (error || !Array.isArray(data)) throw error || new Error("Could not prepare private image previews.");
  const result = {};
  for (const item of data) {
    if (typeof item.path !== "string" || typeof item.signedUrl !== "string" || item.error) continue;
    result[item.path.split("/").at(-1)] = item.signedUrl;
  }
  return result;
}

export async function resolveOwnerSiteAssetUrls(client, document, projectId, options = {}) {\n  assertPrivateSiteAssetDelivery(options);
  if (!projectId) return {};
  const assetIds = collectSiteAssetIds(document);
  if (!assetIds.length) return {};
  const bucketName = options.bucketName || (options.privateAssetDelivery === true ? "site-studio-assets-private" : "site-studio-assets");
  if (options.privateAssetDelivery !== true) return publicUrls(client, projectId, assetIds, bucketName);

  const result = await signedUrls(client, projectId, assetIds, bucketName, options.expiresInSeconds || 3600);
  // Older drafts may reference objects that predate the Preview-only private bucket.
  // The legacy bucket is made private at release; issue signed URLs for those objects
  // rather than getPublicUrl(), which would bypass that privacy boundary.
  const legacyIds = assetIds.filter((assetId) => !result[assetId]);
  if (legacyIds.length > 0 && bucketName === "site-studio-assets-private") {
    Object.assign(result, await signedUrls(client, projectId, legacyIds, "site-studio-assets", options.expiresInSeconds || 3600));
  }
  if (Object.keys(result).length !== assetIds.length) {
    throw new Error("One or more private website images could not be prepared.");
  }
  return result;
}

export async function resolvePublicSiteAssetUrls(client, document, projectId, options = {}) {\n  assertPrivateSiteAssetDelivery(options);
  if (!projectId) return {};
  const assetIds = collectSiteAssetIds(document);
  if (!assetIds.length) return {};
  if (options.privateAssetDelivery !== true) return publicUrls(client, projectId, assetIds, options.bucketName || "site-studio-assets");

  const supabaseUrl = typeof options.supabaseUrl === "string" ? options.supabaseUrl.trim() : "";
  if (!/^https:\/\//i.test(supabaseUrl)) throw new Error("Public asset delivery URL is not configured.");
  const endpoint = supabaseUrl.replace(/\/+$/, "") + "/functions/v1/site-public-asset";
  return Object.fromEntries(assetIds.map((assetId) => [
    assetId,
    endpoint + "?projectId=" + encodeURIComponent(projectId) + "&assetId=" + encodeURIComponent(assetId)
  ]));
}

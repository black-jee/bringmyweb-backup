import { ownerR2AssetUrl } from "./r2-read-client.js";
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const MAX = 3 * 1024 * 1024;

// Browser-side transport only. Authentication, project ownership, quota
// reservation and object writes are enforced by the Worker and its server
// adapters. Never retry a PUT automatically: an interrupted request can have
// created an object while the browser did not receive a response.
export async function uploadR2SiteImage({ endpoint, accessToken, projectId, assetId, file, fetcher = fetch, signal }) {
  let url;
  try { url = ownerR2AssetUrl(endpoint, projectId, assetId); }
  catch { throw new Error("Secure image upload is not configured."); }
  if (typeof accessToken !== "string" || accessToken.length > 8192 || !/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(accessToken)) {
    throw new Error("Sign in again before uploading an image.");
  }
  if (!(file instanceof Blob) || file.size < 1 || file.size > MAX || !TYPES.has(file.type)) {
    throw new Error("The optimized image must be an allowed image of at most 3 MiB.");
  }
  if (signal?.aborted) throw new Error("Image preview has changed.");
  let response;
  try { response = await fetcher(url, {
    method: "PUT",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": file.type },
    body: file,
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    signal,
  }); } catch { throw new Error("Image upload status is uncertain. Do not retry automatically; reopen the website and check its images."); }
  let payload = null;
  try { payload = await response.json(); } catch { /* Fail closed below. */ }
  if (response.status === 201 && payload?.code === "stored") return { assetId };
  if (response.status === 201 || response.status === 408 || response.status === 409 || response.status >= 500) {
    throw new Error("Image upload status is uncertain. Do not retry automatically; reopen the website and check its images.");
  }
  throw new Error("Image upload was rejected. Please check the image and try a new upload.");
}

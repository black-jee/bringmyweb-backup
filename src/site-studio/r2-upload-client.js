const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET_ID = /^ast_[A-Za-z0-9_-]{4,64}$/;

// Browser-side transport only. Authentication, project ownership, quota
// reservation and object writes are enforced by the Worker and its server
// adapters. Never retry a PUT automatically: an interrupted request can have
// created an object while the browser did not receive a response.
export async function uploadR2SiteImage({ endpoint, accessToken, projectId, assetId, file, fetcher = fetch, signal }) {
  const base = typeof endpoint === "string" ? endpoint.trim().replace(/\/+$/, "") : "";
  if (!/^https:\/\//i.test(base) || !UUID.test(projectId) || !ASSET_ID.test(assetId)) {
    throw new Error("Secure image upload is not configured.");
  }
  if (typeof accessToken !== "string" || accessToken.length < 20 || !(file instanceof Blob)) {
    throw new Error("Sign in again before uploading an image.");
  }
  let response;
  try { response = await fetcher(base + "/v1/assets/" + encodeURIComponent(projectId) + "/" + encodeURIComponent(assetId), {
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
  if (response.status === 409 || response.status >= 500) {
    throw new Error("Image upload status is uncertain. Do not retry automatically; reopen the website and check its images.");
  }
  throw new Error("Image upload was rejected. Please check the image and try a new upload.");
}

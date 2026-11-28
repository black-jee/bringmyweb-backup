export function getPublicSiteSlug(pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/site/")) return "";
  const encodedSlug = pathname.split("/").filter(Boolean)[1] || "";
  try {
    return decodeURIComponent(encodedSlug);
  } catch {
    // A malformed encoded path must render the unavailable-site state, not
    // throw during the app's initial render.
    return "";
  }
}

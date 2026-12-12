export const AUTH_RETURN_TO_KEY = "company001:site-studio-auth-return-to";

export const SITE_STUDIO_AUTH_PATHS = Object.freeze({
  signin: "/login",
  signup: "/signup",
  forgot: "/forgot-password",
  reset: "/reset-password",
  workspace: "/studio",
});

export function getSiteStudioAuthMode(pathname = "/studio") {
  if (pathname === SITE_STUDIO_AUTH_PATHS.signup) return "signup";
  if (pathname === SITE_STUDIO_AUTH_PATHS.forgot) return "forgot";
  if (pathname === SITE_STUDIO_AUTH_PATHS.reset) return "reset";
  return "signin";
}

export function getSafeSiteStudioReturnTo(candidate, origin = "https://company-001.vercel.app") {
  const fallback = SITE_STUDIO_AUTH_PATHS.workspace;
  if (typeof candidate !== "string" || !candidate.startsWith("/") || candidate.startsWith("//") || candidate.startsWith("/\\")) {
    return fallback;
  }

  try {
    const target = new URL(candidate, origin);
    const allowedPath = target.pathname === "/studio" || target.pathname.startsWith("/studio/");
    if (target.origin !== origin || !allowedPath || target.username || target.password) return fallback;
    if (hasAuthCallbackParameters(target)) return fallback;
    return target.pathname + target.search + target.hash;
  } catch {
    return fallback;
  }
}

export function getSiteStudioReturnToFromSearch(search, origin) {
  const params = new URLSearchParams(search || "");
  return getSafeSiteStudioReturnTo(params.get("next"), origin);
}

export function getOAuthCallbackError(search, hash = "") {
  const query = new URLSearchParams(search || "");
  const fragment = new URLSearchParams(String(hash || "").replace(/^#/, ""));
  const params = query.has("error") || query.has("error_code") ? query : fragment;
  const code = params.get("error") || params.get("error_code");
  if (!code) return "";
  const description = (params.get("error_description") || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 220);
  return description || "Google sign-in could not be completed. Please try again.";
}

export function isPasswordRecoveryCallback(locationLike) {
  const search = new URLSearchParams(locationLike?.search || "");
  const hash = new URLSearchParams(String(locationLike?.hash || "").replace(/^#/, ""));
  return search.get("type") === "recovery" || hash.get("type") === "recovery";
}

// Apply the same credential exclusion to direct, explicit-next and stored return paths.
function hasAuthCallbackParameters(locationLike) {
  const params = new URLSearchParams(locationLike?.search || "");
  const fragment = new URLSearchParams(String(locationLike?.hash || "").replace(/^#/, ""));
  const callbackKeys = ["code", "access_token", "refresh_token", "provider_token", "provider_refresh_token", "token_type", "expires_in", "expires_at", "token_hash", "error", "error_code", "error_description"];
  return callbackKeys.some(key => params.has(key) || fragment.has(key)) || isPasswordRecoveryCallback(locationLike);
}

// Preserve protected Studio deep links when the auth form is rendered in place.
// Callback credentials and provider error parameters are not return destinations.
export function getSiteStudioAuthReturnTo(locationLike) {
  const { pathname = "", search = "", hash = "", origin } = locationLike || {};
  const params = new URLSearchParams(search);
  if (hasAuthCallbackParameters(locationLike)) return SITE_STUDIO_AUTH_PATHS.workspace;
  if (params.has("next")) return getSafeSiteStudioReturnTo(params.get("next"), origin);
  return getSafeSiteStudioReturnTo(pathname + search + hash, origin);
}

// Auth-js 2.71.1 implicit callbacks require these four parameters; query values
// take precedence over fragment values. A bare type=recovery is not a callback.
// This credential is used only for an in-memory comparison to the restored
// SDK session, never as a new session, persisted value or authorization claim.
export function getRecoveryCallbackAccessToken(locationLike) {
  const params = new URLSearchParams(String(locationLike?.hash || "").replace(/^#/, ""));
  new URLSearchParams(locationLike?.search || "").forEach((value, key) => params.set(key, value));
  if (params.get("type") !== "recovery" ||
      ["error", "error_code", "error_description"].some(key => params.has(key))) return "";
  if (!["access_token", "refresh_token", "expires_in", "token_type"].every(key => params.get(key))) return "";
  return params.get("access_token");
}

// Preview is pinned to Testing001. Production must provide a distinct project URL.
const TESTING001_PROJECT_REF = "vctyqqzedytovfsayqae";

function isCanonicalSupabaseProjectUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:"
      && /^[a-z0-9]+\\.supabase\\.co$/.test(parsed.hostname)
      && parsed.port === ""
      && parsed.username === ""
      && parsed.password === ""
      && parsed.pathname === "/"
      && parsed.search === ""
      && parsed.hash === "";
  } catch {
    return false;
  }
}

function matchesSupabaseProjectUrl(supabaseUrl, expectedUrl) {
  return isCanonicalSupabaseProjectUrl(supabaseUrl)
    && isCanonicalSupabaseProjectUrl(expectedUrl)
    && new URL(supabaseUrl).origin === new URL(expectedUrl).origin;
}

/**
 * Fail-closed deployment/database pairing for Site Studio.
 * Preview uses Testing001. Production workspace access is a separate,
 * explicit opt-in from the public publishing/readiness release gate.
 */
export function getSiteStudioDeploymentAccess({
  deploymentEnvironment = "development",
  supabaseUrl = "",
  productionSupabaseUrl = "",
  productionSchemaReady = false,
  productionWorkspaceAccessEnabled = false
} = {}) {
  const testing001Url = `https://${TESTING001_PROJECT_REF}.supabase.co`;
  const isTesting001 = matchesSupabaseProjectUrl(supabaseUrl, testing001Url);

  if (deploymentEnvironment === "development" && isTesting001) {
    return { allowed: true, status: "development", publishingAllowed: true };
  }
  if (deploymentEnvironment === "preview" && isTesting001) {
    return { allowed: true, status: "preview", publishingAllowed: true };
  }
  if (deploymentEnvironment === "production") {
    if (!isCanonicalSupabaseProjectUrl(productionSupabaseUrl)
      || new URL(productionSupabaseUrl).hostname === `${TESTING001_PROJECT_REF}.supabase.co`
      || !matchesSupabaseProjectUrl(supabaseUrl, productionSupabaseUrl)) {
      return { allowed: false, status: "production-target-mismatch", publishingAllowed: false };
    }
    if (!productionSchemaReady) {
      if (productionWorkspaceAccessEnabled) {
        return { allowed: true, status: "production-workspace-limited", publishingAllowed: false };
      }
      return { allowed: false, status: "production-schema-pending", publishingAllowed: false };
    }
    return { allowed: true, status: "production", publishingAllowed: true };
  }
  if (deploymentEnvironment === "preview") {
    return { allowed: false, status: "preview-target-mismatch", publishingAllowed: false };
  }
  return { allowed: false, status: "unsupported-environment", publishingAllowed: false };
}

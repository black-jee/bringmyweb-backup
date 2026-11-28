// TESTING 001 is the single approved Supabase project for both Production and Preview.
// The former Production project is retained as a backup only and is never a deploy target.
const TESTING001_PROJECT_REF = "vctyqqzedytovfsayqae";

function matchesSupabaseProjectUrl(supabaseUrl, projectRef) {
  if (typeof supabaseUrl !== "string" || !supabaseUrl.trim()) return false;

  try {
    const parsed = new URL(supabaseUrl);
    return parsed.protocol === "https:"
      && parsed.hostname === `${projectRef}.supabase.co`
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

/**
 * Fail-closed deployment/database pairing for Site Studio.
 * Production and Preview share TESTING 001. Local development remains fail-closed.
 */
export function getSiteStudioDeploymentAccess({
  deploymentEnvironment = "development",
  supabaseUrl = "",
  productionSchemaReady = false
} = {}) {
  const isTesting001 = matchesSupabaseProjectUrl(supabaseUrl, TESTING001_PROJECT_REF);

  if (deploymentEnvironment === "development" && isTesting001) {
    return { allowed: true, status: "development" };
  }
  if (deploymentEnvironment === "preview" && isTesting001) {
    return { allowed: true, status: "preview" };
  }
  if (deploymentEnvironment === "production" && isTesting001 && productionSchemaReady) {
    return { allowed: true, status: "production" };
  }
  if (deploymentEnvironment === "production" && isTesting001) {
    return { allowed: false, status: "production-schema-pending" };
  }
  if (deploymentEnvironment === "production") {
    return { allowed: false, status: "production-target-mismatch" };
  }
  if (deploymentEnvironment === "preview") {
    return { allowed: false, status: "preview-target-mismatch" };
  }
  return { allowed: false, status: "unsupported-environment" };
}

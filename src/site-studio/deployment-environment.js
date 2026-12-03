// Site Studio data is isolated by deployment environment.
// Preview/local development use Testing001; Production uses the separate Production project.
const TESTING_PROJECT_REF = "vctyqqzedytovfsayqae";
const PRODUCTION_PROJECT_REF = "gttcbcmwibafbvkebhhh";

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
 * Production customer draft workspaces can be released independently from
 * public publishing. The latter remains behind productionSchemaReady.
 */
export function getSiteStudioDeploymentAccess({
  deploymentEnvironment = "development",
  supabaseUrl = "",
  productionSchemaReady = false,
  productionWorkspaceReady = false
} = {}) {
  const isTestingProject = matchesSupabaseProjectUrl(supabaseUrl, TESTING_PROJECT_REF);
  const isProductionProject = matchesSupabaseProjectUrl(supabaseUrl, PRODUCTION_PROJECT_REF);

  if (deploymentEnvironment === "development" && isTestingProject) {
    return { allowed: true, customerWorkspaceAllowed: true, status: "development" };
  }
  if (deploymentEnvironment === "preview" && isTestingProject) {
    return { allowed: true, customerWorkspaceAllowed: true, status: "preview" };
  }
  if (deploymentEnvironment === "production" && isProductionProject) {
    if (productionSchemaReady) {
      return { allowed: true, customerWorkspaceAllowed: true, status: "production" };
    }
    if (productionWorkspaceReady) {
      return { allowed: false, customerWorkspaceAllowed: true, status: "production-workspace-only" };
    }
    return { allowed: false, customerWorkspaceAllowed: false, status: "production-schema-pending" };
  }
  if (deploymentEnvironment === "production") {
    return { allowed: false, customerWorkspaceAllowed: false, status: "production-target-mismatch" };
  }
  if (deploymentEnvironment === "preview") {
    return { allowed: false, customerWorkspaceAllowed: false, status: "preview-target-mismatch" };
  }
  return { allowed: false, customerWorkspaceAllowed: false, status: "unsupported-environment" };
}

const SUPPORTED_HOSTED_ENVIRONMENTS = new Set(["preview", "production"]);

export function resolveDeploymentEnvironment({
  isVercel = false,
  isRender = false,
  vercelEnvironment = "",
  renderEnvironment = ""
} = {}) {
  if (isVercel && isRender) {
    throw new Error("Build platform is ambiguous: both Vercel and Render are detected.");
  }

  if (isVercel) {
    const environment = String(vercelEnvironment).trim().toLowerCase();
    if (environment === "development") return environment;
    if (!SUPPORTED_HOSTED_ENVIRONMENTS.has(environment)) {
      throw new Error("Vercel build requires VERCEL_ENV to be preview or production.");
    }
    return environment;
  }

  if (isRender) {
    const environment = String(renderEnvironment).trim().toLowerCase();
    if (!SUPPORTED_HOSTED_ENVIRONMENTS.has(environment)) {
      throw new Error("Render build requires VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT=preview or production.");
    }
    return environment;
  }

  return "development";
}

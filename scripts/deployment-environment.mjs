const SUPPORTED_HOSTED_ENVIRONMENTS = new Set(["preview", "production"]);

export function resolveDeploymentEnvironment({
  isVercel = false,
  isRender = false,
  isCloudflare = false,
  vercelEnvironment = "",
  renderEnvironment = "",
  cloudflareEnvironment = ""
} = {}) {
  if ([isVercel, isRender, isCloudflare].filter(Boolean).length > 1) {
    throw new Error("Build platform is ambiguous: multiple hosted providers are detected.");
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

  if (isCloudflare) {
    const environment = String(cloudflareEnvironment).trim().toLowerCase();
    if (!SUPPORTED_HOSTED_ENVIRONMENTS.has(environment)) {
      throw new Error("Cloudflare build requires VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT=preview or production.");
    }
    return environment;
  }
  return "development";
}

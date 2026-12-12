// Manual unified Preview opt-in only. Never infer eligibility from customer input.
export function isolatedSupportProviderFlag(env = {}) {
  return env.VERCEL === "1"
    && env.VERCEL_ENV === "preview"
    && env.VERCEL_GIT_COMMIT_REF === "work/master-integration-20261212"
    && env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview"
    && env.VITE_SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co"
    && (env.VITE_SITE_SUPPORT_PROVIDER_ENABLED === undefined || env.VITE_SITE_SUPPORT_PROVIDER_ENABLED === "true")
    ? "true" : "false";
}

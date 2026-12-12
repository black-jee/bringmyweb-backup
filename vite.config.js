import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { isolatedSupportProviderFlag } from "./scripts/isolated-support-provider.mjs";
import { resolveDeploymentEnvironment } from "./scripts/deployment-environment.mjs";

const deploymentEnvironment = resolveDeploymentEnvironment({
  isVercel: process.env.VERCEL === "1",
  isRender: process.env.RENDER === "true",
  isCloudflare: process.env.WORKERS_CI === "1" || Boolean(process.env.CLOUDFLARE_WORKERS),
  vercelEnvironment: process.env.VERCEL_ENV,
  renderEnvironment: process.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT,
  cloudflareEnvironment: process.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT
});

// Only hosted Vercel builds receive the branch-scoped flag; local synthetic tests keep their explicit flags.
if (process.env.VERCEL === "1") {
  process.env.VITE_SITE_SUPPORT_PROVIDER_ENABLED = isolatedSupportProviderFlag(process.env);
}

export default defineConfig({
  plugins: [react()],
  base: (process.env.WORKERS_CI === "1" || process.env.CLOUDFLARE_WORKERS) ? "/" : process.env.GITHUB_ACTIONS ? "/Company-001/" : "/",
  define: {
    // Expose only the resolved, non-secret deployment label to the browser bundle.
    __VERCEL_ENV__: JSON.stringify(deploymentEnvironment)
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        sereneStudioPreview: fileURLToPath(new URL("./serene-studio-preview.html", import.meta.url))
      }
    }
  }
});

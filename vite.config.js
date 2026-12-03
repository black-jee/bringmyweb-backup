import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: process.env.CLOUDFLARE_WORKERS ? "/" : process.env.GITHUB_ACTIONS ? "/Company-001/" : "/",
  define: {
    // Vercel provides VERCEL_ENV; Render deployments must set the explicit
    // VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT to "preview" or "production".
    // Expose only this non-secret deployment label to the browser bundle.
    __VERCEL_ENV__: JSON.stringify(process.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT || process.env.VERCEL_ENV || "development")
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

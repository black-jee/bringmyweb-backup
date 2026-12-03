import { getSiteStudioDeploymentAccess } from "../src/site-studio/deployment-environment.js";

const isRenderBuild = process.env.RENDER === "true" || Boolean(process.env.RENDER_SERVICE_ID);
if (!isRenderBuild) {
  console.log("[deployment-env] Skipped outside Render.");
  process.exit(0);
}

const environment = process.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT?.trim();
if (!["preview", "production"].includes(environment)) {
  console.error("[deployment-env] Refusing Render build: set VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT to preview or production.");
  process.exit(1);
}

const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim();
const access = getSiteStudioDeploymentAccess({
  deploymentEnvironment: environment,
  supabaseUrl,
  productionSchemaReady: environment === "production"
});
const expectedStatus = environment === "production" ? "production" : "preview";
if (access.status !== expectedStatus) {
  console.error("[deployment-env] Refusing Render build: " + environment + " must use its dedicated permitted Supabase project.");
  process.exit(1);
}

console.log("[deployment-env] Render deployment environment and Supabase project pairing are valid.");

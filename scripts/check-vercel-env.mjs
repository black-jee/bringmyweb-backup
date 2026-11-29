import { resolveDeploymentEnvironment } from "./deployment-environment.mjs";

const isVercelBuild = process.env.VERCEL === "1";
const isRenderBuild = process.env.RENDER === "true";
const isSupportedBuild = isVercelBuild || isRenderBuild;
const platform = isVercelBuild ? "Vercel" : "Render";

if (!isSupportedBuild) {
  console.log("[deployment-env] Skipped outside Vercel and Render.");
  process.exit(0);
}

let deploymentEnvironment;
try {
  deploymentEnvironment = resolveDeploymentEnvironment({
    isVercel: isVercelBuild,
    isRender: isRenderBuild,
    vercelEnvironment: process.env.VERCEL_ENV,
    renderEnvironment: process.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT
  });
} catch (error) {
  console.error("[deployment-env] Refusing to build: " + error.message);
  process.exit(1);
}

const required = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"];
const missing = required.filter((name) => !process.env[name]?.trim());

if (missing.length) {
  console.error("[deployment-env] Refusing to build: missing required " + platform + " environment variable(s): " + missing.join(", "));
  console.error("[deployment-env] Configure these in the " + platform + " Environment settings. Preview must use the Testing001 project; do not copy Production values into Preview.");
  process.exit(1);
}

let supabaseUrl;
try {
  supabaseUrl = new URL(process.env.VITE_SUPABASE_URL);
} catch {
  console.error("[deployment-env] VITE_SUPABASE_URL must be a valid absolute URL.");
  process.exit(1);
}

if (supabaseUrl.protocol !== "https:" || !supabaseUrl.hostname.endsWith(".supabase.co")) {
  console.error("[deployment-env] VITE_SUPABASE_URL must use an HTTPS Supabase project URL.");
  process.exit(1);
}

const testing001Host = "vctyqqzedytovfsayqae.supabase.co";
if (deploymentEnvironment !== "development" && supabaseUrl.hostname !== testing001Host) {
  console.error("[deployment-env] " + deploymentEnvironment + " builds must target the approved Testing001 Supabase project.");
  process.exit(1);
}

const booleanFlags = [
  "VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY",
  "VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED",
  "VITE_SITE_TRIAL_ACTIVATION_ENABLED",
  "VITE_SITE_TEST_PAYMENT_LANE_ENABLED",
  "VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED",
  "VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY"
];
const invalidFlags = booleanFlags.filter((name) => !["true", "false"].includes((process.env[name] || "").trim().toLowerCase()));

if (invalidFlags.length) {
  console.error("[deployment-env] Refusing to build: set each release flag explicitly to true or false: " + invalidFlags.join(", "));
  process.exit(1);
}

console.log("[deployment-env] " + platform + " " + deploymentEnvironment + " configuration is present; release flags are explicit.");

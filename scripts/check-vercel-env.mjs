import { assertR2BuildConfig } from "../src/site-studio/r2-thumbnail.mjs";
import { resolveDeploymentEnvironment } from "./deployment-environment.mjs";

const isVercelBuild = process.env.VERCEL === "1";
const isRenderBuild = process.env.RENDER === "true";
const isCloudflareBuild = process.env.WORKERS_CI === "1" || Boolean(process.env.CLOUDFLARE_WORKERS);
const isSupportedBuild = isVercelBuild || isRenderBuild || isCloudflareBuild;
const platform = isVercelBuild ? "Vercel" : isRenderBuild ? "Render" : "Cloudflare";

if (!isSupportedBuild) {
  console.log("[deployment-env] Skipped outside Vercel and Render or Cloudflare.");
  process.exit(0);
}

let deploymentEnvironment;
try {
  deploymentEnvironment = resolveDeploymentEnvironment({
    isVercel: isVercelBuild,
    isRender: isRenderBuild,
    isCloudflare: isCloudflareBuild,
    vercelEnvironment: process.env.VERCEL_ENV,
    renderEnvironment: process.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT,
    cloudflareEnvironment: process.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT
  });
} catch (error) {
  console.error("[deployment-env] Refusing to build: " + error.message);
  process.exit(1);
}

if (["preview", "production"].includes(deploymentEnvironment)
  && process.env.VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY?.trim().toLowerCase() !== "true") {
  console.error("[deployment-env] Refusing hosted " + deploymentEnvironment + " build: VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY must be true.");
  process.exit(1);
}

const required = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"];
const missing = required.filter((name) => !process.env[name]?.trim());

if (missing.length) {
  console.error("[deployment-env] Refusing to build: missing required " + platform + " environment variable(s): " + missing.join(", "));
  process.exit(1);
}

function parseSupabaseUrl(value, variableName) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(variableName + " must be a valid absolute URL.");
  }
  if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".supabase.co")
    || parsed.port || parsed.username || parsed.password || parsed.pathname !== "/"
    || parsed.search || parsed.hash) {
    throw new Error(variableName + " must be a canonical HTTPS Supabase project URL.");
  }
  return parsed;
}

let supabaseUrl;
try {
  supabaseUrl = parseSupabaseUrl(process.env.VITE_SUPABASE_URL, "VITE_SUPABASE_URL");
} catch (error) {
  console.error("[deployment-env] Refusing to build: " + error.message);
  process.exit(1);
}

const testing001Host = "vctyqqzedytovfsayqae.supabase.co";
if (deploymentEnvironment === "preview" && supabaseUrl.hostname !== testing001Host) {
  console.error("[deployment-env] Preview builds must target the approved Testing001 Supabase project.");
  process.exit(1);
}

if (deploymentEnvironment === "production" && ["VITE_SITE_OWNER_PREVIEW_ENABLED","VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW","VITE_SITE_AFFILIATE_ENABLED","VITE_SITE_AFFILIATE_OPERATOR_ENABLED","VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED","VITE_SITE_AFFILIATE_DEMO_ENABLED","VITE_SITE_AFFILIATE_TEST_ENABLED"].some(name => process.env[name]?.trim().toLowerCase() === "true")) {
  console.error("[deployment-env] Refusing Production build: unreleased owner or affiliate flags are enabled.");
  process.exit(1);
}

if (process.env.VITE_SITE_AFFILIATE_TEST_ENABLED === "true" && (deploymentEnvironment !== "preview" || process.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW !== "true" || process.env.VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED === "true" || process.env.VITE_SITE_AFFILIATE_DEMO_ENABLED === "true")) {
  console.error("[deployment-env] Test affiliate ledger requires isolated Testing001 Preview.");
  process.exit(1);
}

if (process.env.VITE_SITE_AFFILIATE_DEMO_ENABLED === "true" && (deploymentEnvironment !== "preview" || process.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW !== "true" || process.env.VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED === "true")) {
  console.error("[deployment-env] Demo requires enrollment-only Testing001 Preview.");
  process.exit(1);
}

if (deploymentEnvironment === "production"
  && process.env.VITE_SITE_TEST_PAYMENT_LANE_ENABLED?.trim().toLowerCase() !== "false") {
  console.error("[deployment-env] Refusing Production build: VITE_SITE_TEST_PAYMENT_LANE_ENABLED must be false; Test Mode payment flows are QA-only.");
  process.exit(1);
}

if (deploymentEnvironment === "production") {
  const productionUrlValue = process.env.VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL?.trim();
  if (!productionUrlValue) {
    console.error("[deployment-env] Refusing Production build: VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL is required.");
    process.exit(1);
  }
  let productionUrl;
  try {
    productionUrl = parseSupabaseUrl(productionUrlValue, "VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL");
  } catch (error) {
    console.error("[deployment-env] Refusing Production build: " + error.message);
    process.exit(1);
  }
  if (productionUrl.hostname === testing001Host) {
    console.error("[deployment-env] Production must use a separate Supabase project; Testing001 is Preview-only.");
    process.exit(1);
  }
  if (productionUrl.hostname !== "gttcbcmwibafbvkebhhh.supabase.co") {
    console.error("[deployment-env] " + platform + " Production must target the approved BringMyWeb Production project.");
    process.exit(1);
  }
  if (supabaseUrl.origin !== productionUrl.origin) {
    console.error("[deployment-env] Production VITE_SUPABASE_URL must exactly match VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL.");
    process.exit(1);
  }
}

try {
  assertR2BuildConfig({
    environment: deploymentEnvironment,
    supabaseUrl: process.env.VITE_SUPABASE_URL,
    privateDelivery: process.env.VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY === "true",
    readFlag: process.env.VITE_SITE_R2_READ_ENABLED,
    uploadFlag: process.env.VITE_SITE_R2_UPLOAD_ENABLED,
    endpoint: process.env.VITE_SITE_R2_ENDPOINT,
    productionReady: process.env.VITE_SITE_R2_PRODUCTION_READY === "true",
    productionSchemaReady: process.env.VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true",
    publicEnforcement: process.env.VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED === "true"
  });
} catch (error) {
  console.error("[deployment-env] Refusing to build: " + error.message);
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

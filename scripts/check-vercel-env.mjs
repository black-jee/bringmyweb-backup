const isVercelBuild = process.env.VERCEL === "1";
const isRenderBuild = process.env.RENDER === "true";
const isSupportedBuild = isVercelBuild || isRenderBuild;
const platform = isVercelBuild ? "Vercel" : "Render";

if (!isSupportedBuild) {
  console.log("[deployment-env] Skipped outside Vercel and Render.");
  process.exit(0);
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

console.log("[deployment-env] Required Supabase build configuration is present for " + platform + ".");

import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(process.cwd(), "render.yaml"), "utf8");
const requiredRoutes = [
  "/templates",
  "/templates/",
  "/studio",
  "/studio/",
  "/studio/*",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/site/*",
  "/bhavishya",
  "/bhavishya/"
];
const routeBlocks = source.split(/\n(?=      - type: rewrite)/);

function hasRewrite(path) {
  return routeBlocks.some((block) => {
    const lines = block.split(/\r?\n/).map((line) => line.trim());
    return lines.includes("source: " + path) && lines.includes("destination: /index.html");
  });
}

const missing = requiredRoutes.filter((path) => !hasRewrite(path));
const catchAll = /^\s*source:\s*\/\*\s*$/m.test(source);

if (missing.length || catchAll) {
  console.error("FAIL Render SPA routing configuration.");
  for (const path of missing) console.error("  Missing rewrite: " + path + " -> /index.html");
  if (catchAll) console.error("  Broad /* rewrite would also intercept static assets.");
  process.exitCode = 1;
} else {
  console.log(`PASS Render rewrites cover all ${requiredRoutes.length} app entry routes without intercepting static assets.`);
}

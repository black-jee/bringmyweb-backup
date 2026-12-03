import { readFileSync } from "node:fs";
import { join } from "node:path";

const config = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8"));
const rewrites = Array.isArray(config.rewrites) ? config.rewrites : [];
const headers = Array.isArray(config.headers) ? config.headers : [];
const expected = [
  ["/templates", "/index.html"],
  ["/templates/", "/index.html"],
  ["/login", "/index.html"],
  ["/signup", "/index.html"],
  ["/forgot-password", "/index.html"],
  ["/reset-password", "/index.html"],
  ["/studio", "/index.html"],
  ["/studio/", "/index.html"],
  ["/studio/:path*", "/index.html"],
  ["/bhavishya", "/index.html"],
  ["/bhavishya/", "/index.html"],
  ["/site/:path*", "/index.html"],
];
const missing = expected.filter(([source, destination]) =>
  !rewrites.some((rewrite) => rewrite?.source === source && rewrite?.destination === destination)
);

const cacheSafeRoutes = ["/", "/index.html", "/templates", "/templates/", "/login", "/signup", "/forgot-password", "/reset-password", "/studio", "/studio/", "/studio/:path*", "/bhavishya", "/bhavishya/", "/site/:path*"];
const missingCacheHeaders = cacheSafeRoutes.filter((source) =>
  !headers.some((entry) => entry?.source === source && entry.headers?.some((header) =>
    header?.key?.toLowerCase() === "cache-control" && /no-store/.test(header.value || "")
  ))
);

if (missing.length || missingCacheHeaders.length) {
  console.error("FAIL Vercel SPA routing is missing required rewrite(s):");
  for (const [source, destination] of missing) console.error(`  ${source} -> ${destination}`);
  if (missingCacheHeaders.length) {
    console.error("FAIL Vercel SPA entry routes are missing no-store cache headers:");
    for (const source of missingCacheHeaders) console.error(`  ${source}`);
  }
  process.exitCode = 1;
} else {
  console.log(`PASS Vercel SPA routing includes all ${expected.length} required rewrites and no-store headers on ${cacheSafeRoutes.length} HTML entry routes.`);
}

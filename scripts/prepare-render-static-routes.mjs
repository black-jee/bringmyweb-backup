import { copyFile, mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";

export async function materializeRenderStaticRoutes(outputDirectory = resolve("dist")) {
  const entry = join(outputDirectory, "index.html");
  const dashboardDirectory = join(outputDirectory, "bhavishya");
  await mkdir(dashboardDirectory, { recursive: true });
  await copyFile(entry, join(dashboardDirectory, "index.html"));
  await copyFile(entry, join(outputDirectory, "404.html"));
  return {
    dashboardEntry: join(dashboardDirectory, "index.html"),
    spaFallback: join(outputDirectory, "404.html")
  };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const destinations = await materializeRenderStaticRoutes();
  console.log("Prepared Render static dashboard entry:", destinations.dashboardEntry);
  console.log("Prepared Render static SPA fallback:", destinations.spaFallback);
}

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("src/site-studio/SiteStudioApp.jsx", "utf8");
const gallery = readFileSync("src/site-studio/SiteStudioPublicTemplateGallery.jsx", "utf8");
const home = readFileSync("src/site-studio/SiteStudioPublicHome.jsx", "utf8");
const render = readFileSync("render.yaml", "utf8");
const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));

test("public homepage and template gallery render before authentication and Production workspace gates", () => {
  const homeRoute = app.indexOf('if (isPublicHomeRoute) return');
  const galleryRoute = app.indexOf('if (isPublicTemplateRoute) return');
  const pendingGate = app.indexOf('if ((isPublicRoute && !canOpenSiteStudio)');
  assert.ok(homeRoute >= 0 && galleryRoute >= 0 && pendingGate > homeRoute && pendingGate > galleryRoute);
  assert.match(app, /pathname === "\/templates" \|\| pathname === "\/templates\//);
  assert.match(app, /const isPublicHomeRoute = pathname === "\/"/);
});

test("public gallery supports search, category and tier filters, preview palettes and signup continuation", () => {
  assert.match(gallery, /metadata\.status === "active"/);
  assert.match(gallery, /useState\("all"\)/);
  assert.match(gallery, /type="search"/);
  assert.match(gallery, /getTemplatePreviewPalettes/);
  assert.match(gallery, /applyTemplatePreviewPalette/);
  assert.match(gallery, /signupForTemplate\(packageId, selectedPaletteId\)/);
  assert.match(gallery, /releaseStatus="missing"/);
  assert.match(gallery, /Website creation not ready yet/);
  assert.match(gallery, /matching database release is installed/);
  assert.match(gallery, /window\.location\.assign\("\/signup\?next="/);
  assert.match(home, /href="\/templates"/);
});

test("Render serves the public template gallery as a direct SPA route", () => {
  for (const route of ["/templates", "/templates/"]) {
    assert.match(render, new RegExp("source: " + route.replace("/", "\\/") + "\\s+destination: \\/index\\.html"));
  }
});

test("Vercel serves the public template gallery with a no-store HTML entry", () => {
  assert.ok(vercel.rewrites.some((route) => route.source === "/templates" && route.destination === "/index.html"));
  assert.ok(vercel.headers.some((entry) => entry.source === "/templates" && entry.headers?.some((header) =>
    header.key.toLowerCase() === "cache-control" && /no-store/.test(header.value)
  )));
});

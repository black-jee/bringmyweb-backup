import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");
const gallery = await readFile(new URL("../../src/site-studio/SiteStudioPublicTemplateGallery.jsx", import.meta.url), "utf8");
const renderConfig = await readFile(new URL("../../render.yaml", import.meta.url), "utf8");

test("public template gallery route is rendered before the Production readiness gate", () => {
  const publicRoute = app.indexOf("if (isPublicTemplateRoute)");
  const productionGate = app.indexOf("if (!canOpenSiteStudio)");
  assert.ok(publicRoute >= 0 && productionGate > publicRoute);
});

test("public template browsing does not start the authenticated session/profile flow", () => {
  assert.match(app, /if \(!canOpenSiteStudio \|\| isPublicRoute \|\| isPublicTemplateRoute\) return;/);
  assert.match(app, /if \(!canOpenSiteStudio \|\| isPublicRoute \|\| isPublicTemplateRoute \|\| isAuthRoute/);
});

test("using a public template sends visitors to signup and preserves their selected template", () => {
  assert.match(gallery, /\/studio\?page=template-preview&template=/);
  assert.match(gallery, /\/signup\?next=/);
  assert.match(gallery, /No account needed to browse/);
});

test("Render rewrites the public template route to the SPA entry point", () => {
  assert.match(renderConfig, /source: \/templates\n\s+destination: \/index\.html/);
});

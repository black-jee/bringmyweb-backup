import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");
const gallery = await readFile(new URL("../../src/site-studio/SiteStudioPublicTemplateGallery.jsx", import.meta.url), "utf8");
const home = await readFile(new URL("../../src/site-studio/SiteStudioPublicHome.jsx", import.meta.url), "utf8");
const renderConfig = await readFile(new URL("../../render.yaml", import.meta.url), "utf8");
const auth = await readFile(new URL("../../src/site-studio/auth/SiteStudioAuthExperience.jsx", import.meta.url), "utf8");

test("public homepage and template gallery render before the Production readiness gate", () => {
  const homeRoute = app.indexOf("if (isPublicHomeRoute)");
  const galleryRoute = app.indexOf("if (isPublicTemplateRoute)");
  const productionGate = app.indexOf("if (!canOpenSiteStudio)");
  assert.ok(homeRoute >= 0 && productionGate > homeRoute);
  assert.ok(galleryRoute >= 0 && productionGate > galleryRoute);
  assert.match(home, /href="\/templates"/);
  assert.match(home, /href="\/signup"/);
});

test("public homepage and template browsing bypass authenticated workspace initialization", () => {
  assert.match(app, /isPublicRoute \|\| isPublicTemplateRoute \|\| isPublicHomeRoute/);
  assert.match(app, /isPublicTemplateRoute \|\| isPublicHomeRoute \|\| isAuthRoute/);
});

test("using a public template sends visitors to signup and preserves their selected template", () => {
  assert.match(gallery, /\/studio\?page=template-preview&template=/);
  assert.match(gallery, /\/signup\?next=/);
  assert.match(gallery, /No account needed to browse/);
});

test("Render rewrites the public template route to the SPA entry point", () => {
  assert.match(renderConfig, /source: \/templates\n\s+destination: \/index\.html/);
});


test("email confirmation returns users to this deployment and preserves the selected template", () => {
  assert.match(auth, /emailRedirectTo:\s*window\.location\.origin \+ "\/studio\?next=" \+ encodeURIComponent\(returnTo\)/);
});

test("public gallery lists only packages marked active in the local release registry", () => {
  assert.match(gallery, /metadata\.status === "active"/);
  assert.match(gallery, /packageId !== "tpl_imported_website_v1"/);
});

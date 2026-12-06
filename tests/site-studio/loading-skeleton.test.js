import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../src/site-studio/", import.meta.url);

test("Shared loading skeletons are accessible, responsive and reduced-motion aware", async () => {
  const component = await readFile(new URL("StudioLoadingSkeleton.jsx", root), "utf8");
  const css = await readFile(new URL("studio-loading-skeleton.css", root), "utf8");
  const designSystem = await readFile(new URL("site-studio-design-system.css", root), "utf8");
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /aria-label={title}/);
  assert.match(component, /variant !== "public" && <div className="bmw-loading-heading">/);
  assert.match(component, /<h1>\{title\}<\/h1>/);
  assert.match(component, /\{description && <p>\{description\}<\/p>\}/);
  assert.match(component, /variant === "public" && <div className="studio-loading-state__brand" aria-hidden="true"><i\/><\/div>/);
  assert.match(component, /StudioLoadingSkeleton variant={variant} count={count}/);
  assert.match(component, /studio-skeleton-grid/);
  assert.match(css, /studio-skeleton-grid--rows/);
  assert.match(component, /variant === "dashboard"/);
  assert.match(component, /variant === "public"/);
  assert.match(css, /studio-dashboard-skeleton__metrics/);
  assert.match(css, /studio-public-skeleton__sections/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /animation:none/);
  assert.doesNotMatch(designSystem, /\.studio-loading-state::before|studio-status-spin/);
});

test("Workspace, inbox, editor and first-paint states use shimmer placeholders", async () => {
  const app = await readFile(new URL("SiteStudioApp.jsx", root), "utf8");
  const workspace = await readFile(new URL("SiteStudioWorkspace.jsx", root), "utf8");
  const entry = await readFile(new URL("../main.jsx", root), "utf8");
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const publicApp = await readFile(new URL("SiteStudioPublicApp.jsx", root), "utf8");
  const publicCss = await readFile(new URL("public-loading.css", root), "utf8");
  const showcase = await readFile(new URL("packages/TemplateShowcaseCarousel.jsx", root), "utf8");
  assert.match(app, /StudioLoadingState/);
  assert.match(workspace, /StudioLoadingSkeleton/);
  assert.match(workspace, /Loading your websites/);
  assert.match(workspace, /Loading website enquiries/);
  assert.doesNotMatch(entry, /EntryLoading|public-entry-loading/);
  assert.doesNotMatch(html, /public-entry-loading|public-entry-shimmer/);
  assert.match(workspace, /studio-site-thumbnail-skeleton/);
  assert.match(workspace, /StudioLoadingSkeleton variant="dashboard"/);
  assert.doesNotMatch(workspace, /studio-reference-loading-grid/);
  assert.ok(publicApp.includes("StudioLoadingState") && publicApp.includes('variant="public"'));
  assert.doesNotMatch(publicApp, /PublicLoadingScreen|public-loading__/);
  assert.doesNotMatch(publicCss, /public-loading__/);
  assert.match(showcase, /studio-smart-showcase-placeholder is-skeleton/);
  assert.doesNotMatch(showcase, /Preview loads as you browse|Preparing website preview|Loading \{activeSlide\.label\}/);
});

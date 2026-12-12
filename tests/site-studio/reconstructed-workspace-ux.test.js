import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = (path) => readFile(new URL("../../src/site-studio/" + path, import.meta.url), "utf8");

test("mobile navigation contains keyboard focus and restores scrolling", async () => {
  const shell = await source("refresh/StudioRefreshShell.jsx");
  assert.ok(shell.includes('role={menuOpen?"dialog":undefined}'));
  assert.ok(shell.includes('aria-modal={menuOpen?true:undefined}'));
  assert.ok(shell.includes('event.key!=="Tab"'));
  assert.ok(shell.includes('event.shiftKey'));
  assert.ok(shell.includes('last.focus()'));
  assert.ok(shell.includes('first.focus()'));
  assert.ok(shell.includes('document.body.style.overflow="hidden"'));
  assert.ok(shell.includes('document.body.style.overflow=previousOverflow'));
  assert.ok(shell.includes('mobile.removeEventListener("change",onResize)'));
});

test("private preview and editor selection styles are installed after the legacy theme", async () => {
  const workspace = await source("SiteStudioWorkspace.jsx");
  const css = await source("reconstruction/private-preview.css");
  const themeImport = 'import "./refresh/everyday-flow-theme.css";';
  const previewImport = 'import "./reconstruction/private-preview.css";';
  assert.ok(workspace.includes(themeImport));
  assert.ok(workspace.indexOf(previewImport) > workspace.indexOf(themeImport));
  for (const selector of [
    ".studio-editor-mode-page>.studio-nav",
    ".studio-site-preview-page>.studio-preview-banner",
    ".studio-app.studio-template-preview>.studio-template-preview-toolbar",
    ".studio-app.studio-template-preview>.studio-template-preview-palette"
  ]) assert.ok(css.includes(selector), selector);
  assert.ok(css.includes("min-height:44px"));
  assert.ok(css.includes("prefers-reduced-motion:reduce"));
  assert.ok(css.includes("@media(max-width:700px)"));
  assert.doesNotMatch(css, /\.studio-public-site\s*[{,]/);
});

test("website preview cache is revision scoped and has bounded retained entries", async () => {
  const workspace = await source("SiteStudioWorkspace.jsx");
  assert.ok(workspace.includes('const cacheKey = user.id + ":" + draft.id + ":" + String(draft.updated_at || site.updated_at || "");'));
  assert.ok(workspace.includes("thumbnailPreviewCacheRef.current.set(cacheKey, cached)"));
  assert.ok(workspace.includes("while (cache.size > 24) cache.delete(cache.keys().next().value)"));
  assert.ok(workspace.includes("if (thumbnailPreviewCacheRef.current.get(cacheKey) === pending)"));
  assert.ok(workspace.includes("if (!currentCacheKeys.has(cacheKey)) thumbnailPreviewCacheRef.current.delete(cacheKey)"));
  assert.ok(workspace.includes("resolveSiteAssetUrls(loaded.document, site.id)"));
  assert.ok(workspace.includes("const pending = withSitePreviewDeadline(async () => {"));
  assert.ok(workspace.includes("if(cache.get(cacheKey)===pending)while"));
  assert.ok(workspace.includes("user.id + \":\" + draft.id + \":\" + String(draft.updated_at || \"\")"));
});

test("billing diagnostics remain scoped to the reconstructed customer workspace", async () => {
  const css = await source("reconstruction/customer-pages.css");
  const workspace = await source("SiteStudioWorkspace.jsx");
  assert.ok(css.includes(".bmw-reconstructed-shell .studio-test-payment-details"));
  assert.ok(css.includes("overflow-wrap:anywhere"));
  assert.ok(css.includes("grid-template-columns:minmax(0,1fr)"));
  assert.ok(css.includes(".bmw-reconstructed-shell .bmw-billing-layout button:focus-visible"));
  assert.ok(workspace.includes('className="studio-test-payment-details"'));
  assert.ok(workspace.includes("reconcileTestPaymentTransaction(item.transaction_id)"));
});

test("public loading stays neutral while private workspace loading is branded", async () => {
  const component = await source("StudioLoadingSkeleton.jsx");
  const css = await source("reconstruction/loading.css");
  assert.ok(component.includes('variant !== "public"'));
  assert.ok(component.includes('variant === "public"'));
  assert.ok(component.includes('role="status" aria-live="polite"'));
  assert.ok(css.includes(".studio-loading-state--public{background:#fff}"));
});

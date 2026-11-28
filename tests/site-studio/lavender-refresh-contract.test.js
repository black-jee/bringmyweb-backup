import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const appPath = new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url);
const refreshPath = new URL("../../src/site-studio/site-studio-lavender-refresh.css", import.meta.url);
const legacyWorkspaceCssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);
const legacyEditorCssPath = new URL("../../src/site-studio/advanced-editor/advanced-visual-editor.css", import.meta.url);

test("the additive refresh stylesheet is loaded after the shared token foundation", async () => {
  const app = await readFile(appPath, "utf8");
  assert.match(app, /import "\.\/site-studio-design-system\.css"/);
  assert.match(app, /import "\.\/site-studio-lavender-refresh\.css"/);
  assert.ok(app.indexOf("site-studio-lavender-refresh.css") > app.indexOf("site-studio-design-system.css"));
});

test("refresh uses the approved lavender palette and rethemes the actual My Sites shell", async () => {
  const css = await readFile(refreshPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF"]) {
    assert.ok(css.includes(token), "missing palette token " + token);
  }
  for (const selector of [".studio-reference-sidebar", ".studio-reference-feature-card", ".studio-reference-total-card", ".studio-reference-site-card"]) {
    assert.ok(css.includes(selector), "missing My Sites refresh selector " + selector);
  }
});

test("gallery and account routes receive consistent chrome styling", async () => {
  const css = await readFile(refreshPath, "utf8");
  for (const selector of [".studio-template-gallery-filters", ".studio-template-card", ".studio-profile-form", ".studio-preview-banner", ".studio-enquiry-card"]) {
    assert.ok(css.includes(selector), "missing route styling selector " + selector);
  }
});

test("editor refresh is restricted to application chrome and leaves customer canvas artwork alone", async () => {
  const css = await readFile(refreshPath, "utf8");
  for (const selector of [".ss-editor-panel", ".av-topbar", ".av-inspector", ".ss-schema-editor__fields", ".professional-toolbar", ".professional-panel"]) {
    assert.ok(css.includes(selector), "missing editor chrome selector " + selector);
  }
  assert.match(css, /never the website canvas/i);
  assert.doesNotMatch(css, /\.av-canvas-frame\s*\{/);
  assert.doesNotMatch(css, /\.professional-canvas-frame\s*\{/);
  const legacyWorkspaceCss = await readFile(legacyWorkspaceCssPath, "utf8");
  const legacyEditorCss = await readFile(legacyEditorCssPath, "utf8");
  assert.ok(legacyWorkspaceCss.length > 1000);
  assert.ok(legacyEditorCss.length > 1000);
});

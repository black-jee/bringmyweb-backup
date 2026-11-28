import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);

test("private Website Preview receives a dedicated visual scope without changing renderer or navigation behavior", async () => {
  const source = await readFile(workspacePath, "utf8");
  const start = source.indexOf('if (screen === "site-preview" && activeDraft)');
  assert.notEqual(start, -1, "private Website Preview route should remain present");
  const route = source.slice(start, source.indexOf('if (screen === "inbox"', start));
  assert.match(route, /className="studio-app studio-site-preview-page"/);
  assert.match(route, /setScreen\("sites"\);void loadSites\(\)/);
  assert.match(route, /setScreen\("editor-mode"\)/);
  assert.match(route, /getSiteStudioTemplate\(activeDraft\.packageId\)/);
  assert.match(route, /document=\{activeDraft\.document\} preview assetUrls=\{assetUrls\}/);
});

test("private Website Preview chrome uses the approved palette, accessible focus and mobile touch targets", async () => {
  const css = await readFile(cssPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF", "#A78BFA"]) {
    assert.ok(css.includes(token), "missing Website Preview theme token " + token);
  }
  assert.match(css, /\.studio-site-preview-page[^\n]*\{/);
  assert.match(css, /\.studio-site-preview-page>\.studio-nav \.studio-back\{min-height:44px/);
  assert.match(css, /\.studio-site-preview-page>\.studio-nav \.studio-primary\{min-height:44px/);
  assert.match(css, /@media\(max-width:680px\)[\s\S]*\.studio-site-preview-page>\.studio-nav \.studio-primary\{min-height:46px/);
  assert.match(css, /\.studio-site-preview-page :focus-visible\{outline:3px solid #A78BFA/);
});

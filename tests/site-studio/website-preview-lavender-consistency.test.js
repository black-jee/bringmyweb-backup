import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);

test("private Website Preview announces privacy and preserves the registered preview renderer", async () => {
  const source = await readFile(workspacePath, "utf8");
  const start = source.indexOf('if (screen === "site-preview" && activeDraft)');
  const end = source.indexOf('if (screen === "inbox" && inboxSite)', start);
  assert.notEqual(start, -1, "private Website Preview route should remain present");
  const route = source.slice(start, end);
  assert.match(route, /className="studio-preview-banner" role="status" aria-live="polite"/);
  assert.match(route, /Private preview · Only you can see this version until you publish it\./);
  assert.match(route, /onClick=\{\(\)=>setScreen\("editor-mode"\)\}/);
  assert.match(route, /<TemplateRenderer document=\{activeDraft\.document\} preview assetUrls=\{assetUrls\} \/>/);
  assert.match(route, /This template release is not installed\./);
});

test("private Website Preview chrome uses the My Sites solid-purple action and responsive accessible controls", async () => {
  const css = await readFile(cssPath, "utf8");
  const start = css.indexOf("/* Private Website Preview refresh");
  const end = css.indexOf("/* Editing-mode chooser refresh", start);
  const previewCss = css.slice(start, end);
  assert.match(previewCss, /\.studio-site-preview-page>\.studio-nav \.studio-primary\{min-height:44px;border:1px solid #4C1D95;background:#6D28D9;color:#fff\}/);
  assert.doesNotMatch(previewCss, /studio-site-preview-page[^\n]*linear-gradient/);
  assert.match(previewCss, /\.studio-site-preview-page>\.studio-nav \.studio-primary:hover:not\(:disabled\)\{background:#4C1D95\}/);
  assert.match(previewCss, /@media\(max-width:680px\)/);
  assert.match(previewCss, /\.studio-site-preview-page>\.studio-nav \.studio-primary\{min-height:46px;flex:1 1 100%;order:3\}/);
  assert.match(previewCss, /\.studio-site-preview-page :focus-visible\{outline:3px solid #A78BFA/);
});

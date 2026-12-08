import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);
const presetsPath = new URL("../../src/site-studio/packages/maison-velour/theme-presets.js", import.meta.url);
const lumenPresetsPath = new URL("../../src/site-studio/packages/lumen-folio/theme-presets.js", import.meta.url);
const adapterPath = new URL("../../src/site-studio/packages/template-preview-themes.js", import.meta.url);

test("full template preview offers all package-supported palettes before draft creation", async () => {
  const [workspace, css, maison, lumen, adapter] = await Promise.all([
    readFile(workspacePath, "utf8"),
    readFile(cssPath, "utf8"),
    readFile(presetsPath, "utf8"),
    readFile(lumenPresetsPath, "utf8"),
    readFile(adapterPath, "utf8")
  ]);
  assert.match(workspace, /getTemplatePreviewPalettes\(selectedTemplateId\)/);
  assert.match(workspace, /preset\.swatches\.map/);
  assert.match(workspace, /aria-label="Try colour palettes"/);
  assert.match(workspace, /aria-pressed=\{previewThemePreset === preset\.id\}/);
  assert.match(workspace, /setPreviewThemePreset\(preset\.id\)/);
  assert.match(workspace, /applyTemplatePreviewPalette\(selectedTemplateId, sourceDocument, previewThemePreset\)/);
  assert.match(workspace, /if \(!showTemplateSamples \|\| !supportsSampleContent\(selectedTemplateId\)\) return <TemplateRenderer document=\{previewDocument\} preview \/>/);
  assert.match(workspace, /buildCatalogueSamplePreview\(selectedTemplateId, previewDocument, \{\}, true\)/);
  assert.match(workspace, /<TemplateRenderer document=\{display.document\} assetUrls=\{display.assetUrls\} preview \/>/);
  assert.match(workspace, /const selectedDocument = sourceDocument[\s\S]*?applyTemplatePreviewPalette\(selectedTemplateId, sourceDocument, previewThemePreset\)[\s\S]*?createSite\(selectedTemplateId, selectedDocument\)/);
  assert.equal((maison.match(/^  (rose|lavender|sage|ocean|cocoa): \{/gm) || []).length, 5);
  assert.equal((lumen.match(/^  (indigo|graphite|ocean|forest|violet|ember): \{/gm) || []).length, 6);
  assert.match(adapter, /tpl_maison_velour_v1/);
  assert.match(adapter, /tpl_lumen_folio_v1/);
  assert.match(workspace, /createSite\(selectedTemplateId, selectedDocument\)/);
  assert.match(workspace, /previewViewport === "tablet"/);
  assert.match(css, /\.studio-template-preview-palette-options button\.is-active/);
  assert.match(css, /\.studio-template-preview-palette-options button:focus-visible/);
  assert.match(css, /\.studio-template-preview-palette-options button\{flex:1 1 135px/);
});

test("pre-selection palettes remain local until Use this template creates a draft", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const start = workspace.lastIndexOf('if (screen === "template-preview")');
  const end = workspace.indexOf('if (screen === "profile")', start);
  const previewRoute = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(previewRoute, /getTemplatePreviewPalettes\(selectedTemplateId\)/);
  assert.match(previewRoute, /applyTemplatePreviewPalette\(selectedTemplateId, sourceDocument, previewThemePreset\)/);
  assert.doesNotMatch(previewRoute, /saveDraft|adapter\.saveDraft|from\("site_drafts"\)/);
  assert.match(previewRoute, /createSite\(selectedTemplateId, selectedDocument\)/);
});

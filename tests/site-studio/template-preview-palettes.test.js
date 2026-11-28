import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const helperPath = new URL("../../src/site-studio/packages/template-preview-themes.js", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);

test("full template preview exposes package-owned palettes before draft creation", async () => {
  const [helper, workspace] = await Promise.all([
    readFile(helperPath, "utf8"),
    readFile(workspacePath, "utf8")
  ]);
  assert.match(helper, /tpl_maison_velour_v1/);
  assert.match(helper, /tpl_lumen_folio_v1/);
  assert.match(helper, /getTemplatePreviewPalettes/);
  assert.match(helper, /applyTemplatePreviewPalette/);
  assert.match(workspace, /getTemplatePreviewPalettes\(selectedTemplateId\)/);
  assert.match(workspace, /applyTemplatePreviewPalette\(selectedTemplateId, sourceDocument, previewThemePreset\)/);
  assert.match(workspace, /Try a colour palette/);
  assert.match(workspace, /preset\.swatches\.map/);
  assert.doesNotMatch(workspace, /MAISON_VELOUR_THEME_PRESETS/);
});

test("preview palette selection is copied into a new draft only when supported by its package", async () => {
  const helper = await readFile(helperPath, "utf8");
  assert.match(helper, /if \(!adapter \|\| !adapter\.presets\[presetId\] \|\| !document\) return document/);
  assert.match(helper, /preset: presetId/);
  assert.match(helper, /overrides: \{\}/);
  assert.match(helper, /return \[\]/);
});

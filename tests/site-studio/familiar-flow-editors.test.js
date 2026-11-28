import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const registryPath = new URL("../../src/site-studio/packages/registry.js", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const themePath = new URL("../../src/site-studio/familiar-flow-editors.css", import.meta.url);
const productThemePath = new URL("../../src/site-studio/familiar-flow-system.css", import.meta.url);

test("all schema-backed design templates use the same universal Simple Editing entry", async () => {
  const registry = await readFile(registryPath, "utf8");
  assert.ok(registry.includes('import UniversalSimpleTemplateEditor from "../editor/UniversalSimpleTemplateEditor.jsx"'));
  assert.equal((registry.match(/Editor: UniversalSimpleTemplateEditor/g) || []).length, 6);
  assert.equal((registry.match(/Editor: [A-Za-z]+Editor/g) || []).length, 7,
    "only the distinct imported-HTML document editor may remain package-specific");
  assert.ok(registry.includes("Editor: ImportedWebsiteEditor"));
  for (const name of ["SereneStudioEditor", "SolsticeRoasteryEditor", "BhavishyaResidencesEditor", "MaisonVelourEditor", "LumenFolioEditor", "VibeCardEditor"]) {
    assert.equal(registry.includes(name), false, name + " must not be registered");
  }
});

test("the workspace exposes only the three universal editing modes", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  for (const label of ["Simple Editing", "Professional Editing", "Advanced Editing"]) {
    assert.ok(workspace.includes(label), "missing editing mode: " + label);
  }
  assert.ok(workspace.includes("ProfessionalEditorWorkspace"));
  assert.ok(workspace.includes("AdvancedVisualEditor"));
  assert.ok(workspace.includes("getSiteStudioTemplate(activeDraft.packageId)?.Editor"));
});

test("shared editor chrome covers the three workspaces without styling customer renderer trees", async () => {
  const css = await readFile(themePath, "utf8");
  for (const selector of [
    ".ss-editor-shell,.ss-schema-editor,.ss-imported-editor",
    ".ss-editor-topbar,.ss-schema-editor__topbar",
    ".ss-editor-panel,.ss-schema-editor__fields",
    "[data-advanced-editor].av-editor",
    ".av-topbar",
    ".av-inspector",
    ".professional-workspace",
    ".professional-topbar",
    ".professional-panel"
  ]) assert.ok(css.includes(selector), "missing shared editor selector: " + selector);
  for (const token of ["#4566D8", "#304DB7", "#EDF1FF", "#E3E8F1", "min-height:44px"]) {
    assert.ok(css.includes(token), "missing Familiar Flow editor token: " + token);
  }
  assert.doesNotMatch(css, /\.serene-studio\s*\{/);
  assert.doesNotMatch(css, /\.solstice-roastery\s*\{/);
  assert.doesNotMatch(css, /\.bhavishya-residences\s*\{/);
  assert.doesNotMatch(css, /\.maison-velour\s*\{/);
  assert.doesNotMatch(css, /\.lumen-folio\s*\{/);
  assert.doesNotMatch(css, /\.av-rendered-site\s*\{/);
});

test("editing-mode chooser uses the shared Familiar Flow product theme", async () => {
  const css = await readFile(productThemePath, "utf8");
  for (const selector of [
    ".studio-editor-mode-page .av-mode-choice__card",
    ".studio-editor-mode-page .av-mode-choice__card .studio-primary"
  ]) assert.ok(css.includes(selector), "missing mode chooser selector: " + selector);
  assert.ok(css.includes("#EDF1FF"));
  assert.ok(css.includes("#4566D8"));
});

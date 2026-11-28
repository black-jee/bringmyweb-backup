import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const registry = readFileSync("src/site-studio/packages/registry.js", "utf8");
const adapter = readFileSync("src/site-studio/editor/simple-editor-manifest-adapter.js", "utf8");
const wrapper = readFileSync("src/site-studio/editor/UniversalSimpleTemplateEditor.jsx", "utf8");
const inspector = readFileSync("src/site-studio/editor/SimpleEditorInspector.jsx", "utf8");
const workspace = readFileSync("src/site-studio/SiteStudioWorkspace.jsx", "utf8");
const professional = readFileSync("src/site-studio/professional-editor/ProfessionalEditorWorkspace.jsx", "utf8");
const advanced = readFileSync("src/site-studio/advanced-editor/AdvancedVisualEditor.jsx", "utf8");
const app = readFileSync("src/site-studio/SiteStudioApp.jsx", "utf8");
const editorCss = readFileSync("src/site-studio/editor/schema-driven-editor.css", "utf8");
const sereneManifest = readFileSync("src/site-studio/packages/serene-studio/manifest.js", "utf8");

test("all six schema-backed design templates share one Simple Editing engine", () => {
  assert.ok(registry.includes('import UniversalSimpleTemplateEditor from "../editor/UniversalSimpleTemplateEditor.jsx"'));
  assert.equal((registry.match(/Editor: UniversalSimpleTemplateEditor/g) || []).length, 6);
  assert.ok(registry.includes("Editor: ImportedWebsiteEditor"));
  assert.ok(wrapper.includes("SchemaDrivenTemplateEditor"));
});

test("all three editing modes use shared workspaces and the selected package manifest/renderer", () => {
  assert.match(workspace, /<ProfessionalEditorWorkspace[\s\S]*?manifest=\{templatePackage\.manifest\}[\s\S]*?Renderer=\{templatePackage\.Renderer\}/);
  assert.match(workspace, /<AdvancedVisualEditor[\s\S]*?manifest=\{templatePackage\.manifest\}[\s\S]*?Renderer=\{templatePackage\.Renderer\}/);
  assert.match(workspace, /getSiteStudioTemplate\(activeDraft\.packageId\)\?\.Editor/);
  assert.match(professional, /data-professional-editor/);
  assert.match(advanced, /av-rendered-site/);
});

test("Simple Editing has no template-specific extension or extra-feature path", () => {
  assert.match(adapter, /extensions:\s*\[\]/);
  assert.doesNotMatch(sereneManifest, /ready_made_hero_parts/);
  assert.doesNotMatch(inspector, /simpleEditing\?\.extensions|ss-simple-inspector__extension/);
});

test("the unused template-specific Ready-Made Parts editing system is retired", () => {
  for (const retiredFile of ["ready-made-catalogue.js", "part-contract.js", "maison-velour-catalogue.js"]) {
    assert.equal(existsSync("src/site-studio/parts-library/" + retiredFile), false);
  }
  assert.doesNotMatch(workspace + professional + advanced + wrapper, /parts-library|ReadyMadePart|ready_made_hero_parts/);
});

test("obsolete preview-only lab and template-extension UI are not shipped", () => {
  assert.equal(existsSync("src/site-studio/editor/SimpleEditingLab.jsx"), false);
  assert.doesNotMatch(app, /SimpleEditingLab|simple-editing-lab/);
  assert.doesNotMatch(editorCss, /ss-simple-extension|ss-theme-extension|ss-simple-editor-lab|ss-simple-inspector__extension/);
});

test("shared Simple Editing keeps schema-driven controls and collection editing", () => {
  const fieldControl = readFileSync("src/site-studio/editor/SimpleEditorFieldControl.jsx", "utf8");
  const collectionControl = readFileSync("src/site-studio/editor/SimpleEditorCollectionControl.jsx", "utf8");
  assert.match(fieldControl, /SimpleEditorCollectionControl/);
  assert.match(collectionControl, /Move up|Move down/);
});

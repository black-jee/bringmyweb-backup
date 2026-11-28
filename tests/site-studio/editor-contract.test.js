import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const registry = readFileSync("src/site-studio/packages/registry.js", "utf8");
const wrapper = readFileSync("src/site-studio/editor/UniversalSimpleTemplateEditor.jsx", "utf8");
const sharedEditor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");
const inspector = readFileSync("src/site-studio/editor/SimpleEditorInspector.jsx", "utf8");
const fields = readFileSync("src/site-studio/editor/SimpleEditorFieldControl.jsx", "utf8");

test("template editing is routed through the universal Simple Editing engine", () => {
  assert.equal((registry.match(/Editor: UniversalSimpleTemplateEditor/g) || []).length, 6);
  assert.ok(wrapper.includes("SchemaDrivenTemplateEditor"));
  assert.ok(sharedEditor.includes("createUniversalSimpleEditingManifest"));
  assert.ok(sharedEditor.includes("SimpleEditorInspector"));
});

test("universal inspector derives controls from each package manifest", () => {
  assert.ok(inspector.includes("manifest.sections"));
  assert.ok(inspector.includes("field.path"));
  for (const control of ['control === "textarea"', 'control === "toggle"', 'control === "image-asset"']) {
    assert.ok(fields.includes(control), "missing shared field control: " + control);
  }
});

test("shared Simple Editing retains save, publish, validation and undo history", () => {
  assert.ok(sharedEditor.includes("validateSiteDocument(document, manifest)"));
  assert.ok(sharedEditor.includes("await onSave(document)"));
  assert.ok(sharedEditor.includes("await onPublish(saved)"));
  assert.ok(sharedEditor.includes("onDirtyChange"));
  assert.ok(sharedEditor.includes("undo"));
  assert.ok(sharedEditor.includes("redo"));
});

test("no template-specific editor shell or extension bundle remains", () => {
  assert.doesNotMatch(wrapper, /UniversalReadyMadePartsExtension|UniversalThemePaletteExtension/);
  assert.doesNotMatch(sharedEditor, /extensions/);
  assert.doesNotMatch(inspector, /simpleEditing\?\.extensions/);
  for (const legacy of ["SereneStudioEditor", "SolsticeRoasteryEditor", "MaisonVelourEditor", "LumenFolioEditor", "VibeCardEditor", "BhavishyaResidencesEditor"]) {
    assert.equal(registry.includes(legacy), false);
  }
});

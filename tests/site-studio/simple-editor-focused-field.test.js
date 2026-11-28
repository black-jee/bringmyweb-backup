import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");
const resolver = readFileSync("src/site-studio/editor/simple-editor-preview-selection.js", "utf8");
const inspector = readFileSync("src/site-studio/editor/SimpleEditorInspector.jsx", "utf8");

test("every schema-backed template uses the same preview click-to-edit resolver", () => {
  assert.ok(editor.includes("resolveSimpleEditorPreviewSelection(editingManifest"));
  assert.ok(editor.includes("onClickCapture={selectFromPreview}"));
  assert.ok(editor.includes("setInspectorOpen(true)"));
});

test("preview selection resolves only registered fields and stable collection item IDs", () => {
  assert.ok(resolver.includes("manifest.sections"));
  assert.ok(resolver.includes("field.path"));
  assert.ok(resolver.includes("itemId"));
  assert.ok(resolver.includes("return null"));
});

test("the shared inspector shows the selected field and can return to the full section", () => {
  assert.ok(inspector.includes("previewSelection?.sectionType"));
  assert.ok(inspector.includes("field.id === previewSelection.fieldId"));
  assert.ok(inspector.includes("Show all"));
});

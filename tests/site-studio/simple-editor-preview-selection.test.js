import test from "node:test";
import assert from "node:assert/strict";
import { resolveSimpleEditorPreviewSelection } from "../../src/site-studio/editor/simple-editor-preview-selection.js";
import { SIMPLE_EDITOR_COLLECTION_FIXTURE, SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT } from "../fixtures/simple-editor-collection-manifest.js";

test("preview scalar paths resolve to their owning section and editor field", () => {
  const manifest = {
    ...SIMPLE_EDITOR_COLLECTION_FIXTURE,
    sections: [{
      ...SIMPLE_EDITOR_COLLECTION_FIXTURE.sections[0],
      editor: [
        ...SIMPLE_EDITOR_COLLECTION_FIXTURE.sections[0].editor,
        { id: "title", path: "props.title", control: "text" }
      ]
    }]
  };
  const document = {
    ...SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT,
    sections: [{ ...SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT.sections[0], props: { ...SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT.sections[0].props, title: "Links" } }]
  };
  assert.deepEqual(resolveSimpleEditorPreviewSelection(manifest, document, "sec_links", "props.title"), {
    sectionId: "sec_links",
    sectionType: "links",
    fieldId: "title",
    itemId: null,
    itemFieldId: null
  });
});

test("preview collection paths resolve the exact stable item and item field", () => {
  assert.deepEqual(resolveSimpleEditorPreviewSelection(
    SIMPLE_EDITOR_COLLECTION_FIXTURE,
    SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT,
    "sec_links",
    "props.items.@link_1.title"
  ), {
    sectionId: "sec_links",
    sectionType: "links",
    fieldId: "links",
    itemId: "link_1",
    itemFieldId: "title"
  });
});

test("unknown items, unsupported fields and unsafe paths fail closed", () => {
  assert.equal(resolveSimpleEditorPreviewSelection(SIMPLE_EDITOR_COLLECTION_FIXTURE, SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT, "sec_links", "props.items.@missing.title"), null);
  assert.equal(resolveSimpleEditorPreviewSelection(SIMPLE_EDITOR_COLLECTION_FIXTURE, SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT, "sec_links", "props.items.@link_1.unknown"), null);
  assert.equal(resolveSimpleEditorPreviewSelection(SIMPLE_EDITOR_COLLECTION_FIXTURE, SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT, "sec_links", "props.items.__proto__.title"), null);
  assert.equal(resolveSimpleEditorPreviewSelection(SIMPLE_EDITOR_COLLECTION_FIXTURE, SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT, "sec_unknown", "props.items.@link_1.title"), null);
});

test("schema-driven editor routes preview clicks through the shared resolver and inspector", async () => {
  const { readFileSync } = await import("node:fs");
  const editor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");
  const inspector = readFileSync("src/site-studio/editor/SimpleEditorInspector.jsx", "utf8");
  const collection = readFileSync("src/site-studio/editor/SimpleEditorCollectionControl.jsx", "utf8");
  assert.ok(editor.includes("resolveSimpleEditorPreviewSelection"));
  assert.ok(editor.includes("onClickCapture={selectFromPreview}"));
  assert.ok(editor.includes("previewSelection,"));
  assert.ok(editor.includes("onClearPreviewSelection"));
  assert.ok(editor.includes("SimpleEditorInspector") && editor.includes("inspectorProps"));
  assert.ok(inspector.includes("Selected from preview"));
  assert.ok(inspector.includes("selectedItemFieldId"));
  assert.ok(collection.includes("is-selected-from-preview"));
});

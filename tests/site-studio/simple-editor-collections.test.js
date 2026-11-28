import test from "node:test";
import assert from "node:assert/strict";
import {
  addSimpleEditorCollectionItem,
  moveSimpleEditorCollectionItem,
  removeSimpleEditorCollectionItem,
  updateSimpleEditorCollectionItem,
  validateSimpleEditorCollectionDefinition,
  validateSimpleEditorCollectionItems
} from "../../src/site-studio/editor/simple-editor-collections.js";

const definition = {
  itemLabel: "link",
  idKey: "id",
  maxItems: 3,
  minItems: 1,
  itemDefaults: { title: "New link", url: "https://example.com", enabled: true },
  itemFields: [
    { id: "title", path: "title", control: "text" },
    { id: "url", path: "url", control: "text" },
    { id: "enabled", path: "enabled", control: "toggle" }
  ]
};

test("collection definition requires unique, supported, safe field descriptors", () => {
  assert.equal(validateSimpleEditorCollectionDefinition(definition), null);
  assert.match(validateSimpleEditorCollectionDefinition({ ...definition, itemFields: [{ id: "x" }, { id: "x" }] }), /unique IDs/);
  assert.match(validateSimpleEditorCollectionDefinition({ ...definition, itemFields: [{ id: "x", control: "rich-html" }] }), /not supported yet/);
  assert.match(validateSimpleEditorCollectionDefinition({ ...definition, itemFields: [{ id: "x", path: "__proto__.polluted" }] }), /unsafe field path/);
});

test("add creates a fresh stable item ID and does not mutate existing values", () => {
  const before = [{ id: "old", title: "Existing" }];
  const next = addSimpleEditorCollectionItem(before, definition, () => "new-id");
  assert.deepEqual(before, [{ id: "old", title: "Existing" }]);
  assert.equal(next.length, 2);
  assert.equal(next[1].id, "new-id");
  assert.equal(next[1].title, "New link");
});

test("a required collection can receive its first item and rejects invalid identities", () => {
  const first = addSimpleEditorCollectionItem([], definition, () => "first-id");
  assert.equal(first.length, 1);
  assert.equal(first[0].id, "first-id");
  assert.match(validateSimpleEditorCollectionItems([{ title: "No ID" }], definition), /missing a stable ID/);
  assert.match(validateSimpleEditorCollectionItems([{ id: "same" }, { id: "same" }], definition), /duplicate IDs/);
});

test("collection add respects maximum and rejects malformed saved values", () => {
  assert.throws(() => addSimpleEditorCollectionItem([{ id: "1" }, { id: "2" }, { id: "3" }], definition), /3-item limit/);
  assert.throws(() => addSimpleEditorCollectionItem({}, definition), /not a list/);
});

test("update changes only an explicitly declared item field and preserves the ID", () => {
  const items = [{ id: "one", title: "Before", url: "https://example.com" }];
  const next = updateSimpleEditorCollectionItem(items, definition, "one", "title", "After");
  assert.equal(next[0].title, "After");
  assert.equal(next[0].id, "one");
  assert.equal(items[0].title, "Before");
  assert.throws(() => updateSimpleEditorCollectionItem(items, definition, "one", "id", "changed"), /stable item ID/);
});

test("remove respects minimum count and reorder is immutable and bounded", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.throws(() => removeSimpleEditorCollectionItem([{ id: "a" }], definition, "a"), /Keep at least 1/);
  const moved = moveSimpleEditorCollectionItem(items, definition, "c", -1);
  assert.deepEqual(moved.map((item) => item.id), ["a", "c", "b"]);
  assert.deepEqual(items.map((item) => item.id), ["a", "b", "c"]);
  assert.equal(moveSimpleEditorCollectionItem(items, definition, "a", -1), items);
});

test("shared field control exposes the typed collection adapter without JSON coercion", async () => {
  const { readFileSync } = await import("node:fs");
  const control = readFileSync("src/site-studio/editor/SimpleEditorFieldControl.jsx", "utf8");
  const collection = readFileSync("src/site-studio/editor/SimpleEditorCollectionControl.jsx", "utf8");
  assert.ok(control.includes('control === "collection"'));
  assert.ok(control.includes("<SimpleEditorCollectionControl"));
  assert.ok(collection.includes("addSimpleEditorCollectionItem"));
  assert.ok(collection.includes("moveSimpleEditorCollectionItem"));
  assert.ok(collection.includes("removeSimpleEditorCollectionItem"));
});

test("generic inspector fixture declares a typed collection instead of JSON textarea", async () => {
  const { SIMPLE_EDITOR_COLLECTION_FIXTURE } = await import("../fixtures/simple-editor-collection-manifest.js");
  const section = SIMPLE_EDITOR_COLLECTION_FIXTURE.sections[0];
  const field = section.editor[0];
  assert.equal(field.control, "collection");
  assert.equal(field.path, "props.items");
  assert.equal(validateSimpleEditorCollectionDefinition(field.collection), null);
  assert.equal(field.collection.maxItems, 5);
});

test("collection item image upload is routed through stable item and field IDs", async () => {
  const { readFileSync } = await import("node:fs");
  const control = readFileSync("src/site-studio/editor/SimpleEditorCollectionControl.jsx", "utf8");
  const editor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");
  assert.ok(control.includes('control === "image-asset"'));
  assert.ok(control.includes("onUpload?.(event, itemId, itemField.id)"));
  assert.ok(editor.includes("updateSimpleEditorCollectionItem(collection, field.collection, itemId, itemFieldId, result.assetId)"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");
const collections = readFileSync("src/site-studio/editor/simple-editor-collections.js", "utf8");
const control = readFileSync("src/site-studio/editor/SimpleEditorCollectionControl.jsx", "utf8");

test("universal collection uploads resolve the item by stable ID after the upload completes", () => {
  assert.ok(editor.includes("itemId = null, itemFieldId = null"));
  assert.ok(editor.includes("updateSimpleEditorCollectionItem(collection, field.collection, itemId, itemFieldId, result.assetId)"));
  assert.ok(collections.includes("item?.[idKey] === itemId"));
  assert.ok(!collections.includes("items[index]"));
});

test("shared collection controls use stable item identity for add, update, remove and reorder", () => {
  for (const operation of ["addSimpleEditorCollectionItem", "updateSimpleEditorCollectionItem", "removeSimpleEditorCollectionItem", "moveSimpleEditorCollectionItem"]) {
    assert.ok(collections.includes("export function " + operation));
  }
  assert.ok(control.includes("const itemId = item?.[idKey]"));
  assert.ok(control.includes("data-item-id={itemId}"));
  assert.ok(control.includes("key={itemId || index}"));
  assert.ok(control.includes("onUpload"));
});

test("image upload keeps the previous saved asset until the replacement succeeds", () => {
  const upload = editor.slice(editor.indexOf("const upload = async"));
  assert.ok(upload.indexOf("await onUploadImage(file)") < upload.indexOf("updateSimpleEditorCollectionItem(collection, field.collection, itemId, itemFieldId, result.assetId)"));
  assert.ok(upload.includes("if (!result?.assetId || !result?.publicUrl)"));
});

test("save and publish are disabled while an image upload is active", () => {
  assert.ok(editor.includes("disabled={saving || Boolean(uploading) || issues.length > 0"));
});

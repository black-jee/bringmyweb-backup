import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createSimpleEditorHistory } from "../../src/site-studio/editor/simple-editor-history.js";

const initial = { title: "First", sections: [{ id: "hero", enabled: true }] };

test("Simple Editing history tracks edits and supports undo/redo", () => {
  const history = createSimpleEditorHistory(initial);
  assert.equal(history.getState().isDirty, false);
  assert.equal(history.getState().canUndo, false);
  history.setDocument((current) => ({ ...current, title: "Second" }));
  assert.equal(history.getState().document.title, "Second");
  assert.equal(history.getState().isDirty, true);
  assert.equal(history.getState().canUndo, true);
  assert.equal(history.undo(), true);
  assert.equal(history.getState().document.title, "First");
  assert.equal(history.getState().canRedo, true);
  assert.equal(history.redo(), true);
  assert.equal(history.getState().document.title, "Second");
});

test("Simple Editing history clears redo after a new edit", () => {
  const history = createSimpleEditorHistory(initial);
  history.setDocument((current) => ({ ...current, title: "Second" }));
  history.undo();
  history.setDocument((current) => ({ ...current, title: "Third" }));
  assert.equal(history.getState().canRedo, false);
  assert.equal(history.getState().document.title, "Third");
});

test("Simple Editing history is bounded and does not record no-op updates", () => {
  const history = createSimpleEditorHistory(initial, { limit: 2 });
  assert.equal(history.setDocument((current) => current), false);
  for (const title of ["Second", "Third", "Fourth"]) history.setDocument((current) => ({ ...current, title }));
  assert.equal(history.getState().undoCount, 2);
  history.undo();
  history.undo();
  assert.equal(history.getState().document.title, "Second");
  assert.equal(history.getState().canUndo, false);
});

test("save acknowledgement preserves edits made while the save was in flight", () => {
  const history = createSimpleEditorHistory(initial);
  const submittedSnapshot = { ...initial, title: "Submitted" };
  history.setDocument(submittedSnapshot);
  history.setDocument((current) => ({ ...current, title: "Newer edit" }));
  assert.equal(history.markSaved(submittedSnapshot), false);
  assert.equal(history.getState().document.title, "Newer edit");
  assert.equal(history.getState().isDirty, true);
});

test("save acknowledgement clears dirty state when the submitted snapshot is current", () => {
  const history = createSimpleEditorHistory(initial);
  history.setDocument((current) => ({ ...current, title: "Submitted" }));
  assert.equal(history.markSaved(history.getState().document), true);
  assert.equal(history.getState().isDirty, false);
});

test("reset replaces document and clears history", () => {
  const history = createSimpleEditorHistory(initial);
  history.setDocument((current) => ({ ...current, title: "Changed" }));
  history.reset(initial);
  assert.equal(history.getState().document.title, "First");
  assert.equal(history.getState().isDirty, false);
  assert.equal(history.getState().canUndo, false);
});

test("all six design templates use the same Simple Editing history and toolbar", async () => {
  const [registry, schemaEditor, wrapper, toolbar] = await Promise.all([
    readFile(new URL("../../src/site-studio/packages/registry.js", import.meta.url), "utf8"),
    readFile(new URL("../../src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/site-studio/editor/UniversalSimpleTemplateEditor.jsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/site-studio/editor/SimpleEditorToolbar.jsx", import.meta.url), "utf8")
  ]);
  assert.equal((registry.match(/Editor: UniversalSimpleTemplateEditor/g) || []).length, 6);
  assert.match(wrapper, /SchemaDrivenTemplateEditor/);
  assert.match(schemaEditor, /useSimpleEditorDocument\(initialDocument\)/);
  assert.match(schemaEditor, /onClick=\{undo\}/);
  assert.match(schemaEditor, /onClick=\{redo\}/);
  assert.match(schemaEditor, /markSaved\(document\)/);
  assert.match(schemaEditor, /<SimpleEditorToolbar/);
  assert.match(toolbar, /aria-live="polite"/);
});

test("shared Simple Editing layout keeps the preview first and mobile inspector scroll usable", async () => {
  const css = await readFile(new URL("../../src/site-studio/editor/schema-driven-editor.css", import.meta.url), "utf8");
  assert.match(css, /ss-schema-editor--full-preview/);
  assert.match(css, /grid-template-columns/);
  assert.match(css, /@media\s*\(max-width:\s*900px\)/);
  assert.match(css, /\.ss-schema-editor__preview/);
  assert.match(css, /\.ss-schema-editor__fields/);
});

test("shared schema field controls retain typed collections without template-specific editor shells", async () => {
  const [fieldControl, collectionControl, inspector] = await Promise.all([
    readFile(new URL("../../src/site-studio/editor/SimpleEditorFieldControl.jsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/site-studio/editor/SimpleEditorCollectionControl.jsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/site-studio/editor/SimpleEditorInspector.jsx", import.meta.url), "utf8")
  ]);
  assert.match(fieldControl, /SimpleEditorCollectionControl/);
  assert.match(collectionControl, /Move up|Move down/);
  assert.match(inspector, /SimpleEditorFieldControl/);
  assert.match(inspector, /onMoveSection/);
});

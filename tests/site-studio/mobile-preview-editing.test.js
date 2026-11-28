import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("src/site-studio/editor/schema-driven-editor.css", "utf8");
const editor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");
const solsticeRenderer = readFileSync("src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", "utf8");
const sereneRenderer = readFileSync("src/site-studio/renderer/SereneStudioRenderer.jsx", "utf8");

test("the universal Simple Editor keeps form controls at 16px to prevent mobile focus zoom", () => {
  assert.ok(css.includes("font-size:16px!important"));
});

test("the universal Simple Editor uses one responsive preview and inspector layout", () => {
  assert.ok(css.includes(".ss-schema-editor__preview{order:-1;position:sticky"));
  assert.ok(css.includes("top:68px"));
  assert.ok(css.includes("max-height:calc(100dvh - 220px)"));
  assert.ok(editor.includes("ss-schema-editor--full-preview"));
  assert.ok(editor.includes("ss-schema-editor__floating-panel"));
});

test("template renderers expose stable paths consumed by the universal click-to-edit resolver", () => {
  assert.ok(solsticeRenderer.includes("data-av-path"));
  assert.ok(sereneRenderer.includes("data-av-path"));
  assert.ok(editor.includes("resolveSimpleEditorPreviewSelection(editingManifest"));
  assert.ok(editor.includes("onClickCapture={selectFromPreview}"));
});

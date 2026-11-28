import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const cssPath = new URL("../../src/site-studio/editor/schema-driven-editor.css", import.meta.url);
const componentPath = new URL("../../src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", import.meta.url);

test("Schema-driven Simple Editing keeps its document, save, publish and live preview behavior", async () => {
  const source = await readFile(componentPath, "utf8");
  assert.match(source, /validateSiteDocument\(document, manifest\)/);
  assert.match(source, /await onSave\(document\)/);
  assert.match(source, /await onPublish\(saved\)/);
  assert.match(source, /onUploadImage\(file\)/);
  assert.match(source, /<Renderer document=\{document\} preview assetUrls=\{assetUrls\}\/>/);
  assert.match(source, /onDirtyChange\?\.\(dirty\)/);
});

test("Schema-driven editor chrome uses the shared lavender palette and accessible controls", async () => {
  const css = await readFile(cssPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF"]) {
    assert.ok(css.includes(token), "missing lavender token " + token);
  }
  assert.match(css, /\.ss-schema-editor__topbar button:last-child\{[^}]*background:#6D28D9/);
  assert.match(css, /\.ss-schema-editor__topbar button,.ss-schema-editor__fields button\{[^}]*min-height:44px/);
  assert.match(css, /\.ss-schema-editor__fields input:focus-visible/);
  assert.match(css, /@media\(max-width:560px\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /\.ss-schema-editor__preview-label\{background:#F2EBFF/);
  assert.doesNotMatch(css, /\.ss-schema-editor button/);
});

test("preview-first inspector has desktop floating and mobile sheet layouts", async () => {
  const css = await readFile(cssPath, "utf8");
  for (const selector of [
    ".ss-schema-editor--full-preview",
    ".ss-schema-editor__floating-panel",
    ".ss-schema-editor__reopen-panel",
    ".ss-schema-editor__sections-drawer"
  ]) assert.ok(css.includes(selector), "missing shared editor surface " + selector);
  assert.match(css, /@media\(max-width:640px\)[\s\S]*?\.ss-schema-editor--full-preview \.ss-schema-editor__floating-panel/);
  assert.match(css, /backdrop-filter:blur\(18px\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
});

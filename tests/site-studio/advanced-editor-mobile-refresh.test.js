import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const cssPath = new URL("../../src/site-studio/advanced-editor/advanced-visual-editor.css", import.meta.url);
const componentPath = new URL("../../src/site-studio/advanced-editor/AdvancedVisualEditor.jsx", import.meta.url);

test("Advanced Editor retains its existing canvas and core actions", async () => {
  const source = await readFile(componentPath, "utf8");
  assert.match(source, /className="av-topbar"/);
  assert.match(source, /className="av-primary"/);
  assert.match(source, /className="av-publish"/);
  assert.match(source, /className="av-canvas-toolbar"/);
  assert.match(source, /className=\{"av-rendered-site"/);
  assert.match(source, /<Renderer document=\{renderDocument\} preview advancedEditor assetUrls=\{assetUrls\}\/>/);
  assert.match(source, /onPointerDown=\{beginElementMove\}/);
  assert.match(source, /onPointerCancel=\{\(event\)=>\{cancelElementMove\(event\);cancelTransform\(event\);\}\}/);
});

test("Advanced Editor chrome uses lavender tokens and mobile touch targets", async () => {
  const css = await readFile(cssPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF"]) {
    assert.ok(css.includes(token), "missing shared lavender token " + token);
  }
  assert.match(css, /\.av-topbar button,[\s\S]*?min-height: 44px/);
  assert.match(css, /\.av-inspector-footer button\s*\{[^}]*min-height: 46px/);
  assert.match(css, /\.av-canvas-toolbar\s*\{[^}]*position: sticky/);
  assert.match(css, /\.av-inspector-fields\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /@media \(max-width: 680px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.av-transform-overlay button\{position:absolute;pointer-events:auto;display:grid;place-items:center;width:13px/);
});

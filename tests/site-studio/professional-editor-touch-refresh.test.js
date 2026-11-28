import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const cssPath = new URL("../../src/site-studio/professional-editor/professional-editor.css", import.meta.url);
const componentPath = new URL("../../src/site-studio/professional-editor/ProfessionalEditorWorkspace.jsx", import.meta.url);

test("Professional Editor keeps its existing save, publish and workspace controls", async () => {
  const source = await readFile(componentPath, "utf8");
  assert.match(source, /className="professional-save-button"/);
  assert.match(source, /className="professional-publish-button"/);
  assert.match(source, /className="professional-discard-button"/);
  assert.match(source, /professional-history-controls/);
  assert.match(source, /professional-viewport-switch/);
  assert.match(source, /professional-canvas-navigation/);
});

test("Professional Editor chrome uses lavender styling and 44px touch targets", async () => {
  const css = await readFile(cssPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF"]) {
    assert.ok(css.includes(token), "missing lavender token " + token);
  }
  assert.match(css, /\.professional-toolbar button,[\s\S]*?min-height: 44px/);
  assert.match(css, /\.professional-save-button,[\s\S]*?min-height: 44px/);
  assert.match(css, /\.professional-canvas-navigation button\s*\{[^}]*min-width: 44px/);
  assert.match(css, /@media \(max-width: 620px\)[\s\S]*?overflow-x: auto/);
  assert.match(css, /\.professional-workspace button:focus-visible\s*\{[^}]*outline: 3px solid #A78BFA/);
});

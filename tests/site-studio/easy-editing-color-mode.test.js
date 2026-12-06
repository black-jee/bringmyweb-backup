import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const componentPath = new URL("../../src/site-studio/editor/EasyEditingTemplateEditor.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/editor/easy-editing.css", import.meta.url);

test("dark appearance controls are paused and Easy Editing stays in light mode", async () => {
  const source = await readFile(componentPath, "utf8");
  assert.ok(source.includes('data-theme="light"'));
  assert.ok(!source.includes("easy-editing__theme-toggle"));
  assert.ok(!source.includes("company-001:easy-editing-color-mode"));
  assert.ok(!source.includes("Switch editor to dark mode"));
  assert.ok(!source.includes("Switch editor to light mode"));
});

test("dormant dark-mode styles remain scoped to editor chrome and preserve customer website previews", async () => {
  const css = await readFile(cssPath, "utf8");
  assert.ok(css.includes('.easy-editing[data-theme="dark"]'));
  assert.match(css, /\.easy-editing\[data-theme="dark"\]\{[^}]*--easy-surface:[^}]*--easy-ink:/);
  assert.match(css, /\.easy-editing__panel,\.easy-editing__content-panel\{[^}]*background:var\(--easy-surface\)/);
  assert.match(css, /\.easy-editing__field input[^}]*background:var\(--easy-surface\)/);
  assert.doesNotMatch(css, /\.easy-editing\[data-theme="dark"\]\s+\.easy-editing__render/);
  assert.match(css, /\.easy-editing__render\{[^}]*background:#fff/);
});

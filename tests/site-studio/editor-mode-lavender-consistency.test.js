import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const cssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);

test("the active Easy Editing card uses the shared lavender surface and border tokens", async () => {
  const css = await readFile(cssPath, "utf8");
  assert.match(css, /\.studio-editor-mode-page \.av-mode-choice__card,[\s\S]*?border-color:#DED0FA/);
  assert.match(css, /\.studio-editor-mode-page \.av-mode-choice__card\.is-easy\{[^}]*background:linear-gradient\(155deg,#fff,#F7F2FF\)/);
  assert.match(css, /\.studio-editor-mode-page \.av-mode-choice__card \.studio-primary\{[\s\S]*?background:#6D28D9/);
});

test("editing mode chooser keeps all three editing routes available", async () => {
  const source = await readFile(workspacePath, "utf8");
  assert.match(source, /Easy Editing is the active editor/);
  assert.doesNotMatch(source, /Continue with Simple Editing|Open Advanced Editing|Open Professional Workspace/);
  assert.match(source, /Simple, Advanced and Professional Editing are temporarily paused/);
});

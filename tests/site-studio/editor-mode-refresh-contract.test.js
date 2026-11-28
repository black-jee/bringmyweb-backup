import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);

test("editing-mode chooser exposes only Easy Editing while the other modes are paused", async () => {
  const source = await readFile(workspacePath, "utf8");
  const start = source.indexOf('if (screen === "editor-mode" && activeDraft)');
  assert.notEqual(start, -1);
  const route = source.slice(start, source.indexOf('if (screen === "advanced-editor"', start));
  assert.match(route, /className="studio-app av-mode-choice studio-editor-mode-page"/);
  assert.match(route, /Easy Editing is the active editor/);
  assert.match(route, /setScreen\("easy-editor"\)/);
  assert.doesNotMatch(route, /setScreen\("editor"\)|setScreen\("advanced-editor"\)|setScreen\("professional-editor"\)/);
  assert.match(route, /Simple, Advanced and Professional Editing are temporarily paused/);
  assert.match(route, /\["editor", "advanced-editor", "professional-editor"\]\.includes\(screen\)/);
});

test("editing-mode chooser has lavender cards, mobile stacking, touch targets and focus treatment", async () => {
  const css = await readFile(cssPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF", "#A78BFA"]) {
    assert.ok(css.includes(token), "missing editing-mode token " + token);
  }
  assert.match(css, /\.studio-editor-mode-page \.av-mode-choice__grid\{grid-template-columns:repeat\(2/);
  assert.match(css, /\.studio-editor-mode-page \.av-mode-choice__card button\{width:100%;min-height:46px/);
  assert.match(css, /@media\(max-width:680px\)[\s\S]*\.studio-editor-mode-page \.av-mode-choice__grid\{grid-template-columns:1fr/);
  assert.match(css, /\.studio-editor-mode-page :focus-visible\{outline:3px solid #A78BFA/);
});

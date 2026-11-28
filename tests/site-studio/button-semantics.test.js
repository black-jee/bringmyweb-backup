import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);

test("Site Studio workspace buttons declare their intended form behavior", async () => {
  const source = await readFile(workspacePath, "utf8");
  const buttons = [...source.matchAll(/<button\b[^>]*>/g)].map((match) => match[0]);
  assert.ok(buttons.length > 0, "workspace should contain interactive buttons");
  const untyped = buttons.filter((button) => !/\btype=(["'])button\1|\btype=(["'])submit\2/.test(button));
  assert.deepEqual(untyped, [], "every button must explicitly declare button or submit behavior");
});

test("standalone workspace routes retain touch-sized navigation and visible keyboard focus", async () => {
  const css = await readFile(cssPath, "utf8");
  assert.match(css, /\.studio-profile-page \.studio-profile-signout\{min-height:44px/);
  assert.match(css, /\.studio-template-preview \.studio-back\{min-height:44px/);
  assert.match(css, /\.studio-site-preview-page>\.studio-nav \.studio-back\{min-height:44px/);
  assert.match(css, /\.studio-inbox-page \.studio-enquiry-contact a\{min-height:44px/);
  assert.match(css, /\.studio-template-preview :focus-visible\{outline:3px solid/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const appPath = new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url);
const systemPath = new URL("../../src/site-studio/site-studio-design-system.css", import.meta.url);

test("shared Site Studio design system is loaded by the application entry", async () => {
  const app = await readFile(appPath, "utf8");
  assert.match(app, /import "\.\/site-studio-design-system\.css"/);
});

test("shared design tokens use the approved Template Gallery lavender palette", async () => {
  const css = await readFile(systemPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF"]) {
    assert.ok(css.includes(token), `missing shared palette token ${token}`);
  }
});

test("application theme explicitly excludes customer public website rendering", async () => {
  const css = await readFile(systemPath, "utf8");
  assert.match(css, /\.studio-app:not\(\.studio-public-site\)/);
  assert.match(css, /customer website content/);
});

test("authentication and account surfaces share the application palette", async () => {
  const css = await readFile(systemPath, "utf8");
  assert.match(css, /\.studio-auth-page/);
  assert.match(css, /\.studio-profile-form/);
  assert.match(css, /\.studio-template-preview/);
  assert.match(css, /\.studio-auth-submit[\s\S]*?var\(--c001-primary\)/);
});

test("editor focus styling is unified without styling the editor canvas artwork", async () => {
  const css = await readFile(systemPath, "utf8");
  for (const root of [".av-editor", ".ss-editor-shell", ".ss-schema-editor", ".professional-workspace"]) {
    assert.ok(css.includes(root), `missing editor scope ${root}`);
  }
  assert.match(css, /Keep editor canvas\/package artwork intact/);
});

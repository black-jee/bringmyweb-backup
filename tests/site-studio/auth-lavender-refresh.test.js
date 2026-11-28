import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const cssPath = new URL("../../src/site-studio/auth/site-studio-auth.css", import.meta.url);
const componentPath = new URL("../../src/site-studio/auth/SiteStudioAuthExperience.jsx", import.meta.url);

test("authentication experience keeps its existing form and OAuth behavior", async () => {
  const source = await readFile(componentPath, "utf8");
  assert.match(source, /supabase\.auth\.signInWithOAuth/);
  assert.match(source, /supabase\.auth\.signInWithPassword/);
  assert.match(source, /supabase\.auth\.signUp/);
  assert.match(source, /supabase\.auth\.resetPasswordForEmail/);
  assert.match(source, /supabase\.auth\.updateUser/);
  assert.match(source, /className="studio-auth-panel"/);
});

test("authentication page shares the Site Studio lavender palette and accessible controls", async () => {
  const css = await readFile(cssPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF"]) {
    assert.ok(css.includes(token), "missing lavender token " + token);
  }
  assert.match(css, /\.studio-auth-submit\{[^}]*background:#6D28D9/);
  assert.match(css, /\.studio-auth-story\{background:#F2EBFF/);
  assert.match(css, /\.studio-auth-input-wrap input:focus\{border-color:#8B5CF6/);
  assert.match(css, /\.studio-auth-password-toggle\{width:44px;height:44px/);
  assert.match(css, /\.studio-auth-google,.studio-auth-submit\{min-height:52px/);
  assert.match(css, /\.studio-auth-panel a:focus-visible[\s\S]*?outline:3px solid #A78BFA/);
});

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

test("authentication page shares the reconstructed workspace palette and accessible controls", async () => {
  const css = await readFile(cssPath, "utf8");
  const tokens = await readFile(new URL("../../src/site-studio/reconstruction/design-tokens.css", import.meta.url), "utf8");
  for (const token of ["--bmw-cream:#FAF9F6", "--bmw-primary:#6366F1", "--bmw-primary-hover:#4F46E5", "--bmw-lavender:#F3F0FF", "--bmw-lavender-strong:#EDE9FE", "--bmw-border:#ECEAF3"]) {
    assert.ok(tokens.includes(token), "missing reconstructed token " + token);
  }
  assert.match(css, /@import "\.\.\/reconstruction\/design-tokens\.css"/);
  assert.match(css, /\.studio-auth-submit\{[^}]*background:var\(--bmw-primary-hover\)/);
  assert.match(css, /\.studio-auth-story\{[^}]*background:var\(--bmw-mesh\)/);
  assert.match(css, /\.studio-auth-input-wrap input:focus\{border-color:var\(--bmw-primary\)/);
  assert.match(css, /\.studio-auth-password-toggle\{[^}]*width:44px;height:44px/);
  assert.match(css, /\.studio-auth-google,\.studio-auth-submit\{[^}]*min-height:52px/);
  assert.match(css, /\.studio-auth-page :focus-visible\{outline:3px solid #818CF8/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)[\s\S]*animation:none!important/);
  assert.match(css, /@media\(max-width:760px\)[\s\S]*\.studio-auth-story\{display:none\}/);
});

test("password recovery uses its verified session rather than a hidden email input", async () => {
  const source = await readFile(componentPath, "utf8");
  assert.match(source, /if \(!isReset && !normalizedEmail\)/);
  assert.match(source, /if \(isReset\) \{\s*if \(!recoverySession\)/);
  assert.match(source, /if \(password !== confirmPassword\)/);
  assert.match(source, /supabase\.auth\.updateUser\(\{ password \}\)/);
});


test("recovery forms and expired-link messages keep the same heading spacing as login navigation",async()=>{
  const css=await readFile(cssPath,"utf8");
  assert.match(css,/\.studio-auth-heading \+ \.studio-auth-form,\.studio-auth-heading \+ \.studio-auth-message\{margin-top:22px\}/);
});

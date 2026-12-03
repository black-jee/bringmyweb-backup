import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");
const auth = await readFile(new URL("../../src/site-studio/auth/SiteStudioAuthExperience.jsx", import.meta.url), "utf8");

test("the website root opens account creation before any public homepage or template gallery", () => {
  assert.match(app, /if \(isPublicHomeRoute\) return <SiteStudioAuthExperience mode="signup"/);
  assert.doesNotMatch(app, /if \(isPublicTemplateRoute\)/);
  assert.doesNotMatch(app, /LazyPublicTemplateGallery/);
});

test("template browsing is no longer excluded from authentication and workspace access checks", () => {
  assert.doesNotMatch(app, /isPublicTemplateRoute/);
  assert.match(app, /if \(\(!canOpenSiteStudio && !canUseAuthWhileSchemaPending\) \|\| isPublicRoute \|\| isPublicHomeRoute\)/);
  assert.match(app, /authStatus === "signed-out"/);
});

test("signup continues to use the configured secure Supabase authentication flow", () => {
  assert.match(auth, /supabase\.auth\.signUp/);
  assert.match(auth, /emailRedirectTo:/);
  assert.match(auth, /signInWithOAuth/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const authUi = read("../../src/site-studio/auth/SiteStudioAuthExperience.jsx");
const app = read("../../src/site-studio/SiteStudioApp.jsx");
const client = read("../../src/services/supabase/client.js");
const ownerAccess = await import("../../src/site-studio/auth/site-studio-access.js");

test("authentication UI uses the existing Supabase Google OAuth provider and callback", () => {
  assert.match(authUi, /supabase\.auth\.signInWithOAuth\(\{\s*provider:\s*"google"/);
  assert.match(authUi, /redirectTo:\s*window\.location\.origin\s*\+\s*"\/studio"/);
  assert.match(authUi, /sessionStorage\.setItem\(AUTH_RETURN_TO_KEY,\s*returnTo\)/);
});

test("email sign-in and signup use the shared Supabase Auth client", () => {
  assert.match(authUi, /supabase\.auth\.signInWithPassword/);
  assert.match(authUi, /supabase\.auth\.signUp/);
  assert.match(authUi, /data:\s*\{\s*display_name:\s*displayName\.trim\(\)\s*\}/);
});

test("password recovery requests and updates passwords through Supabase Auth", () => {
  assert.match(authUi, /supabase\.auth\.resetPasswordForEmail/);
  assert.match(authUi, /supabase\.auth\.updateUser\(\{\s*password\s*\}\)/);
  assert.match(authUi, /recoverySession/);
  assert.match(authUi, /password !== confirmPassword/);
});

test("Site Studio resolves the initial session before subscribing to auth changes", () => {
  assert.match(app, /supabase\.auth\.getSession\(\)/);
  assert.match(app, /supabase\.auth\.onAuthStateChange/);
  assert.ok(app.indexOf("supabase.auth.getSession().then(") < app.indexOf("subscribeToAuthChanges();"));
  assert.match(app, /authSubscription\?\.unsubscribe\(\)/);
  assert.match(app, /event === "PASSWORD_RECOVERY"/);
  assert.match(app, /"SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"/);
});

test("profile access lookup is abortable and cannot wait forever", () => {
  assert.match(app, /new AbortController\(\)/);
  assert.match(app, /setTimeout\(\(\) => profileController\.abort\(\), 12000\)/);
  assert.match(app, /abortSignal\(profileController\.signal\)/);
});

test("Site Studio access fails closed on profile errors and only allows the provisioned Bhavishya owner identity", () => {
  assert.match(app, /if \(profileError\)\s*\{[^}]*setAuthStatus\("blocked"\);\s*return;/);
  assert.match(app, /canPlatformOwnerEnterSiteStudio\(nextUser, profile\)/);
  assert.match(app, /This account does not currently have permission to enter Site Studio/);
  assert.equal(ownerAccess.canPlatformOwnerEnterSiteStudio(
    { email: "bhavishyanamdeo23@gmail.com" }, { platform_role: "owner" }
  ), true);
  assert.equal(ownerAccess.canPlatformOwnerEnterSiteStudio(
    { email: "bhavishya@auth.bhavishyacodz.invalid" }, { platform_role: "owner" }
  ), true);
  assert.equal(ownerAccess.canPlatformOwnerEnterSiteStudio(
    { email: "someone-else@example.com" }, { platform_role: "owner" }
  ), false);
  assert.equal(ownerAccess.canPlatformOwnerEnterSiteStudio(
    { email: "customer@example.com" }, { platform_role: "customer" }
  ), true);
});

test("shared Supabase client preserves browser session and URL callback detection", () => {
  assert.match(client, /persistSession:\s*true/);
  assert.match(client, /autoRefreshToken:\s*true/);
  assert.match(client, /detectSessionInUrl:\s*true/);
  assert.match(client, /storage:\s*typeof window !== "undefined" \? window\.localStorage : undefined/);
});

test("password reset UI waits for Supabase recovery session restoration", () => {
  assert.match(app, /passwordRecovery && authStatus === "checking"[\s\S]{0,220}Verifying your password reset link/);
});

test("authenticated workspace code waits for resolved customer access", () => {
  assert.doesNotMatch(app, /void loadWorkspaceModule\(/);
  assert.match(app, /const LazySiteStudioWorkspace = lazy\(\(\) => loadWorkspaceModule\(\)/);
  const render=app.indexOf("<LazySiteStudioWorkspace key={user.id} user={user}");
  assert.ok(render>0);
  for(const guard of ['if (authStatus === "checking")','if (authStatus === "blocked")','if (authStatus === "signed-out")','if (!canOpenSiteStudio) return','if (!user) return']) {
    const index=app.indexOf(guard);
    assert.ok(index>=0&&index<render,guard);
  }
});

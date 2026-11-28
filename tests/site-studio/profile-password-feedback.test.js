import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-lavender-refresh.css", import.meta.url);

test("Profile password form exposes accessible requirements and live confirmation feedback", async () => {
  const source = await readFile(workspacePath, "utf8");
  const start = source.indexOf('if (screen === "profile")');
  const end = source.indexOf('if (screen === "site-preview"', start);
  const route = source.slice(start, end);
  assert.match(route, /id="studio-profile-new-password"[^>]*autoComplete="new-password"/);
  assert.match(route, /id="studio-profile-password-hint">Use at least 8 characters/);
  assert.match(route, /id="studio-profile-confirm-password"[^>]*aria-invalid=\{Boolean\(profilePasswordConfirm && profilePassword !== profilePasswordConfirm\)\}/);
  assert.match(route, /role="status" aria-live="polite">\{profilePasswordConfirm && profilePassword !== profilePasswordConfirm \? "These passwords don't match yet\." : profilePasswordConfirm \? "Passwords match\." : ""\}/);
  assert.match(route, /type="submit" disabled=\{profileSaving\}/);
  assert.match(route, /className="studio-back studio-profile-signout" type="button" onClick=\{onSignOut\}/);
  assert.match(source, /supabase\.auth\.updateUser\(\{ password: profilePassword \}\)/);
});

test("Profile password guidance and sign-out control remain touch-friendly on mobile", async () => {
  const css = await readFile(cssPath, "utf8");
  assert.match(css, /\.studio-app\.studio-profile-page \.studio-profile-form input\{min-height:48px\}/);
  assert.match(css, /\.studio-app\.studio-profile-page \.studio-profile-signout\{min-height:44px\}/);
  assert.match(css, /@media\(max-width:700px\)[\s\S]*?\.studio-app\.studio-profile-page \.studio-profile/);
});

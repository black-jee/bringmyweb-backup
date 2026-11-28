import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const supabaseClient = readFileSync("src/services/supabase/client.js", "utf8");
const studioSource = readFileSync("src/site-studio/auth/SiteStudioAuthExperience.jsx", "utf8");

test("browser Supabase client persists sessions and refreshes them automatically", () => {
  assert.match(supabaseClient, /persistSession:\s*true/);
  assert.match(supabaseClient, /autoRefreshToken:\s*true/);
  assert.match(supabaseClient, /storage:\s*typeof window !== "undefined" \? window\.localStorage : undefined/);
});

test("Site Studio sign-in exposes standard browser password-manager fields", () => {
  assert.match(studioSource, /<form className="studio-auth-form" onSubmit=\{submit\}/);
  assert.ok(studioSource.includes('id="email"') && studioSource.includes('autoComplete="email"'));
  assert.ok(studioSource.includes('id="password"') && studioSource.includes('autoComplete={isReset || isSignup ? "new-password" : "current-password"}'));
});

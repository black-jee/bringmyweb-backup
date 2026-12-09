import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const appPath = new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-design-system.css", import.meta.url);
const loadingPath = new URL("../../src/site-studio/StudioLoadingSkeleton.jsx", import.meta.url);

test("Site Studio loading and access states use the shared status-page shell", async () => {
  const source = await readFile(appPath, "utf8");
  assert.match(source, /studio-status-page studio-access-blocked-page/);
  assert.match(source, /studio-status-page studio-deployment-status/);
  assert.match(source, /StudioLoadingState/);
  const loading = await readFile(loadingPath, "utf8");
  assert.match(loading, /studio-loading-state/);
  assert.match(loading, /role="status"/);
  assert.match(source, /Verifying your password reset link/);
  assert.match(source, /Opening your workspace/);
  assert.match(source, /Preparing your workspace/);
  assert.match(source, /This deployment is not connected to its permitted Supabase project/);
  assert.match(source, /onSignOut=\{signOut\}/);
  assert.match(source, /supabase\.auth\.signOut\(\{scope:"local"\}\)/);
  assert.match(source, /window\.location\.replace\("\/login"\)/);
  assert.match(source, /authStatus === "restore-timeout"/);
});

test("status screens use the lavender system, responsive controls and reduced-motion support", async () => {
  const css = await readFile(cssPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF"]) {
    assert.ok(css.includes(token), "missing shared design token " + token);
  }
  assert.match(css, /\.studio-status-page\s*\{/);
  assert.match(css, /\.studio-status-card\s*\{/);
  assert.match(css, /\.studio-status-card \.studio-primary\s*\{[^}]*min-height:\s*46px/);
  assert.match(css, /\.studio-status-card > a\s*\{[^}]*min-height:\s*44px/);
  assert.match(css, /@media \(max-width: 560px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

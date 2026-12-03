import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/check-vercel-env.mjs", import.meta.url));

function run(overrides = {}) {
  const env = { ...process.env, ...overrides };
  return spawnSync(process.execPath, [script], { env, encoding: "utf8" });
}

test("deployment environment guard skips non-Vercel local builds", () => {
  const env = { ...process.env, VERCEL: "0" };
  delete env.VITE_SUPABASE_URL;
  delete env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Skipped outside Vercel/);
});

test("deployment environment guard blocks Vercel builds when required values are missing", () => {
  const env = { ...process.env, VERCEL: "1" };
  delete env.VITE_SUPABASE_URL;
  delete env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY/);
});

test("deployment environment guard accepts a complete HTTPS Supabase configuration", () => {
  const result = run({
    VERCEL: "1",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /configuration is present/);
});

test("deployment environment guard rejects malformed or non-HTTPS project URLs", () => {
  const result = run({
    VERCEL: "1",
    VITE_SUPABASE_URL: "http://example.com",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /HTTPS Supabase project URL/);
});

const renderGuard = fileURLToPath(new URL("../../scripts/check-render-env.mjs", import.meta.url));

function runRender(overrides = {}) {
  const env = { ...process.env, RENDER: "true", ...overrides };
  return spawnSync(process.execPath, [renderGuard], { env, encoding: "utf8" });
}

test("Render builds require an explicit preview or production environment", () => {
  const result = runRender({ VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /set VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
});

test("Render preview is paired only with Testing001", () => {
  const result = runRender({
    VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "preview",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /pairing are valid/);
});

test("Render Production is paired only with the dedicated Production project", () => {
  const result = runRender({
    VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "production",
    VITE_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /pairing are valid/);
});

test("Render refuses a Production deployment pointed at Testing001", () => {
  const result = runRender({
    VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "production",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /dedicated permitted Supabase project/);
});

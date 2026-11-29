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
  delete env.RENDER;
  delete env.VITE_SUPABASE_URL;
  delete env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Skipped outside Vercel and Render/);
});

test("deployment environment guard blocks Vercel builds when required values are missing", () => {
  const env = { ...process.env, VERCEL: "1" };
  delete env.RENDER;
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


test("deployment environment guard blocks Render builds when required values are missing", () => {
  const env = { ...process.env, VERCEL: "0", RENDER: "true" };
  delete env.VITE_SUPABASE_URL;
  delete env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing required Render environment variable/);
  assert.match(result.stderr, /VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY/);
});

test("deployment environment guard accepts complete Render Preview configuration", () => {
  const result = run({
    VERCEL: "0",
    RENDER: "true",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /configuration is present for Render/);
});

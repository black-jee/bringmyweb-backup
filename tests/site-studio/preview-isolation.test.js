import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

test("preview Supabase client requires environment variables and has no production fallback", () => {
  const source = readFileSync("src/services/supabase/config.js", "utf8");
  assert.ok(source.includes("import.meta.env.VITE_SUPABASE_URL"));
  assert.ok(source.includes("import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY"));
  assert.ok(source.includes("if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY)"));
  assert.ok(!source.includes("zkzgkovwktljfuuuhivk"));
  assert.ok(!source.includes("sb_publishable__hHhbTYbvfL3TPa-_JHxQQ_EI9A_kTB"));
});

test("preview deployment config targets only the dedicated preview Worker", () => {
  const preview = readFileSync("wrangler.preview.toml", "utf8");
  const production = readFileSync("wrangler.toml", "utf8");
  assert.ok(preview.includes('name = "company-001-preview-test"'));
  assert.ok(!/^name = "company-001"$/m.test(preview));
  assert.ok(production.includes('name = "company-001"'));
});

test("preview-only static pages keep the template preview without a separate editor application", () => {
  const preview = readFileSync("serene-studio-preview.html", "utf8");
  const config = readFileSync("vite.config.js", "utf8");
  assert.ok(preview.includes("/src/site-studio/preview.jsx"));
  assert.equal(existsSync("serene-studio-editor.html"), false);
  assert.equal(existsSync("src/site-studio/editor-entry.jsx"), false);
  assert.ok(config.includes("serene-studio-preview.html"));
  assert.ok(!config.includes("serene-studio-editor.html"));
});

test("Vite production build includes only the active app and template preview HTML entries", () => {
  const config = readFileSync("vite.config.js", "utf8");
  assert.ok(config.includes("rollupOptions"));
  assert.ok(config.includes("index.html"));
  assert.ok(config.includes("serene-studio-preview.html"));
  assert.ok(!config.includes("serene-studio-editor.html"));
});

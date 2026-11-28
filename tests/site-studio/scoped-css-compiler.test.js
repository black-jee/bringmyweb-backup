import test from "node:test";
import assert from "node:assert/strict";
import { compileScopedCss } from "../../src/site-studio/importer/scoped-css-compiler.js";

test("scopes selectors and nested responsive rules to one imported template", () => {
  const result = compileScopedCss("body{margin:0} .hero,.hero h1{display:grid;gap:2rem}@media (max-width:700px){.hero{display:block}}", "tpl_import_01");
  assert.match(result.css, /\[data-site-studio-import="tpl_import_01"\]\{margin:0\}/);
  assert.match(result.css, /\[data-site-studio-import="tpl_import_01"\] \.hero/);
  assert.match(result.css, /@media \(max-width:700px\)/);
  assert.match(result.css, /\[data-site-studio-import="tpl_import_01"\] \.hero\{display:block\}/);
});

test("removes executable CSS values and unsupported at-rules", () => {
  const result = compileScopedCss("@import url(https://bad.test/x.css); .card{color:red;background:url(javascript:alert(1));behavior:url(x);width:100%}", "tpl_import_02");
  assert.doesNotMatch(result.css, /@import|javascript:|behavior/i);
  assert.match(result.css, /color:red/);
  assert.match(result.css, /width:100%/);
  assert.ok(result.warnings.some((warning) => warning.code === "unsupported_css_at_rule"));
  assert.ok(result.warnings.some((warning) => warning.code === "unsafe_css_declaration_removed"));
  assert.equal(result.safe, false);
});

test("removes remote and local CSS url() resources to prevent browser-side fetches", () => {
  const result = compileScopedCss(
    ".hero{background-image:url(https://tracker.example/pixel);mask-image:url(//cdn.example/mask.svg);cursor:url(../cursor.cur),auto;list-style-image:u\\72l(https://escaped.example/image)}@font-face{font-family:Imported;src:url(https://fonts.example/font.woff2)}",
    "tpl_import_08"
  );
  assert.doesNotMatch(result.css, /url\s*\(/i);
  assert.doesNotMatch(result.css, /tracker\.example|cdn\.example|fonts\.example/);
  assert.equal(result.warnings.filter((warning) => warning.code === "unsafe_css_declaration_removed").length, 5);
  assert.equal(result.safe, false);
});

test("sanitizes keyframe declarations without scoping keyframe selectors", () => {
  const result = compileScopedCss("@keyframes fade{from{opacity:0}to{opacity:1;behavior:url(x)}} .hero{animation:fade 1s}", "tpl_import_04");
  assert.match(result.css, /@keyframes fade\{from\{opacity:0\}to\{opacity:1\}\}/);
  assert.doesNotMatch(result.css, /behavior/i);
});

test("enforces stable scope IDs and source size", () => {
  assert.throws(() => compileScopedCss(".x{color:red}", "bad id"), /scope ID/);
  assert.throws(() => compileScopedCss("x".repeat(1_000_001), "tpl_import_03"), /1 MB/);
});

test("rewrites custom element type selectors to preserved source-tag markers", () => {
  const result = compileScopedCss(
    "x-feature-card{display:block} x-feature-card .title{color:navy} x-feature-card:hover{opacity:.8} :is(x-feature-card,.fallback){gap:1rem}",
    "tpl_import_05"
  );
  assert.ok(result.css.includes('[data-imported-source-tag="x-feature-card"]{display:block}'));
  assert.ok(result.css.includes('[data-imported-source-tag="x-feature-card"] .title'));
  assert.ok(result.css.includes('[data-imported-source-tag="x-feature-card"]:hover'));
  assert.ok(result.css.includes(':is([data-imported-source-tag="x-feature-card"],.fallback)'));
});

test("does not rewrite custom-element-like text inside attribute values or strings", () => {
  const result = compileScopedCss(
    '[data-label="x-feature-card"] .x-feature-card::before{content:"x-feature-card"}',
    "tpl_import_06"
  );
  assert.ok(result.css.includes('[data-label="x-feature-card"]'));
  assert.ok(result.css.includes('.x-feature-card::before'));
  assert.ok(result.css.includes('content:"x-feature-card"'));
  assert.ok(!result.css.includes("data-imported-source-tag"));
});

test("drops malformed selectors with an explicit warning", () => {
  const result = compileScopedCss("x-feature-card[broken{color:red}", "tpl_import_07");
  assert.equal(result.css, "");
  assert.ok(result.warnings.some((warning) => warning.code === "unsupported_css_selector"));
});

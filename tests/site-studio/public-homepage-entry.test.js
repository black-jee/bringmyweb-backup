import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const entry = readFileSync(new URL("../../src/main.jsx", import.meta.url), "utf8");
const landing = readFileSync(new URL("../../src/site-studio/BringMyWebLanding.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../../src/site-studio/bringmyweb-landing.css", import.meta.url), "utf8");
const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

test("public root loads the lightweight landing entry instead of the authenticated workspace", () => {
  assert.match(entry, /const isMarketingHomeRoute = window\.location\.pathname === "\/"/);
  assert.match(entry, /isMarketingHomeRoute\s*\? import\("\.\/site-studio\/BringMyWebLanding\.jsx"\)/);
  assert.match(entry, /: import\("\.\/site-studio\/SiteStudioApp\.jsx"\)/);
  assert.doesNotMatch(entry, /from ["']\.\/services\/supabase/);
});

test("landing page provides working sign-up and login routes and in-page navigation", () => {
  assert.match(landing, /href="\/signup"/);
  assert.match(landing, /href="\/login"/);
  assert.match(landing, /href="#how-it-works"/);
  assert.match(landing, /id="how-it-works"/);
  assert.match(landing, /id="features"/);
});

test("public landing page has a responsive layout and no third-party font import", () => {
  assert.match(styles, /@media\(max-width:600px\)/);
  assert.match(styles, /@media\(max-width:900px\)/);
  assert.doesNotMatch(styles, /@import\s+url\(/);
});

test("document metadata uses the Bring My Web public brand", () => {
  assert.match(html, /<title>Bring My Web/);
  assert.match(html, /name="description" content="Bring My Web/);
});

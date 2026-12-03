import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("src/site-studio/SiteStudioApp.jsx", "utf8");
const render = readFileSync("render.yaml", "utf8");
const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));

test("root route is login-first and opens the create-account screen", () => {
  assert.match(app, /const isPublicHomeRoute = pathname === "\/"/);
  assert.match(app, /if \(isPublicHomeRoute\) return <SiteStudioAuthExperience mode="signup"/);
  assert.doesNotMatch(app, /LazyPublicHome/);
});

test("template route no longer bypasses authentication", () => {
  assert.doesNotMatch(app, /isPublicTemplateRoute|LazyPublicTemplateGallery/);
  assert.match(app, /if \(authStatus === "signed-out"\) return <SiteStudioAuthExperience/);
});

test("Render and Vercel keep direct template URLs inside the SPA so app-level auth can protect them", () => {
  assert.match(render, /source: \/templates\n\s+destination: \/index\.html/);
  assert.ok(vercel.rewrites.some((route) => route.source === "/templates" && route.destination === "/index.html"));
});

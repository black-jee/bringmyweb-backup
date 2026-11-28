import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");

test("application entry point mounts only the isolated Site Studio experience", () => {
  const entry = read("src/main.jsx");
  assert.match(entry, /import\("\.\/site-studio\/SiteStudioApp\.jsx"\)/);
  assert.match(entry, /import\("\.\/site-studio\/SiteStudioPublicApp\.jsx"\)/);
  assert.match(entry, /root\.render\(<App \/>\)/);
  for (const legacy of ["AccountPanel", "KingLoginPanel", "OrganizerWorkspace", "WinterLevelOnePreview", "esports-001", "BGMI", "Arctic Winter", "CompanyHome", "OwnerPanel"]) {
    assert.equal(entry.includes(legacy), false, "legacy entry point reference remains: " + legacy);
  }
});

test("retired homepage, owner console and legacy global styles are absent", () => {
  const retired = [
    "src/CompanyHome.jsx",
    "src/OwnerPanel.jsx",
    "src/OwnerAuditLog.jsx",
    "src/OwnerEventReview.jsx",
    "src/company-brand-colors.css",
    "src/complete-visual-replacement.css",
    "src/header-auth-polish.css",
    "src/styles.css",
    "src/tactile-design-system.css",
    "src/site-studio/TemplateGallery.jsx",
    "src/site-studio/template-gallery.css"
  ];
  for (const path of retired) assert.equal(existsSync(path), false, "retired legacy file still exists: " + path);
});

test("signup and recovery routes resolve through the Site Studio auth experience", () => {
  const app = read("src/site-studio/SiteStudioApp.jsx");
  const routing = read("src/site-studio/auth/auth-routing.js");
  assert.match(routing, /signup: "\/signup"/);
  assert.match(routing, /forgot: "\/forgot-password"/);
  assert.match(routing, /reset: "\/reset-password"/);
  assert.match(app, /<SiteStudioAuthExperience mode=\{authMode\}/);
});

test("Site Studio access messaging does not expose legacy King Login navigation", () => {
  const app = read("src/site-studio/SiteStudioApp.jsx");
  assert.equal(app.includes("King Login"), false);
  assert.equal(app.includes("King Control Room"), false);
});

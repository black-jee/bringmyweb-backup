import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const entry = readFileSync(new URL("../../src/main.jsx", import.meta.url), "utf8");
const authApp = readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");
const publicApp = readFileSync(new URL("../../src/site-studio/SiteStudioPublicApp.jsx", import.meta.url), "utf8");

test("public root opens the business examples before signup", () => {
  assert.doesNotMatch(entry, /isMarketingHomeRoute|BringMyWebLanding/);
  assert.match(entry, /: import\("\.\/site-studio\/SiteStudioApp\.jsx"\)/);
  assert.match(authApp, /if \(isPublicHomeRoute\) return <Suspense[^\n]+<BusinessHome\s+affiliateEnabled=\{canOpenSiteStudio&&AFFILIATE_ENABLED\}\s+supportEnabled=\{canOpenSiteStudio&&import\.meta\.env\.VITE_SITE_CUSTOMER_SUPPORT_ENABLED==="true"\}\s+legalPreview=\{canShowLegalDraft\(deploymentAccess,"\?legal-preview=1"\)\}\s+featuredReleases=\{showFeaturedCatalogue\?featuredReleases:\[\]\}\s*\/>/);
});

test("customer signup and login routes remain handled by the authentication experience", () => {
  assert.match(authApp, /const isAuthRoute = \["\/login", "\/signup", "\/forgot-password", "\/reset-password"\]/);
  assert.match(authApp, /<SiteStudioAuthExperience mode=\{authMode\}/);
});

test("published websites retain separate entry; legacy owner dashboard is unavailable at first launch", () => {
  assert.match(entry, /isPublishedSiteRoute\s*\? import\("\.\/site-studio\/SiteStudioPublicApp\.jsx"\)/);
  assert.match(entry, /isBhavishyaDashboardRoute\s*\?\s*Promise\.resolve\(\{ default: OwnerDashboardUnavailable \}\)/);
  assert.match(entry, /function OwnerDashboardUnavailable\(\)/);
  assert.match(entry, /href="\/studio">Open Site Studio/);
  assert.doesNotMatch(entry, /import\("\.\/site-studio\/(?:BhavishyaDashboardApp\.jsx|bhavishya-dashboard\.css)"\)/);
});

test("customer dashboard and templates are not imported from the public root entry", () => {
  assert.doesNotMatch(entry, /SiteStudioWorkspace|SITE_STUDIO_TEMPLATE_REGISTRY/);
  assert.match(authApp, /import\("\.\/SiteStudioWorkspace\.jsx"\)/);
});

test("Render Production environment is detected outside Vercel", () => {
  assert.match(authApp, /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
  const workspace = readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url), "utf8");
  assert.match(workspace, /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
  assert.match(publicApp, /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
  assert.match(authApp, /toLowerCase\(\)/);
  assert.match(workspace, /IS_PRODUCTION_DEPLOYMENT = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "production"/);
});

test("featured release reads are scoped to allowed ordinary home routes",()=>{
 assert.match(authApp,/const showFeaturedCatalogue=isPublicHomeRoute&&canOpenSiteStudio&&!callbackNotice&&!passwordRecovery&&!canShowLegalDraft/);
 assert.match(authApp,/if\(!showFeaturedCatalogue\)return;/);
 assert.match(authApp,/readFeaturedReleaseRows\(supabase,controller.signal\)/);
 assert.match(authApp,/controller.abort\(\)/);
 assert.doesNotMatch(authApp,/import[^\n]+from ["'][^"']*packages\/registry/);
});

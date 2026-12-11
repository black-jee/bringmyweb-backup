import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

test("Production closes the owner route; explicitly enabled Testing001 Preview retains owner checks", async () => {
  const entry = await readFile(new URL("src/main.jsx", root), "utf8");
  const app = await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx", root), "utf8");
  const css = await readFile(new URL("src/site-studio/bhavishya-dashboard.css", root), "utf8");
  assert.match(entry, /isBhavishyaDashboardRoute/);
  assert.match(entry, /isBhavishyaDashboardRoute\s*\?\s*Promise\.resolve\(\{ default: OwnerDashboardUnavailable \}\)/);
  assert.match(entry, /function OwnerDashboardUnavailable\(\)/);
  assert.match(entry, /isBhavishyaDashboardRoute && ownerPreviewEnabled/);
  assert.match(entry, /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview"/);
  assert.match(entry, /VITE_SITE_OWNER_PREVIEW_ENABLED === "true"/);
  assert.ok(entry.includes("https://vctyqqzedytovfsayqae.supabase.co"));
  const ownerEntry = await readFile(new URL("src/site-studio/BhavishyaOwnerPreview.jsx", root), "utf8");
  assert.match(ownerEntry, /import BhavishyaDashboardApp/);
  assert.match(ownerEntry, /import "\.\/bhavishya-dashboard\.css"/);
  assert.match(entry, /href="\/studio">Open Site Studio/);
  assert.doesNotMatch(entry, /import\("\.\/site-studio\/(?:bhavishya-dashboard\.css|BhavishyaDashboardApp\.jsx)"\)/);
  assert.doesNotMatch(entry, /classList\.add\("bhavishya(?:-dashboard)?-route"\)/);
  assert.match(css, /html\.bhavishya-route,html\.bhavishya-route body,html\.bhavishya-route #root/);
  assert.match(css, /body\.bhavishya-dashboard-route \*/);
  assert.doesNotMatch(app, /bhavishya-dashboard\.css/);
  assert.match(app, /\.from\("profiles"\)/);
  assert.match(app, /\.select\("platform_role"\)/);
  assert.match(app, /profile\?\.platform_role !== "owner"/);
  assert.match(app, /OWNER_USERNAME = "bhavishya"/);
  assert.match(app, /signInWithUsername/);
  assert.match(app, /signInWithPassword\(/);
  assert.match(app, /LEGACY_OWNER_EMAIL = "bhavishyanamdeo23@gmail.com"/);
  assert.match(app, /bhavishya-owner-initial-setup/);
  assert.match(app, /email: ALLOWED_OWNER_EMAIL/);
  assert.match(app, /Username or password is incorrect/);
  assert.match(app, /htmlFor="bhavishya-username"/);
  assert.match(app, /htmlFor="bhavishya-password"/);
  assert.match(app, /Use at least 12 characters/);
  assert.match(app, /username bhavishya/);
  assert.doesNotMatch(app, /signUp\s*\(/);
  assert.doesNotMatch(app, /signUp\s*\(|Create account|href=["']\/signup/);
  assert.match(app, /BHAVISHYA DASHBOARD/);
  assert.match(app, /Sign out/);
  assert.match(css, /@media\(max-width:520px\)/);
  assert.match(css, /prefers-reduced-motion|focus-visible|:focus/);
});

test("BHAVISHYA owner route is included in Preview SPA rewrites", async () => {
  const render = await readFile(new URL("render.yaml", root), "utf8");
  const vercel = await readFile(new URL("vercel.json", root), "utf8");
  const check = await readFile(new URL("scripts/check-render-routing.mjs", root), "utf8");
  assert.match(render, /source: \/bhavishya\n/);
  assert.match(vercel, /"source"\s*:\s*"\/bhavishya"/);
  assert.match(check, /"\/bhavishya"/);
});

test("Render static build materializes a physical BHAVISHYA route entry", async () => {
  const { mkdtemp, mkdir, readFile, rm, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { materializeRenderStaticRoutes } = await import("../../scripts/prepare-render-static-routes.mjs");
  const temporaryDirectory = await mkdtemp(join(tmpdir(), "dimw-render-route-"));
  try {
    await mkdir(temporaryDirectory, { recursive: true });
    const sourceHtml = "<!doctype html><html><body><div id=\"root\"></div></body></html>";
    await writeFile(join(temporaryDirectory, "index.html"), sourceHtml);
    const destinations = await materializeRenderStaticRoutes(temporaryDirectory);
    assert.equal(destinations.dashboardEntry, join(temporaryDirectory, "bhavishya", "index.html"));
    assert.equal(destinations.spaFallback, join(temporaryDirectory, "404.html"));
    assert.equal(await readFile(destinations.dashboardEntry, "utf8"), sourceHtml);
    assert.equal(await readFile(destinations.spaFallback, "utf8"), sourceHtml);
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});

test("BHAVISHYA problem reports inbox is an explicit non-persistent preview", async () => {
  const app = await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx", root), "utf8");
  const css = await readFile(new URL("src/site-studio/bhavishya-dashboard.css", root), "utf8");
  assert.match(app, /Website problem reports/);
  assert.match(app, /bhavishya-module-ready/);
  assert.match(app, /setDashboardView\("reports"\)/);
  assert.match(app, /This screen is a design preview only/);
  assert.match(app, /FINANCE_V2_PREVIEW\?<OwnerProblemReports key=\{verifiedOwnerId\} client=\{supabase\}/);
  assert.match(app, /there is no submission or storage behind it/);
  assert.match(app, /Website not loading/);
  assert.match(app, /Broken link or button/);
  assert.match(app, /Display or layout issue/);
  assert.match(app, /Form or enquiry issue/);
  assert.match(app, /Something else/);
  assert.doesNotMatch(app, /from\(["']site_(?:enquiries|reports)|\.insert\s*\(/);
  assert.match(css, /\.bhavishya-reports/);
  assert.match(css, /@media\(max-width:620px\)/);
});

test("BHAVISHYA owner workspace uses simple username/password login without MFA", async () => {
  const app = await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx", root), "utf8");
  const css = await readFile(new URL("src/site-studio/bhavishya-dashboard.css", root), "utf8");
  const roleCheck = app.indexOf('.from("profiles")');
  const signInCheck = app.indexOf("signInWithPassword");
  assert.ok(roleCheck >= 0 && signInCheck >= 0, "the owner role is checked and password auth exists");
  assert.match(app, /OWNER_USERNAME = "bhavishya"/);
  assert.match(app, /email: ALLOWED_OWNER_EMAIL/);
  assert.match(app, /profile\?\.platform_role !== "owner"/);
  assert.match(app, /autoComplete="username"/);
  assert.match(app, /autoComplete="current-password"/);
  assert.doesNotMatch(app, /getAuthenticatorAssuranceLevel|supabase\.auth\.mfa|mfa-required|One-time owner setup|signInWithOAuth/);
  assert.match(css, /\.bhavishya-login/);
  assert.doesNotMatch(app, /signUp\s*\(|Create account|href=["']\/signup/);
});

test("BHAVISHYA overview uses honest connection states and a staged module directory", async () => {
  const app = await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx", root), "utf8");
  const css = await readFile(new URL("src/site-studio/bhavishya-dashboard.css", root), "utf8");
  assert.match(app, /YOUR PLATFORM AT A GLANCE/);
  assert.match(app, /Live platform summary/);
  assert.match(app, /admin_list_site_entitlement_monitor/);
  assert.match(app, /summarizeSiteEntitlements/);
  assert.match(app, /Customers with websites/);
  assert.match(app, /Published websites/);
  assert.match(app, /Active trials/);
  assert.match(app, /Paid websites/);
  assert.match(app, /Needs review/);
  assert.match(app, /auto-refreshes every 30 seconds/);
  assert.match(app, /Template manager/);
  assert.match(app, /Template on Demand/);
  assert.match(app, /dashboardView === "template-requests"/);
  assert.match(app, /Customer Reviews/);
  assert.match(app, /System health/);
  assert.match(app, /Settings & security/);
  assert.match(app, /Only counts returned by the owner-authorized inventory service are displayed/);
  assert.match(app, /setDashboardView\("reports"\)/);
  assert.match(css, /\.bhavishya-metrics/);
  assert.match(css, /\.bhavishya-module-grid/);
  assert.match(css, /overflow-x:auto/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(app, /aria-label="Main dashboard navigation"/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /@media\(max-width:520px\)/);
});


test("BHAVISHYA customer reviews inbox is reachable from navigation and overview", async () => {
  const app = await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx", root), "utf8");
  assert.match(app, /dashboardView === "reviews"/);
  assert.match(app, /aria-pressed=\{dashboardView === "reviews"\}/);
  assert.match(app, />Reviews</);
  assert.match(app, /setNotificationOpen\(false\); setSupportStatusFilter\("all"\); setDashboardView\("reviews"\); void loadSupportTickets\("all"\); void loadCustomerReviews\(\)/);
  assert.match(app, /Customer Reviews/);
  assert.match(app, /statusFilter === "all" \? "all" : statusFilter/);
  assert.match(app, /list_site_customer_reviews/);
  assert.match(app, /moderate_site_customer_review/);
});

test("BHAVISHYA does not expose a demo workspace or bypass owner authentication", async () => {
  const app = await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx", root), "utf8");
  assert.doesNotMatch(app, /BhavishyaDemoWorkspace|DEMO MODE|Explore dashboard demo/);
  assert.match(app, /profile\?\.platform_role !== "owner"/);
  assert.match(app, /signInWithPassword/);

});


test("BHAVISHYA phone back keeps the owner inside the dashboard and returns to overview", async () => {
  const app = await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx", root), "utf8");
  assert.match(app, /window\.addEventListener\("popstate", handlePhoneBack\)/);
  assert.match(app, /setDashboardView\("overview"\)/);
  assert.match(app, /__bhavishyaDashboard/);
  assert.match(app, /window\.history\.pushState/);
  assert.match(app, /setNotificationOpen\(false\)/);
});

test("BHAVISHYA login refresh keeps secure username and password authentication", async () => {
  const app = await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx", root), "utf8");
  const css = await readFile(new URL("src/site-studio/bhavishya-dashboard.css", root), "utf8");
  assert.match(app, /bhavishya-login-story/);
  assert.match(app, /Sign in securely/);
  assert.match(app, /autoComplete="username"/);
  assert.match(app, /autoComplete="current-password"/);
  assert.match(app, /signInWithPassword\(/);
  assert.match(app, /profile\?\.platform_role !== "owner"/);
  assert.match(css, /bhavishya-login-layout/);
  assert.match(css, /@media\(max-width:520px\)/);
});

 test("Payment verification has direct Testing001 navigation and retains owner MFA",async()=>{
  const app=await readFile(new URL("src/site-studio/BhavishyaDashboardApp.jsx",root),"utf8");
  const diagnostic=await readFile(new URL("src/site-studio/finance-v2/FinanceLegacyOrderDiagnostic.jsx",root),"utf8");
  assert.match(app,/FINANCE_V2_PREVIEW && <button[^>]+aria-pressed=\{dashboardView === "payment-verification"\}/);
  assert.match(app,/dashboardView === "payment-verification" && FINANCE_V2_PREVIEW \? \([\s\S]*?<OwnerFinanceAccess key=\{verifiedOwnerId\} client=\{supabase\}><FinanceLegacyOrderDiagnostic client=\{supabase\}\/><\/OwnerFinanceAccess>/);
  assert.match(diagnostic,/body:\{action:"readiness"\}/);
  assert.match(diagnostic,/body:\{action:"legacy-order-diagnostic",offset\}/);
  assert.match(diagnostic,/!validProviderReadiness\(r\.data\)/);
  assert.doesNotMatch(diagnostic,/submit-refund|enable-global-checkout|finance_v2_fulfill/);
 });

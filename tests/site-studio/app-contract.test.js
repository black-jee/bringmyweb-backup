import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

const authEntry = readFileSync("src/site-studio/SiteStudioApp.jsx", "utf8");
const workspace = readFileSync("src/site-studio/SiteStudioWorkspace.jsx", "utf8");
const app = authEntry + "\n" + workspace;
const publicApp = readFileSync("src/site-studio/SiteStudioPublicApp.jsx", "utf8");
const publicEntitlementMigration = readFileSync("supabase/migrations/20261128190836_site_studio_public_entitlement_enforcement.sql", "utf8");
const auth = readFileSync("src/site-studio/auth/SiteStudioAuthExperience.jsx", "utf8");
const entry = readFileSync("src/main.jsx", "utf8");
const renderer = readFileSync("src/site-studio/renderer/SereneStudioRenderer.jsx", "utf8");
const vercelRouting = readFileSync("vercel.json", "utf8");
const refreshShell = readFileSync("src/site-studio/refresh/StudioRefreshShell.jsx", "utf8");
const templateCard = readFileSync("src/site-studio/refresh/StudioTemplateCard.jsx", "utf8");

test("workspace enforces Vercel environment and matching Supabase project", () => {
  assert.ok(app.includes("getSiteStudioDeploymentAccess({"));
  assert.ok(app.includes('productionSchemaReady: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true"'));
  assert.ok(app.includes('deploymentAccess.status === "production-schema-pending"'));
  assert.ok(!app.includes('deploymentAccess.status === "production-schema-pending" && !isProductionOwner'));
  assert.ok(app.includes("Production Site Studio setup pending"));
  assert.match(authEntry, /if \(!canOpenSiteStudio\) return/);
  assert.match(authEntry, /if \(!canResolveAuth \|\| isPublicRoute \|\| isPublicHomeRoute\) return/);
  const mount = authEntry.indexOf("<LazySiteStudioWorkspace key={user.id} user={user}");
  assert.ok(mount > 0 && authEntry.indexOf("if (!canOpenSiteStudio) return") < mount);
  assert.doesNotMatch(authEntry, /void loadWorkspaceModule\(/);
  assert.ok(!app.includes('SUPABASE_URL.includes("vctyqqzedytovfsayqae")'));
});

test("initial session restoration has one bounded authoritative access-resolution path", () => {
  const read=authEntry.indexOf("const initialSession = Promise.resolve().then(() => supabase.auth.getSession())");
  const finish=authEntry.indexOf("const finishInitial",read);
  const listener=authEntry.indexOf("subscribeToAuthChanges();",finish);
  const timeout=authEntry.indexOf("restoreAuthSession(() => initialSession, {timeoutMs:20000})",listener);
  assert.ok(read>=0&&finish>read&&listener>finish&&timeout>listener);
  assert.ok(authEntry.indexOf("supabase.auth.onAuthStateChange(")<read);
  const recovery=authEntry.slice(timeout,authEntry.indexOf("\n    return () => {",timeout));
  assert.match(recovery,/setAuthStatus\("restore-timeout"\)/);
  assert.match(recovery,/initialSession\.then\(finishInitial, error => finishInitial\(\{error\}\)\)/);
  assert.doesNotMatch(recovery,/subscribeToAuthChanges\(\)|setAuthStatus\("signed-out"\)/);
  assert.match(authEntry,/if \(event === "PASSWORD_RECOVERY"\)/);
  assert.match(authEntry,/\["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"\]\.includes\(event\)/);
  assert.doesNotMatch(authEntry,/\["INITIAL_SESSION", "SIGNED_IN"/);
  assert.match(authEntry,/AuthSessionTimeoutError/);
  assert.match(authEntry,/eventVersion === authResolutionRef\.current/);
  assert.match(authEntry,/!active \|\| completed \|\| signOutInFlight\.current \|\| initialVersion !== authResolutionRef\.current/);
});

test("independent workspace uses Supabase auth without legacy organizer lookup", () => {
  assert.ok(app.includes("supabase.auth.getSession"));
  assert.ok(auth.includes('supabase.auth.signInWithPassword'));
  assert.ok(app.includes('from("site_projects")'));
  assert.ok(!app.includes('from("organizers")'));
  assert.ok(!app.includes("OrganizerWorkspace"));
});

test("Site Studio offers Google OAuth and returns to its own route", () => {
  assert.ok(auth.includes('supabase.auth.signInWithOAuth'));
  assert.ok(auth.includes('provider: "google"'));
  assert.ok(auth.includes('redirectTo: window.location.origin + "/studio"'));
  assert.ok(auth.includes("Continue with Google"));
});

test("template selection creates a Site Studio-owned draft from the released package", () => {
  assert.ok(app.includes('rpc("create_site_draft"'));
  assert.ok(app.includes("SITE_STUDIO_TEMPLATE_REGISTRY"));
  assert.ok(app.includes("getSiteStudioTemplate"));
  assert.ok(app.includes("create_site_draft"));
  assert.ok(app.includes("const { manifest, defaultDocument, metadata } = templatePackage"));
});

test("editor uses the revision-checked draft service and routes Publish through plan selection", () => {
  assert.ok(app.includes("loadRegisteredTemplateDraft"));
  assert.ok(app.includes("createRegisteredTemplateDraftService"));
  assert.ok(app.includes("service.saveDraft"));
  const publishStart = workspace.indexOf("const publish = async (savedDraft) =>");
  const trialStart = workspace.indexOf("const startTrialActivation =");
  const trialEnd = workspace.indexOf("const startPaidCheckout =", trialStart);
  const publishHandler = workspace.slice(publishStart, trialStart);
  const trialHandler = workspace.slice(trialStart, trialEnd);
  assert.ok(!publishHandler.includes('rpc("publish_site_version"'), "editor callback must not bypass the plan gate");
  assert.ok(trialHandler.includes('supabase.rpc("publish_site_version"'), "only the guarded entitlement handler may publish directly");
  assert.match(trialHandler, /IS_PRODUCTION_DEPLOYMENT && action === "activate"\s*\? supabase\.rpc\("start_site_free_trial", args\)\s*: supabase\.rpc\("publish_site_version", args\)/);
  assert.ok(!publishHandler.includes('rpc("start_site_free_trial"'), "editor callback must not consume a trial");
  assert.match(trialHandler, /if \(!action && !paidAccess\)/);
  assert.ok(app.includes('setScreen("publish-plans")'));
  assert.ok(app.includes("service.saveDraft"));
});

test("dedicated public site application selects the correct entitlement-aware published Site Studio RPC", () => {
  assert.ok(publicApp.includes('rpc("get_published_site"'));
  assert.ok(!publicApp.includes("get_preview_published_site"));
  assert.match(publicEntitlementMigration, /create or replace function public\.site_project_has_public_entitlement/);
  assert.match(publicEntitlementMigration, /and public\.site_project_has_public_entitlement\(project\.id\)/);
  assert.ok(publicApp.includes('window.location.pathname'));
  assert.ok(publicApp.includes("publicSupabase"));
});

test("published Site Studio pages enable the validated public enquiry flow", () => {
  assert.ok(publicApp.includes('rpc("submit_site_enquiry"'));
  assert.ok(publicApp.includes('preview={false} onSubmitEnquiry={PUBLIC_ENQUIRIES_ENABLED ? submitEnquiry : undefined}'));
  assert.ok(publicApp.includes('if (!PUBLIC_ENQUIRIES_ENABLED) throw new Error("Enquiries are not currently available.")'));
  assert.ok(renderer.includes("onSubmitEnquiry(payload)"));
});

test("published site owners can open a private enquiries inbox", () => {
  assert.ok(app.includes('from("site_enquiries")'));
  assert.ok(app.includes('.eq("owner_user_id", user.id)'));
  assert.ok(app.includes("PRIVATE INBOX"));
});

test("gallery uploads use the owner-scoped Site Studio storage bucket and opaque IDs", () => {
  assert.ok(workspace.includes('const LEGACY_ASSET_BUCKET = "site-studio-assets"'));
  assert.ok(workspace.includes('const PRIVATE_ASSET_BUCKET = "site-studio-assets-private"'));
  assert.ok(workspace.includes('const ASSET_BUCKET = PRIVATE_ASSET_DELIVERY_ENABLED ? PRIVATE_ASSET_BUCKET : LEGACY_ASSET_BUCKET'));
  assert.ok(workspace.includes('storage.from(ASSET_BUCKET).upload(path, optimized'));
  assert.ok(workspace.includes('const assetId = "ast_"'));
  assert.ok(workspace.includes("MAX_ASSET_UPLOAD_BYTES = 3 * 1024 * 1024"));
  assert.ok(workspace.includes("optimized.size > MAX_ASSET_UPLOAD_BYTES"));
});

test("workspace presents the redesigned template hub through the shared refresh shell", () => {
  assert.ok(workspace.includes('import { StudioRefreshShell } from "./refresh/StudioRefreshShell.jsx"'));
  assert.ok(workspace.includes('activeScreen="templates"'));
  assert.ok(refreshShell.includes('aria-label="Site Studio navigation"'));
  assert.ok(refreshShell.includes('label: "My Sites"'));
  assert.ok(refreshShell.includes('label: "Templates"'));
  assert.ok(workspace.includes('screen === "template-preview"'));
  assert.ok(templateCard.includes('aria-label={"Open full preview of " + metadata.name}'));
  assert.ok(templateCard.includes('aria-label={"Create a website with " + metadata.name}'));
});

test("published websites expose an owner-authorized unpublish action", () => {
  assert.ok(app.includes('rpc("unpublish_site"'));
  assert.ok(app.includes("Unpublish"));
});




test("Vercel rewrites the trailing-slash Site Studio URL to the SPA entry", () => {
  assert.ok(JSON.parse(vercelRouting).rewrites.some((route) => route.source === "/studio/" && route.destination === "/index.html"));
});

test("the app entry separates published websites from the authenticated Site Studio application", () => {
  assert.ok(entry.includes('import("./site-studio/SiteStudioApp.jsx")'));
  assert.ok(entry.includes('import("./site-studio/SiteStudioPublicApp.jsx")'));
  assert.ok(entry.includes("root.render(<App />)"));
  assert.ok(!entry.includes("CompanyHome"));
  assert.ok(!entry.includes("OwnerPanel"));
});

test("gallery cards are rendered from filtered active registered packages through the reusable card", () => {
  assert.ok(workspace.includes("visibleTemplates.map((templatePackage) => {") && workspace.includes("<StudioTemplateCard key={packageId}"));
  assert.ok(workspace.includes('import { StudioTemplateCard } from "./refresh/StudioTemplateCard.jsx"'));
  assert.match(workspace,/onUse=\{\(id,document\)=>COMMERCIAL_PRICING_PREVIEW \? showTemplateStart\(id,selectedPaletteId,"templates"\) : createSite\(id,document\)\}/);
  assert.ok(templateCard.includes("metadata.name"));
  assert.ok(templateCard.includes("metadata.description"));
  assert.ok(templateCard.includes("manifest.packageId"));
});

test("editor and preview resolve their components from the selected package", () => {
  assert.ok(app.includes("getSiteStudioTemplate(activeDraft.packageId)?.Editor"));
  assert.ok(app.includes("getSiteStudioTemplate(activeDraft.packageId)?.Renderer"));
  assert.ok(app.includes("record.document?.metadata?.templatePackageId"));
  assert.ok(app.includes('|| "tpl_serene_studio_v1"'));
  assert.ok(app.includes("This template release is not installed"));
});

test("draft creation persists the selected package release identity and starter document", () => {
  assert.ok(app.includes("p_package_id: manifest.packageId"));
  assert.ok(app.includes("p_package_version: manifest.packageVersion"));
  assert.ok(app.includes("p_schema_version: manifest.documentSchemaVersion"));
  assert.ok(app.includes("p_document: { ...clone(documentOverride || defaultDocument), metadata:"));
});

test("registered template editors receive their own manifest and renderer contracts", () => {
  assert.ok(app.includes("manifest={getSiteStudioTemplate(activeDraft.packageId)?.manifest}"));
  assert.ok(app.includes("Renderer={getSiteStudioTemplate(activeDraft.packageId)?.Renderer}"));
  assert.ok(app.includes("templateName={getSiteStudioTemplate(activeDraft.packageId)?.metadata.name}"));
});

test("public template identity stays in validated document metadata for package-aware rendering", () => {
  assert.ok(app.includes("templatePackageId: manifest.packageId"));
  assert.ok(app.includes("templatePackageVersion: manifest.packageVersion"));
  assert.ok(app.includes('|| "tpl_serene_studio_v1"'));
});


test("advanced and professional visual editors are loaded only when their modes are opened", () => {
  assert.match(app, /const AdvancedVisualEditor = lazy\(\(\) => import\("\.\/advanced-editor\/AdvancedVisualEditor\.jsx"\)\)/);
  assert.match(app, /const ProfessionalEditorWorkspace = lazy\(\(\) => import\("\.\/professional-editor\/ProfessionalEditorWorkspace\.jsx"\)\)/);
  assert.match(app, /<Suspense fallback=\{<StudioLoadingState title="Opening Advanced Editing"/);
  assert.match(app, /<Suspense fallback=\{<StudioLoadingState title="Opening Professional Editor"/);
  assert.doesNotMatch(app, /import AdvancedVisualEditor from/);
  assert.doesNotMatch(app, /import ProfessionalEditorWorkspace from/);
  assert.doesNotMatch(app, /import "\.\/advanced-editor\/advanced-visual-editor\.css"/);
});


test("the authentication entry defers the workspace and template registry until access is granted", () => {
  assert.match(authEntry, /import\("\.\/SiteStudioWorkspace\.jsx"\)/);
  assert.match(authEntry, /<LazySiteStudioWorkspace key=\{user\.id\} user=\{user\}/);
  assert.doesNotMatch(authEntry, /SITE_STUDIO_TEMPLATE_REGISTRY|createSupabaseDraftAdapter|AdvancedVisualEditor|ProfessionalEditorWorkspace/);
  assert.match(workspace, /SITE_STUDIO_TEMPLATE_REGISTRY\.list\(\)/);
  assert.match(workspace, /getSiteStudioTemplate/);
  assert.match(authEntry, /Preparing your workspace…/);
});


test("signed-out Site Studio entry loads only lightweight shell CSS and defers workspace styles", () => {
  const entryStyles = readFileSync("src/site-studio/site-studio-entry.css", "utf8");
  assert.match(authEntry, /import "\.\/site-studio-entry\.css"/);
  assert.doesNotMatch(authEntry, /import "\.\/site-studio-app\.css"/);
  assert.match(workspace, /import "\.\/site-studio-app\.css"/);
  assert.match(entryStyles, /\.studio-state/);
  assert.match(entryStyles, /\.studio-empty/);
  assert.match(entryStyles, /\.studio-primary/);
});


test("build-time Supabase configuration guard validates both Vercel and Render", async () => {
  const guard = await readFile(new URL("../../scripts/check-vercel-env.mjs", import.meta.url), "utf8");
  assert.match(guard, /process\.env\.VERCEL === "1"/);
  assert.match(guard, /process\.env\.RENDER === "true"/);
  assert.match(guard, /VITE_SUPABASE_URL/);
  assert.match(guard, /VITE_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(guard, /isSupportedBuild/);
});

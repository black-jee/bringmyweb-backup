import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const shellPath = new URL("../../src/site-studio/refresh/StudioRefreshShell.jsx", import.meta.url);
const shellCssPath = new URL("../../src/site-studio/refresh/studio-refresh-shell.css", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);

test("My Sites and Template Gallery use the separate refresh shell", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  assert.match(workspace, /import \{ StudioRefreshShell \} from "\.\/refresh\/StudioRefreshShell\.jsx"/);
  assert.equal((workspace.match(/<StudioRefreshShell/g) || []).length, 8);
  assert.match(workspace, /activeScreen="sites"/);
  assert.match(workspace, /activeScreen="templates"/);
  assert.match(workspace, /activeScreen="profile"/);
  assert.match(workspace, /breadcrumb="Unified Responses"/);
  assert.match(workspace, /setSiteSearch/);
  assert.match(workspace, /setTemplateSearch/);
  assert.match(workspace, /setTemplateCategory/);
  assert.match(workspace, /setTemplateTier/);
  for (const callback of ["onUse={createSite}", "onEdit={openSite}", "onPreview={openPreview}", "onOpenEnquiries={openEnquiries}", "onUnpublish={unpublish}", "onCopyLink={copyPublicLink}"]) {
    assert.ok(workspace.includes(callback), "existing workspace action was removed: " + callback);
  }
});

test("refresh shell keeps navigation and account actions callback-driven", async () => {
  const shell = await readFile(shellPath, "utf8");
  for (const token of ["onNavigate", "onSignOut", "search", "actions", "aria-current", "children"]) {
    assert.ok(shell.includes(token), "missing shell contract: " + token);
  }
  assert.match(shell, /onNavigate\?\.\(id\)/);
  assert.match(shell, /onNavigate\?\.\("profile"\)/);
  assert.match(shell, /studio-app studio-reference-shell studio-refresh-shell/);
});

test("refresh shell uses approved lavender tokens and responsive mobile navigation", async () => {
  const css = await readFile(shellCssPath, "utf8");
  for (const token of ["#6D28D9", "#4C1D95", "#F2EBFF", "#DED0FA", "#FAF8FF"]) {
    assert.ok(css.includes(token), "missing palette token " + token);
  }
  assert.match(css, /@media\s*\(max-width:760px\)/);
  assert.match(css, /position:fixed;inset:auto 0 0/);
  assert.match(css, /prefers-reduced-motion/);
});

const siteCardPath = new URL("../../src/site-studio/refresh/StudioSiteCard.jsx", import.meta.url);
const templateCardPath = new URL("../../src/site-studio/refresh/StudioTemplateCard.jsx", import.meta.url);

test("My Sites uses a reusable site card without dropping site actions", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const card = await readFile(siteCardPath, "utf8");
  assert.match(workspace, /import \{ StudioSiteCard \} from "\.\/refresh\/StudioSiteCard\.jsx"/);
  assert.match(workspace, /<StudioSiteCard key=\{site\.id\}/);
  for (const action of ["onEdit={openSite}", "onPreview={openPreview}", "onCopyLink={copyPublicLink}", "onOpenEnquiries={openEnquiries}", "onUnpublish={unpublish}"]) {
    assert.ok(workspace.includes(action), "missing site action callback: " + action);
  }
  for (const token of ["Edit website", "Preview", "Open website", "Copy link", "Enquiries", "Unpublish", "PRIVATE DRAFT", "PUBLISHED"]) {
    assert.ok(card.includes(token), "missing site card behavior: " + token);
  }
});

test("Template Gallery uses a reusable card and retains live preview and creation callbacks", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const card = await readFile(templateCardPath, "utf8");
  assert.match(workspace, /import \{ StudioTemplateCard \} from "\.\/refresh\/StudioTemplateCard\.jsx"/);
  assert.match(workspace, /<StudioTemplateCard key=\{packageId\}/);
  assert.match(workspace, /Preview=\{TemplateGalleryLivePreview\}/);
  assert.match(workspace, /onUse=\{createSite\}/);
  for (const token of ["Full preview", "Use template", "resolveTemplateCapabilityLabels", "Included template capabilities", "metadata.tags"]) {
    assert.ok(card.includes(token), "missing template card behavior: " + token);
  }
});

const overviewPath = new URL("../../src/site-studio/refresh/StudioSitesOverview.jsx", import.meta.url);

test("My Sites overview metrics are isolated from workspace orchestration", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const overview = await readFile(overviewPath, "utf8");
  assert.match(workspace, /import \{ StudioSitesOverview \} from "\.\/refresh\/StudioSitesOverview\.jsx"/);
  assert.match(workspace, /<StudioSitesOverview totalSites=\{sites\.length\}/);
  for (const label of ["All websites", "Published", "Private drafts"]) {
    assert.ok(overview.includes(label), "missing overview metric: " + label);
  }
  for (const callback of ["onFilterChange", "onBrowseTemplates"]) {
    assert.ok(overview.includes(callback), "missing overview callback: " + callback);
  }
});

const galleryControlsPath = new URL("../../src/site-studio/refresh/StudioTemplateGalleryControls.jsx", import.meta.url);

test("Template Gallery controls preserve category and plan counts and callbacks", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const controls = await readFile(galleryControlsPath, "utf8");
  assert.match(workspace, /import \{ StudioTemplateGalleryControls \} from "\.\/refresh\/StudioTemplateGalleryControls\.jsx"/);
  assert.match(workspace, /<StudioTemplateGalleryControls visibleCount=\{visibleTemplates\.length\}/);
  assert.match(workspace, /packages=\{galleryTemplatePackages\}/);
  assert.match(workspace, /const availableTemplatePackages = activeTemplatePackages\.filter\(\(item\) => item\.manifest\.packageId !== "tpl_imported_website_v1"\)/);
  assert.match(workspace, /const galleryTemplatePackages = availableTemplatePackages/);
  assert.match(workspace, /packageId === "tpl_imported_website_v1"[\s\S]*temporarily paused/);
  assert.doesNotMatch(workspace, /HtmlWebsiteImporter|html-importer|Import HTML website/);
  for (const token of ["Filter templates by category", "Filter templates by plan", "All templates", "All plans", "aria-pressed", "categoryCount", "onCategoryChange", "onTierChange"]) {
    assert.ok(controls.includes(token), "missing gallery control contract: " + token);
  }
  assert.match(controls, /packages\.filter\(\(item\) => item\.metadata\.category\.toLowerCase\(\) === category\)/);
  assert.match(controls, /packages\.filter\(\(item\) => \(item\.metadata\.tier \|\| "free"\) === tier\)/);
  assert.doesNotMatch(controls, /templateCategories\.packages/);
});

const accountMenuPath = new URL("../../src/site-studio/refresh/StudioWorkspaceAccountMenu.jsx", import.meta.url);

test("My Sites and Template Gallery share one account and updates menu", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const menu = await readFile(accountMenuPath, "utf8");
  assert.match(workspace, /import \{ StudioWorkspaceAccountMenu \} from "\.\/refresh\/StudioWorkspaceAccountMenu\.jsx"/);
  assert.equal((workspace.match(/<StudioWorkspaceAccountMenu/g) || []).length, 7);
  for (const token of ["Workspace updates", "Account profile", "Profile &amp; security", "Sign out", "onToggleUpdates", "onToggleProfile", "onOpenProfile", "onSignOut", "aria-expanded"]) {
    assert.ok(menu.includes(token), "missing shared account menu behavior: " + token);
  }
});

const refreshThemePath = new URL("../../src/site-studio/refresh/studio-refresh-theme.css", import.meta.url);

test("Familiar Flow overrides the legacy purple refresh theme on the shared workspace", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const theme = await readFile(familiarFlowPath, "utf8");
  assert.ok(workspace.indexOf('import "./refresh/studio-refresh-theme.css";') < workspace.indexOf('import "./familiar-flow-system.css";'));
  for (const token of ["#4566D8", "#304DB7", "#EDF1FF", "#E3E8F1", "#F08B72"]) {
    assert.ok(theme.includes(token), "missing Familiar Flow token " + token);
  }
  for (const selector of [
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-refresh-sidebar",
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-template-gallery-card",
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-template-gallery-filters button",
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-template-gallery-card-actions .studio-template-gallery-use"
  ]) assert.ok(theme.includes(selector), "missing Familiar Flow workspace selector " + selector);
  assert.match(theme, /prefers-reduced-motion/);
});

test("template gallery keeps palette controls below and separate from the cover preview", async () => {
  const theme = await readFile(refreshThemePath, "utf8");
  const card = await readFile(new URL("../../src/site-studio/refresh/StudioTemplateCard.jsx", import.meta.url), "utf8");
  assert.match(theme, /studio-template-gallery-card-art\{position:relative;z-index:0;isolation:isolate;flex:0 0 auto;overflow:hidden\}/);
  assert.match(theme, /studio-template-gallery-card-content\{position:relative;z-index:1;isolation:isolate;min-width:0\}/);
  assert.match(card, /<div className="studio-template-gallery-card-art">[\s\S]*?<\/div>\s*<div className="studio-template-gallery-card-content">[\s\S]*?studio-template-card-palettes/);
  assert.ok(card.indexOf('className="studio-template-gallery-card-art"') < card.indexOf('className="studio-template-card-palettes"'));
});

test("refreshed Site Studio controls keep comfortable touch targets on mobile", async () => {
  const theme = await readFile(refreshThemePath, "utf8");
  assert.match(theme, /@media\s*\(max-width:760px\)/);
  assert.match(theme, /studio-reference-site-card \.studio-site-actions>\*\{\s*min-height:44px/);
  assert.match(theme, /studio-template-gallery-filters button\{min-height:44px/);
  assert.match(theme, /studio-template-gallery-card-actions button\{\s*min-height:44px/);
});

test("refreshed Site Studio mobile shell overrides the desktop grid column", async () => {
  const shellCss = await readFile(new URL("../../src/site-studio/refresh/studio-refresh-shell.css", import.meta.url), "utf8");
  assert.match(shellCss, /@media\s*\(max-width:760px\)\s*\{\.studio-app\.studio-reference-shell\.studio-refresh-shell\{grid-template-columns:1fr/);
});

test("Familiar Flow workspace search and gallery focus accents stay in the blue system", async () => {
  const theme = await readFile(familiarFlowPath, "utf8");
  assert.match(theme, /studio-app:not\(\.studio-public-site\):not\(\.studio-my-sites-shell\) \.studio-kicker/);
  assert.ok(theme.includes(":focus-visible{"), "missing keyboard focus-visible styling");
  assert.ok(theme.includes(":not(.av-rendered-site *)"), "focus treatment must not leak into embedded customer-site canvases");
  assert.match(theme, /studio-refresh-shell:not\(\.studio-my-sites-shell\) \.studio-template-gallery-filters button\.is-active/);
  assert.ok(theme.includes("#4566D8"));
  assert.ok(theme.includes("#9EB0F0"));
});

test("refreshed Site Studio account controls meet mobile touch target sizing", async () => {
  const theme = await readFile(refreshThemePath, "utf8");
  assert.match(theme, /studio-refresh-shell \.studio-reference-icon-button,[\s\S]*?studio-refresh-shell \.studio-reference-avatar\{width:44px;height:44px;min-width:44px;min-height:44px\}/);
});


test("Template Preview toolbar controls meet the 44px touch target standard", async () => {
  const appCss = await readFile(new URL("../../src/site-studio/site-studio-app.css", import.meta.url), "utf8");
  assert.match(appCss, /\.studio-template-preview-toolbar button\{min-width:88px;min-height:44px;/);
});


test("Template Preview back navigation meets the 44px touch target standard", async () => {
  const appCss = await readFile(new URL("../../src/site-studio/site-studio-app.css", import.meta.url), "utf8");
  assert.match(appCss, /\.studio-template-preview>\.studio-nav \.studio-back\{min-height:44px\}/);
});


test("Profile and Security uses Familiar Flow styling without changing form actions", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const theme = await readFile(familiarFlowPath, "utf8");
  assert.match(workspace, /screen === "profile"\) return <StudioRefreshShell className="studio-profile-page"/);
  for (const token of ["onSubmit={updatePassword}", 'autoComplete="new-password"', "onClick={onSignOut}", "profileSaving"]) {
    assert.ok(workspace.includes(token), "missing Profile & Security behavior: " + token);
  }
  for (const selector of [
    ".studio-app:not(.studio-public-site):not(.studio-my-sites-shell) .studio-profile-form",
    ".studio-app:not(.studio-public-site):not(.studio-my-sites-shell) .studio-profile-form input",
    ".studio-app:not(.studio-public-site):not(.studio-my-sites-shell) .studio-profile-signout"
  ]) assert.ok(theme.includes(selector), "missing Familiar Flow Profile rule: " + selector);
  assert.ok(theme.includes("#4566D8"));
});


test("Template Preview uses Familiar Flow chrome and keeps touch controls accessible", async () => {
  const theme = await readFile(familiarFlowPath, "utf8");
  for (const selector of [
    ".studio-template-preview .studio-template-preview-toolbar",
    ".studio-template-preview .studio-template-preview-toolbar button",
    ".studio-template-preview .studio-template-preview-toolbar button.is-active"
  ]) assert.ok(theme.includes(selector), "missing Familiar Flow Template Preview rule: " + selector);
  assert.ok(theme.includes("min-height:44px"));
  assert.ok(theme.includes("#4566D8"));
});


test("Private Enquiries inbox uses Familiar Flow styling and preserves private contact behavior", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const theme = await readFile(familiarFlowPath, "utf8");
  assert.match(workspace, /screen === "inbox" && inboxSite\) \{/);
  for (const token of ["visibleEnquiries.map(item=>", "item.sender_email", "item.sender_phone", 'href={"mailto:"+item.sender_email}', 'href={"tel:"+item.sender_phone}', "inboxLoading"]) {
    assert.ok(workspace.includes(token), "missing private inbox behavior: " + token);
  }
  for (const selector of [
    ".studio-app:not(.studio-public-site):not(.studio-my-sites-shell) .studio-enquiry-card",
    ".studio-app:not(.studio-public-site):not(.studio-my-sites-shell) .studio-enquiry-contact a"
  ]) assert.ok(theme.includes(selector), "missing Familiar Flow inbox rule: " + selector);
  assert.ok(theme.includes("#4566D8"));
});

const familiarFlowPath = new URL("../../src/site-studio/familiar-flow-system.css", import.meta.url);
const siteStudioEntryPath = new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url);
const authExperiencePath = new URL("../../src/site-studio/auth/SiteStudioAuthExperience.jsx", import.meta.url);

test("Familiar Flow product styling loads after legacy workspace styles and stays local to its owning entry", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  const app = await readFile(siteStudioEntryPath, "utf8");
  const auth = await readFile(authExperiencePath, "utf8");
  assert.ok(workspace.indexOf('import "./site-studio-app.css";') < workspace.indexOf('import "./refresh/studio-refresh-theme.css";'));
  assert.ok(workspace.indexOf('import "./refresh/studio-refresh-theme.css";') < workspace.indexOf('import "./familiar-flow-system.css";'));
  assert.ok(workspace.indexOf('import "./familiar-flow-system.css";') < workspace.indexOf('import "./refresh/everyday-flow-theme.css";'));
  assert.ok(app.indexOf('import "./site-studio-lavender-refresh.css";') < app.indexOf('import "./familiar-flow-system.css";'));
  assert.doesNotMatch(auth, /familiar-flow-system\.css/);
});

test("shared Familiar Flow account and notification controls do not inherit legacy purple accents", async () => {
  const css = await readFile(familiarFlowPath, "utf8");
  for (const selector of [
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-reference-icon-button:hover",
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-reference-avatar",
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-reference-notification-dot",
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-reference-popover",
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-reference-popover-heading",
    ".studio-refresh-shell:not(.studio-my-sites-shell) .studio-reference-profile>button:hover"
  ]) assert.ok(css.includes(selector), "missing Familiar Flow account control selector: " + selector);
  assert.ok(css.includes("#F08B72"), "notification accent should use Familiar Flow coral");
  assert.ok(css.includes("#4566D8"), "workspace accent should use Familiar Flow blue");
});



test("dark mode controls and styling remain paused across Site Studio", async () => {
  const shell = await readFile(shellPath, "utf8");
  const workspace = await readFile(workspacePath, "utf8");
  const app = await readFile(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");
  const easyEditor = await readFile(new URL("../../src/site-studio/editor/EasyEditingTemplateEditor.jsx", import.meta.url), "utf8");
  assert.ok(!shell.includes("studio-workspace-theme-toggle"));
  assert.ok(!shell.includes("Dark mode") && !shell.includes("Light mode"));
  assert.ok(!workspace.includes("studio-dark-theme.css") && !app.includes("studio-dark-theme.css"));
  assert.ok(!workspace.includes("studio-workspace-theme-toggle") && !app.includes("studio-workspace-theme-toggle"));
  assert.ok(!easyEditor.includes("easy-editing__theme-toggle"));
  assert.ok(!easyEditor.includes("Switch editor to dark mode") && !easyEditor.includes("Switch editor to light mode"));
  assert.ok(easyEditor.includes('data-theme="light"'));
});

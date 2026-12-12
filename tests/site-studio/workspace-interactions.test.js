import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const authEntry = read("../../src/site-studio/SiteStudioApp.jsx");
const loadingUi = read("../../src/site-studio/StudioLoadingSkeleton.jsx");
const workspace = read("../../src/site-studio/SiteStudioWorkspace.jsx");
const maisonManifest = read("../../src/site-studio/packages/maison-velour/manifest.js");
const workspaceCss = read("../../src/site-studio/site-studio-app.css");
const app = authEntry + "\n" + workspace;
const editor = read("../../src/site-studio/editor/SchemaDrivenTemplateEditor.jsx");
const easyEditor = read("../../src/site-studio/editor/EasyEditingTemplateEditor.jsx");
const renderer = read("../../src/site-studio/renderer/SereneStudioRenderer.jsx");
const entry = read("../../src/main.jsx");
const siteCard = read("../../src/site-studio/refresh/StudioSiteCard.jsx");
const templateCard = read("../../src/site-studio/refresh/StudioTemplateCard.jsx");
const overview = read("../../src/site-studio/refresh/StudioSitesOverview.jsx");
const refreshShell = read("../../src/site-studio/refresh/StudioRefreshShell.jsx");
const accountMenu = read("../../src/site-studio/refresh/StudioWorkspaceAccountMenu.jsx");
const refreshShellCss = read("../../src/site-studio/refresh/studio-refresh-shell.css");
const lavenderCss = read("../../src/site-studio/site-studio-lavender-refresh.css");
const familiarFlowCss = read("../../src/site-studio/refresh/everyday-flow-theme.css");
const showcaseCarousel = read("../../src/site-studio/packages/TemplateShowcaseCarousel.jsx");
const showcaseResolver = read("../../src/site-studio/packages/showcase-resolver.js");

test("the application entry mounts the independent Site Studio workspace", () => {
  assert.match(entry, /import\("\.\/site-studio\/SiteStudioApp\.jsx"\)/);
  assert.match(entry, /appLoad\s*\.then\(\(\{ default: App \}\) => root\.render\(<App \/>\)\)/);
  assert.doesNotMatch(entry, /SiteStudioTemplateGallery|CompanyHome|OwnerPanel/);
  assert.match(app, /Templates/);
});

test("My Sites actions remain connected through the reusable site card", () => {
  assert.match(workspace, /<StudioSiteCard key=\{site\.id\}/);
  for (const callback of ["onEdit={openSite}", "onPreview={openPreview}", "onCopyLink={copyPublicLink}", "onOpenEnquiries={openEnquiries}", "onUnpublish={unpublish}"]) assert.ok(workspace.includes(callback));
  for (const action of ["onEdit(site)", "onPreview(site)", "onCopyLink(site.slug)", "onOpenEnquiries(site)", "onUnpublish(site)"]) assert.ok(siteCard.includes(action));
});

test("template preview and selection create a Site Studio draft through the reusable card", () => {
  assert.ok(workspace.includes('onPreview={(id, paletteId) => { setSelectedTemplateId(id); setPreviewThemePreset(paletteId || ""); setShowTemplateSamples(true); setScreen("template-preview"); }}'));
  assert.match(workspace, /packageId === "tpl_imported_website_v1"[\s\S]*temporarily paused/);
  assert.doesNotMatch(workspace, /HtmlWebsiteImporter|html-importer|Import HTML website/);
  assert.match(workspace,/onUse=\{\(id,document\)=>COMMERCIAL_PRICING_PREVIEW \? showTemplateStart\(id,selectedPaletteId,"templates"\) : createSite\(id,document\)\}/);
  assert.ok(templateCard.includes("onPreview(manifest.packageId, activePaletteId)"));
  assert.ok(templateCard.includes("onUse(manifest.packageId, previewDocument)"));
  assert.match(workspace, /create_site_draft/);
  assert.match(workspace, /setScreen\("templates"\)/);
});

test("draft preview, Android back navigation and account security controls are wired", () => {
  assert.match(app, /const openPreview = async \(site\)/);
  assert.match(app, /siteStudioScreen/);
  assert.match(app, /addEventListener\("popstate"/);
  assert.match(app, /const updatePassword = async/);
  assert.match(app, /supabase\.auth\.updateUser\(\{ password: profilePassword \}\)/);
});

test("published link is displayed and offers copy and open actions", () => {
  assert.match(app, /YOUR PUBLIC WEBSITE LINK/);
  assert.match(app, /copyPublicLink\(publishedUrl\.split\("\/site\/"\)\.pop\(\)\)/);
  assert.match(app, /href=\{publishedUrl\}/);
});

test("universal Simple Editing save and publish controls call the persistence callbacks", () => {
  assert.match(editor, /onClick=\{save\}/);
  assert.match(editor, /onClick=\{publish\}/);
  assert.match(editor, /await onSave\(document\)/);
  assert.match(editor, /await onPublish\(saved\)/);
});

test("public website navigation and enquiry submission have live handlers", () => {
  assert.match(renderer, /onClick=\{\(\) => setOpen\(\(value\) => !value\)\}/);
  assert.match(renderer, /<form onSubmit=\{submit\}>/);
  assert.match(renderer, /await onSubmitEnquiry\(payload\)/);
});

test("initial My Sites screen does not create a duplicate Android Back history entry", () => {
  assert.match(app, /const initialScreenHistoryRef = React\.useRef\(true\)/);
  assert.match(app, /if \(initialScreenHistoryRef\.current\) \{ initialScreenHistoryRef\.current = false; return; \}/);
  assert.match(app, /window\.history\.replaceState\(\{ siteStudioScreen: allowed\.includes\(requested\) \? requested : "sites" \}/);
  assert.ok(workspace.includes('previous?.siteStudioScreen===requested&&["editor-mode","easy-editor"].includes(requested)'));
  assert.ok(workspace.includes("if(new URL(nextUrl,window.location.origin).href===window.location.href)"));
});

test("canceling Back from an unsaved editor restores the last editor URL, not the destination URL", () => {
  assert.match(app, /const screenUrlRef = React\.useRef\(window\.location\.href\)/);
  assert.match(app, /screenUrlRef\.current = url\.href/);
  assert.match(app, /if \(!leave\)[\s\S]*?window\.history\.pushState\(\{ siteStudioScreen: screenRef\.current \}, "", screenUrlRef\.current\)/);
  assert.match(app, /screenUrlRef\.current = currentUrl\.href/);
  assert.match(app, /screenUrlRef\.current = new URL\(nextUrl, window\.location\.origin\)\.href/);
});

test("public website Copy link has a fallback when the Clipboard API is unavailable", () => {
  assert.match(app, /navigator\.clipboard\?\.writeText/);
  assert.match(app, /document\.execCommand\("copy"\)/);
  assert.match(app, /Copy is unavailable here\. Copy this link:/);
});

test("template selection resolves a registered package before opening its preview", () => {
  assert.match(workspace, /onPreview=\{\(id, paletteId\) => \{ setSelectedTemplateId\(id\); setPreviewThemePreset\(paletteId \|\| ""\); setShowTemplateSamples\(true\); setScreen\("template-preview"\); \}\}/);
  assert.match(workspace, /setSelectedTemplateId\(loaded\.packageId\)/);
  assert.match(templateCard, /onPreview\(manifest\.packageId, activePaletteId\)/);
  assert.match(workspace, /getSiteStudioTemplate\(selectedTemplateId\)/);
  assert.match(workspace, /const createSite = async \(packageId = selectedTemplateId(?:, documentOverride = null, throwOnError = false)?\)/);
});

test("opening an existing draft resolves its saved package before selecting editor", () => {
  assert.match(app, /loadRegisteredTemplateDraft\(adapter, draft\.id\)/);
  assert.match(app, /setSelectedTemplateId\(loaded\.packageId\)/);
});
 
test("opening an existing website has bounded waits for both draft lookup and saved-draft loading", () => {
  assert.match(workspace, /function withWorkspaceRequestTimeout\(request, label, timeoutMs = 15000\)/);
  const openSiteStart = workspace.indexOf('const openSite = async (site, destination = "editor-mode")');
  const openSiteEnd = workspace.indexOf("const openEnquiries = async (site)", openSiteStart);
  assert.ok(openSiteStart>=0&&openSiteEnd>openSiteStart);
  const openSiteHandler = workspace.slice(openSiteStart, openSiteEnd);
  assert.match(openSiteHandler,/destination === "publish-plans"/);
  assert.match(openSiteHandler, /withWorkspaceRequestTimeout\([\s\S]*?maybeSingle\(\)[\s\S]*?Finding your website draft/);
  assert.match(openSiteHandler, /withWorkspaceRequestTimeout\([\s\S]*?loadRegisteredTemplateDraft\(adapter, draft\.id\)[\s\S]*?Loading your saved website/);
  assert.match(openSiteHandler, /const request = beginWebsiteLoad\(\);/);
  assert.match(openSiteHandler, /if \(!request\.isCurrent\(\)\) return;[\s\S]*?const recovery=loadBioRecovery\(loaded,site\.id\);[\s\S]*?loadActiveSiteAssetUrls\(recovery\.document\|\|loaded\.document, site\.id, request\)[\s\S]*?commitLoadedWebsite\(request, \{\.\.\.loaded,recovery\}, site\.id, urls, site\.status\)/);
  assert.match(openSiteHandler, /finally \{ if \(request\.finish\(\)\) setBusy\(false\); \}/);
});
 
test("Easy Editing is bundled with the workspace instead of waiting for a deferred editor chunk", () => {
  assert.match(workspace, /import EasyEditingTemplateEditor from "\.\/editor\/EasyEditingTemplateEditor\.jsx"/);
  assert.doesNotMatch(workspace, /lazy\(\(\) => import\("\.\/editor\/EasyEditingTemplateEditor\.jsx"\)\)/);
  const easyStart = workspace.indexOf('if (screen === "easy-editor" && activeDraft)');
  const easyEnd = workspace.indexOf('if (screen === "editor" && activeDraft)', easyStart);
  const easyRoute = workspace.slice(easyStart, easyEnd);
  assert.match(easyRoute, /<EasyEditingTemplateEditor/);
  assert.doesNotMatch(easyRoute, /<Suspense/);
});


test("authentication entry defers the template workspace until a signed-in user is ready", () => {
  assert.match(authEntry, /import\("\.\/SiteStudioWorkspace\.jsx"\)/);
  assert.match(authEntry, /if \(isPublicHomeRoute\) return <Suspense[^\n]+<BusinessHome\s+affiliateEnabled=\{canOpenSiteStudio&&AFFILIATE_ENABLED\}\s+supportEnabled=\{canOpenSiteStudio&&import\.meta\.env\.VITE_SITE_CUSTOMER_SUPPORT_ENABLED==="true"\}\s+legalPreview=\{canShowLegalDraft\(deploymentAccess,"\?legal-preview=1"\)\}\s+featuredReleases=\{showFeaturedCatalogue\?featuredReleases:\[\]\}\s*\/>/);
  assert.match(authEntry, /<LazySiteStudioWorkspace key=\{user\.id\} user=\{user\}/);
  assert.doesNotMatch(authEntry, /SITE_STUDIO_TEMPLATE_REGISTRY|createSupabaseDraftAdapter/);
  assert.match(workspace, /SITE_STUDIO_TEMPLATE_REGISTRY\.list\(\)/);
});


test("My Sites supports updated-time and name sorting, refresh, and clearable search", () => {
  assert.ok(workspace.includes('const [siteSort, setSiteSort] = useState("recent")'));
  assert.ok(workspace.includes("const sortedSites = useMemo("));
  assert.ok(workspace.includes("Recently updated"));
  assert.ok(workspace.includes("Oldest updated"));
  assert.ok(workspace.includes("Name A–Z"));
  assert.ok(workspace.includes('aria-label="Refresh websites"'));
  assert.ok(workspace.includes('aria-label="Clear site search"'));
  assert.ok(siteCard.includes("formatUpdatedAt(site.updated_at)"));
  assert.ok(workspace.includes("formatUpdatedAt={formatSiteUpdatedAt}"));
  assert.match(siteCard, /<Preview site=\{site\} loadPreview=\{loadPreview\} previewRevision=\{previewRevision\}\/>/);
  assert.match(workspace, /const loadSiteThumbnail = useCallback\(async \(site\)/);
  assert.match(workspace, /loadRegisteredTemplateDraft\(adapter, draft\.id\)/);
  assert.match(workspace, /Preview=\{SiteCardLivePreview\} loadPreview=\{loadSiteThumbnail\}/);
  assert.match(workspaceCss, /studio-site-thumbnail-preview iframe/);
  assert.doesNotMatch(siteCard, /studio-site-art-window/);
});

test("clear-search control is separate from the search input wrapper", () => {
  assert.ok(workspace.includes('className="studio-workspace-search studio-reference-search"'));
  assert.ok(workspace.includes('aria-label="Clear site search"'));
});

test("My Sites status metrics filter published and private websites", () => {
  assert.match(workspace, /\[site\.name, site\.slug\]\.some/);
  assert.match(workspace, /aria-label="Search your sites by name or link"/);
  assert.match(workspace, /matchesStatus/);
  assert.match(workspace, /setSiteFilter\("all"\)/);
  assert.match(overview, /siteFilter\s*===\s*id\s*\?\s*" is-selected"\s*:\s*""/);
  assert.match(overview, /siteFilter\s*===\s*id\s*\?\s*" is-selected"\s*:\s*""/);
  assert.match(overview, /label:\s*"Published"/);
  assert.match(overview, /label:hasNonPublicPublications\?"Not confirmed live":"Private drafts"/);
  assert.match(workspace, /const publishedSiteCount = sites\.filter\(site=>publicationPresentation\(site\)\.live\)\.length/);
  assert.match(workspace, /const isPublic=publicationPresentation\(site\)\.live/);
  assert.match(workspace, /siteFilter === "published" && isPublic/);
  assert.match(workspace, /siteFilter === "draft" && !isPublic/);
});

test("unpublishing a website requires an explicit confirmation first", () => {
  assert.match(workspace, /const unpublish = \(site\) => \{/);
  assert.match(workspace, /setWebsiteAction\(\{ kind: "unpublish", site \}\)/);
  assert.match(workspace, /const applyWebsiteUnpublish = async \(site\)/);
  assert.match(workspace, /supabase\.rpc\("unpublish_site"/);
  assert.match(workspace, /await applyWebsiteUnpublish\(websiteAction.site\)/);
  assert.match(workspace, /onConfirm=\{confirmWebsiteAction\}/);
  assert.match(siteCard, /title=\{"\/site\/"\+site\.slug\}/);
});

test("My Sites follows the reconstructed shared workspace design", () => {
  assert.match(workspace, /<StudioSitesOverview/);
  assert.match(workspace, /<StudioRefreshShell/);
  assert.match(overview, /bmw-dashboard-overview/);
  assert.match(overview, /effortless-heading/);
  assert.match(overview, /effortless-create/);
  assert.match(overview, /effortless-filters/);
  assert.match(overview, /totalEnquiries/);
  assert.match(overview, /<h1>My Sites<\/h1>/);
  assert.doesNotMatch(overview, /bmw-showcase-strip|bmw-start-tile/);
  assert.match(siteCard, /bmw-library-card/);
  assert.match(siteCard, /bmw-library-art/);
  assert.match(refreshShell, /bmw-reconstructed-shell/);
  const tokens = read("../../src/site-studio/reconstruction/design-tokens.css");
  for (const token of ["#FAF9F6", "#6366F1", "#4F46E5", "#F3F0FF", "#ECEAF3"]) assert.ok(tokens.includes(token));
  assert.doesNotMatch(workspace, /space-command-theme\.css/);
  assert.match(siteCard, /<Preview site=\{site\} loadPreview=\{loadPreview\} previewRevision=\{previewRevision\}\/>/);
  assert.match(workspace, /sortedSites\.map\(site=><StudioSiteCard/);
});

test("My Sites keeps real account identity and live workspace status in the shared account menu", () => {
  assert.match(workspace, /<StudioWorkspaceAccountMenu email=\{user\.email\}/);
  assert.match(workspace, /workspaceUpdatesOpen/);
  assert.match(accountMenu, /String\(email \|\| "U"\)/);
  assert.match(accountMenu, /title=\{email\}/);
  assert.match(accountMenu, /error \? <div className="studio-reference-update-item is-error"/);
  assert.match(accountMenu, /notice \? <div className="studio-reference-update-item"/);
  assert.doesNotMatch(workspace + accountMenu, /INITIAL_CONTACTS|SAVED_DEALS|TIMEFRAME_METRICS|Alex Rivera|Marcus Bell/);
  assert.match(accountMenu, /aria-label="Workspace updates"/);
  assert.match(accountMenu, /aria-label="Account menu"/);
});

test("My Sites preserves actual edit, preview, public link, enquiries and unpublish actions", () => {
  for (const callback of ["onEdit={openSite}", "onPreview={openPreview}", "onCopyLink={copyPublicLink}", "onOpenEnquiries={openEnquiries}", "onUnpublish={unpublish}"]) assert.ok(workspace.includes(callback));
  for (const action of ["Edit website", "Preview", "Open website", "Copy website link", "Rename", "Make website private"]) assert.ok(siteCard.includes(action));
  assert.doesNotMatch(siteCard, /Preview website/);
  assert.match(siteCard, /countReady\?", "\+enquiryCount\+" total"/);
  assert.match(workspaceCss, /@media\(max-width:700px\)/);
  assert.match(workspaceCss, /prefers-reduced-motion:reduce/);
});

test("My Sites navigation retains only real Site Studio destinations in the shared shell", () => {
  assert.ok(refreshShell.includes("studio-app studio-reference-shell studio-refresh-shell"));
  assert.match(refreshShell, /aria-label="Site Studio navigation"/);
  assert.match(refreshShell, /label: "My Sites"/);
  assert.match(refreshShell, /label: "Templates"/);
  assert.match(refreshShell, /aria-label="Profile and security"/);
  assert.match(refreshShell, /aria-label="Sign out"/);
  assert.doesNotMatch(refreshShell, /Messages|Tasks|Saved Deals/);
});


test("My Sites shared sidebar remains responsive and respects reduced-motion preferences", () => {
  const css = read("../../src/site-studio/reconstruction/workspace-shell.css");
  assert.match(css, /\.studio-refresh-sidebar/);
  assert.match(css, /@media\(max-width:1023px\)/);
  assert.match(css, /position:fixed!important;inset:0 auto 0 0/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});

test("Maison Velour owner inbox supports client-side enquiry search, filters and sorting", () => {
  assert.match(workspace, /const \[enquirySearch, setEnquirySearch\] = useState\(""\)/);
  assert.match(workspace, /const \[enquiryTypeFilter, setEnquiryTypeFilter\] = useState\("all"\)/);
  assert.match(workspace, /const \[enquiryContactFilter, setEnquiryContactFilter\] = useState\("all"\)/);
  assert.match(workspace, /const \[enquirySort, setEnquirySort\] = useState\("newest"\)/);
  assert.match(workspace, /Search enquiries/);
  assert.match(maisonManifest, /Creation type/);
  assert.match(workspace, /Has contact details/);
  assert.match(workspace, /Missing contact details/);
  assert.match(workspace, /Newest first/);
  assert.match(workspace, /Oldest first/);
  assert.match(workspace, /visibleEnquiries\.map/);
  assert.match(workspace, /No matching enquiries/);
  assert.match(workspace, /setEnquirySearch\(""\);setEnquiryTypeFilter\("all"\);setEnquiryContactFilter\("all"\);setEnquirySort\("newest"\)/);
  assert.match(workspace, /\.eq\("project_id", site\.id\)[\s\S]*\.eq\("owner_user_id", user\.id\)/);
  assert.doesNotMatch(workspace, /\.from\("site_enquiries"\)\s*\.update\(/);
  assert.match(workspaceCss, /\.mv-enquiry-tools/);
  assert.match(workspaceCss, /@media\(max-width:420px\)/);
});

test("My Sites saved-site covers load the latest owner-scoped draft and render real showcase sections", () => {
  assert.match(workspace, /const \[previewRevision, setPreviewRevision\] = useState\(0\)/);
  assert.match(workspace, /setPreviewRevision\(\(revision\) => revision \+ 1\)/);
  assert.match(workspace, /function SiteCardLivePreview\(\{ site, loadPreview, previewRevision \}\)/);
  assert.match(workspace, /\[shouldMount, site\.id, site\.updated_at, loadPreview, previewRevision,retry\]/);
  assert.match(workspace, /\.from\("site_drafts"\)[\s\S]*?\.eq\("project_id", site\.id\)[\s\S]*?\.eq\("owner_user_id", user\.id\)[\s\S]*?\.order\("updated_at", \{ ascending: false \}\)/);
  assert.match(workspace, /loadRegisteredTemplateDraft\(adapter, draft\.id\)/);
  assert.match(workspace, /resolveSiteAssetUrls\(loaded\.document, site\.id\)/);
  assert.match(workspace, /<TemplateShowcaseCarousel[\s\S]*?document=\{preview\.document\}[\s\S]*?assetUrls=\{preview\.assetUrls\}/);
  assert.match(showcaseCarousel, /useLayoutEffect\(\(\) => \{/);
  assert.match(showcaseCarousel, /site-studio-showcase-ready/);
  assert.match(showcaseCarousel, /site-studio-showcase-missing/);
  assert.match(showcaseCarousel, /event\.source !== iframeRef\.current\?\.contentWindow/);
  assert.match(siteCard, /Preview site=\{site\} loadPreview=\{loadPreview\} previewRevision=\{previewRevision\}/);
});


test("Smart Showcase supports touch swipe, accessible section pagination and safe read-only previews", () => {
  assert.match(showcaseCarousel, /onTouchStart=\{handleTouchStart\}/);
  assert.match(showcaseCarousel, /onTouchEnd=\{handleTouchEnd\}/);
  assert.match(showcaseCarousel, /Math\.abs\(deltaX\) < 44/);
  assert.match(showcaseCarousel, /Math\.abs\(deltaX\) < Math\.abs\(deltaY\) \* 1\.2/);
  assert.match(showcaseCarousel, /studio-smart-showcase-pagination/);
  assert.match(showcaseCarousel, /aria-label=\{"Show " \+ slide\.label \+ " section"\}/);
  assert.match(showcaseCarousel, /aria-current=\{index === activeIndex \? "step" : undefined\}/);
  assert.match(showcaseCarousel, /sandbox="allow-scripts"/);
  assert.doesNotMatch(showcaseCarousel, /sandbox="[^"]*allow-same-origin/);
  assert.match(showcaseCarousel, /setFrameLoaded\(true\)/);
  assert.doesNotMatch(showcaseCarousel, /setIframeLoaded\(/);
  assert.doesNotMatch(showcaseCarousel, /setFrameLoaded\(false\);\s*setFrameLoaded\(false\);/);
  assert.match(showcaseResolver, /section\.enabled === false/);
  assert.match(showcaseResolver, /https:\/\/wa\.me\//);
});

test("My Sites Rename updates only the current owner's website name and preserves its public slug", () => {
  assert.match(workspace, /const renameSite = \(site\) => \{/);
  assert.match(workspace, /setWebsiteAction\(\{ kind: "rename", site \}\)/);
  assert.match(workspace, /const applyWebsiteRename = async \(site, proposedName\)/);
  assert.match(workspace, /await applyWebsiteRename\(websiteAction.site, name\)/);
  assert.match(workspace, /supabase\.rpc\("rename_site_project",\s*\{\s*p_project_id: site\.id,\s*p_name: name,?\s*\}\s*\)/);
  assert.doesNotMatch(workspace, /\.from\("site_projects"\)[\s\S]*?\.update\(\{ name \}\)/);
  assert.match(workspace, /Website renamed\. Its public link and saved content are unchanged\./);
  assert.match(workspace, /setSites\(\(current\) => current\.map/);
  assert.match(workspace, /onRename=\{renameSite\}/);
  assert.match(siteCard, /onClick=\{act\(\(\)=>onRename\(site\)\)\}/);
  assert.match(siteCard, />Rename<\/button>/);
});


test("My Sites status badges stay compact inside thumbnail cards", () => {
  const css = read("../../src/site-studio/reconstruction/library.css");
  const overviewCss = read("../../src/site-studio/reconstruction/dashboard.css");
  assert.match(css, /\.bmw-library-art>\.bmw-site-state\{position:absolute;top:12px;left:12px;z-index:2/);
  assert.match(overviewCss, /\.bmw-site-state\{[^}]*font-size:10px[^}]*border-radius:99px/);
});

test("My Sites batches owner-scoped latest draft lookup and caches resolved thumbnail documents by revision", () => {
  assert.match(workspace, /const \[siteDraftIndex, setSiteDraftIndex\] = useState\(\{\}\)/);
  assert.match(workspace, /thumbnailPreviewCacheRef = React\.useRef\(new Map\(\)\)/);
  assert.match(workspace, /\.from\("site_drafts"\)\.select\("id,project_id,updated_at,package_id,document"\)\.in\("project_id", siteIds\)\.eq\("owner_user_id", user\.id\)/);
  assert.match(workspace, /latestDraftBySite\[draft\.project_id\] = \{id:draft\.id,project_id:draft\.project_id,updated_at:draft\.updated_at,package_id:draft\.package_id,hasEnquiries:canOpenSiteEnquiries\(draft\.package_id,draft\.document\)\}/);
  assert.match(workspace, /const cacheKey = user\.id \+ ":" \+ draft\.id \+ ":"/);
  assert.match(workspace, /thumbnailPreviewCacheRef\.current\.set\(cacheKey, pending\)/);
  assert.match(workspace, /thumbnailPreviewCacheRef\.current\.delete\(cacheKey\)/);
  assert.match(workspace, /currentCacheKeys/);
});


test("template gallery keeps palette controls structurally below and outside the cover artwork", () => {
  const cardArtOpen = templateCard.indexOf('<div className="bmw-template-card-art">');
  const cardContentOpen = templateCard.indexOf('<div className="bmw-template-card-content">');
  const paletteOpen = templateCard.indexOf('className="bmw-template-palettes"');
  const cardEnd = templateCard.indexOf("</article>", cardContentOpen);
  assert.ok(cardArtOpen >= 0 && cardContentOpen > cardArtOpen, "cover artwork must render before card content");
  assert.ok(paletteOpen > cardContentOpen && paletteOpen < cardEnd, "palette controls must be nested in card content");
  assert.ok(paletteOpen > templateCard.indexOf("</div>", cardArtOpen), "palette controls must not be nested in the cover artwork");
  const refreshCss = read("../../src/site-studio/reconstruction/templates.css");
  assert.match(refreshCss, /\.bmw-template-card\{display:flex;flex-direction:column/);
  assert.match(refreshCss, /\.bmw-template-card-art\{[^}]*overflow:hidden/);
  assert.match(refreshCss, /\.bmw-template-card-content\{[^}]*flex-direction:column/);
  assert.match(refreshCss, /\.bmw-template-palettes\{display:grid/);
});

test("template gallery exposes interactive palette previews before template selection", () => {
  const previewThemes = read("../../src/site-studio/packages/template-preview-themes.js");
  const vibePalettes = read("../../src/site-studio/packages/vibe-card/theme-presets.js");
  const vibeRenderer = read("../../src/site-studio/renderer/VibeCardRenderer.jsx");
  assert.match(previewThemes, /tpl_vibe_card_v1/);
  assert.match(previewThemes, /VIBE_CARD_PALETTES/);
  for (const palette of ["violet", "lavender", "ocean", "mint", "rose"]) assert.ok(vibePalettes.includes(palette + ":"));
  assert.match(templateCard, /getTemplatePreviewPalettes/);
  assert.match(templateCard, /bmw-template-palettes/);
  assert.match(templateCard, /aria-pressed=\{activePaletteId === palette\.id\}/);
  assert.match(templateCard, /onUse\(manifest\.packageId, previewDocument\)/);
  assert.match(workspace, /function TemplateGalleryLivePreview\(\{ templatePackage, document = templatePackage\.defaultDocument \}\)/);
  assert.match(workspace, /document=\{document\}/);
  assert.match(vibeRenderer, /VIBE_CARD_PALETTES/);
});


test("editor previews resolve every camel-case and snake-case uploaded asset ID, including imported tree assets", () => {
  assert.match(workspace, /import \{[^}]*resolveOwnerSiteAssetUrls[^}]*resolvePublicSiteAssetUrls[^}]*\} from "\.\/site-asset-urls\.js"/);
  assert.match(workspace, /resolveOwnerSiteAssetUrls\(supabase, document, projectId/);
});

test("Easy Editing safely resolves section field paths and edits actual props instead of creating nested props", () => {
  assert.ok(easyEditor.includes(String.raw`replace(/^props\./, "")`));
  assert.ok(easyEditor.includes(String.raw`/\\s+/g`) === false);
  assert.ok(easyEditor.includes(String.raw`/\\b\\w/g`) === false);
  assert.match(easyEditor, /props: writePath\(section\.props, path, value\)/);
});

test("Easy Editing resolves selected collection item fields before rendering Element controls", () => {
  assert.match(easyEditor, /const selectedItem = Array\.isArray\(selectedCollection\)/);
  assert.match(easyEditor, /const selectedItemField = selectedField\?\.collection\?\.itemFields\?\.find/);
  assert.match(easyEditor, /const activeElementField = selectedItemField \|\| selectedField/);
  assert.match(easyEditor, /readEasyEditingPath\(selectedItem, selectedItemField\.path \|\| selectedItemField\.id\)/);
  assert.match(easyEditor, /updateCollectionField\(selection\.sectionType, selectedField\.path, selectedField, selection\.itemId, selectedItemField\.id, value\)/);
});

test("Easy Editing stack mode opens on a section that exists in the saved document", () => {
  assert.match(easyEditor, /sectionDefinitions\.find\(\(section\) => document\.sections\.some/);
  assert.match(easyEditor, /const exists = \(type\) => document\.sections\.some/);
});

test("Easy Editing collection controls use the same safe typed field controls as section fields", () => {
  assert.match(easyEditor, /<EasyField field=\{itemField\}/);
  assert.match(easyEditor, /onUpload=\{\(event\) => onUploadCollection\?\.\(event/);
});

test("Easy Editing resolves template section roots by their declared IDs across all six starter renderers", () => {
  const renderers = [
    "../../src/site-studio/renderer/SereneStudioRenderer.jsx",
    "../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx",
    "../../src/site-studio/renderer/BhavishyaResidencesRenderer.jsx",
    "../../src/site-studio/renderer/MaisonVelourRenderer.jsx",
    "../../src/site-studio/renderer/LumenFolioRenderer.jsx",
    "../../src/site-studio/renderer/VibeCardRenderer.jsx"
  ];
  for (const path of renderers) {
    const source = read(path);
    assert.ok(source.includes("data-av-section-root") || /id=["']sec_/.test(source), "each renderer must expose a section root or stable sec_ ID");
    assert.match(source, /data-av-path/);
  }
  assert.match(easyEditor, /target\.closest\?\.\("\[data-av-section-root\]"\)/);
  assert.match(easyEditor, /getAttribute\?\.\("data-av-section-id"\)/);
  assert.match(easyEditor, /const selectStackSection = \(sectionType\) => \{\s*setStackSectionType\(sectionType\);/);
  assert.doesNotMatch(easyEditor, /scrollIntoView|window\.scrollTo\(/);
  const selection=easyEditor.slice(easyEditor.indexOf("const selectStackSection ="),easyEditor.indexOf("const upload = async"));
  assert.doesNotMatch(selection,/restoreEditorViewport/);
});

test("Easy Editing is the only active editing mode while the other editor routes are paused", () => {
  const chooserStart = workspace.indexOf('if (screen === "editor-mode" && activeDraft)');
  const chooserEnd = workspace.indexOf('if (screen === "advanced-editor" && activeDraft)', chooserStart);
  const chooser = workspace.slice(chooserStart, chooserEnd);
  assert.match(chooser, /Easy Editing is the active editor/);
  assert.match(chooser, /setScreen\("easy-editor"\)/);
  assert.doesNotMatch(chooser, /Continue with Simple Editing|Open Advanced Editing|Open Professional Workspace/);
  assert.match(chooser, /temporarily paused/);
  assert.match(chooser, /\["editor", "advanced-editor", "professional-editor"\]\.includes\(screen\)/);
});

test("template packages no longer require a package-specific editor component", () => {
  const contract = read("../../src/site-studio/packages/template-package-contract.js");
  assert.match(contract, /const required = \["manifest", "defaultDocument", "metadata", "Renderer"\]/);
  assert.match(contract, /Editor is optional and deprecated/);
  assert.match(contract, /invalid_legacy_editor_component/);
});

test("workspace screens are stored in the URL and restored on refresh", () => {
  assert.match(workspace, /new URLSearchParams\(window\.location\.search\)\.get\("page"\)/);
  assert.match(workspace, /url\.searchParams\.set\("page", screen\)/);
  assert.match(workspace, /window\.history\.pushState\(\{ siteStudioScreen: screen \}/);
  assert.match(workspace, /const handlePopState = \(\) =>/);
  assert.match(workspace, /params\.get\("project"\)/);
});

test("refreshing a site-specific page restores only the signed-in owner site and latest saved draft", () => {
  assert.match(workspace, /\.eq\("id", projectId\)\.eq\("owner_user_id", user\.id\)/);
  assert.match(workspace, /\.eq\("project_id", site\.id\)\.eq\("owner_user_id", user\.id\)\.order\("updated_at", \{ ascending: false \}\)/);
  assert.match(workspace, /restoreRoute/);
  assert.match(workspace, /loadRegisteredTemplateDraft\(adapter, draft\.id\)/);
});

test("workspace loading states are branded, accessible and reduced-motion aware", () => {
  assert.match(authEntry, /function SiteStudioLoading\(/);
  assert.match(loadingUi, /aria-live="polite"/);
  assert.match(authEntry, /Loading your websites and tools/);
  const skeletonStyles = read("../../src/site-studio/studio-loading-skeleton.css");
  assert.match(loadingUi, /studio-skeleton-grid/);
  assert.match(skeletonStyles, /studio-loading-progress|studio-skeleton-shimmer/);
  assert.match(skeletonStyles, /prefers-reduced-motion:reduce/);
});
test("site-specific refresh shows a restoration state instead of flashing My Sites", () => {
  assert.match(workspace, /const \[routeRestoring, setRouteRestoring\] = useState\(/);
  assert.match(workspace, /if \(routeRestoring && !activeDraft && !inboxSite\)/);
  assert.match(workspace, /setRouteRestoring\(false\)/);
});

test("authenticated workspace preconnect is optional and cannot block sign-in", () => {
  assert.ok(authEntry.includes("if (!canResolveAuth || isPublicRoute || isPublicHomeRoute || !SUPABASE_URL) return;"));
  assert.match(authEntry, /link\.rel = "preconnect"/);
  assert.match(authEntry, /link\.crossOrigin = "anonymous"/);
});

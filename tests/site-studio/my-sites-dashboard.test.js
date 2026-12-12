import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { publicationPresentation } from "../../src/site-studio/legal/publication-recovery.js";

const overviewPath = new URL("../../src/site-studio/refresh/StudioSitesOverview.jsx", import.meta.url);
const cardPath = new URL("../../src/site-studio/refresh/StudioSiteCard.jsx", import.meta.url);
const themePath = new URL("../../src/site-studio/refresh/everyday-flow-theme.css", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);

test("Effortless overview uses one heading and retains live dashboard controls", async () => {
  const source = await readFile(overviewPath, "utf8");
  assert.match(source, /<h1>My Sites<\/h1>/);
  assert.match(source, /Create website/);
  assert.match(source, /totalSites>0&&<button/);
  assert.doesNotMatch(source, /bmw-showcase-strip|bmw-showcase-tile|<Preview|yourbrand\.site/);
  assert.match(source, /onFilterChange\(siteFilter===id&&id!=="all"\?"all":id\)/);
  assert.match(source, /onClick=\{onBrowseTemplates\} disabled=\{busy\}/);
  assert.match(source, /totalEnquiries==null\?"Unavailable"/);
  assert.match(source, /aria-pressed=\{siteFilter===id\}/);
});

test("Reconstructed site cards preserve every existing website operation", async () => {
  const source = await readFile(cardPath, "utf8");
  for (const action of ["onEdit(site)", "onPreview(site)", "onRename(site)", "onOpenEnquiries(site)", "onUnpublish(site)", "onCopyLink(site.slug)"]) {
    assert.ok(source.includes(action), "missing site action: " + action);
  }
  assert.match(source, /bmw-library-card/);
  assert.match(source, /bmw-library-art/);
  assert.match(source, /presentation=publicationPresentation\(site\),published=presentation\.live/);
  assert.match(source, /\{presentation\.label\}/);
  assert.match(source, /published&&site\.slug&&<div className="bmw-library-public-actions"/);
  assert.equal(publicationPresentation({status:"draft"}).label,"Draft");
  assert.equal(publicationPresentation({status:"published",legalPublicationStatus:"live"}).label,"Live");
  assert.equal(publicationPresentation({status:"published",legalPublicationStatus:"held"}).label,"Policy review");
  for (const status of ["held","unknown","private"]) assert.equal(publicationPresentation({status:"published",legalPublicationStatus:status}).live,false);
  assert.doesNotMatch(source, /Preview website/);
  assert.match(source, /Open enquiries for /);
  assert.match(source, /bmw-library-actions/);
  assert.match(source, /bmw-library-more/);
  assert.match(source, /bmw-library-menu/);
  assert.match(source, /<Bell size=\{16\}\/>/);
  assert.match(source, /countReady=Number\.isSafeInteger\(enquiryCount\)&&enquiryCount>=0/);
  assert.match(source, /countReady\?enquiryCount:"—"/);
});

test("Familiar Flow styles the complete workspace with clear, high-contrast app surfaces", async () => {
  const css = await readFile(themePath, "utf8");
  for (const token of ["#F4F6FA", "#4566D8", "#F08B72", "#20283A", "#FFFFFF"]) {
    assert.ok(css.includes(token), "missing Familiar Flow colour token " + token);
  }
  for (const selector of [".studio-refresh-sidebar", ".studio-refresh-topbar", ".studio-sites-overview__hero", ".studio-sites-overview__metrics", ".studio-reference-site-card", ".studio-reference-template-strip", ".studio-reference-popover"]) {
    assert.ok(css.includes(selector), "missing Familiar Flow selector: " + selector);
  }
  assert.match(css, /grid-template-columns:236px minmax\(0,1fr\)/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /studio-site-card-everyday-flow__actions/);
});

test("Familiar Flow stylesheet is scoped to My Sites and loaded by its workspace", async () => {
  const source = await readFile(workspacePath, "utf8");
  assert.match(source, /import "\.\/refresh\/everyday-flow-theme\.css"/);
  assert.match(source, /className="studio-my-sites-shell studio-everyday-flow-shell"/);
  assert.match(source, /breadcrumb="My workspace"/);
  assert.doesNotMatch(source, /import "\.\/refresh\/space-command-theme\.css"/);
});

test("Familiar Flow keeps visible keyboard focus and reduced-motion support", async () => {
  const css = await readFile(themePath, "utf8");
  assert.match(css, /focus-visible/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /studio-sites-overview__hero-stage>\.studio-template-gallery-live-preview/);
  assert.match(css, /studio-smart-showcase-controls\{\s*display:none/);
  assert.doesNotMatch(css, /studio-sites-overview__site-preview|flow-orbit/);
});


test("Familiar Flow refinement protects narrow mobile layouts and improves workspace hierarchy", async () => {
  const css = await readFile(themePath, "utf8");
  for (const contract of [
    "position:sticky;top:0;z-index:30",
    "grid-template-columns:repeat(auto-fill,minmax(min(100%,310px),1fr))",
    "max-height:min(60vh,360px)",
    "@media(max-width:380px)",
    "grid-template-columns:repeat(2,minmax(0,1fr))",
    "focus-within",
    "overscroll-behavior:contain"
  ]) assert.ok(css.includes(contract), "missing refinement contract: " + contract);
  assert.match(css, /studio-my-sites-shell\.studio-everyday-flow-shell/);
});


test("Effortless dashboard keeps one creation destination and clarifies enquiry summary", async () => {
  const source = await readFile(overviewPath, "utf8");
  const workspace = await readFile(workspacePath, "utf8");
  assert.match(source, /Across your websites/);
  assert.match(source, /Total enquiries:/);
  assert.equal((source.match(/onClick=\{onBrowseTemplates\}/g) || []).length, 1);
  assert.doesNotMatch(source, /Explore templates|Start new site/);
  const page=workspace.slice(workspace.indexOf('return <StudioRefreshShell className="studio-my-sites-shell'));
  assert.doesNotMatch(page, /primaryAction=/);
  assert.match(page, /<h2>Create your first website<\/h2>/);
});

test("Familiar Flow card menus escape card clipping and mobile navigation prioritizes destinations", async () => {
  const css = await readFile(themePath, "utf8");
  assert.match(css, /\.studio-reference-site-card\{\s*overflow:visible!important/);
  assert.match(css, /\.studio-reference-site-card:has\(\.studio-site-card-everyday-flow__more\[open\]\)/);
  assert.match(css, /\.studio-refresh-sidebar-bottom\{display:none!important\}/);
});

test("Familiar Flow success feedback is not duplicated between the page and updates bell", async () => {
  const source = await readFile(workspacePath, "utf8");
  const account = await readFile(new URL("../../src/site-studio/refresh/StudioWorkspaceAccountMenu.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /studio-success studio-reference-alert/);
  assert.match(account, /updateCount \+ \(updateCount === 1 \? " update" : " updates"\)/);
});

test("My Sites reports only templates that users can actually start with", async () => {
  const source = await readFile(workspacePath, "utf8");
  assert.match(source, /const availableTemplatePackages = activeTemplatePackages\.filter\(\(item\) => item\.manifest\.packageId !== "tpl_imported_website_v1"\)/);
  assert.doesNotMatch(source.slice(source.indexOf('return <StudioRefreshShell className="studio-my-sites-shell')), /templateCount=\{/);
  assert.match(source, /const galleryTemplatePackages = availableTemplatePackages/);
});


test("My Sites single library uses real owner-scoped previews instead of fabricated website artwork", async () => {
  const [overview, workspace, card] = await Promise.all([readFile(overviewPath, "utf8"), readFile(workspacePath, "utf8"), readFile(cardPath, "utf8")]);
  assert.doesNotMatch(overview, /<Preview|bmw-showcase-tile/);
  assert.match(card, /<Preview site=\{site\} loadPreview=\{loadPreview\} previewRevision=\{previewRevision\}\/>/);
  assert.match(workspace, /sortedSites\.map\(site=><StudioSiteCard key=\{site\.id\}/);
  assert.match(workspace, /Preview=\{SiteCardLivePreview\} loadPreview=\{loadSiteThumbnail\}/);
  assert.match(workspace, /function SiteCardLivePreview\(\{ site, loadPreview, previewRevision \}\)/);
  assert.match(workspace, /\.from\("site_drafts"\)[\s\S]*?\.eq\("owner_user_id", user\.id\)/);
  assert.match(workspace, /<TemplateShowcaseCarousel[\s\S]*?document=\{preview\.document\}/);
});


 test("form-capable site cards have a dedicated cover bell, not an editing action",async()=>{const card=await readFile(cardPath,"utf8"),workspace=await readFile(workspacePath,"utf8");assert.match(card,/showEnquiries&&onOpenEnquiries&&<button type="button" className="bmw-art-enquiries"/);assert.ok(card.indexOf('className="bmw-art-enquiries"')<card.indexOf('className="bmw-library-body"'));assert.match(workspace,/onOpenEnquiries=\{openEnquiries\} showEnquiries=\{showSiteResponseInbox\(siteDraftIndex/);});


test("Effortless overrides are loaded last and scoped to My Sites without styling renderer internals", async () => {
  const source = await readFile(workspacePath, "utf8");
  const css = await readFile(new URL("../../src/site-studio/refresh/effortless-my-sites.css", import.meta.url), "utf8");
  assert.ok(source.indexOf('import "./refresh/effortless-my-sites.css"')>source.indexOf('import "./reconstruction/private-preview.css"'));
  assert.match(css,/linear-gradient\(135deg,#4338CA,#2563EB\)/);
  assert.match(css,/min-height:48px/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(css,/@media\(max-width:600px\)/);
  assert.doesNotMatch(css,/\.studio-customer-site-renderer|\.studio-public-site|\.studio-site-thumbnail-preview/);
  for(const line of css.split("\n").filter(l=>l.trim().startsWith("."))) assert.ok(line.trim().startsWith(".studio-my-sites-shell"),line);
});


test("Effortless card places owner identity before the real saved preview and keeps every management action", async () => {
  const [card,workspace]=await Promise.all([readFile(cardPath,"utf8"),readFile(workspacePath,"utf8")]);
  assert.ok(card.indexOf('className="effortless-card-heading"')<card.indexOf('className="bmw-library-art"'));
  assert.match(card,/<h2 title=\{site.name\}>\{site.name\}<\/h2>/);
  assert.match(card,/\{templateName&&<p className="effortless-card-template">\{templateName\}<\/p>\}/);
  assert.match(workspace,/templateName=\{getSiteStudioTemplate\(siteDraftIndex\[site.id\]\?\.package_id\)\?\.metadata.name\}/);
  assert.match(card,/<MoreHorizontal size=\{18\}\/><span>More<\/span>/);
  assert.match(card,/<div className="effortless-preview-frame"><Preview site=\{site\} loadPreview=\{loadPreview\} previewRevision=\{previewRevision\}\/><\/div>/);
  assert.match(card,/effortless-card-status[^>]*><span className=\{"bmw-site-state"\+\(published\?" is-live":""\)\}>\{presentation.label\}/);
  for(const action of ["onEdit(site)","onPreview(site)","onRename(site)","onUnpublish(site)","onDelete(site)","onReport(site)","onBilling(site)","onOpenEnquiries(site)","onCopyLink(site.slug)"]) assert.ok(card.includes(action),action);
  assert.match(card,/onDelete&&<button/);
  assert.match(card,/onReport&&<button/);
  assert.match(card,/site.status==="published"&&site.slug&&/);
  assert.match(workspace,/status === "unavailable" && <div className="studio-site-thumbnail-placeholder effortless-preview-fallback" role="status">/);
  assert.match(workspace,/shouldMount && status === "ready" && preview && <TemplateShowcaseCarousel/);
});

test("Effortless card layout supports long names, isolated real preview frames, accessible actions and narrow list view",async()=>{
  const css=await readFile(new URL("../../src/site-studio/refresh/effortless-my-sites.css",import.meta.url),"utf8");
  assert.match(css,/\.effortless-card-heading h2 \{[^}]*white-space:normal;overflow-wrap:anywhere/);
  assert.match(css,/\.effortless-preview-frame \{[^}]*position:relative;[^}]*overflow:hidden/);
  assert.match(css,/\.effortless-site-card \{[^}]*overflow:visible/);
  assert.match(css,/\.effortless-card-heading \.bmw-library-menu \{[^}]*top:calc\(100% \+ 6px\);bottom:auto/);
  assert.match(css,/\.effortless-site-card \.bmw-library-actions>button \{[^}]*min-height:48px/);
  assert.match(css,/@media\(max-width:600px\) \{\s*\.studio-my-sites-shell \.studio-my-sites-page \.bmw-library-list \.effortless-site-card \{grid-template-columns:minmax\(0,1fr\)/);
});


test("Effortless next actions preserve the fixed Edit slot and protected existing destinations",async()=>{
 const [card,workspace]=await Promise.all([readFile(cardPath,"utf8"),readFile(workspacePath,"utf8")]);
 assert.ok(card.indexOf('onClick={()=>onEdit(site)}')<card.indexOf('className="effortless-next-action"'));
 assert.match(card,/view.action==="billing"\?showPaymentHistory\(\):view.action==="manage"\?showPlans\(\):view.action==="refresh"\?onRefreshStatus\?\.\(\):onPreview\(site\)/);
 assert.match(card,/onClick=\{\(\)=>onPreview\(site\)\}/);
 assert.match(workspace,/onManage=\{siteDraftIndex\[site.id\]\?\.id\?selectedSite=>void openSite\(selectedSite,"publish-plans"\):undefined\}/);
 assert.match(workspace,/onRefreshStatus=\{\(\)=>void loadSites\(\)\}/);
 assert.match(workspace,/readPayments:COMMERCIAL_PRICING_PREVIEW/);
 assert.doesNotMatch(card,/\.rpc\(|\.functions\.invoke\(|Razorpay|startPaidCheckout/);
 const reader=await readFile(new URL("../../src/site-studio/refresh/use-my-sites-card-status.js",import.meta.url),"utf8");
 assert.match(reader,/JSON.stringify\(\[ownerId,ids,revision,readAccess,readPayments\]\)/);
 assert.match(reader,/Math.min\(4,pending.length\)/);
 assert.match(reader,/validateHistory\(r.data,null\)/);
 assert.match(reader,/controller.abort\(\)/);
 assert.match(reader,/result.scope===scope/);
});


test("Effortless management routes plans and payment history to the selected website and retains account Billing",async()=>{
 const [card,workspace]=await Promise.all([readFile(cardPath,"utf8"),readFile(workspacePath,"utf8")]);
 assert.match(card,/const showPaymentHistory=\(\)=>onPaymentHistory\?onPaymentHistory\(site\):onBilling\(site\)/);
 assert.match(card,/const showPlans=\(\)=>onManage\?onManage\(site\):onBilling\(site\)/);
 assert.match(card,/onClick=\{showPlans\}/);
 assert.match(card,/onClick=\{showPaymentHistory\}/);
 assert.match(workspace,/onPaymentHistory=\{COMMERCIAL_PRICING_PREVIEW&&siteDraftIndex\[site.id\]\?\.id\?selectedSite=>void openSite\(selectedSite,"test-payments"\):undefined\}/);
 assert.match(workspace,/destination === "test-payments" && COMMERCIAL_PRICING_PREVIEW/);
 assert.match(workspace,/projectId=\{activeDraft.projectId\} sites=\{sites\} disabled=\{checkoutBusy\} onRecover=/);
 assert.match(workspace,/onBilling=\{\(\)=>\{setFinanceRecoveryRequested\(false\);setScreen\("billing"\);\}\}/);
 assert.match(card,/onDelete&&<button/);
 assert.match(card,/onClick=\{act\(\(\)=>onUnpublish\(site\)\)\}/);
 assert.match(card,/menu.current.querySelector\("summary"\)\?\.focus\(\);/);
 assert.match(workspace,/await deleteUnusedDraft\(supabase,site.id,status\)/);
});

test("Effortless copy feedback is website-bound and never claims success before the clipboard confirms it",async()=>{
 const [card,workspace]=await Promise.all([readFile(cardPath,"utf8"),readFile(workspacePath,"utf8")]);
 assert.match(card,/if\(!published\|\|!site.slug\|\|busy\|\|copyLock.current\)return/);
 assert.match(card,/const copied=await onCopyLink\(site.slug\)/);
 assert.match(card,/copyGeneration.current===generation.*copied===true\?"copied":"unavailable"/);
 assert.match(card,/\[site.id,site.slug,published\]/);
 assert.match(card,/published&&copyFeedback\?\.slug===site.slug/);
 assert.match(card,/Copy is unavailable. Select this link/);
 assert.match(workspace,/await navigator.clipboard.writeText\(url\);\s*setNotice\("Public link copied."\);\s*return true/);
 assert.match(workspace,/if \(fallbackCopy\(\)\) \{ setNotice\("Public link copied."\); return true; \}/);
 assert.match(workspace,/setNotice\("Copy is unavailable here. Copy this link: " \+ url\);\s*return false/);
 assert.match(card,/countReady=Number\.isSafeInteger\(enquiryCount\)&&enquiryCount>=0/);
 assert.match(card,/countReady\?enquiryCount\+" total enquiries":"Count unavailable"/);
 assert.match(workspace,/enquiryCount=\{loading\|\|error\?null:enquiryCounts\[site.id\]\}/);
});


test("Effortless empty state keeps refresh and avoids irrelevant list controls",async()=>{
 const source=await readFile(workspacePath,"utf8");
 const page=source.slice(source.indexOf('return <StudioRefreshShell className="studio-my-sites-shell'));
 assert.match(page,/search=\{\(sites.length>0\|\|siteSearch\|\|loading\)\?/);
 assert.match(page,/\{sites.length>0&&<div className="studio-reference-list-heading studio-my-sites-library-heading">/);
 assert.match(page,/effortless-first-website/);
 assert.match(page,/<h2>Website list unavailable<\/h2>/);
 assert.match(page,/effortless-empty-refresh" type="button" onClick=\{\(\)=>void loadSites\(\)\}/);
 assert.match(page,/Clear search and filters/);
 assert.match(page,/Sort websites/);
 assert.match(page,/Grid view/);
});

test("A missing site-specific publishing route never redirects payment review into the editor preview",async()=>{
 const card=await readFile(cardPath,"utf8");
 assert.match(card,/view.action==="manage"\?showPlans\(\)/);
 assert.match(card,/const showPlans=\(\)=>onManage\?onManage\(site\):onBilling\(site\)/);
 assert.match(card,/statusLoading\|\|!onRefreshStatus/);
});

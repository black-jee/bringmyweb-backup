import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { publicationPresentation } from "../../src/site-studio/legal/publication-recovery.js";

const overviewPath = new URL("../../src/site-studio/refresh/StudioSitesOverview.jsx", import.meta.url);
const cardPath = new URL("../../src/site-studio/refresh/StudioSiteCard.jsx", import.meta.url);
const themePath = new URL("../../src/site-studio/refresh/everyday-flow-theme.css", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);

test("Reconstructed overview uses real recent sites and retains live dashboard controls", async () => {
  const source = await readFile(overviewPath, "utf8");
  assert.match(source, /Continue Building/);
  assert.match(source, /Pick up where you left off/);
  assert.match(source, /Start new site/);
  assert.match(source, /Choose a template/);
  assert.match(source, /recent = useMemo\(\(\) => \[\.\.\.sites\]\.sort/);
  assert.match(source, /<Preview site=\{site\} loadPreview=\{loadPreview\} previewRevision=\{previewRevision\}\/>/);
  assert.doesNotMatch(source, /yourbrand\.site|YOUR NEXT BIG THING|All in one place/);
  assert.match(source, /onFilterChange\(siteFilter===id&&id!=="all"\?"all":id\)/);
  assert.match(source, /onClick=\{onBrowseTemplates\}/);
  assert.match(source, /totalEnquiries/);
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
  assert.match(source, /countReady=Number.isInteger\(enquiryCount\)/);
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


test("Reconstructed dashboard avoids duplicate hero destinations and clarifies enquiry summary", async () => {
  const source = await readFile(overviewPath, "utf8");
  assert.match(source, /Icon:Inbox/);
  assert.match(source, /Across your websites/);
  assert.match(source, /Start new site/);
  assert.equal((source.match(/onClick=\{onBrowseTemplates\}/g) || []).length, 1);
  assert.doesNotMatch(source, /Explore templates/);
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
  assert.match(source, /templateCount=\{availableTemplatePackages\.length\}/);
  assert.match(source, /const galleryTemplatePackages = availableTemplatePackages/);
});


test("My Sites recent-site showcase uses real owner-scoped previews instead of fabricated website artwork", async () => {
  const [overview, workspace] = await Promise.all([readFile(overviewPath, "utf8"), readFile(workspacePath, "utf8")]);
  assert.match(overview, /Preview && selected\?\.id===site\.id/);
  assert.match(overview, /<Preview site=\{site\} loadPreview=\{loadPreview\} previewRevision=\{previewRevision\}\/>/);
  assert.match(overview, /aria-pressed=\{selected\?\.id===site\.id\}/);
  assert.match(workspace, /<StudioSitesOverview sites=\{sites\}/);
  assert.match(workspace, /Preview=\{SiteCardLivePreview\} loadPreview=\{loadSiteThumbnail\}/);
  assert.match(workspace, /function SiteCardLivePreview\(\{ site, loadPreview, previewRevision \}\)/);
  assert.match(workspace, /\.from\("site_drafts"\)[\s\S]*?\.eq\("owner_user_id", user\.id\)/);
  assert.match(workspace, /<TemplateShowcaseCarousel[\s\S]*?document=\{preview\.document\}/);
});


 test("form-capable site cards have a dedicated cover bell, not an editing action",async()=>{const card=await readFile(cardPath,"utf8"),workspace=await readFile(workspacePath,"utf8");assert.match(card,/showEnquiries&&onOpenEnquiries&&<button type="button" className="bmw-art-enquiries"/);assert.ok(card.indexOf('className="bmw-art-enquiries"')<card.indexOf('className="bmw-library-body"'));assert.match(workspace,/onOpenEnquiries=\{openEnquiries\} showEnquiries=\{Boolean\(siteDraftIndex/);assert.match(workspace,/package_id!==BIO_PACKAGE/);});

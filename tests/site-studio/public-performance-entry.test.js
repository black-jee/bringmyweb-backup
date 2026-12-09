import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("published websites use a separate entry chunk instead of importing the dashboard eagerly", async () => {
  const source = await read("../../src/main.jsx");
  assert.match(source, /import\("\.\/site-studio\/SiteStudioPublicApp\.jsx"\)/);
  assert.match(source, /import\("\.\/site-studio\/SiteStudioApp\.jsx"\)/);
  assert.doesNotMatch(source, /import SiteStudioApp from/);
  assert.match(source, /root\.render\(<App \/>\)/);
});

test("public hero image starts loading before the selected renderer chunk finishes", async () => {
  const source = await read("../../src/site-studio/SiteStudioPublicApp.jsx");
  assert.match(source, /function preloadPublicHeroImage\(record, packageId, assetUrls = \{\}\)/);
  assert.match(source, /image\.fetchPriority = "high"/);
  assert.match(source, /image\.srcset = srcSet/);
  assert.match(source, /image\.sizes = sizes/);
  const rendererStart = source.indexOf("const rendererPromise = loader()");
  const assetResolution = source.indexOf("const resolvedAssetUrls = await resolveSiteAssetUrls", rendererStart);
  const heroPreload = source.indexOf("preloadPublicHeroImage(nextRecord, packageId, resolvedAssetUrls)", assetResolution);
  const rendererAwait = source.indexOf("const rendererModule = await rendererPromise", heroPreload);
  assert.ok(rendererStart >= 0 && rendererStart < assetResolution && assetResolution < heroPreload && heroPreload < rendererAwait);
});

test("public-site entry loads only the renderer package selected by the published document", async () => {
  const source = await read("../../src/site-studio/SiteStudioPublicApp.jsx");
  assert.match(source, /tpl_serene_studio_v1:\s*\(\)\s*=>\s*import\(/);
  assert.match(source, /tpl_solstice_roastery_v1:\s*\(\)\s*=>\s*import\(/);
  assert.match(source, /tpl_maison_velour_v1:\s*\(\)\s*=>\s*import\(/);
  assert.match(source, /tpl_bhavishya_residences_v1:\s*\(\)\s*=>\s*import\(/);
  assert.match(source, /tpl_lumen_folio_v1:\s*\(\)\s*=>\s*import\(/);
  assert.match(source, /tpl_vibe_card_v1:\s*\(\)\s*=>\s*import\(/);
  assert.match(source, /tpl_imported_website_v1:\s*\(\)\s*=>\s*import\(/);
  assert.doesNotMatch(source, /from "\.\/packages\/registry\.js"/);
  assert.match(source, /get_published_site/);
  assert.match(source, /publicSupabase/);
  assert.match(source, /import \{ SUPABASE_URL \} from "\.\.\/services\/supabase\/config\.js"/);
  assert.doesNotMatch(source, /SUPABASE_URL \} from "\.\.\/services\/supabase\/public-client\.js"/);
  assert.match(source, /useMemo/);
  assert.match(source, /useMemo\(/);
  const client = await read("../../src/services/supabase/public-client.js");
  assert.match(client, /persistSession:\s*false/);
  assert.match(client, /autoRefreshToken:\s*false/);
  assert.match(client, /detectSessionInUrl:\s*false/);
  assert.doesNotMatch(client, /localStorage/);
  assert.match(client, /from "\.\/config\.js"/);
  assert.doesNotMatch(client, /from "\.\/client\.js"/);
  assert.match(source, /submit_site_enquiry/);
  assert.match(source, /Promise\.race\(\[load\(\), timeout\]\)\s*\.catch\(\(\) =>/);
  assert.match(source, /This website is unavailable right now\. Please try again\./);
  assert.doesNotMatch(source, /reason\?\.message/);
});

test("the route-specific application owns its shared loading skeleton without a duplicate entry loader", async () => {
  const source = await read("../../src/main.jsx");
  assert.doesNotMatch(source, /function EntryLoading/);
  assert.doesNotMatch(source, /EntryLoading/);
  assert.ok(source.includes("root.render(<App />)"));
  const privateApp = await read("../../src/site-studio/SiteStudioApp.jsx");
  const publicApp = await read("../../src/site-studio/SiteStudioPublicApp.jsx");
  assert.ok(privateApp.includes("StudioLoadingState"));
  assert.ok(publicApp.includes("StudioLoadingState"));
  assert.ok(publicApp.includes('variant="public"'));
});

test("public app entry chunk has a bounded loading fallback", async () => {
  const source = await read("../../src/main.jsx");
  assert.match(source, /publicEntryTimeoutId/);
  assert.match(source, /Promise\.race\(\[/);
  assert.match(source, /Public website application loading timed out/);
  assert.match(source, /20000/);
  assert.match(source, /\.finally\(\(\) => window\.clearTimeout\(publicEntryTimeoutId\)\)/);
  assert.match(source, /public-entry-error/);
});

test("published-site entry preconnects to the configured Supabase origin before loading the app chunk", async () => {
  const source = await read("../../src/main.jsx");
  assert.match(source, /function preconnectPublicSupabase\(\)/);
  assert.match(source, /import\.meta\.env\.VITE_SUPABASE_URL/);
  assert.match(source, /link\.rel = "preconnect"/);
  assert.match(source, /link\.crossOrigin = "anonymous"/);
  assert.match(source, /if \(isPublishedSiteRoute\) \{[^]*?preconnectPublicSupabase\(\)/);
  assert.match(source, /if \(!origin\.startsWith\("https:\/\/"\)\) return/);
});

test("public-site loading has a bounded timeout and aborts stale requests", async () => {
  const source = await read("../../src/site-studio/SiteStudioPublicApp.jsx");
  assert.match(source, /PUBLIC_SITE_LOAD_TIMEOUT_MS = 15000/);
  assert.match(source, /new AbortController\(\)/);
  assert.match(source, /\.abortSignal\(controller\.signal\)/);
  assert.match(source, /Promise\.race\(\[load\(\), timeout\]\)/);
  assert.match(source, /timedOut = true/);
  assert.match(source, /if \(!active \|\| timedOut\) return/);
  assert.match(source, /window\.clearTimeout\(timeoutId\)/);
  assert.match(source, /controller\.abort\(\)/);
});

test("Solstice prioritizes the hero image and defers below-fold imagery", async () => {
  const renderer = await read("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
  assert.match(renderer, /fetchPriority="high"/);
  assert.match(renderer, /className="solstice-about-image"[^]*?loading="lazy"/);
  assert.match(renderer, /solstice-menu-card"[^]*?loading="lazy"/);
  assert.match(renderer, /solstice-gallery-grid"[^]*?loading="lazy"/);
});

test("Solstice menu fallback images serve compact high-density candidates", async () => {
  const renderer = await read("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
  assert.match(renderer, /SOLSTICE_MENU_FALLBACK_IMAGES = \[/);
  assert.match(renderer, /SOLSTICE_MENU_FALLBACK_SRCSETS = \[/);
  assert.match(renderer, /w=192&q=76 192w[^]*?w=300&q=80 300w/);
  assert.match(renderer, /sizes="96px"/);
  assert.match(renderer, /srcSet=\{!assetUrls\?\.\[item\.assetId\] \? SOLSTICE_MENU_FALLBACK_SRCSETS/);
  assert.match(renderer, /: undefined\} sizes="96px"/);
});

test("Solstice fallback photography offers responsive image candidates for mobile", async () => {
  const renderer = await read("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
  assert.match(renderer, /srcSet=\{!assetUrls\?\.\[hero\.assetId\][^]*?w=480[^]*?w=720[^]*?w=900/);
  assert.match(renderer, /sizes="\(max-width: 820px\) 100vw, 50vw"/);
  assert.match(renderer, /srcSet=\{!assetUrls\?\.\[about\.assetId\][^]*?w=480[^]*?w=800/);
  assert.match(renderer, /sizes="\(max-width: 820px\) 100vw, 45vw"/);
  assert.match(renderer, /sizes="\(max-width: 820px\) 100vw, 33vw"/);
  assert.match(renderer, /: undefined\} sizes=/);
});

test("public websites resolve camel-case and snake-case asset IDs and imported tree assets", async () => {
  const source = await read("../../src/site-studio/SiteStudioPublicApp.jsx");
  assert.match(source, /import \{ resolvePublicSiteAssetUrls \} from "\.\/site-asset-urls\.js"/);
  assert.match(source, /resolveMixedAssets\(\{\s*assetIds: collectSiteAssetIds\(document\), projectId, endpoint: R2_READ_ENDPOINT/);
  assert.match(source, /resolveLegacy: \(legacyDocument, id\) => resolvePublicSiteAssetUrls\(publicSupabase, legacyDocument, id, \{ deploymentEnvironment, privateAssetDelivery: PRIVATE_ASSET_DELIVERY_ENABLED, supabaseUrl: SUPABASE_URL \}\)/);
  const { collectSiteAssetIds } = await import("../../src/site-studio/site-asset-identifiers.js");
  const { resolveMixedAssets } = await import("../../src/site-studio/r2-mixed-assets.mjs");
  const document = { sections: [{ assetId: "ast_legacy123", background_asset_id: "ast_r2_background123" }], treeJson: JSON.stringify({ children: [{ imageAssetId: "ast_imported123" }] }) };
  const ids = collectSiteAssetIds(document);
  assert.deepEqual(ids, ["ast_legacy123", "ast_r2_background123", "ast_imported123"]);
  const projectId = "22222222-2222-4222-8222-222222222222";
  const result = await resolveMixedAssets({ assetIds: ids, projectId, endpoint: null, resolveLegacy: async (legacyDocument, id) => {
    assert.equal(id, projectId);
    assert.deepEqual(collectSiteAssetIds(legacyDocument), ["ast_legacy123", "ast_imported123"]);
    return { ast_legacy123: "legacy", ast_imported123: "imported" };
  } });
  assert.deepEqual(result, { ast_legacy123: "legacy", ast_imported123: "imported" });
  const resolver = await read("../../src/site-studio/site-asset-urls.js");
  assert.match(resolver, /collectSiteAssetIds\(document\)/);
  assert.match(resolver, /functions\/v1\/site-public-asset/);
});

test("public-only status CSS is not part of the authenticated entry stylesheet graph", async () => {
  const main = await read("../../src/main.jsx");
  const publicApp = await read("../../src/site-studio/SiteStudioPublicApp.jsx");
  const index = await read("../../index.html");
  const publicCss = await read("../../src/site-studio/public-loading.css");
  assert.ok(!main.includes("public-loading.css"));
  assert.ok(publicApp.includes('import "./public-loading.css"'));
  assert.ok(!index.includes("public-entry-loading"));
  assert.ok(index.includes(".public-entry-error"));
  assert.ok(publicCss.includes("prefers-reduced-motion"));
  assert.ok(!publicCss.includes(".public-entry-loading"));
  assert.ok(!publicCss.includes(".public-entry-error"));
  assert.ok(publicCss.includes(".public-site-ready"));
  assert.ok(publicCss.includes(".public-site-state"));
});

test("public loading UI and shared skeletons respect reduced-motion preferences", async () => {
  const css = await read("../../src/site-studio/public-loading.css");
  const skeleton = await read("../../src/site-studio/studio-loading-skeleton.css");
  assert.ok(css.includes("prefers-reduced-motion"));
  assert.ok(css.includes("public-site-enter"));
  assert.ok(css.includes("animation:none"));
  assert.ok(skeleton.includes("@media(prefers-reduced-motion:reduce)"));
  assert.ok(skeleton.includes("animation:none"));
  const entry = await read("../../src/main.jsx");
  assert.ok(entry.includes('document.body.classList.add("public-site-route")'));
  assert.ok(css.includes(".public-site-route"));
  assert.ok(!css.includes("body:has("));
  assert.ok(!/^html, body, #root/m.test(css));
});

test("Solstice fonts load asynchronously after the renderer mounts", async () => {
  const renderer = await read("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
  const css = await read("../../src/site-studio/packages/solstice-roastery/solstice-roastery.css");
  assert.match(renderer, /useEffect/);
  assert.match(renderer, /fontStylesheet\.media = "print"/);
  assert.match(renderer, /fontStylesheet\.onload = \(\) => \{ fontStylesheet\.media = "all"; \}/);
  assert.match(renderer, /display=swap/);
  assert.doesNotMatch(css, /^@import\s/m);
});

test("Solstice font loader uses the browser document, not the published document prop", async () => {
  const renderer = await read("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
  const effectStart = renderer.indexOf("useEffect(() =>");
  const effectEnd = renderer.indexOf("const sections=", effectStart);
  assert.notEqual(effectStart, -1);
  assert.notEqual(effectEnd, -1);
  const effect = renderer.slice(effectStart, effectEnd);
  assert.match(effect, /const browserDocument = window\.document/);
  assert.match(effect, /browserDocument\.head/);
  assert.match(effect, /browserDocument\.createElement\("link"\)/);
  assert.doesNotMatch(effect, /\bdocument\.(?:head|createElement)/);
});

test("public renderers memoize generated layout CSS until the published document changes", async () => {
  const solstice = await read("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
  const serene = await read("../../src/site-studio/renderer/SereneStudioRenderer.jsx");
  for (const source of [solstice, serene]) {
    assert.match(source, /useMemo\(\(\) => buildAdvancedElementLayoutCss\(document\), \[document\]\)/);
    assert.match(source, /useMemo\(\(\) => buildProfessionalLayoutCss\(document,/);
    assert.doesNotMatch(source, /<style data-advanced-element-layouts>\{buildAdvancedElementLayoutCss\(document\)\}/);
    assert.doesNotMatch(source, /<style data-professional-layouts>\{buildProfessionalLayoutCss\(document,/);
  }
});

test("public header logos are not deferred below the fold", async () => {
  const solstice = await read("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
  const serene = await read("../../src/site-studio/renderer/SereneStudioRenderer.jsx");
  assert.match(solstice, /className="solstice-brand-logo"[^>]*loading="eager"/);
  assert.match(serene, /className="ss-brand-logo"[^>]*loading="eager"/);
});

test("public template images reserve their rendered aspect ratios", async () => {
  const solstice = await read("../../src/site-studio/renderer/SolsticeRoasteryRenderer.jsx");
  const serene = await read("../../src/site-studio/renderer/SereneStudioRenderer.jsx");
  assert.match(solstice, /width="900" height="968"[^]*?fetchPriority="high"/);
  assert.match(solstice, /width="800" height="600"[^]*?loading="lazy"/);
  assert.match(solstice, /width="96" height="96"[^]*?loading="lazy"/);
  assert.match(solstice, /width="700" height="525"[^]*?loading="lazy"/);
  assert.match(serene, /width="640" height="400"[^]*?loading="lazy"/);
  assert.match(serene, /width="800" height="600"[^]*?loading="lazy"/);
});

test("Serene utility styles remain scoped to the public template root", async () => {
  const css = await read("../../src/site-studio/packages/serene-studio/serene-studio.css");
  assert.match(css, /\.serene-studio \.ss-brand-logo/);
  assert.match(css, /\.serene-studio \.ss-service-image/);
  assert.match(css, /\.serene-studio \.ss-footer-social/);
  assert.doesNotMatch(css, /^\.ss-(?:brand|brand-logo|service-image|service-image-placeholder|footer-social)/m);
});


test("anonymous deep links do not eagerly import the authenticated workspace", async () => {
  const source = await read("../../src/site-studio/SiteStudioApp.jsx");
  assert.doesNotMatch(source, /void loadWorkspaceModule\(/);
  assert.equal((source.match(/loadWorkspaceModule\(\)/g)||[]).length,2);
  const signedOut=source.indexOf('if (authStatus === "signed-out")');
  const workspace=source.indexOf("<LazySiteStudioWorkspace key={user.id} user={user}");
  assert.ok(signedOut>=0&&workspace>signedOut);
  assert.match(source,/if \(!user\) return/);
});

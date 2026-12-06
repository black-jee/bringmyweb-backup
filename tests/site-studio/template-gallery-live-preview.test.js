import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createPreviewPreparationQueue } from "../../src/site-studio/packages/preview-preparation-queue.js";

const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const registryPath = new URL("../../src/site-studio/packages/registry.js", import.meta.url);
const sereneThemeCssPath = new URL("../../src/site-studio/packages/serene-studio/theme.css", import.meta.url);
const sereneTemplateCssPath = new URL("../../src/site-studio/packages/serene-studio/serene-studio.css", import.meta.url);
const solsticeCssPath = new URL("../../src/site-studio/packages/solstice-roastery/solstice-roastery.css", import.meta.url);
const cssPath = new URL("../../src/site-studio/site-studio-app.css", import.meta.url);
const galleryCssPath = new URL("../../src/site-studio/refresh/studio-refresh-theme.css", import.meta.url);
const cardPath = new URL("../../src/site-studio/refresh/StudioTemplateCard.jsx", import.meta.url);
const controlsPath = new URL("../../src/site-studio/refresh/StudioTemplateGalleryControls.jsx", import.meta.url);
const carouselPath = new URL("../../src/site-studio/packages/TemplateShowcaseCarousel.jsx", import.meta.url);
const previewDocumentPath = new URL("../../src/site-studio/packages/showcase-preview-document.js", import.meta.url);
const showcaseCssPath = new URL("../../src/site-studio/packages/showcase-carousel.css", import.meta.url);

test("gallery thumbnails render registered package sections from the starter document", async () => {
  const [source, carousel, card] = await Promise.all([
    readFile(workspacePath, "utf8"),
    readFile(carouselPath, "utf8"),
    readFile(cardPath, "utf8")
  ]);
  assert.match(source, /<TemplateShowcaseCarousel/);
  assert.match(source, /function TemplateGalleryLivePreview\(\{ templatePackage, document = templatePackage\.defaultDocument \}\)/);
  assert.match(source, /document=\{document\}/);
  assert.match(source, /Preview=\{TemplateGalleryLivePreview\}/);
  assert.match(source, /const EMPTY_PREVIEW_ASSET_URLS = Object\.freeze\(\{\}\)/);
  assert.match(source, /assetUrls=\{EMPTY_PREVIEW_ASSET_URLS\}/);
  assert.doesNotMatch(source, /assetUrls=\{\{\}\}/);
  assert.match(carousel, /await import\("react-dom\/server"\)/);
  assert.match(carousel, /<templatePackage\.Renderer document=\{document\} preview assetUrls=\{assetUrls\}/);
  assert.match(carousel, /srcDoc=\{srcDoc\}/);
  assert.match(carousel, /import\.meta\.glob/);
  assert.match(carousel, /PREVIEW_STYLE_MODULES\[key\]/);
  assert.match(carousel, /await loadStyles\(\)/);
  assert.match(carousel, /if \(!shouldMount\) return undefined/);
  assert.doesNotMatch(carousel, /eager:\s*true/);
  assert.match(card, /<Preview templatePackage=\{templatePackage\} document=\{previewDocument\}\/\>/);
  assert.doesNotMatch(source + carousel + card, /template-hub-thumb-next--(?:serene|solstice)/);
});

test("every registered gallery package declares its real stylesheets and matching fonts", async () => {
  const [registry, sereneThemeCss, sereneTemplateCss, solsticeCss] = await Promise.all([
    readFile(registryPath, "utf8"),
    readFile(sereneThemeCssPath, "utf8"),
    readFile(sereneTemplateCssPath, "utf8"),
    readFile(solsticeCssPath, "utf8")
  ]);
  assert.match(registry, /\.\/packages\/serene-studio\/theme\.css/);
  assert.match(registry, /\.\/packages\/serene-studio\/serene-studio\.css/);
  assert.match(registry, /family=Inter/);
  assert.match(registry, /family=Plus\+Jakarta\+Sans/);
  assert.match(registry, /\.\/packages\/solstice-roastery\/solstice-roastery\.css/);
  assert.match(registry, /family=DM\+Sans/);
  assert.match(registry, /family=Syne/);
  assert.match(sereneThemeCss, /--ss-bg-canvas/);
  assert.match(sereneTemplateCss, /\.ss-header/);
  assert.match(solsticeCss, /\.solstice-roastery/);
});

test("Smart Showcase subscribes to iframe readiness before the iframe load event", async () => {
  const source = await readFile(carouselPath, "utf8");
  assert.match(source, /useLayoutEffect\(\(\) => \{\s*if \(!activeSlide\) return undefined;/);
  assert.match(source, /window\.addEventListener\("message", handleShowcaseMessage\)/);
  assert.doesNotMatch(source, /iframeLoaded|setIframeLoaded|onLoad=/);
  assert.match(source, /event\.source !== iframeRef\.current\?\.contentWindow/);
});

test("section preview fails closed when its renderer or registered package CSS is unavailable", async () => {
  const source = await readFile(carouselPath, "utf8");
  assert.match(source, /if \(!templatePackage\?\.Renderer \|\| !stylesheets\.length\) throw/);
  assert.match(source, /if \(typeof css !== "string"\) throw/);
  assert.match(source, /This website preview is temporarily unavailable/);
  assert.ok(source.includes('css.replace(/@import\\s+[^;]+;/g'));
  assert.match(source, /join\("\\n"\)/);
});

test("section thumbnails use an isolated, non-interactive desktop canvas that scales to the card", async () => {
  const [source, carousel, previewDocument, css, showcaseCss] = await Promise.all([
    readFile(workspacePath, "utf8"),
    readFile(carouselPath, "utf8"),
    readFile(previewDocumentPath, "utf8"),
    readFile(cssPath, "utf8"),
    readFile(showcaseCssPath, "utf8")
  ]);
  assert.match(source, /<TemplateShowcaseCarousel/);
  assert.match(carousel, /srcDoc=\{srcDoc\}/);
  assert.match(previewDocument, /width=1440, initial-scale=1/);
  assert.match(carousel, /sandbox="allow-scripts"/);
  assert.doesNotMatch(carousel, /sandbox="[^"]*allow-same-origin/);
  assert.match(carousel, /referrerPolicy="no-referrer"/);
  assert.match(carousel, /ResizeObserver/);
  assert.match(carousel, /Math\.min\(0\.42, Math\.max\(0\.14, width \/ 1440\)\)/);
  assert.match(css, /\.studio-template-gallery-live-preview\s*\{/);
  assert.match(showcaseCss, /width:1440px;height:1100px/);
  assert.match(showcaseCss, /transform-origin:top left/);
  assert.match(showcaseCss, /overflow:hidden/);
  assert.match(showcaseCss, /pointer-events:none/);
  assert.doesNotMatch(css + showcaseCss, /\.studio-template-gallery-card-art \.template-hub-/);
  assert.doesNotMatch(css + showcaseCss, /:has\(/);
});



test("template gallery prioritizes real website previews and clear discovery controls", async () => {
  const [source, card, controls] = await Promise.all([readFile(workspacePath, "utf8"), readFile(cardPath, "utf8"), readFile(controlsPath, "utf8")]);
  const gallery = source + card + controls;
  assert.match(gallery, /studio-template-gallery-toolbar/);
  assert.match(gallery, /Choose your starting point/);
  assert.match(gallery, /role="status" aria-live="polite"/);
  assert.match(gallery, /categoryCount/);
  assert.match(gallery, /aria-pressed=\{templateCategory === category\}/);
  assert.match(card, /bmw-template-preview-label">WEBSITE PREVIEW/);
  assert.match(card, /Open full preview of /);
  assert.match(card, /Create a website with /);
  assert.doesNotMatch(gallery, /studio-template-gallery-feature-art/);
  assert.doesNotMatch(gallery, /studio-template-gallery-number/);
});

test("template gallery uses responsive preview cards", async () => {
  const css = await readFile(cssPath, "utf8");
  const reconstructed = await readFile(new URL("../../src/site-studio/reconstruction/templates.css", import.meta.url), "utf8");
  assert.match(css, /@media\(max-width:980px\)[\s\S]*?\.studio-template-gallery-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  assert.match(css, /@media\(max-width:700px\)/);
  assert.match(css, /\.studio-template-gallery-grid\{grid-template-columns:1fr;gap:14px\}/);
  assert.match(reconstructed, /\.bmw-template-card-art\{[^}]*aspect-ratio:16\/10[^}]*overflow:hidden/);
  assert.match(reconstructed, /@media\(max-width:600px\)[\s\S]*overflow-x:auto/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});

test("template gallery controls and cards follow the shared My Sites visual language", async () => {
  const css = await readFile(new URL("../../src/site-studio/reconstruction/templates.css", import.meta.url), "utf8");
  const tokens = await readFile(new URL("../../src/site-studio/reconstruction/design-tokens.css", import.meta.url), "utf8");
  for (const token of ["#FAF9F6", "#6366F1", "#4F46E5", "#F3F0FF", "#ECEAF3"]) assert.ok(tokens.includes(token));
  assert.match(css, /@import "\.\/design-tokens\.css"/);
  assert.match(css, /\.bmw-template-card-actions \.bmw-template-use\{background:var\(--bmw-primary-hover\);border-color:transparent;color:white/);
  assert.match(css, /\.bmw-template-card\{[^}]*border-radius:24px/);
  assert.match(css, /\.bmw-template-card-actions button\{[^}]*min-height:44px/);
});

test("gallery section previews mount lazily and expose loading and failure states", async () => {
  const [source, carousel] = await Promise.all([readFile(workspacePath, "utf8"), readFile(carouselPath, "utf8")]);
  assert.match(source, /<TemplateShowcaseCarousel/);
  assert.match(carousel, /new IntersectionObserver/);
  assert.match(carousel, /rootMargin: "120px"/);
  assert.match(carousel, /loading="lazy"/);
  assert.doesNotMatch(carousel, /Preview loads as you browse|Preparing website preview|Loading \\{activeSlide\\.label\\}/);
  assert.match(carousel, /studio-smart-showcase-placeholder is-skeleton/);
  assert.match(carousel, /Preview temporarily unavailable/);
  assert.match(carousel, /useLayoutEffect\(\(\) => \{/);
  assert.match(carousel, /window\.addEventListener\("message", handleShowcaseMessage\)/);
  assert.doesNotMatch(carousel, /onLoad=\{/);
  assert.match(carousel, /onError=/);
});

test("template catalog supports optional searchable tags and plan tiers", async () => {
  const [source, catalog, packageContract, card, controls] = await Promise.all([readFile(workspacePath, "utf8"), readFile(registryPath, "utf8"), readFile(new URL("../../src/site-studio/packages/template-package-contract.js", import.meta.url), "utf8"), readFile(cardPath, "utf8"), readFile(controlsPath, "utf8")]);
  assert.match(card, /metadata\.tags/);
  assert.match(source, /templateTier/);
  assert.match(controls, /Filter templates by plan/);
  assert.match(catalog, /tier: "free"/);
  assert.match(packageContract, /invalid_template_tier/);
  assert.match(packageContract, /invalid_metadata_list/);
});

test("full template preview switches between desktop and mobile renderer viewports", async () => {
  const source = await readFile(workspacePath, "utf8");
  const css = await readFile(cssPath, "utf8");
  assert.match(source, /Preview device size/);
  assert.match(source, /aria-pressed=/);
  assert.match(css, /\.studio-template-preview-frame\.is-mobile\{width:min\(390px/);
});


test("section showcase auto-advances, pauses for interaction and respects reduced motion", async () => {
  const [component, css] = await Promise.all([readFile(carouselPath, "utf8"), readFile(showcaseCssPath, "utf8")]);
  assert.match(component, /setInterval\([\s\S]*?5200/);
  assert.match(component, /!shouldMount \|\| !isAutoPlaying \|\| isHovered \|\| isFocused/);
  assert.match(component, /prefers-reduced-motion: reduce/);
  assert.match(component, /Pause automatic preview/);
  assert.match(component, /Play automatic preview/);
  assert.match(component, /onPointerEnter=/);
  assert.match(component, /onFocusCapture=/);
  assert.match(css, /\.studio-smart-showcase-autoplay:focus-visible/);
});


test("showcase previews do not autoplay through expensive iframe remounts by default", async () => {
  const source = await readFile(carouselPath, "utf8");
  const css = await readFile(showcaseCssPath, "utf8");
  assert.match(source, /const \[isAutoPlaying, setIsAutoPlaying\] = useState\(false\)/);
  assert.match(source, /Play size=\{12\}/);
  assert.match(css, /studio-cover-shimmer/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});


test("Gallery uses covers for non-palette templates and live themed showcases for palette-enabled templates", async () => {
  const [card, contract, css] = await Promise.all([
    readFile(cardPath, "utf8"),
    readFile(new URL("../../src/site-studio/packages/template-cover-contract.js", import.meta.url), "utf8"),
    readFile(galleryCssPath, "utf8")
  ]);
  assert.match(card, /resolveTemplateCover\(templatePackage\)/);
  assert.match(card, /cover && palettes\.length === 0 \? <img className="bmw-template-cover"/);
  assert.match(card, /src=\{cover\.src\}/);
  assert.match(card, /alt=\{cover\.alt\}/);
  assert.match(card, /loading="lazy" decoding="async"/);
  assert.match(card, /: <Preview templatePackage=\{templatePackage\} document=\{previewDocument\}\/>/);
  assert.match(contract, /cover_version_mismatch/);
  assert.match(contract, /invalid_template_cover_path/);
  const reconstructed = await readFile(new URL("../../src/site-studio/reconstruction/templates.css", import.meta.url), "utf8");
  assert.match(reconstructed, /\.bmw-template-cover\{width:100%;height:100%;object-fit:cover;display:block/);
});


test("gallery preview preparation is globally bounded and queued cards can cancel before work starts", async () => {
  const queue = createPreviewPreparationQueue(2);
  const started = [];
  let releaseFirst;
  let releaseSecond;
  const firstGate = new Promise((resolve) => { releaseFirst = resolve; });
  const secondGate = new Promise((resolve) => { releaseSecond = resolve; });
  queue.schedule(async () => { started.push("first"); await firstGate; });
  queue.schedule(async () => { started.push("second"); await secondGate; });
  const cancelThird = queue.schedule(async () => { started.push("third"); });
  queue.schedule(async () => { started.push("fourth"); });
  await Promise.resolve();
  assert.deepEqual(started, ["first", "second"]);
  cancelThird();
  releaseFirst();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started, ["first", "second", "fourth"]);
  releaseSecond();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started, ["first", "second", "fourth"]);
});

test("Smart Showcase renderer preparation uses the shared two-slot queue and cancels pending work on cleanup", async () => {
  const [component, queueSource] = await Promise.all([
    readFile(carouselPath, "utf8"),
    readFile(new URL("../../src/site-studio/packages/preview-preparation-queue.js", import.meta.url), "utf8")
  ]);
  assert.match(component, /templatePreviewPreparationQueue\.schedule\(preparePreview\)/);
  assert.match(component, /cancelQueuedPreparation\(\)/);
  assert.match(component, /active = false;[\s\S]*?cancelQueuedPreparation/);
  assert.match(queueSource, /createPreviewPreparationQueue\(2\)/);
  assert.match(queueSource, /activeCount < concurrency/);
  assert.match(queueSource, /pending\.splice\(index, 1\)/);
});


test("preview preparation queue recovers after a rejected task and uses a safe default for invalid limits", async () => {
  const queue = createPreviewPreparationQueue(0);
  const started = [];
  let releaseFirst;
  const gate = new Promise((resolve) => { releaseFirst = resolve; });
  for (let index = 0; index < 3; index += 1) {
    queue.schedule(async () => {
      started.push(index);
      if (index === 0) {
        await gate;
        throw new Error("simulated preview preparation failure");
      }
    });
  }
  await Promise.resolve();
  assert.deepEqual(started, [0, 1]);
  releaseFirst();
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started, [0, 1, 2]);
});

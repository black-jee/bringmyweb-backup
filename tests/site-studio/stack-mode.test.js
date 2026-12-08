import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import MANIFEST from "../../src/site-studio/packages/dimw-universal-business/schema.json" with { type: "json" };
import DEFAULT_DOCUMENT from "../../src/site-studio/packages/dimw-universal-business/default-data.json" with { type: "json" };
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import { CAROUSEL_PARTS, applyCarouselContentType, applyCarouselDesignPreset, createCarouselSection, listCompatibleCarouselParts } from "../../src/site-studio/parts-library/carousel-parts.js";
import { createUniversalSimpleEditingManifest } from "../../src/site-studio/editor/simple-editor-manifest-adapter.js";
import { createNativeSection, listAddableNativeSections } from "../../src/site-studio/parts-library/native-section-library.js";
import { HERO_DESIGNS, applyHeroDesign } from "../../src/site-studio/parts-library/hero-designs.js";
import { ABOUT_DESIGNS, applyAboutDesign } from "../../src/site-studio/parts-library/about-designs.js";
import { SERVICES_DESIGNS, applyServicesDesign } from "../../src/site-studio/parts-library/services-designs.js";

test("Stack Mode carousel section is part of a valid package contract", () => {
  assert.deepEqual(validatePackageManifest(MANIFEST), []);
  const section=createCarouselSection({id:"sec_carousel_test",partId:"image-carousel",presetId:"modern"});
  const document={...DEFAULT_DOCUMENT,sections:[...DEFAULT_DOCUMENT.sections,section]};
  assert.deepEqual(validateSiteDocument(document,MANIFEST),[]);
});

test("Stack-only carousel section does not enter the Easy Editing manifest", () => {
  const adapted=createUniversalSimpleEditingManifest(MANIFEST,DEFAULT_DOCUMENT);
  assert.equal(MANIFEST.sections.find(section=>section.type==="carousel").stackModeOnly,true);
  assert.ok(!adapted.sections.some(section=>section.type==="carousel"));
  assert.ok(!adapted.simpleEditing.sections.some(section=>section.sectionType==="carousel"));
});

test("Stack Mode keeps required sections protected and exposes structure and slide operations", async () => {
  const source=await readFile(new URL("../../src/site-studio/editor/StackModePanel.jsx",import.meta.url),"utf8");
  assert.match(source,/disabled=\{required\}/);
  assert.match(source,/disabled=\{section\.props\.slides\.length<=1\}/);
  assert.match(source,/Move .* up/);
  assert.match(source,/draggable=/);
  assert.match(source,/onDrop=/);
  assert.match(source,/Add section/);
  assert.match(source,/Carousel &amp; slider/);
  assert.match(source,/<NativeSectionLibrary/);
  assert.match(source,/duplicate\(section\.id\)/);
  assert.match(source,/uploadSlideImage/);
});

test("Stack Mode remains an independent entry point beside the existing All sections control", async () => {
  const source=await readFile(new URL("../../src/site-studio/editor/SchemaDrivenTemplateEditor.jsx",import.meta.url),"utf8");
  assert.match(source,/>All sections<\/button>/);
  assert.match(source,/>Stack Mode<\/button>/);
  assert.match(source,/<StackModePanel/);
});

test("Carousel library registers all nine native parts and preserves slide data when changing presets", () => {
  assert.equal(CAROUSEL_PARTS.length, 9);
  assert.equal(listCompatibleCarouselParts(MANIFEST.packageId).length, 9);
  const section = createCarouselSection({ id: "sec_carousel_preserve", partId: "product-carousel", presetId: "modern" });
  section.props.slides[0].title = "Customer's own product";
  section.props.slides[0].price = "₹499";
  const changed = applyCarouselDesignPreset(section, "editorial");
  assert.equal(changed.props.preset, "editorial");
  assert.deepEqual(changed.props.slides, section.props.slides);
  assert.equal(changed.props.slides[0].title, "Customer's own product");
  assert.equal(changed.props.slides[0].price, "₹499");
});

test("Stack Mode exposes responsive carousel settings and preserves safe typed values", async () => {
  const source = await readFile(new URL("../../src/site-studio/editor/StackModePanel.jsx", import.meta.url), "utf8");
  for (const field of ["visibleDesktop", "visibleTablet", "visibleMobile", "autoplaySpeed", "aspectRatio", "imageFit", "arrows", "dots"]) {
    assert.ok(source.includes(field), "missing Stack Mode carousel setting " + field);
  }
  assert.match(source, /Number\(event\.target\.value\)/);
  assert.match(source, /event\.target\.checked/);
});

test("Hero design library provides seven distinct registered layouts and preserves customer content", () => {
  assert.deepEqual(HERO_DESIGNS.map(item => item.id), ["split","centered","contained","image-left","full-bleed","minimal","banner"]);
  const original = DEFAULT_DOCUMENT.sections.find(section => section.type === "hero");
  const customerHero = {
    ...original,
    props: {
      ...original.props,
      headline: "My own headline",
      subheadline: "My own description",
      primaryCtaLabel: "Book now",
      heroImageAssetId: "asset_customer_123",
      heroImageAlt: "Customer supplied image"
    }
  };
  const changed = applyHeroDesign(customerHero, "full-bleed");
  assert.equal(changed.props.layoutVariant, "full-bleed");
  for (const key of ["headline","subheadline","primaryCtaLabel","heroImageAssetId","heroImageAlt"]) {
    assert.equal(changed.props[key], customerHero.props[key], key + " must be preserved");
  }
  assert.throws(() => applyHeroDesign(customerHero, "unregistered-layout"), /registered hero design/);
  assert.throws(() => applyHeroDesign({ ...customerHero, type: "about" }, "split"), /existing hero section/);
});

test("Stack Mode exposes a preview-first Hero design library without changing Easy Editing", async () => {
  const panel = await readFile(new URL("../../src/site-studio/editor/StackModePanel.jsx", import.meta.url), "utf8");
  const renderer = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/universal-business.css", import.meta.url), "utf8");
  assert.match(panel, /Hero designs/);
  assert.match(panel, /Choose a hero design/);
  assert.match(panel, /Use this design/);
  assert.match(panel, /applyHeroDesign\(item,designId\)/);
  assert.match(renderer, /"image-left","full-bleed","minimal","banner"/);
  for (const variant of ["image-left","full-bleed","minimal","banner"]) {
    assert.ok(styles.includes(".dimw-hero--" + variant), "missing responsive hero layout " + variant);
  }
  assert.deepEqual(validatePackageManifest(MANIFEST), []);
  assert.deepEqual(validateSiteDocument(DEFAULT_DOCUMENT, MANIFEST), []);
});

test("Native section library only offers absent optional registered sections", () => {
  const reduced = { ...DEFAULT_DOCUMENT, sections: DEFAULT_DOCUMENT.sections.filter(section => !["about", "gallery"].includes(section.type)) };
  const available = listAddableNativeSections(MANIFEST, reduced);
  assert.deepEqual(available.map(section => section.type), ["about", "gallery"]);
  assert.ok(!listAddableNativeSections(MANIFEST, DEFAULT_DOCUMENT).length);
});

test("Native section factory creates safe section and fresh collection item IDs", () => {
  const base = MANIFEST.sections.find(section => section.type === "products");
  const definition = { ...base, required: false, defaultProps: { ...base.defaultProps, items: [{ id: "old_product", title: "Product" }] } };
  const section = createNativeSection(definition);
  assert.equal(section.type, "products");
  assert.match(section.id, /^sec_products_[a-z0-9]{8}$/);
  assert.notEqual(section.props.items[0].id, "old_product");
  assert.match(section.props.items[0].id, /^[a-z0-9_]+$/);
  assert.throws(() => createNativeSection({ type: "custom_html" }), /registered optional singleton section/);
  assert.throws(() => createNativeSection(MANIFEST.sections.find(item => item.type === "services")), /registered optional singleton section/);
});

test("About design library offers six registered layouts and preserves customer content", () => {
  assert.deepEqual(ABOUT_DESIGNS.map(item => item.id), ["split","image-first","centered","card","wide","minimal"]);
  const original = DEFAULT_DOCUMENT.sections.find(section => section.type === "about");
  const customerAbout = {
    ...original,
    props: {
      ...original.props,
      eyebrow: "OUR STORY",
      title: "A story written by our team",
      body: "Customer-authored story content",
      imageAssetId: "asset_about_customer",
      imageAlt: "Customer supplied about image",
      highlights: [{ id: "proof_1", value: "12+", label: "Years serving customers" }]
    }
  };
  const changed = applyAboutDesign(customerAbout, "wide");
  assert.equal(changed.props.layoutVariant, "wide");
  for (const key of ["eyebrow","title","body","imageAssetId","imageAlt","highlights"]) {
    assert.deepEqual(changed.props[key], customerAbout.props[key], key + " must be preserved");
  }
  assert.throws(() => applyAboutDesign(customerAbout, "unregistered-layout"), /registered About design/);
  assert.throws(() => applyAboutDesign({ ...customerAbout, type: "hero" }, "split"), /existing About section/);
});

test("Stack Mode exposes preview-first About designs and responsive renderer layouts", async () => {
  const panel = await readFile(new URL("../../src/site-studio/editor/StackModePanel.jsx", import.meta.url), "utf8");
  const renderer = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/universal-business.css", import.meta.url), "utf8");
  assert.match(panel, /About designs/);
  assert.match(panel, /Choose an About design/);
  assert.match(panel, /Use this design/);
  assert.match(panel, /applyAboutDesign\(item,designId\)/);
  for (const variant of ["image-first","centered","card","wide","minimal"]) {
    assert.ok(styles.includes(".dimw-about--" + variant), "missing About layout " + variant);
  }
  assert.deepEqual(validatePackageManifest(MANIFEST), []);
  assert.deepEqual(validateSiteDocument(DEFAULT_DOCUMENT, MANIFEST), []);
});

test("Services design library offers six registered layouts and preserves customer content", () => {
  assert.deepEqual(SERVICES_DESIGNS.map(item => item.id), ["cards","icon-list","image-cards","numbered","featured","minimal"]);
  const original = DEFAULT_DOCUMENT.sections.find(section => section.type === "services");
  const customerServices = {
    ...original,
    props: {
      ...original.props,
      title: "What our team delivers",
      subtitle: "Customer service introduction",
      items: [{
        id: "customer_service_01",
        title: "Custom service",
        description: "Customer-authored service details",
        label: "Specialist",
        assetId: "asset_service_customer",
        altText: "Customer service image",
        priceOrMeta: "From ₹999",
        ctaHref: "#sec_contact_info"
      }]
    }
  };
  const changed = applyServicesDesign(customerServices, "featured");
  assert.equal(changed.props.layoutVariant, "featured");
  for (const key of ["title","subtitle","items"]) {
    assert.deepEqual(changed.props[key], customerServices.props[key], key + " must be preserved");
  }
  assert.throws(() => applyServicesDesign(customerServices, "unregistered-layout"), /registered Services design/);
  assert.throws(() => applyServicesDesign({ ...customerServices, type: "about" }, "cards"), /existing Services section/);
});

test("Stack Mode exposes preview-first Services designs and responsive renderer layouts", async () => {
  const panel = await readFile(new URL("../../src/site-studio/editor/StackModePanel.jsx", import.meta.url), "utf8");
  const renderer = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/universal-business.css", import.meta.url), "utf8");
  assert.match(panel, /Services designs/);
  assert.match(panel, /Choose a Services design/);
  assert.match(panel, /Use this design/);
  assert.match(panel, /applyServicesDesign\(item,designId\)/);
  for (const variant of ["icon-list","image-cards","numbered","featured","minimal"]) {
    assert.ok(styles.includes(".dimw-services--" + variant), "missing Services layout " + variant);
  }
  assert.deepEqual(validatePackageManifest(MANIFEST), []);
  assert.deepEqual(validateSiteDocument(DEFAULT_DOCUMENT, MANIFEST), []);
});


test("Stack Mode offers registered variations for additional business sections", async () => {
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  const renderer = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/styles.css", import.meta.url), "utf8");
  for (const type of ["header", "footer", "products", "pricing", "gallery", "portfolio", "testimonials", "faq", "contact_info", "enquiry_form"]) {
    assert.ok(workspace.includes(type + ": ["), "missing variation registry for " + type);
    assert.ok(renderer.includes('data-section-type="' + type + '" data-layout-variant={p.layoutVariant || ""}'), "renderer does not expose layout variant for " + type);
  }
  for (const selector of ['data-layout-variant="list"', 'data-layout-variant="masonry"', 'data-layout-variant="featured"', 'data-layout-variant="centered"', 'data-layout-variant="columns"']) {
    assert.ok(styles.includes(selector), "missing registered section presentation selector " + selector);
  }
  assert.ok(workspace.includes('node.setAttribute("role", "group")'));
});

test("Stack Mode is reachable from Easy Editing through the full-screen direct-selection workspace", async () => {
  const editor = await readFile(new URL("../../src/site-studio/editor/EasyEditingTemplateEditor.jsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-direct.css", import.meta.url), "utf8");
  assert.ok(editor.includes('import StackModeDirectWorkspace from "./StackModeDirectWorkspace.jsx"'));
  assert.ok(editor.includes("setStackModeOpen(true)"));
  assert.ok(editor.includes("<StackModeDirectWorkspace manifest={manifest} document={document} setDocument={setDocument}"));
  assert.ok(editor.includes("Renderer={Renderer}"));
  assert.ok(workspace.includes("onClickCapture={handleCanvasClick}"));
  assert.ok(workspace.includes('closest?.("[data-section-id]")'));
  assert.ok(workspace.includes('role="group"'));
  assert.ok(workspace.includes("applySelectedDesign"));
  assert.ok(workspace.includes("applyCarouselDesignPreset"));
  assert.ok(styles.includes(".ss-direct-workspace"));
  assert.ok(styles.includes("scroll-snap-type:x mandatory"));
  assert.ok(styles.includes("prefers-reduced-motion:reduce"));
});


test("Stack Mode exposes a focused carousel content manager without leaving the direct workspace", async () => {
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  const manager = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-carousel-manager.css", import.meta.url), "utf8");
  assert.ok(workspace.includes('import StackModeCarouselManager from "./StackModeCarouselManager.jsx"'));
  assert.ok(workspace.includes("Manage carousel content"));
  assert.ok(workspace.includes("setCarouselManagerOpen"));
  assert.ok(manager.includes("Add slide ({slides.length}/20)"));
  assert.ok(manager.includes("Customer quote"));
  assert.ok(manager.includes("updateSlide"));
  assert.ok(manager.includes("onDone"));
  assert.ok(styles.includes(".ss-stack-carousel-manager"));
});


test("Stack Mode exposes inline native section addition and safe section structure actions", async () => {
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-direct.css", import.meta.url), "utf8");
  assert.ok(workspace.includes("listAddableNativeSections"));
  assert.ok(workspace.includes("createNativeSection"));
  assert.ok(workspace.includes("ss-direct-add-library"));
  assert.ok(workspace.includes("moveSelectedSection"));
  assert.ok(workspace.includes("Hidden sections"));
  assert.ok(workspace.includes('enabled: item.enabled === false'));
  assert.ok(workspace.includes('required === true'));
  assert.ok(styles.includes(".ss-direct-add-grid"));
  assert.ok(styles.includes(".ss-direct-hidden-sections"));
});


test("Stack Mode carousel manager offers registered content-part types, not only visual presets", async () => {
  const manager = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  const library = await readFile(new URL("../../src/site-studio/parts-library/carousel-parts.js", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-carousel-manager.css", import.meta.url), "utf8");
  assert.ok(manager.includes("listCompatibleCarouselParts"));
  assert.ok(manager.includes("Choose what this carousel displays"));
  assert.ok(manager.includes("changePart"));
  for (const variant of ["image", "hero", "product", "service", "testimonial", "portfolio", "logo", "team", "card"]) {
    assert.ok(library.includes('variant: "' + variant + '"'), "missing carousel content type " + variant);
  }
  assert.ok(manager.includes("applyCarouselContentType(item, part.id)"), "manager must delegate registered type changes to the shared helper");
  assert.ok(library.includes("...part.slideDefaults") && library.includes("...slide"), "shared helper must add missing defaults while preserving existing slide data");
  assert.ok(styles.includes(".ss-stack-carousel-manager__part-picker"));
});

test("Stack Mode supports desktop drag-and-drop section reordering while protecting header and footer", async () => {
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-direct.css", import.meta.url), "utf8");
  assert.ok(workspace.includes("handleSectionDragStart"));
  assert.ok(workspace.includes("handleSectionDragOver"));
  assert.ok(workspace.includes("handleSectionDrop"));
  assert.ok(workspace.includes('setAttribute("draggable", "true")'));
  assert.ok(workspace.includes('["header", "footer"].includes(source.type)'));
  assert.ok(workspace.includes("onDropCapture={handleSectionDrop}"));
  assert.ok(styles.includes(".ss-direct-drop-target"));
});


test("direct Stack Mode carousel image uploads use the shared asset service and preserve previous asset until success", async () => {
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  const manager = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  const editor = await readFile(new URL("../../src/site-studio/editor/EasyEditingTemplateEditor.jsx", import.meta.url), "utf8");
  assert.ok(editor.includes("onUploadImage={onUploadImage}"));
  assert.ok(editor.includes("onAssetUploaded={(result) => setAssetUrls"));
  assert.ok(workspace.includes("onUploadImage={onUploadImage}"));
  assert.ok(manager.includes('["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) || file.size > 5 * 1024 * 1024'));
  assert.ok(manager.indexOf("await onUploadImage(file)") < manager.indexOf('updateSlide(slideId, "imageAssetId", result.assetId)'));
  assert.ok(manager.includes("if (!result?.assetId || !result?.publicUrl)"));
  assert.ok(manager.includes("assetUrls[slide.imageAssetId]"));
});


test("changing carousel content type adds missing defaults and preserves customer content and slide IDs", () => {
  const original = createCarouselSection({ id: "sec_type_switch", partId: "testimonial-carousel", presetId: "modern" });
  original.props.title = "What customers say";
  original.props.slides[0].id = "customer_slide_01";
  original.props.slides[0].authorName = "A real customer";
  original.props.slides[0].quote = "Their original review";
  const changed = applyCarouselContentType(original, "product-carousel");
  assert.equal(changed.props.variant, "product");
  assert.equal(changed.props.title, "What customers say");
  assert.equal(changed.props.slides[0].id, "customer_slide_01");
  assert.equal(changed.props.slides[0].title, "Customer review");
  assert.equal(changed.props.slides[0].price, "Price on request");
  assert.equal(changed.props.slides[0].authorName, "A real customer");
  assert.equal(changed.props.slides[0].quote, "Their original review");
  assert.equal(original.props.variant, "testimonial", "type change must not mutate original document");
  assert.throws(() => applyCarouselContentType(original, "unregistered-part"), /registered carousel part/);
});


test("Team carousel exposes and renders an editable team role", async () => {
  const teamPart = CAROUSEL_PARTS.find((part) => part.id === "team-carousel");
  assert.equal(teamPart.slideDefaults.authorRole, "Team role");
  const manager = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  const renderer = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  assert.ok(manager.includes('section.props.variant === "team" ? <label>Team role'));
  assert.ok(renderer.includes('variant==="team"&&slide.authorRole'));
  assert.ok(renderer.includes('bind("props.slides.@"+slide.id+".authorRole")'));
});


test("testimonial carousel editor hides link controls that the testimonial renderer does not support", async () => {
  const manager = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  assert.ok(manager.includes('section.props.variant !== "testimonial" ? <>'));
});


test("Stack Mode keeps committed and preview designs separate and requires explicit preview selection before applying", async () => {
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-direct.css", import.meta.url), "utf8");
  assert.match(workspace, /const \[committedDesign, setCommittedDesign\] = useState\(null\)/);
  assert.match(workspace, /const \[previewDesign, setPreviewDesign\] = useState\(null\)/);
  assert.doesNotMatch(workspace, /onScroll=\{previewDesignOnScroll\}/);
  assert.ok(workspace.includes("onClick={() => previewDesignOption(design.id)}"));
  assert.ok(workspace.includes("onClick={() => applySelectedDesign(activeDesignId)}"));
  assert.ok(workspace.includes('event.key === "ArrowLeft" || event.key === "ArrowRight"'));
  assert.ok(workspace.includes("onClick={() => setPreviewDesign(null)}"));
  assert.match(workspace, /Commit the transient preview/);
  assert.match(workspace, /setCommittedDesign\(\{ sectionId: selectedSection\.id, designId \}\)/);
  assert.ok(workspace.includes("Keep the committed baseline in sync with undo/redo or external draft updates"));
  assert.match(workspace, /setPreviewDesign\(null\)/);
  assert.match(styles, /\.ss-direct-design\{opacity:\.58/);
  assert.match(styles, /\.ss-direct-design\.is-active\{opacity:1\}/);
});


test("Stack Mode render failures show a recoverable error screen instead of a blank page", async () => {
  const editor = await readFile(new URL("../../src/site-studio/editor/EasyEditingTemplateEditor.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-direct.css", import.meta.url), "utf8");
  assert.ok(editor.includes("class StackModeErrorBoundary extends React.Component"));
  assert.ok(editor.includes("StackModeErrorBoundary onClose="));
  assert.ok(editor.includes("Your website draft has not been changed."));
  assert.ok(editor.includes("Return to Easy Editing"));
  assert.ok(styles.includes(".ss-direct-error-card"));
});


test("Stack Mode keeps the website on-screen beneath a floating PS5-style contextual menu", async () => {
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-direct.css", import.meta.url), "utf8");
  assert.ok(workspace.includes('aria-label="Live website canvas"'));
  assert.ok(workspace.includes('className="ss-direct-context-menu"'));
  assert.ok(workspace.includes('<Renderer document={previewDocument} preview assetUrls={assetUrls} />'));
  assert.ok(workspace.includes("Tap any part of your website to customize it"));
  assert.ok(!workspace.includes('className="ss-direct-selection"'), "section selection must not replace the live website with a separate screen");
  assert.ok(styles.includes(".ss-direct-context-menu{position:absolute"));
  assert.ok(styles.includes("backdrop-filter:blur(28px)"));
  assert.ok(styles.includes(".ss-direct-page{position:absolute;inset:0"));
  assert.ok(styles.includes(".ss-direct-canvas{position:absolute;inset:0"));
  assert.ok(styles.includes("scroll-snap-type:x mandatory"));
});


test("real layout covers defer one shared rendering engine and apply the individual preset", async () => {
  const cover = await readFile(new URL("../../src/site-studio/editor/ActualLayoutCover.jsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  assert.match(cover, /import\("react-dom\/server"\)/);
  assert.doesNotMatch(cover, /from "react-dom\/server"/);
  assert.ok(cover.includes("if (!visible || staticRenderer) return"));
  assert.ok(cover.includes("applyPreset(section, designId, manifest)"));
  assert.ok(workspace.includes("designId={design.id} applyPreset={isBio?undefined:applyManifestDesign}"));
  assert.ok(cover.includes('sandbox="allow-same-origin"'));
  assert.ok(cover.includes("item.id === section.id ? { ...(makePreviewDocument ? item : presetSection), enabled: true }"));
  assert.ok(cover.includes('window.removeEventListener("resize", measure)'));
  assert.ok(cover.includes("height:viewport === 390 ? 844 : 768"));
});
test("current layout preview and reapply preserve saved document", async () => {
  const workspace = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  assert.ok(workspace.includes("activeDesignId === currentDesignId || previewDesign?.sectionId !== selectedSection.id) return document;"));
  assert.ok(workspace.includes("if (designId === currentDesignId) { setPreviewDesign(null); return; }"));
});

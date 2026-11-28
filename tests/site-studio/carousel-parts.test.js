import test from "node:test";
import { readFile } from "node:fs/promises";
import MANIFEST from "../../src/site-studio/packages/dimw-universal-business/schema.json" with { type: "json" };
import DEFAULT_DOCUMENT from "../../src/site-studio/packages/dimw-universal-business/default-data.json" with { type: "json" };
import { validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import assert from "node:assert/strict";
import {
  CAROUSEL_PARTS,
  CAROUSEL_DESIGN_PRESETS,
  listCompatibleCarouselParts,
  createCarouselSection,
  applyCarouselDesignPreset
} from "../../src/site-studio/parts-library/carousel-parts.js";

test("carousel part catalogue registers all nine requested ready-made part types", () => {
  assert.deepEqual(CAROUSEL_PARTS.map((part) => part.variant), [
    "image", "hero", "product", "service", "testimonial", "portfolio", "logo", "team", "card"
  ]);
  assert.ok(CAROUSEL_PARTS.every((part) => part.name && part.description && part.previewKey));
});

test("carousel parts are filtered by native package compatibility", () => {
  assert.equal(listCompatibleCarouselParts("tpl_dimw_universal_business_v1").length, 9);
  assert.deepEqual(listCompatibleCarouselParts("unknown-package"), []);
});

test("seven named visual presets are registered", () => {
  assert.deepEqual(CAROUSEL_DESIGN_PRESETS.map((preset) => preset.id), [
    "minimal", "modern", "elegant", "editorial", "creative", "full-width", "compact-cards"
  ]);
});

test("a ready-made carousel part creates a safe data-only section with editable starter slides", () => {
  const section = createCarouselSection({ id: "sec_carousel_01", partId: "hero-slider", presetId: "editorial" });
  assert.equal(section.type, "carousel");
  assert.equal(section.props.variant, "hero");
  assert.equal(section.props.preset, "editorial");
  assert.equal(section.props.slides.length, 3);
  assert.ok(section.props.slides.every((slide) => slide.id && typeof slide.title === "string"));
  assert.equal(section.props.settings.autoplay, false);
  assert.throws(() => createCarouselSection({ id: "bad id", partId: "hero-slider" }), /safe, stable section ID/);
  assert.throws(() => createCarouselSection({ id: "sec_carousel_02", partId: "custom-html" }), /registered carousel part/);
});

test("changing a carousel preset preserves existing slide content and settings", () => {
  const original = createCarouselSection({ id: "sec_carousel_03", partId: "product-carousel" });
  const edited = {
    ...original,
    props: {
      ...original.props,
      slides: original.props.slides.map((slide, index) => ({ ...slide, title: "Customer product " + index, price: "$19" })),
      settings: { ...original.props.settings, visibleMobile: 2, autoplay: true }
    }
  };
  const changed = applyCarouselDesignPreset(edited, "creative");
  assert.equal(changed.props.preset, "creative");
  assert.deepEqual(changed.props.slides, edited.props.slides);
  assert.deepEqual(changed.props.settings, edited.props.settings);
  assert.throws(() => applyCarouselDesignPreset(edited, "unknown"), /registered carousel design preset/);
});

test("registered carousel starter section validates against the real DIMW package schema", () => {
  const section = createCarouselSection({ id: "sec_carousel_test", partId: "hero-slider", presetId: "modern" });
  const document = { ...DEFAULT_DOCUMENT, sections: [...DEFAULT_DOCUMENT.sections, section] };
  assert.deepEqual(validateSiteDocument(document, MANIFEST), []);
});

test("native carousel renderer includes keyboard, touch-scroll and reduced-motion safeguards", async () => {
  const source = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/universal-business.css", import.meta.url), "utf8");
  assert.match(source, /aria-roledescription="carousel"/);
  assert.match(source, /onKeyDown/);
  assert.match(source, /onTouchStart/);
  assert.match(source, /prefers-reduced-motion/);
  assert.match(source, /loading=\{index<visibleDesktop\?"eager":"lazy"\}/);
  assert.match(styles, /scroll-snap-type/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
});

test("carousel part library exposes preview, preset choice and safe selection callback", async () => {
  const source = await readFile(new URL("../../src/site-studio/parts-library/CarouselPartLibrary.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/parts-library/carousel-part-library.css", import.meta.url), "utf8");
  assert.match(source, /listCompatibleCarouselParts\(packageId\)/);
  assert.match(source, /STYLE PREVIEW/);
  assert.match(source, /onChoose\?\.\(\{partId:selected\.id,presetId:preset\.id\}\)/);
  assert.match(source, /aria-pressed/);
  assert.match(styles, /@media\(max-width:760px\)/);
});

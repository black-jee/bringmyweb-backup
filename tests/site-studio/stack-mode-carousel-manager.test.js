import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Stack Mode carousel manager keeps React hooks before its conditional return", async () => {
  const source = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  const uploadingHook = source.indexOf('React.useState("")');
  const messageHook = source.indexOf('React.useState("")', uploadingHook + 1);
  const conditionalReturn = source.indexOf('if (!section || section.type !== "carousel") return null;');
  assert.ok(uploadingHook >= 0 && messageHook > uploadingHook, "both manager state hooks must exist");
  assert.ok(conditionalReturn > messageHook, "all hooks must run before the non-carousel early return");
  assert.ok(source.includes('listCompatibleCarouselParts("tpl_dimw_universal_business_v1")'), "keep the registered DIMW package key");
});

test("Stack Mode carousel manager exposes accessible slide reorder controls", async () => {
  const source = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../../src/site-studio/editor/stack-mode-carousel-manager.css", import.meta.url), "utf8");
  assert.match(source, /const moveSlide = \(slideId, direction\)/);
  assert.match(source, /nextSlides\[index\], nextSlides\[target\]/);
  assert.match(source, /aria-label=\{"Move slide " \+ \(index \+ 1\) \+ " earlier"\}/);
  assert.match(source, /aria-label=\{"Move slide " \+ \(index \+ 1\) \+ " later"\}/);
  assert.match(source, /disabled=\{index === 0\}/);
  assert.match(source, /disabled=\{index === slides.length - 1\}/);
  assert.match(styles, /ss-stack-carousel-manager__slide-actions/);
});

test("new slides inherit the selected carousel content type defaults", async () => {
  const source = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  assert.ok(source.includes("{ ...selectedPart.slideDefaults, id }"), "new slides must expose fields required by the selected content type");
  assert.ok(source.includes("if (slides.length >= 20) return;"), "the 20-slide safety limit must remain");
});


test("carousel manager exposes the native responsive and navigation settings", async () => {
  const source = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  for (const setting of ["visibleDesktop", "visibleTablet", "visibleMobile", "spacing", "aspectRatio", "imageFit", "arrows", "dots", "autoplay", "autoplaySpeed"]) {
    assert.ok(source.includes('updateSettings("' + setting + '"'), "missing carousel setting control: " + setting);
  }
  assert.match(source, /Auto-advance interval/);
  assert.match(source, /reduced-motion preferences/);
});


test("carousel manager settings match the DIMW renderer contract", async () => {
  const manager = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  const renderer = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  for (const setting of ["visibleDesktop", "visibleTablet", "visibleMobile", "spacing", "aspectRatio", "imageFit", "arrows", "dots", "autoplay", "autoplaySpeed"]) {
    assert.ok(manager.includes('updateSettings("' + setting + '"'), "manager must expose " + setting);
    assert.ok(renderer.includes("settings." + setting), "renderer must consume " + setting);
  }
  assert.match(renderer, /Math\.max\(1,Math\.min\(4,Number\(settings\.visibleDesktop\)/);
  assert.match(renderer, /Math\.max\(3000,Math\.min\(9000,Number\(settings\.autoplaySpeed\)/);
  assert.match(renderer, /if\(!settings\.autoplay\|\|paused\|\|reducedMotion/);
});


test("carousel image upload prevents concurrent uploads and removal of the uploading slide", async () => {
  const source = await readFile(new URL("../../src/site-studio/editor/StackModeCarouselManager.jsx", import.meta.url), "utf8");
  assert.match(source, /disabled=\{Boolean\(uploadingSlideId\)\} onChange=\{\(event\) => uploadSlideImage/);
  assert.match(source, /disabled=\{slides\.length <= 1 \|\| uploadingSlideId === slide\.id\}/);
  assert.match(source, /finally \{\s*setUploadingSlideId\(""\)/);
});

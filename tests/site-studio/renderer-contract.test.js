import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const renderer = readFileSync("src/site-studio/renderer/SereneStudioRenderer.jsx", "utf8");
const styles = readFileSync("src/site-studio/packages/serene-studio/serene-studio.css", "utf8");
const solsticeRenderer = readFileSync("src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", "utf8");

test("renderer includes semantic page landmarks and skip navigation", () => {
  assert.ok(renderer.includes('id="main-content"'));
  assert.ok(renderer.includes("Skip to main content"));
  assert.ok(renderer.includes("<header"));
  assert.ok(renderer.includes("<main"));
  assert.ok(renderer.includes("<footer"));
});

test("renderer exposes owner-provided highlights and business hours", () => {
  assert.ok(renderer.includes("props.highlights"));
  assert.ok(renderer.includes("props.businessHours"));
});

test("gallery renders opaque uploaded assets and keeps a responsive placeholder fallback", () => {
  assert.ok(renderer.includes("item.assetId"));
  assert.ok(renderer.includes("assetUrls?.[item.assetId]"));
  assert.ok(renderer.includes('<img width="800" height="600" data-av-path={'));
  assert.ok(renderer.includes("ss-gallery-placeholder"));
  assert.ok(renderer.includes('className="ss-gallery-placeholder" data-av-path={"props.images.@" + item.id + ".assetId"}'));
  assert.ok(styles.includes("aspect-ratio: 4 / 3"));
  assert.ok(styles.includes("object-fit: cover"));
});

test("focus visibility and reduced-motion preferences are respected", () => {
  assert.ok(styles.includes(":focus-visible"));
  assert.ok(styles.includes("prefers-reduced-motion: reduce"));
});

test("mobile interactive header action meets 44px minimum target", () => {
  assert.ok(styles.includes(".ss-header .ss-button { min-height: 44px"));
});


test("Solstice testimonial renderer uses stable item IDs in element paths", () => {
  assert.match(solsticeRenderer, /reviews\.items\s*\|\|\s*\[\]\)\.map\(\(item,\s*index\)\s*=>/);
  assert.match(solsticeRenderer, /props\.items\.@" \+ item\.id \+ "\.quote/);
});

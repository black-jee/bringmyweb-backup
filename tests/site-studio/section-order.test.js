import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getSiteSectionOrderState, moveSiteSection } from "../../src/site-studio/editor/section-order.js";

const sharedEditor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");
const inspector = readFileSync("src/site-studio/editor/SimpleEditorInspector.jsx", "utf8");
const sereneRenderer = readFileSync("src/site-studio/renderer/SereneStudioRenderer.jsx", "utf8");
const solsticeRenderer = readFileSync("src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", "utf8");

const types = ["hero", "about", "services"];
const sections = [
  { id: "header", type: "header" },
  { id: "hero_1", type: "hero" },
  { id: "announcement", type: "announcement" },
  { id: "about_1", type: "about" },
  { id: "footer", type: "footer" },
  { id: "services_1", type: "services" }
];

test("moves a registered content section up without mutating the original document", () => {
  const moved = moveSiteSection(sections, "about_1", "up", types);
  assert.deepEqual(moved.map((section) => section.id), ["header", "about_1", "announcement", "hero_1", "footer", "services_1"]);
  assert.deepEqual(sections.map((section) => section.id), ["header", "hero_1", "announcement", "about_1", "footer", "services_1"]);
});

test("moves a registered content section down", () => {
  const moved = moveSiteSection(sections, "hero_1", "down", types);
  assert.deepEqual(moved.map((section) => section.id), ["header", "about_1", "announcement", "hero_1", "footer", "services_1"]);
});

test("does not move fixed shell sections or unregistered section types", () => {
  assert.equal(moveSiteSection(sections, "header", "down", types), sections);
  assert.equal(moveSiteSection(sections, "announcement", "down", types), sections);
});

test("does not move beyond the first or last orderable section", () => {
  assert.equal(moveSiteSection(sections, "hero_1", "up", types), sections);
  assert.equal(moveSiteSection(sections, "services_1", "down", types), sections);
});

test("invalid directions and malformed collections fail closed", () => {
  assert.equal(moveSiteSection(sections, "hero_1", "left", types), sections);
  assert.equal(moveSiteSection(null, "hero_1", "up", types), null);
});

test("order state exposes only valid neighboring actions", () => {
  assert.deepEqual(getSiteSectionOrderState(sections, "hero_1", types), { canMoveUp: false, canMoveDown: true });
  assert.deepEqual(getSiteSectionOrderState(sections, "services_1", types), { canMoveUp: true, canMoveDown: false });
  assert.deepEqual(getSiteSectionOrderState(sections, "header", types), { canMoveUp: false, canMoveDown: false });
});

test("universal Simple Editing owns section ordering through shared callbacks", () => {
  assert.ok(sharedEditor.includes("const moveSection = (sectionId, direction)"));
  assert.ok(inspector.includes("onMoveSection?.(section.id, -1)"));
  assert.ok(inspector.includes("onMoveSection?.(section.id, 1)"));
});

test("template renderers preserve their saved content-section order", () => {
  assert.match(sereneRenderer, /content\.map\(\(section\)/);
  assert.match(solsticeRenderer, /sections\.map\(\(section\)/);
  assert.ok(solsticeRenderer.includes("renderContentSection(section)"));
});

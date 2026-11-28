import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import { createUniversalSimpleEditingManifest } from "../../src/site-studio/editor/simple-editor-manifest-adapter.js";
import { VIBE_CARD_MANIFEST } from "../../src/site-studio/packages/vibe-card/manifest.js";
import { VIBE_CARD_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/vibe-card/default-document.js";

test("Vibe Card manifest satisfies the shared package schema", () => {
  assert.deepEqual(validatePackageManifest(VIBE_CARD_MANIFEST), []);
});

test("Vibe Card starter document validates against its package manifest", () => {
  assert.deepEqual(validateSiteDocument(VIBE_CARD_DEFAULT_DOCUMENT, VIBE_CARD_MANIFEST), []);
});

test("Vibe Card showcase only advertises registered real sections", () => {
  const registered = new Set(VIBE_CARD_MANIFEST.sections.map((section) => section.type));
  for (const slide of VIBE_CARD_MANIFEST.showcase.slides) assert.ok(registered.has(slide.sectionType));
});

test("Vibe Card requires its profile section", () => {
  const incomplete = structuredClone(VIBE_CARD_DEFAULT_DOCUMENT);
  incomplete.sections = incomplete.sections.filter((section) => section.type !== "profile");
  assert.equal(VIBE_CARD_MANIFEST.sections.find((section) => section.type === "profile")?.required, true);
  assert.ok(!incomplete.sections.some((section) => section.type === "profile"));
  assert.ok(validateSiteDocument(incomplete, VIBE_CARD_MANIFEST, { publish: true }).length > 0, "publishing without the required profile must be rejected");
});

test("Vibe Card renderer validates contact destinations and never fakes form submission", async () => {
  const source = await readFile(new URL("../../src/site-studio/renderer/VibeCardRenderer.jsx", import.meta.url), "utf8");
  assert.match(source, /whatsappHref/);
  assert.ok(source.includes("https://"));
  assert.match(source, /mailto:/);
  assert.match(source, /Add an email address or WhatsApp number/);
  assert.doesNotMatch(source, /formFeedback|Saved! Check your inbox/);
});

test("Vibe Card stylesheet remains package-scoped and mobile responsive", async () => {
  const source = await readFile(new URL("../../src/site-studio/packages/vibe-card/vibe-card.css", import.meta.url), "utf8");
  assert.match(source, /.vc-page/);
  assert.match(source, /@media\s*\(max-width:/);
  assert.match(source, /prefers-reduced-motion/);
});

test("Vibe Card has a matching trusted package-release migration", async () => {
  const migration = await readFile(new URL("../../supabase/migrations/20261120164414_register_vibe_card_template_release.sql", import.meta.url), "utf8");
  assert.match(migration, /tpl_vibe_card_v1/);
  assert.match(migration, /'1\.0\.0', 1, true/);
  assert.match(migration, /on conflict \(package_id, package_version, schema_version\)/i);
});

test("Vibe Card uses the native JSON package and shared Easy Editing registry", async () => {
  const registry = await readFile(new URL("../../src/site-studio/packages/registry.js", import.meta.url), "utf8");
  assert.match(registry, /manifest:\s*VIBE_CARD_SCHEMA[\s\S]*?Editor:\s*UniversalSimpleTemplateEditor/);
  assert.match(registry, /Renderer:\s*VibeCardTemplate/);
  assert.match(registry, /from ["']\.\/vibe-card\/schema\.json["']/);
  assert.match(registry, /from ["']\.\/vibe-card\/default-data\.json["']/);
});

test("Vibe Card collection fields use the same typed collection control as every design template", () => {
  const adapted = createUniversalSimpleEditingManifest(VIBE_CARD_MANIFEST, VIBE_CARD_DEFAULT_DOCUMENT);
  for (const type of ["links", "gallery"]) {
    const section = adapted.sections.find((item) => item.type === type);
    const field = section.editor.find((item) => item.path === "props.items");
    assert.equal(field.control, "collection");
    assert.ok(field.collection.itemFields.length > 0);
  }
});

test("Vibe Card WhatsApp contact accepts only a plus-prefixed or digit-based phone string", async () => {
  const renderer = await readFile(new URL("../../src/site-studio/renderer/VibeCardRenderer.jsx", import.meta.url), "utf8");
  assert.ok(renderer.includes("if (!raw || !/^\\+?"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import { LUMEN_FOLIO_MANIFEST as LUMEN_FOLIO_SCHEMA } from "../../src/site-studio/packages/lumen-folio/manifest.js";
import { LUMEN_FOLIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/lumen-folio/default-document.js";
import { resolveLumenFolioTheme } from "../../src/site-studio/packages/lumen-folio/theme-presets.js";

test("Lumen Folio manifest is valid under the native package contract", () => {
  assert.deepEqual(validatePackageManifest(LUMEN_FOLIO_SCHEMA), []);
});

test("Lumen Folio starter document validates against its manifest", () => {
  assert.deepEqual(validateSiteDocument(LUMEN_FOLIO_DEFAULT_DOCUMENT, LUMEN_FOLIO_SCHEMA), []);
});

test("Lumen Folio is registered as a free Portfolio & Creators template", async () => {
  const registry = await readFile(new URL("../../src/site-studio/packages/registry.js", import.meta.url), "utf8");
  assert.match(registry, /LUMEN_FOLIO_SCHEMA/);
  assert.match(registry, /name: "Lumen Folio"/);
  assert.match(registry, /category: "Portfolio & Creators"/);
  assert.match(registry, /tier: "free"/);
  assert.match(registry, /LumenFolioTemplate/);
  assert.match(registry, /Editor:\s*UniversalSimpleTemplateEditor/);
});

test("Lumen Folio preserves all six source sections and Bhavishya Namdeo identity", () => {
  const types = LUMEN_FOLIO_DEFAULT_DOCUMENT.sections.map((section) => section.type);
  assert.deepEqual(types, ["header", "hero", "projects", "services", "stats", "contact"]);
  assert.equal(LUMEN_FOLIO_DEFAULT_DOCUMENT.sections[0].props.brandName, "Bhavishya Namdeo");
  assert.equal(LUMEN_FOLIO_DEFAULT_DOCUMENT.sections[1].props.email, "");
  assert.equal(LUMEN_FOLIO_DEFAULT_DOCUMENT.sections[5].props.email, "");
  assert.match(LUMEN_FOLIO_DEFAULT_DOCUMENT.site.title, /Bhavishya Namdeo/);
  assert.doesNotMatch(JSON.stringify(LUMEN_FOLIO_DEFAULT_DOCUMENT), /Aarav Mehta|aaravmehta\.design/);
});

test("Lumen Folio retains four distinct inline-art project variants and bounded collections", () => {
  const projects = LUMEN_FOLIO_DEFAULT_DOCUMENT.sections.find((section) => section.type === "projects").props.items;
  const services = LUMEN_FOLIO_DEFAULT_DOCUMENT.sections.find((section) => section.type === "services").props.items;
  const stats = LUMEN_FOLIO_DEFAULT_DOCUMENT.sections.find((section) => section.type === "stats").props.items;
  assert.equal(projects.length, 4);
  assert.deepEqual(new Set(projects.map((item) => item.artworkVariant)), new Set(["ledger", "audio", "film", "systems"]));
  assert.equal(services.length, 3);
  assert.equal(stats.length, 3);
  assert.equal(LUMEN_FOLIO_SCHEMA.assetPurposes.includes("project"), true);
  assert.ok(projects.every((item) => item.id && item.title && item.category && item.description && item.url && Object.hasOwn(item, "assetId") && Object.hasOwn(item, "imageAlt") && Object.hasOwn(item, "imagePosition")));
});

test("Lumen Folio renderer includes accessible mobile navigation and field-level collection paths", async () => {
  const source = await readFile(new URL("../../src/site-studio/renderer/LumenFolioRenderer.jsx", import.meta.url), "utf8");
  const manifest = JSON.parse(await readFile(new URL("../../src/site-studio/packages/lumen-folio/schema.json", import.meta.url), "utf8"));
  assert.match(source, /aria-expanded=\{open\}/);
  assert.match(source, /aria-controls="lf-mobile-nav"/);
  assert.match(source, /props\.items\.@/);
  assert.match(source, /p\.workHref/);
  assert.match(source, /p\.servicesHref/);
  assert.match(source, /p\.contactHref/);
  assert.match(source, /p\.copyEmailLabel/);
  assert.match(source, /data-av-path="props.backgroundColor"/);
  assert.equal(manifest.sections.find((section) => section.type === "projects").propsSchema.properties.backgroundColor.type, "string");
  assert.ok(manifest.sections.find((section) => section.type === "projects").editor.some((field) => field.path === "props.backgroundColor"));
  assert.match(source, /email \|\| editorMode/);
  assert.match(source, /page\.title = title/);
  assert.match(source, /meta\[name="description"\]/);
  assert.match(source, /item\.assetId && assetUrls/);
  assert.match(source, /advancedEditor \|\| editorMode/);
  assert.match(source, /function Projects\(\{ section, assetUrls = \{\} \}\)/);
  assert.match(source, /Projects key=\{section\.id\} section=\{section\} assetUrls=\{assetUrls\}/);
  assert.match(source, /navigator\.clipboard/);
  assert.match(source, /role="status"/);
});

test("Lumen Folio styles remain package-scoped and respect reduced motion", async () => {
  const css = await readFile(new URL("../../src/site-studio/packages/lumen-folio/lumen-folio.css", import.meta.url), "utf8");
  assert.match(css, /\.lumen-folio/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /(^|\n)\s*(body|html|:root)\s*\{/);
});

test("Lumen Folio shares the same schema-driven Simple Editing editor as every design template", async () => {
  const registry = await readFile(new URL("../../src/site-studio/packages/registry.js", import.meta.url), "utf8");
  const editor = await readFile(new URL("../../src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", import.meta.url), "utf8");
  const fieldControl = await readFile(new URL("../../src/site-studio/editor/SimpleEditorFieldControl.jsx", import.meta.url), "utf8");
  assert.match(registry, /manifest:\s*LUMEN_FOLIO_SCHEMA[\s\S]*?Editor:\s*UniversalSimpleTemplateEditor/);
  assert.match(editor, /resolveSimpleEditorPreviewSelection\(editingManifest/);
  assert.match(fieldControl, /type="color"/);
  assert.doesNotMatch(editor, /LUMEN_FOLIO_PALETTES|Heading font|Body font/);
});

test("Lumen Folio theme resolver validates presets, custom colours and font choices", () => {
  const theme = resolveLumenFolioTheme({ preset: "ocean", overrides: { accent: "#123456", canvas: "red", unknown: "#000000" }, displayFont: "Georgia", bodyFont: "Arial" });
  assert.equal(theme.preset, "ocean");
  assert.equal(theme.tokens.accent, "#123456");
  assert.equal(theme.tokens.canvas, "#F4FAFC");
  assert.equal(theme.displayFont, "Georgia");
  assert.equal(theme.bodyFont, "Arial");
  const fallback = resolveLumenFolioTheme({ preset: "not-real", displayFont: "Comic Sans" });
  assert.equal(fallback.preset, "indigo");
  assert.equal(fallback.displayFont, "Plus Jakarta Sans");
});

test("Lumen Folio starter document persists its default design settings", () => {
  assert.deepEqual(LUMEN_FOLIO_DEFAULT_DOCUMENT.metadata.theme, {
    preset: "indigo", overrides: {}, displayFont: "Plus Jakarta Sans", bodyFont: "Inter"
  });
});

test("Lumen Folio keeps structural sections required and makes content sections hideable", () => {
  const required = LUMEN_FOLIO_SCHEMA.sections.filter((section) => section.required).map((section) => section.type);
  assert.deepEqual(required, ["header", "hero", "contact"]);
  const optional = LUMEN_FOLIO_SCHEMA.sections.filter((section) => !section.required).map((section) => section.type);
  assert.deepEqual(optional, ["projects", "services", "stats"]);
});

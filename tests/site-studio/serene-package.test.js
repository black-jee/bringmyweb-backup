import test from "node:test";
import assert from "node:assert/strict";
import { SERENE_STUDIO_MANIFEST } from "../../src/site-studio/packages/serene-studio/manifest.js";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/serene-studio/default-document.js";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";

test("Serene Studio manifest has nine unique registered sections", () => {
  assert.equal(SERENE_STUDIO_MANIFEST.sections.length, 9);
  assert.equal(new Set(SERENE_STUDIO_MANIFEST.sections.map((section) => section.type)).size, 9);
  assert.deepEqual(validatePackageManifest(SERENE_STUDIO_MANIFEST), []);
});

test("Serene Studio default document validates against its manifest", () => {
  const issues = validateSiteDocument(SERENE_STUDIO_DEFAULT_DOCUMENT, SERENE_STUDIO_MANIFEST);
  assert.deepEqual(issues, []);
});

test("Serene Studio publish validation blocks empty visible optional sections", () => {
  const issues = validateSiteDocument(SERENE_STUDIO_DEFAULT_DOCUMENT, SERENE_STUDIO_MANIFEST, { publish: true });
  assert.ok(issues.some((entry) => entry.code === "section_content_required" && entry.path.includes("sec_gallery")));
  assert.ok(issues.some((entry) => entry.code === "section_content_required" && entry.path.includes("sec_testimonials")));
});

test("Serene Studio can publish when empty optional sections are hidden", () => {
  const document = JSON.parse(JSON.stringify(SERENE_STUDIO_DEFAULT_DOCUMENT));
  document.sections.find((section) => section.type === "gallery").enabled = false;
  document.sections.find((section) => section.type === "testimonials").enabled = false;
  assert.deepEqual(validateSiteDocument(document, SERENE_STUDIO_MANIFEST, { publish: true }), []);
});


test("renderer-supported highlights, business hours and service metadata are part of the package schema", () => {
  const document = JSON.parse(JSON.stringify(SERENE_STUDIO_DEFAULT_DOCUMENT));
  document.sections.find((section) => section.type === "about").props.highlights = [
    { id: "hl_1", value: "10+", label: "Years of experience" }
  ];
  document.sections.find((section) => section.type === "contact_info").props.businessHours = [
    { id: "hrs_1", days: "Mon–Fri", hours: "9 AM–6 PM" }
  ];
  document.sections.find((section) => section.type === "services").props.items[0].priceOrMeta = "From ₹500";
  document.sections.find((section) => section.type === "services").props.items[0].assetId = "ast_test1234";
  document.sections.find((section) => section.type === "services").props.items[0].altText = "A calm consultation room";
  assert.deepEqual(validateSiteDocument(document, SERENE_STUDIO_MANIFEST), []);
});


test("default document initializes optional editor fields and repeaters", () => {
  const about = SERENE_STUDIO_DEFAULT_DOCUMENT.sections.find((section) => section.type === "about");
  const contact = SERENE_STUDIO_DEFAULT_DOCUMENT.sections.find((section) => section.type === "contact_info");
  assert.equal(about.props.eyebrow, "");
  assert.deepEqual(about.props.highlights, []);
  assert.deepEqual(contact.props.businessHours, []);
});

test("Serene navigation links remain structured manifest-valid collection items", () => {
  const document = JSON.parse(JSON.stringify(SERENE_STUDIO_DEFAULT_DOCUMENT));
  document.sections.find((section) => section.type === "header").props.navItems = [
    { id: "nav_custom", title: "Our services", url: "#sec_services" }
  ];
  assert.deepEqual(validateSiteDocument(document, SERENE_STUDIO_MANIFEST), []);
});

test("Serene social links remain structured manifest-valid collection items", () => {
  const document = JSON.parse(JSON.stringify(SERENE_STUDIO_DEFAULT_DOCUMENT));
  document.sections.find((section) => section.type === "footer").props.socialLinks = [
    { id: "social_custom", title: "Instagram", url: "https://instagram.com/example" }
  ];
  assert.deepEqual(validateSiteDocument(document, SERENE_STUDIO_MANIFEST), []);
});

test("Serene Studio opts into the versioned universal Simple Editing contract", () => {
  assert.equal(SERENE_STUDIO_MANIFEST.simpleEditing.contractVersion, 1);
  assert.equal(SERENE_STUDIO_MANIFEST.simpleEditing.sections.length, SERENE_STUDIO_MANIFEST.sections.length);
  for (const section of SERENE_STUDIO_MANIFEST.sections) {
    assert.ok(SERENE_STUDIO_MANIFEST.simpleEditing.sections.some((entry) => entry.sectionType === section.type));
  }
  const collectionFields = SERENE_STUDIO_MANIFEST.sections.flatMap((section) => section.editor.filter((field) => field.control === "collection"));
  assert.equal(collectionFields.length, 7);
  assert.ok(collectionFields.some((field) => field.collection.itemFields.some((itemField) => itemField.control === "image-asset")));
  assert.deepEqual(validatePackageManifest(SERENE_STUDIO_MANIFEST), []);
});

test("Serene renderer paths resolve to exact scalar and collection item controls in the shared engine", async () => {
  const { resolveSimpleEditorPreviewSelection } = await import("../../src/site-studio/editor/simple-editor-preview-selection.js");
  const scalar = resolveSimpleEditorPreviewSelection(SERENE_STUDIO_MANIFEST, SERENE_STUDIO_DEFAULT_DOCUMENT, "sec_hero", "props.headline");
  assert.deepEqual(scalar, {
    sectionId: "sec_hero",
    sectionType: "hero",
    fieldId: "headline",
    itemId: null,
    itemFieldId: null
  });

  const document = JSON.parse(JSON.stringify(SERENE_STUDIO_DEFAULT_DOCUMENT));
  document.sections.find((section) => section.type === "services").props.items[0].assetId = "ast_test1234";
  const image = resolveSimpleEditorPreviewSelection(SERENE_STUDIO_MANIFEST, document, "sec_services", "props.items.@srv_1.assetId");
  assert.deepEqual(image, {
    sectionId: "sec_services",
    sectionType: "services",
    fieldId: "items",
    itemId: "srv_1",
    itemFieldId: "asset_id"
  });
});

test("Serene uses the same extension-free universal Simple Editing shell", async () => {
  const { readFileSync } = await import("node:fs");
  const registry = readFileSync("src/site-studio/packages/registry.js", "utf8");
  const wrapper = readFileSync("src/site-studio/editor/UniversalSimpleTemplateEditor.jsx", "utf8");
  const editor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");
  const inspector = readFileSync("src/site-studio/editor/SimpleEditorInspector.jsx", "utf8");
  assert.ok(registry.includes("Editor: UniversalSimpleTemplateEditor"));
  assert.ok(wrapper.includes("SchemaDrivenTemplateEditor"));
  assert.ok(editor.includes("resolveSimpleEditorPreviewSelection(editingManifest"));
  assert.ok(inspector.includes("manifest.simpleEditing?.capabilities?.sectionOrdering === true"));
  assert.doesNotMatch(inspector, /simpleEditing\?\.extensions/);
});

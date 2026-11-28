import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import MANIFEST from "../../src/site-studio/packages/leadflow-digital-agency/schema.json" with { type: "json" };
import DEFAULT_DOCUMENT from "../../src/site-studio/packages/leadflow-digital-agency/default-data.json" with { type: "json" };

test("LeadFlow schema and starter document pass the shared validators", () => {
  assert.deepEqual(validatePackageManifest(MANIFEST), []);
  assert.deepEqual(validateSiteDocument(DEFAULT_DOCUMENT, MANIFEST), []);
});

test("LeadFlow registers the complete agency section set in the intended page order", () => {
  const expected = ["header","hero","trust_bar","services","about","portfolio","why_choose_us","testimonials","pricing","faq","enquiry_form","contact_info","final_cta","universal_form","footer"];
  const starterExpected = expected.filter((type) => type !== "universal_form");
  assert.deepEqual(MANIFEST.sections.map(section => section.type), expected);
  assert.deepEqual(DEFAULT_DOCUMENT.sections.map(section => section.type), starterExpected);
});

test("LeadFlow exposes 47 layout choices through the shared schema editor", () => {
  const layoutSections = MANIFEST.sections.filter(section => section.propsSchema.properties.layoutVariant);
  const total = layoutSections.reduce((sum, section) => sum + section.propsSchema.properties.layoutVariant.enum.length, 0);
  assert.equal(layoutSections.length, 13);
  assert.equal(total, 47);
  for (const section of layoutSections) {
    const field = section.editor.find(item => item.path === "props.layoutVariant");
    assert.ok(field, section.type + " must expose its layout in the shared editor");
    assert.deepEqual(field.options, section.propsSchema.properties.layoutVariant.enum);
    assert.ok(section.defaultProps.layoutVariant);
  }
});

test("every section editor field has a matching renderer binding declaration", () => {
  for (const section of MANIFEST.sections) {
    if (section.stackModeOnly) continue;
    const bindings = MANIFEST.simpleEditing.rendererBindings.filter(item => item.sectionType === section.type);
    for (const field of section.editor) {
      if (field.control === "collection") {
        for (const itemField of field.collection.itemFields) {
          assert.ok(bindings.some(binding => binding.fieldId === field.id && binding.path === field.path + ".@{itemId}." + itemField.path),
            section.type + " collection binding missing " + itemField.path);
        }
      } else {
        assert.ok(bindings.some(binding => binding.fieldId === field.id && binding.path === field.path),
          section.type + " binding missing " + field.path);
      }
    }
  }
});

test("LeadFlow enquiry uses the existing secure callback and does not fake submission", async () => {
  const source = await readFile(new URL("../../src/site-studio/packages/leadflow-digital-agency/Template.jsx", import.meta.url), "utf8");
  assert.match(source, /await onSubmitEnquiry\(payload\)/);
  assert.match(source, /preview\|\|typeof onSubmitEnquiry!==\"function\"/);
  assert.doesNotMatch(source, /leadflow:formSubmit|CustomEvent|dangerouslySetInnerHTML|innerHTML\s*=/);
  assert.match(source, /validateEnquiryContact\(payload\)/);
});

test("demo proof content is clearly illustrative and testimonials are disabled", () => {
  const portfolio = DEFAULT_DOCUMENT.sections.find(section => section.type === "portfolio");
  const testimonials = DEFAULT_DOCUMENT.sections.find(section => section.type === "testimonials");
  assert.equal(testimonials.enabled, false);
  assert.deepEqual(testimonials.props.items, []);
  assert.ok(portfolio.props.subtitle.toLowerCase().includes("illustrative"));
  assert.ok(portfolio.props.items.every(item => item.category.includes("Sample")));
  assert.ok(!JSON.stringify(DEFAULT_DOCUMENT).includes("$142.8M"));
});

test("LeadFlow CSS is package-scoped and includes reduced-motion support", async () => {
  const css = await readFile(new URL("../../src/site-studio/packages/leadflow-digital-agency/leadflow.css", import.meta.url), "utf8");
  assert.match(css, /\.leadflow-template\s*\{/);
  assert.doesNotMatch(css, /(^|\})\s*:root\s*\{/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.leadflow-template \.dimw-header/);
});

test("LeadFlow is registered without a template-owned editor", async () => {
  const registry = await readFile(new URL("../../src/site-studio/packages/registry.js", import.meta.url), "utf8");
  assert.match(registry, /LEADFLOW_SCHEMA/);
  assert.match(registry, /LeadFlowDigitalAgencyTemplate/);
  assert.match(registry, /id: LEADFLOW_SCHEMA\.packageId/);
  assert.match(registry, /name: "LeadFlow — Digital Agency Edition"/);
});

test("Stack Mode builds its design rail from each package's schema-backed layout choices", async () => {
  const source = await readFile(new URL("../../src/site-studio/editor/StackModeDirectWorkspace.jsx", import.meta.url), "utf8");
  assert.match(source, /const designsForSection = \(section, manifest\)/);
  assert.match(source, /propsSchema\?\.properties\?\.layoutVariant\?\.enum/);
  assert.match(source, /const applyManifestDesign = \(section, designId, manifest\)/);
  assert.match(source, /layoutVariant: designId/);
});

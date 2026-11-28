import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import { SOLSTICE_ROASTERY_MANIFEST } from "../../src/site-studio/packages/solstice-roastery/manifest.js";
import { SOLSTICE_ROASTERY_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/solstice-roastery/default-document.js";

test("Solstice Roastery manifest is valid", () => {
  assert.deepEqual(validatePackageManifest(SOLSTICE_ROASTERY_MANIFEST), []);
});

test("Solstice Roastery starter document validates against its own manifest", () => {
  assert.deepEqual(validateSiteDocument(SOLSTICE_ROASTERY_DEFAULT_DOCUMENT, SOLSTICE_ROASTERY_MANIFEST), []);
});

test("Solstice Roastery has stable package identity and all registered design areas", () => {
  assert.equal(SOLSTICE_ROASTERY_MANIFEST.packageId, "tpl_solstice_roastery_v1");
  assert.equal(SOLSTICE_ROASTERY_MANIFEST.packageVersion, "1.0.0");
  const types = SOLSTICE_ROASTERY_DEFAULT_DOCUMENT.sections.map((section) => section.type);
  for (const type of ["announcement", "header", "hero", "about", "menu", "gallery", "testimonials", "contact_info", "enquiry_form", "footer"]) {
    assert.ok(types.includes(type), "missing section " + type);
  }
});

test("Solstice content collections are edited by the shared manifest-driven editor", () => {
  const header = SOLSTICE_ROASTERY_DEFAULT_DOCUMENT.sections.find((section) => section.type === "header");
  const footer = SOLSTICE_ROASTERY_DEFAULT_DOCUMENT.sections.find((section) => section.type === "footer");
  const enquiry = SOLSTICE_ROASTERY_DEFAULT_DOCUMENT.sections.find((section) => section.type === "enquiry_form");
  assert.ok(Array.isArray(header.props.navItems));
  assert.ok(Array.isArray(footer.props.socialLinks));
  assert.ok(Array.isArray(enquiry.props.typeOptions));
  const registry = readFileSync("src/site-studio/packages/registry.js", "utf8");
  const adapter = readFileSync("src/site-studio/editor/simple-editor-manifest-adapter.js", "utf8");
  assert.match(registry, /Editor: UniversalSimpleTemplateEditor/);
  assert.match(adapter, /createUniversalSimpleEditingManifest/);
  assert.doesNotMatch(registry, /SolsticeRoasteryEditor/);
});

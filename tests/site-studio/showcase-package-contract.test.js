import test from "node:test";
import assert from "node:assert/strict";
import { validatePackageManifest } from "../../src/site-studio/schema/validate-site-document.js";
import { resolveTemplateShowcase } from "../../src/site-studio/packages/showcase-resolver.js";
import { resolveTemplateCapabilityLabels } from "../../src/site-studio/packages/template-capabilities.js";
import { SERENE_STUDIO_MANIFEST } from "../../src/site-studio/packages/serene-studio/manifest.js";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/serene-studio/default-document.js";
import { SOLSTICE_ROASTERY_MANIFEST } from "../../src/site-studio/packages/solstice-roastery/manifest.js";
import { SOLSTICE_ROASTERY_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/solstice-roastery/default-document.js";
import { BHAVISHYA_RESIDENCES_MANIFEST } from "../../src/site-studio/packages/bhavishya-residences/manifest.js";
import { BHAVISHYA_RESIDENCES_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/bhavishya-residences/default-document.js";
import { MAISON_VELOUR_MANIFEST } from "../../src/site-studio/packages/maison-velour/manifest.js";
import { MAISON_VELOUR_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/maison-velour/default-document.js";
import { LUMEN_FOLIO_MANIFEST } from "../../src/site-studio/packages/lumen-folio/manifest.js";
import { LUMEN_FOLIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/lumen-folio/default-document.js";
import { IMPORTED_WEBSITE_MANIFEST } from "../../src/site-studio/packages/imported-website/manifest.js";
import { IMPORTED_WEBSITE_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/imported-website/default-document.js";

const packages = [
  [SERENE_STUDIO_MANIFEST, SERENE_STUDIO_DEFAULT_DOCUMENT],
  [SOLSTICE_ROASTERY_MANIFEST, SOLSTICE_ROASTERY_DEFAULT_DOCUMENT],
  [BHAVISHYA_RESIDENCES_MANIFEST, BHAVISHYA_RESIDENCES_DEFAULT_DOCUMENT],
  [MAISON_VELOUR_MANIFEST, MAISON_VELOUR_DEFAULT_DOCUMENT],
  [LUMEN_FOLIO_MANIFEST, LUMEN_FOLIO_DEFAULT_DOCUMENT],
  [IMPORTED_WEBSITE_MANIFEST, IMPORTED_WEBSITE_DEFAULT_DOCUMENT]
];

test("all six installed template manifests declare valid showcase contracts", () => {
  for (const [manifest] of packages) assert.deepEqual(validatePackageManifest(manifest), [], manifest.packageId);
});

test("every showcase slide resolves to a real enabled section in its package starter document", () => {
  for (const [manifest, document] of packages) {
    const result = resolveTemplateShowcase({ manifest, document });
    const actual = new Map(document.sections.map((section) => [section.id, section]));
    assert.ok(result.slides.length > 0, manifest.packageId + " should expose at least one real section");
    for (const slide of result.slides) {
      assert.ok(actual.has(slide.id), manifest.packageId + " slide must come from its saved document");
      assert.notEqual(actual.get(slide.id).enabled, false);
      assert.ok(manifest.showcase.slides.some((definition) => definition.sectionType === slide.type));
    }
  }
});

test("template capability labels reflect only declared capabilities and enabled starter sections", () => {
  const maison = resolveTemplateCapabilityLabels({ manifest: MAISON_VELOUR_MANIFEST, document: MAISON_VELOUR_DEFAULT_DOCUMENT });
  assert.deepEqual(maison, ["Custom cake enquiry dashboard", "Website enquiry form", "Photo gallery"]);

  const lumen = resolveTemplateCapabilityLabels({ manifest: LUMEN_FOLIO_MANIFEST, document: LUMEN_FOLIO_DEFAULT_DOCUMENT });
  assert.deepEqual(lumen, ["WhatsApp CTA option", "Project portfolio"]);

  const noDashboard = resolveTemplateCapabilityLabels({ manifest: SERENE_STUDIO_MANIFEST, document: SERENE_STUDIO_DEFAULT_DOCUMENT });
  assert.ok(!noDashboard.some((label) => label.toLowerCase().includes("dashboard")));

  const hiddenForm = {
    ...MAISON_VELOUR_DEFAULT_DOCUMENT,
    sections: MAISON_VELOUR_DEFAULT_DOCUMENT.sections.map((section) =>
      section.type === "enquiry_form" ? { ...section, enabled: false } : section
    )
  };
  assert.ok(!resolveTemplateCapabilityLabels({ manifest: MAISON_VELOUR_MANIFEST, document: hiddenForm }).includes("Website enquiry form"));
});

test("only Maison Velour advertises the custom owner dashboard capability", () => {
  const withDashboard = packages.filter(([manifest]) => manifest.ownerDashboard?.contractVersion === 1);
  assert.deepEqual(withDashboard.map(([manifest]) => manifest.packageId), ["tpl_maison_velour_v1"]);
  assert.deepEqual(validatePackageManifest(MAISON_VELOUR_MANIFEST), []);
  assert.equal(MAISON_VELOUR_MANIFEST.ownerDashboard.type, "custom-enquiry");
  assert.ok(MAISON_VELOUR_MANIFEST.ownerDashboard.title);
  assert.ok(MAISON_VELOUR_MANIFEST.ownerDashboard.description);
  assert.deepEqual(MAISON_VELOUR_MANIFEST.ownerDashboard.messageFields.map((field) => field.id), ["creation_type", "celebration_date", "requirements"]);
  assert.equal(MAISON_VELOUR_MANIFEST.ownerDashboard.filterFieldId, "creation_type");

  const missingForm = {
    ...MAISON_VELOUR_MANIFEST,
    sections: MAISON_VELOUR_MANIFEST.sections.filter((section) => section.type !== "enquiry_form")
  };
  assert.ok(validatePackageManifest(missingForm).some((issue) => issue.code === "owner_dashboard_requires_enquiry_form"));

  const unknownCapability = {
    ...MAISON_VELOUR_MANIFEST,
    ownerDashboard: { ...MAISON_VELOUR_MANIFEST.ownerDashboard, orders: true }
  };
  assert.ok(validatePackageManifest(unknownCapability).some((issue) => issue.code === "unknown_owner_dashboard_contract_field"));
  const unknownFilter = {
    ...MAISON_VELOUR_MANIFEST,
    ownerDashboard: { ...MAISON_VELOUR_MANIFEST.ownerDashboard, filterFieldId: "missingField" }
  };
  assert.ok(validatePackageManifest(unknownFilter).some((issue) => issue.code === "owner_dashboard_filter_field_unknown"));
});

test("template cards render capabilities resolved from the package contract instead of generic claims", async () => {
  const { readFile } = await import("node:fs/promises");
  const card = await readFile(new URL("../../src/site-studio/refresh/StudioTemplateCard.jsx", import.meta.url), "utf8");
  const resolver = await readFile(new URL("../../src/site-studio/packages/template-capabilities.js", import.meta.url), "utf8");
  assert.ok(card.includes("resolveTemplateCapabilityLabels"));
  assert.ok(card.includes("Included template capabilities"));
  assert.ok(resolver.includes("manifest?.ownerDashboard"));
  assert.ok(resolver.includes('action?.type === "whatsapp"'));
  assert.ok(resolver.includes('enabledTypes.has("enquiry_form")'));
  assert.doesNotMatch(card, /Easy to customize|Responsive design/);
});

test("only Lumen Folio declares WhatsApp, and only a configured number resolves to an action", () => {
  const declared = packages.filter(([manifest]) => manifest.showcase.actions?.some((action) => action.type === "whatsapp"));
  assert.deepEqual(declared.map(([manifest]) => manifest.packageId), ["tpl_lumen_folio_v1"]);
  const [manifest, document] = packages.find(([item]) => item.packageId === "tpl_lumen_folio_v1");
  assert.deepEqual(resolveTemplateShowcase({ manifest, document }).actions, []);
  const configured = {
    ...document,
    sections: document.sections.map((section) => section.type === "contact"
      ? { ...section, props: { ...section.props, whatsappNumber: "+91 98765 43210", whatsappLabel: "Message on WhatsApp", whatsappMessage: "Hello, I would like to enquire." } }
      : section)
  };
  const actions = resolveTemplateShowcase({ manifest, document: configured }).actions;
  assert.equal(actions.length, 1);
  assert.equal(actions[0].message, "Hello, I would like to enquire.");
  assert.equal(actions[0].href, "https://wa.me/919876543210?text=Hello%2C%20I%20would%20like%20to%20enquire.");
});

test("showcase contract rejects unknown sections and action paths outside the section schema", () => {
  const base = SERENE_STUDIO_MANIFEST;
  const unknownSlide = { ...base, showcase: { ...base.showcase, slides: [{ sectionType: "dashboard", label: "Dashboard" }] } };
  assert.ok(validatePackageManifest(unknownSlide).some((issue) => issue.code === "showcase_section_not_registered"));
  const invalidAction = {
    ...base,
    showcase: { ...base.showcase, actions: [{ type: "whatsapp", sectionType: "contact_info", numberPath: "props.adminDashboard", labelPath: "props.title" }] }
  };
  assert.ok(validatePackageManifest(invalidAction).some((issue) => issue.code === "showcase_action_path_not_in_schema"));
});

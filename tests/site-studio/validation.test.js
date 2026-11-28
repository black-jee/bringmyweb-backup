import test from "node:test";
import assert from "node:assert/strict";
import { validateAgainstSchema, validateSchemaDefinition } from "../../src/site-studio/schema/validate-json-schema.js";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";

const textSchema = { type: "string", minLength: 1, maxLength: 12 };
const objectSchema = { type: "object", properties: { title: textSchema, enabled: { type: "boolean" } }, required: ["title"], additionalProperties: false };

const manifest = {
  packageId: "tpl_test",
  packageVersion: "1.0.0",
  documentSchemaVersion: 1,
  rendererCompatibility: { minimum: "1.0.0" },
  professionalEditing: {
    contractVersion: 1,
    capabilities: {
      sectionOrdering: true,
      sectionVisibility: true,
      elementSelection: true,
      elementGeometry: "read-only"
    }
  },
  sections: [{
    type: "hero",
    propsSchema: objectSchema,
    defaultProps: { title: "Welcome", enabled: true },
    required: true,
    editor: [{ id: "hero_title", path: "props.title", control: "text" }]
  }],
  themeTokens: {},
  assetPurposes: [],
  registration: { maxFields: 8, fieldTypes: ["text", "email", "number", "tel", "date", "textarea", "select"] },
  manifestFormatVersion: 1
};

test("schema definitions reject unsupported keywords", () => {
  const issues = validateSchemaDefinition({ ...objectSchema, unevaluatedProperties: false });
  assert.ok(issues.some((entry) => entry.code === "unsupported_schema_keyword"));
});

test("schema validator checks required, bounds and unknown properties", () => {
  assert.equal(validateAgainstSchema({ title: "Hello", enabled: true }, objectSchema).length, 0);
  const issues = validateAgainstSchema({ title: "", extra: true }, objectSchema);
  assert.ok(issues.some((entry) => entry.code === "too_short"));
  assert.ok(issues.some((entry) => entry.code === "unknown_property"));
});

test("manifest validates its section schemas and editor descriptors", () => {
  assert.deepEqual(validatePackageManifest(manifest), []);
});

test("document validator rejects unknown root and section properties", () => {
  const document = {
    site: { title: "Example" },
    sections: [{ id: "sec_hero", type: "hero", enabled: true, props: { title: "Hello", enabled: true }, injected: true }],
    registration: { fields: [] },
    templateId: "legacy_or_alternate_envelope"
  };
  const issues = validateSiteDocument(document, manifest);
  assert.ok(issues.some((entry) => entry.code === "unknown_root_property"));
  assert.ok(issues.some((entry) => entry.code === "unknown_section_property"));
});

test("publish validation blocks disabling required sections", () => {
  const document = {
    site: { title: "Example" },
    sections: [{ id: "sec_hero", type: "hero", enabled: false, props: { title: "Hello", enabled: true } }],
    registration: { fields: [] }
  };
  const issues = validateSiteDocument(document, manifest, { publish: true });
  assert.ok(issues.some((entry) => entry.code === "required_section_disabled"));
});

test("document validator rejects duplicate section IDs and markup", () => {
  const document = {
    site: { title: "Example" },
    sections: [
      { id: "sec_hero", type: "hero", props: { title: "<script>alert(1)</script>", enabled: true } },
      { id: "sec_hero", type: "hero", props: { title: "Second", enabled: true } }
    ],
    registration: { fields: [] }
  };
  const issues = validateSiteDocument(document, manifest);
  assert.ok(issues.some((entry) => entry.code === "duplicate_section_id"));
  assert.ok(issues.some((entry) => entry.code === "unsafe_markup"));
});

test("publish validation requires every required package section", () => {
  const document = { site: { title: "Example" }, sections: [], registration: { fields: [] } };
  const issues = validateSiteDocument(document, manifest, { publish: true });
  assert.ok(issues.some((entry) => entry.code === "required_section_missing"));
});

test("nested asset references must use opaque IDs", () => {
  const document = {
    site: { title: "Example" },
    sections: [{ id: "sec_hero", type: "hero", props: { title: "Welcome", enabled: true, heroImageAssetId: "https://example.com/image.jpg" } }],
    registration: { fields: [] }
  };
  const issues = validateSiteDocument(document, manifest);
  assert.ok(issues.some((entry) => entry.code === "invalid_asset_reference"));
  assert.ok(issues.some((entry) => entry.code === "raw_asset_url"));
});

test("editor descriptors must map to declared schema properties", () => {
  const invalidManifest = JSON.parse(JSON.stringify(manifest));
  invalidManifest.sections[0].editor[0].path = "props.notDeclared";
  const issues = validatePackageManifest(invalidManifest);
  assert.ok(issues.some((entry) => entry.code === "editor_path_not_in_schema"));
});

test("singleton sections cannot be duplicated", () => {
  const document = {
    site: { title: "Example" },
    sections: [
      { id: "hero_one", type: "hero", props: { title: "First", enabled: true } },
      { id: "hero_two", type: "hero", props: { title: "Second", enabled: true } }
    ],
    registration: { fields: [] }
  };
  const issues = validateSiteDocument(document, manifest);
  assert.ok(issues.some((entry) => entry.code === "duplicate_singleton_section"));
});

test("publish validation safely reports malformed null section entries", () => {
  const document = { site: { title: "Example" }, sections: [null], registration: { fields: [] } };
  assert.doesNotThrow(() => validateSiteDocument(document, manifest, { publish: true }));
  const issues = validateSiteDocument(document, manifest, { publish: true });
  assert.ok(issues.some((entry) => entry.code === "section_object_required"));
});


test("document validator requires unique stable IDs for repeated collection items", () => {
  const collectionSchema = {
    type: "array",
    items: { type: "object", properties: { id: textSchema, title: textSchema }, required: ["id", "title"], additionalProperties: false }
  };
  const collectionManifest = {
    ...manifest,
    sections: [{
      ...manifest.sections[0],
      propsSchema: { ...objectSchema, properties: { ...objectSchema.properties, cards: collectionSchema } },
      defaultProps: { title: "Welcome", enabled: true, cards: [] }
    }]
  };
  const base = { site: { title: "Example" }, registration: { fields: [] } };
  const valid = validateSiteDocument({
    ...base,
    sections: [{ id: "sec_hero", type: "hero", props: { title: "Hello", enabled: true, cards: [{ id: "card_one", title: "One" }, { id: "card_two", title: "Two" }] } }]
  }, collectionManifest);
  assert.deepEqual(valid, []);
  const duplicate = validateSiteDocument({
    ...base,
    sections: [{ id: "sec_hero", type: "hero", props: { title: "Hello", enabled: true, cards: [{ id: "card_one", title: "One" }, { id: "card_one", title: "Duplicate" }] } }]
  }, collectionManifest);
  assert.ok(duplicate.some((issue) => issue.code === "duplicate_collection_item_id"));
  const unsafe = validateSiteDocument({
    ...base,
    sections: [{ id: "sec_hero", type: "hero", props: { title: "Hello", enabled: true, cards: [{ id: "Card One", title: "One" }] } }]
  }, collectionManifest);
  assert.ok(unsafe.some((issue) => issue.code === "invalid_collection_item_id"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { validateSimpleEditorCollectionDescriptor } from "../../src/site-studio/schema/simple-editor-manifest.js";

const propsSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      minItems: 0,
      maxItems: 5,
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          url: { type: "string" },
          enabled: { type: "boolean" }
        },
        required: ["id"],
        additionalProperties: false
      }
    }
  },
  required: ["items"],
  additionalProperties: false
};

const field = {
  id: "links",
  path: "props.items",
  control: "collection",
  collection: {
    idKey: "id",
    minItems: 0,
    maxItems: 5,
    itemDefaults: { title: "New link", url: "https://example.com", enabled: true },
    itemFields: [
      { id: "title", path: "title", control: "text", label: "Link title" },
      { id: "url", path: "url", control: "text", label: "Website address" },
      { id: "enabled", path: "enabled", control: "toggle", label: "Show this link" }
    ]
  }
};

test("typed collection manifest maps each beginner control to a real item schema field", () => {
  assert.deepEqual(validateSimpleEditorCollectionDescriptor(field, propsSchema), []);
});

test("collection descriptor rejects non-array renderer paths and unknown item fields", () => {
  assert.ok(validateSimpleEditorCollectionDescriptor({ ...field, path: "props.title" }, propsSchema).some((issue) => issue.code === "collection_schema_path_invalid"));
  assert.ok(validateSimpleEditorCollectionDescriptor({
    ...field,
    collection: { ...field.collection, itemFields: [{ id: "missing", path: "notInSchema", control: "text" }] }
  }, propsSchema).some((issue) => issue.code === "collection_item_path_not_in_schema"));
});

test("collection descriptor cannot edit stable IDs or mismatch field types", () => {
  const stableId = validateSimpleEditorCollectionDescriptor({
    ...field,
    collection: { ...field.collection, itemFields: [{ id: "id", path: "id", control: "text" }] }
  }, propsSchema);
  assert.ok(stableId.some((issue) => issue.code === "collection_item_path_unsafe"));

  const wrongType = validateSimpleEditorCollectionDescriptor({
    ...field,
    collection: { ...field.collection, itemFields: [{ id: "enabled", path: "enabled", control: "text" }] }
  }, propsSchema);
  assert.ok(wrongType.some((issue) => issue.code === "collection_text_type_mismatch"));
});

test("collection descriptor enforces package schema limits and required stable IDs", () => {
  const tooMany = validateSimpleEditorCollectionDescriptor({
    ...field,
    collection: { ...field.collection, maxItems: 6 }
  }, propsSchema);
  assert.ok(tooMany.some((issue) => issue.code === "collection_max_above_schema"));

  const missingId = {
    ...propsSchema,
    properties: {
      items: {
        ...propsSchema.properties.items,
        items: { ...propsSchema.properties.items.items, required: [] }
      }
    }
  };
  assert.ok(validateSimpleEditorCollectionDescriptor(field, missingId).some((issue) => issue.code === "collection_id_key_required"));
});

test("unknown collection properties and unsupported item controls fail closed", () => {
  const unknown = validateSimpleEditorCollectionDescriptor({
    ...field,
    collection: { ...field.collection, arbitraryRenderer: true }
  }, propsSchema);
  assert.ok(unknown.some((issue) => issue.code === "unknown_collection_property"));

  const unsupported = validateSimpleEditorCollectionDescriptor({
    ...field,
    collection: { ...field.collection, itemFields: [{ id: "title", path: "title", control: "rich-html" }] }
  }, propsSchema);
  assert.ok(unsupported.some((issue) => issue.code === "collection_item_control_unsupported"));
});

import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import { SIMPLE_EDITOR_COLLECTION_FIXTURE, SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT } from "../fixtures/simple-editor-collection-manifest.js";

test("package validation accepts the complete versioned Simple Editing fixture", () => {
  assert.deepEqual(validatePackageManifest(SIMPLE_EDITOR_COLLECTION_FIXTURE), []);
  assert.deepEqual(validateSiteDocument(SIMPLE_EDITOR_COLLECTION_FIXTURE_DOCUMENT, SIMPLE_EDITOR_COLLECTION_FIXTURE), []);
});

test("package validation rejects unknown Simple Editing contract versions and renderer mismatches", () => {
  const wrongVersion = {
    ...SIMPLE_EDITOR_COLLECTION_FIXTURE,
    simpleEditing: { ...SIMPLE_EDITOR_COLLECTION_FIXTURE.simpleEditing, contractVersion: 2 }
  };
  assert.ok(validatePackageManifest(wrongVersion).some((issue) => issue.code === "unsupported_simple_editing_contract_version"));

  const wrongPath = {
    ...SIMPLE_EDITOR_COLLECTION_FIXTURE,
    simpleEditing: {
      ...SIMPLE_EDITOR_COLLECTION_FIXTURE.simpleEditing,
      rendererBindings: [{ sectionType: "links", fieldId: "links", path: "props.items.title" }]
    }
  };
  assert.ok(validatePackageManifest(wrongPath).some((issue) => issue.code === "simple_editing_renderer_path_mismatch"));
});

test("collection image asset fields are typed and accepted only for string asset references", () => {
  const imageSchema = {
    ...propsSchema,
    properties: {
      items: {
        ...propsSchema.properties.items,
        items: {
          ...propsSchema.properties.items.items,
          properties: { ...propsSchema.properties.items.items.properties, assetId: { type: "string" } },
          required: ["id"]
        }
      }
    }
  };
  const withImage = {
    ...field,
    collection: {
      ...field.collection,
      itemFields: [...field.collection.itemFields, { id: "asset", path: "assetId", label: "Item image", control: "image-asset" }]
    }
  };
  assert.deepEqual(validateSimpleEditorCollectionDescriptor(withImage, imageSchema), []);
});

test("shared section ordering capability must be explicitly boolean", () => {
  const invalid = {
    ...SIMPLE_EDITOR_COLLECTION_FIXTURE,
    simpleEditing: {
      ...SIMPLE_EDITOR_COLLECTION_FIXTURE.simpleEditing,
      capabilities: { sectionOrdering: "yes" }
    }
  };
  assert.ok(validatePackageManifest(invalid).some((issue) => issue.code === "simple_editing_section_ordering_invalid"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { createUniversalSimpleEditingManifest } from "../../src/site-studio/editor/simple-editor-manifest-adapter.js";
import { validateSimpleEditorCollectionDefinition } from "../../src/site-studio/editor/simple-editor-collections.js";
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
import { VIBE_CARD_MANIFEST } from "../../src/site-studio/packages/vibe-card/manifest.js";
import { VIBE_CARD_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/vibe-card/default-document.js";
import { IMPORTED_WEBSITE_MANIFEST } from "../../src/site-studio/packages/imported-website/manifest.js";
import { IMPORTED_WEBSITE_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/imported-website/default-document.js";

const packages = [
  [SERENE_STUDIO_MANIFEST, SERENE_STUDIO_DEFAULT_DOCUMENT],
  [SOLSTICE_ROASTERY_MANIFEST, SOLSTICE_ROASTERY_DEFAULT_DOCUMENT],
  [BHAVISHYA_RESIDENCES_MANIFEST, BHAVISHYA_RESIDENCES_DEFAULT_DOCUMENT],
  [MAISON_VELOUR_MANIFEST, MAISON_VELOUR_DEFAULT_DOCUMENT],
  [LUMEN_FOLIO_MANIFEST, LUMEN_FOLIO_DEFAULT_DOCUMENT],
  [VIBE_CARD_MANIFEST, VIBE_CARD_DEFAULT_DOCUMENT],
  [IMPORTED_WEBSITE_MANIFEST, IMPORTED_WEBSITE_DEFAULT_DOCUMENT]
];

test("universal editor adapter produces a shared contract for every registered package", () => {
  for (const [manifest, document] of packages) {
    const adapted = createUniversalSimpleEditingManifest(manifest, document);
    assert.equal(adapted.simpleEditing.contractVersion, 1, manifest.packageId);
    assert.equal(adapted.sections.length, manifest.sections.length, manifest.packageId);
    assert.ok(adapted.simpleEditing.capabilities.sectionOrdering, manifest.packageId);
  }
});

test("all schema-backed object arrays become typed collections, including fields omitted from old editor descriptors", () => {
  for (const [manifest, document] of packages) {
    const adapted = createUniversalSimpleEditingManifest(manifest, document);
    for (const section of adapted.sections) {
      const properties = section.propsSchema?.properties || {};
      for (const [key, schema] of Object.entries(properties)) {
        if (schema?.type !== "array" || schema.items?.type !== "object" || !schema.items.properties?.id) continue;
        const field = section.editor.find((candidate) => candidate.path === "props." + key);
        assert.ok(field, manifest.packageId + ":" + section.type + ":" + key + " should have an editor descriptor");
        assert.equal(field.control, "collection", manifest.packageId + ":" + section.type + ":" + key);
        assert.ok(field.collection.itemFields.length > 0, manifest.packageId + ":" + field.id);
        assert.equal(validateSimpleEditorCollectionDefinition(field.collection), null, manifest.packageId + ":" + field.id + " must use supported shared controls");
        assert.ok(field.collection.itemFields.every((item) => !["id", "__proto__", "prototype", "constructor"].includes(item.id)));
        assert.ok(field.collection.itemDefaults && typeof field.collection.itemDefaults === "object");
        for (const itemField of field.collection.itemFields) {
          const defaultPath = (itemField.path || itemField.id).split(".");
          const hasDefault = defaultPath.reduce((current, part) => current && Object.prototype.hasOwnProperty.call(current, part) ? current[part] : undefined, field.collection.itemDefaults);
          assert.notEqual(hasDefault, undefined, manifest.packageId + ":" + itemField.id + " must have a safe new-item default");
        }
      }
    }
  }
});


test("all templates use generic shared controls instead of template-specific theme-token controls", () => {
  for (const [manifest, document] of packages) {
    const adapted = createUniversalSimpleEditingManifest(manifest, document);
    for (const section of adapted.sections) {
      for (const field of section.editor || []) assert.notEqual(field.control, "theme-token", manifest.packageId + ":" + field.id);
    }
  }
});

test("adapter never mutates frozen source manifests or starter documents", () => {
  const originalSections = SERENE_STUDIO_MANIFEST.sections;
  const adapted = createUniversalSimpleEditingManifest(SERENE_STUDIO_MANIFEST, SERENE_STUDIO_DEFAULT_DOCUMENT);
  assert.notEqual(adapted, SERENE_STUDIO_MANIFEST);
  assert.equal(SERENE_STUDIO_MANIFEST.sections, originalSections);
  assert.equal(SERENE_STUDIO_MANIFEST.simpleEditing.contractVersion, 1);
  assert.ok(adapted.sections.some((section) => section.editor.some((field) => field.control === "collection")));
});


test("snake-case image asset fields receive the shared image upload control", () => {
  const manifest = {
    packageId: "test_snake_case_assets",
    sections: [{
      type: "profile",
      propsSchema: {
        type: "object",
        properties: {
          asset_id: { type: "string", maxLength: 68 },
          avatar_asset_id: { type: "string", maxLength: 68 }
        }
      },
      editor: []
    }]
  };
  const adapted = createUniversalSimpleEditingManifest(manifest, { sections: [{ type: "profile", props: {} }] });
  const fields = adapted.sections[0].editor;
  assert.equal(fields.find((field) => field.id === "asset_id")?.control, "image-asset");
  assert.equal(fields.find((field) => field.id === "avatar_asset_id")?.control, "image-asset");
});

import test from "node:test";
import assert from "node:assert/strict";
import { validatePackageManifest } from "../../src/site-studio/schema/validate-site-document.js";
import SERENE from "../../src/site-studio/packages/serene-studio/schema.json" with { type: "json" };
import SOLSTICE from "../../src/site-studio/packages/solstice-roastery/schema.json" with { type: "json" };
import RESIDENCES from "../../src/site-studio/packages/bhavishya-residences/schema.json" with { type: "json" };
import MAISON from "../../src/site-studio/packages/maison-velour/schema.json" with { type: "json" };
import LUMEN from "../../src/site-studio/packages/lumen-folio/schema.json" with { type: "json" };
import VIBE from "../../src/site-studio/packages/vibe-card/schema.json" with { type: "json" };

const packages = [SERENE, SOLSTICE, RESIDENCES, MAISON, LUMEN, VIBE];
const supportedItemControls = new Set(["text", "textarea", "number", "toggle", "select", "image-asset"]);

test("all six existing design templates satisfy the strict Easy Editing package contract", () => {
  for (const manifest of packages) {
    assert.deepEqual(validatePackageManifest(manifest), [], manifest.packageId);
  }
});

test("every schema-backed top-level content field has an Easy Editing control", () => {
  for (const manifest of packages) {
    for (const section of manifest.sections) {
      const declared = new Set((section.editor || []).map((field) => field.path));
      for (const key of Object.keys(section.propsSchema?.properties || {})) {
        assert.ok(declared.has("props." + key), manifest.packageId + "/" + section.type + " is missing props." + key);
      }
    }
  }
});

test("every object collection has stable typed item controls for all editable properties", () => {
  for (const manifest of packages) {
    for (const section of manifest.sections) {
      for (const [key, property] of Object.entries(section.propsSchema?.properties || {})) {
        if (property.type !== "array" || property.items?.type !== "object" || !property.items.properties?.id) continue;
        const field = (section.editor || []).find((candidate) => candidate.path === "props." + key);
        assert.ok(field, manifest.packageId + "/" + section.type + "/" + key + " has no editor field");
        assert.equal(field.control, "collection", manifest.packageId + "/" + section.type + "/" + key + " must use a structured collection");
        assert.equal(field.collection?.idKey, "id");
        const declared = new Map((field.collection?.itemFields || []).map((item) => [item.path || item.id, item]));
        for (const itemKey of Object.keys(property.items.properties).filter((name) => name !== "id")) {
          const itemField = declared.get(itemKey);
          assert.ok(itemField, manifest.packageId + "/" + section.type + "/" + key + " is missing item field " + itemKey);
          assert.ok(supportedItemControls.has(itemField.control), manifest.packageId + "/" + section.type + "/" + key + "/" + itemKey + " uses unsupported control " + itemField.control);
        }
      }
    }
  }
});

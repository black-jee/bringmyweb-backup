import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const packages = [
  "serene-studio",
  "solstice-roastery",
  "bhavishya-residences",
  "maison-velour",
  "lumen-folio",
  "vibe-card"
];

for (const packageId of packages) {
  test(packageId + " exposes every schema property and every collection item in Easy Editing", async () => {
    const url = new URL("../../src/site-studio/packages/" + packageId + "/schema.json", import.meta.url);
    const manifest = JSON.parse(await readFile(url, "utf8"));
    for (const section of manifest.sections) {
      const properties = section.propsSchema?.properties || {};
      const editorFields = section.editor || [];
      for (const property of Object.keys(properties)) {
        assert.ok(
          editorFields.some((field) => field.path === "props." + property),
          packageId + "/" + section.type + ": missing Easy Editing control for " + property
        );
      }
      for (const field of editorFields.filter((item) => item.control === "collection")) {
        const property = field.path.slice("props.".length);
        const itemSchema = properties[property]?.items;
        assert.equal(itemSchema?.type, "object", packageId + "/" + section.type + ": collection must map to object items");
        assert.ok(Array.isArray(field.collection?.itemFields) && field.collection.itemFields.length > 0,
          packageId + "/" + section.type + ": collection needs item-level controls");
        for (const itemProperty of Object.keys(itemSchema.properties || {})) {
          if (itemProperty === (field.collection.idKey || "id")) continue;
          assert.ok(
            field.collection.itemFields.some((itemField) => itemField.path === itemProperty),
            packageId + "/" + section.type + "/" + property + ": missing item control for " + itemProperty
          );
        }
      }
    }
  });
}

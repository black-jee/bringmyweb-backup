import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

const packages = [
  ["Serene Studio", "serene-studio", SERENE_STUDIO_MANIFEST, SERENE_STUDIO_DEFAULT_DOCUMENT],
  ["Solstice Roastery & Bakehouse", "solstice-roastery", SOLSTICE_ROASTERY_MANIFEST, SOLSTICE_ROASTERY_DEFAULT_DOCUMENT],
  ["Bhavishya Residences", "bhavishya-residences", BHAVISHYA_RESIDENCES_MANIFEST, BHAVISHYA_RESIDENCES_DEFAULT_DOCUMENT],
  ["Maison Velour", "maison-velour", MAISON_VELOUR_MANIFEST, MAISON_VELOUR_DEFAULT_DOCUMENT],
  ["Lumen Folio", "lumen-folio", LUMEN_FOLIO_MANIFEST, LUMEN_FOLIO_DEFAULT_DOCUMENT],
  ["Vibe Card", "vibe-card", VIBE_CARD_MANIFEST, VIBE_CARD_DEFAULT_DOCUMENT]
];

test("all six design templates have strict JSON schema and starter-data files matching their compatibility exports", () => {
  for (const [name, directory, manifest, starter] of packages) {
    const base = "src/site-studio/packages/" + directory + "/";
    const schema = JSON.parse(readFileSync(base + "schema.json", "utf8"));
    const defaultData = JSON.parse(readFileSync(base + "default-data.json", "utf8"));
    assert.deepEqual(schema, JSON.parse(JSON.stringify(manifest)), name + " schema JSON must preserve the released manifest");
    assert.deepEqual(defaultData, JSON.parse(JSON.stringify(starter)), name + " default data JSON must preserve the starter document");
    assert.equal(schema.packageId, manifest.packageId, name + " package ID must remain unchanged");
    assert.equal(schema.packageVersion, manifest.packageVersion, name + " package version must remain unchanged");
  }
});

test("all six native Template.jsx entrypoints and optional styles.css files are self-contained package entrypoints", () => {
  const publicApp = readFileSync("src/site-studio/SiteStudioPublicApp.jsx", "utf8");
  for (const [name, directory, manifest] of packages) {
    const base = "src/site-studio/packages/" + directory + "/";
    const template = readFileSync(base + "Template.jsx", "utf8");
    const styles = readFileSync(base + "styles.css", "utf8");
    assert.match(template, /export default/, name + " must export a default Template component");
    assert.doesNotMatch(template, /(?:from\s+)?["']\.\.\/packages\//, name + " must not reach into a sibling package folder");
    assert.doesNotMatch(template, /from ["']\.\/advanced-element-layout-css\.js["']|from ["']\.\/enquiry-validation\.js["']/, name + " must resolve shared renderer helpers through the package boundary");
    assert.ok(styles.trim().startsWith("@import"), name + " styles.css must expose the package's existing styles");
    assert.ok(publicApp.includes(manifest.packageId + ': () => import("./packages/' + directory + '/Template.jsx")'), name + " public renderer must load the native package Template");
  }
});

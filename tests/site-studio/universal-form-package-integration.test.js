import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const packages = [
  {
    id: "DIMW Universal Business",
    manifest: readJson("../../src/site-studio/packages/dimw-universal-business/schema.json"),
    document: readJson("../../src/site-studio/packages/dimw-universal-business/default-data.json"),
    rendererPath: "../../src/site-studio/packages/dimw-universal-business/Template.jsx"
  },
  {
    id: "LeadFlow Digital Agency",
    manifest: readJson("../../src/site-studio/packages/leadflow-digital-agency/schema.json"),
    document: readJson("../../src/site-studio/packages/leadflow-digital-agency/default-data.json"),
    rendererPath: "../../src/site-studio/packages/leadflow-digital-agency/Template.jsx"
  }
];

for (const item of packages) {
  test(item.id + " registers universal_form as an optional repeatable section", () => {
    const definition = item.manifest.sections.find((section) => section.type === "universal_form");
    assert.ok(definition);
    assert.equal(definition.required, false);
    assert.equal(definition.singleton, false);
    assert.deepEqual(validatePackageManifest(item.manifest), []);
    assert.deepEqual(validateSiteDocument(item.document, item.manifest), []);
  });

  test(item.id + " validates multiple universal form instances without changing legacy enquiry sections", () => {
    const document = JSON.parse(JSON.stringify(item.document));
    const footerIndex = document.sections.findIndex((section) => section.type === "footer");
    const makeForm = (id, layoutId) => ({
      id,
      type: "universal_form",
      enabled: true,
      props: { formId: "contact.basic", formVersion: 1, layoutId, layoutVersion: 1, titleOverride: "", descriptionOverride: "", submitLabelOverride: "" }
    });
    document.sections.splice(footerIndex, 0, makeForm("sec_form_first", "form.card"), makeForm("sec_form_second", "form.minimal"));
    assert.deepEqual(validateSiteDocument(document, item.manifest), []);
    assert.ok(document.sections.some((section) => section.type === "enquiry_form"));
  });

  test(item.id + " registers the shared form renderer without replacing its legacy enquiry renderer", () => {
    const source = readFileSync(new URL(item.rendererPath, import.meta.url), "utf8");
    assert.match(source, /import UniversalFormSection from "\.\.\/\.\.\/forms\/UniversalFormSection\.jsx"/);
    assert.match(source, /universal_form:UniversalFormSection/);
    assert.match(source, /enquiry_form:Enquiry/);
  });
}

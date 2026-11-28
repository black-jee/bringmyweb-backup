import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getUniversalFormRuntimeCapabilities } from "../../src/site-studio/forms/form-template-capabilities.js";
import { UNIVERSAL_FORM_REGISTRY } from "../../src/site-studio/forms/form-catalogue.js";
import { evaluateUniversalFormCompatibility } from "../../src/site-studio/forms/form-compatibility.js";

const manifest = {
  packageId: "tpl_dimw_universal_business_v1",
  sections: [{ type: "universal_form", required: false, singleton: false }]
};

test("only explicitly registered package renderers and public loaders are compatible", async () => {
  const dimw = getUniversalFormRuntimeCapabilities("tpl_dimw_universal_business_v1");
  const leadflow = getUniversalFormRuntimeCapabilities("tpl_leadflow_digital_agency_v1");
  const unknown = getUniversalFormRuntimeCapabilities("tpl_unknown_v1");
  assert.equal(dimw.rendererRegistered, true);
  assert.equal(dimw.publicRendererRegistered, true);
  assert.equal(leadflow.rendererRegistered, true);
  assert.equal(leadflow.publicRendererRegistered, true);
  assert.equal(unknown.rendererRegistered, false);
  assert.equal(unknown.publicRendererRegistered, false);
  const publicApp = await readFile(new URL("../../src/site-studio/SiteStudioPublicApp.jsx", import.meta.url), "utf8");
  assert.ok(publicApp.includes("tpl_dimw_universal_business_v1: () => import"));
  assert.ok(publicApp.includes("tpl_leadflow_digital_agency_v1: () => import"));
});

test("compatibility evaluator blocks a template that has only a manifest declaration", () => {
  const form = UNIVERSAL_FORM_REGISTRY.get("contact.basic", 1);
  const result = evaluateUniversalFormCompatibility({
    form, layoutId: "form.card", layoutVersion: 1,
    manifest: { ...manifest, packageId: "tpl_unknown_v1" },
    runtime: getUniversalFormRuntimeCapabilities("tpl_unknown_v1")
  });
  assert.equal(result.compatible, false);
  assert.equal(result.status, "incompatible");
  assert.ok(result.issues.some((item) => item.code === "template_renderer_missing"));
  assert.ok(result.issues.some((item) => item.code === "public_renderer_missing"));
});

test("both registered packages meet field, layout, theme and submission requirements", () => {
  const form = UNIVERSAL_FORM_REGISTRY.get("contact.basic", 1);
  for (const packageId of ["tpl_dimw_universal_business_v1", "tpl_leadflow_digital_agency_v1"]) {
    const result = evaluateUniversalFormCompatibility({
      form, layoutId: "form.minimal", layoutVersion: 1,
      manifest: { ...manifest, packageId },
      runtime: getUniversalFormRuntimeCapabilities(packageId)
    });
    assert.equal(result.status, "compatible");
    assert.deepEqual(result.issues, []);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { validateUniversalFormDefinition } from "../../src/site-studio/forms/form-contract.js";
import { UNIVERSAL_FORM_REGISTRY, createUniversalFormRegistry } from "../../src/site-studio/forms/form-catalogue.js";
import { evaluateUniversalFormCompatibility } from "../../src/site-studio/forms/form-compatibility.js";

const base = UNIVERSAL_FORM_REGISTRY.get("contact.basic", 1);
const manifest = { sections: [{ type: "universal_form", singleton: false }] };
const runtime = {
  rendererRegistered: true,
  publicRendererRegistered: true,
  fieldTypes: ["text", "email", "tel", "textarea"],
  layouts: [{ layoutId: "form.card", layoutVersion: 1 }],
  themeAdapters: ["dimw-form-theme-v1"],
  submissionAdapters: ["legacy-enquiry-v1"]
};

test("built-in contact and inquiry catalogue entries satisfy contract v1", () => {
  assert.deepEqual(validateUniversalFormDefinition(base), []);
  assert.equal(UNIVERSAL_FORM_REGISTRY.get("inquiry.general", 1).submission.mode, "mapped-enquiry");
  assert.equal(UNIVERSAL_FORM_REGISTRY.list().length, 2);
});

test("form contract rejects unknown properties, duplicate field IDs and unsupported field types", () => {
  const invalid = structuredClone(base);
  invalid.extra = true;
  invalid.fields[1].id = invalid.fields[0].id;
  invalid.fields[2].type = "file";
  const codes = validateUniversalFormDefinition(invalid).map((item) => item.code);
  assert.ok(codes.includes("unknown_property"));
  assert.ok(codes.includes("duplicate_field_id"));
  assert.ok(codes.includes("unsupported_field_type"));
});

test("live form definitions require the exact supported enquiry payload mappings", () => {
  const invalid = structuredClone(base);
  invalid.fields = invalid.fields.filter((field) => field.mapping !== "message");
  assert.ok(validateUniversalFormDefinition(invalid).some((item) => item.code === "required_submission_mapping_missing"));
});

test("catalogue rejects duplicate immutable versions and returns frozen definitions", () => {
  assert.throws(() => createUniversalFormRegistry([base, base]), /Duplicate universal form version/);
  assert.equal(Object.isFrozen(base), true);
  assert.equal(Object.isFrozen(base.fields), true);
});

test("compatibility requires repeatable section, editor and public renderer, fields, layout and theme", () => {
  const result = evaluateUniversalFormCompatibility({ form: base, layoutId: "form.card", layoutVersion: 1, manifest, runtime });
  assert.equal(result.status, "compatible");
  assert.deepEqual(result.issues, []);
  const missing = evaluateUniversalFormCompatibility({
    form: base, layoutId: "form.card", layoutVersion: 1,
    manifest: { sections: [{ type: "universal_form", singleton: true }] },
    runtime: { ...runtime, publicRendererRegistered: false }
  });
  assert.equal(missing.status, "incompatible");
  assert.ok(missing.issues.some((item) => item.code === "template_form_section_not_repeatable"));
  assert.ok(missing.issues.some((item) => item.code === "public_renderer_missing"));
});

test("forms without a registered live adapter remain preview-only", () => {
  const result = evaluateUniversalFormCompatibility({
    form: base, layoutId: "form.card", layoutVersion: 1, manifest,
    runtime: { ...runtime, submissionAdapters: [] }
  });
  assert.equal(result.status, "previewOnly");
  assert.equal(result.compatible, false);
  assert.equal(result.previewOnly, true);
});

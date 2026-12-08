import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validatePackageManifest, validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import MANIFEST from "../../src/site-studio/packages/dimw-universal-business/schema.json" with { type: "json" };
import DEFAULT_DOCUMENT from "../../src/site-studio/packages/dimw-universal-business/default-data.json" with { type: "json" };
import { createUniversalSimpleEditingManifest } from "../../src/site-studio/editor/simple-editor-manifest-adapter.js";
import { buildDimwEnquiryPayload, getDimwEnquiryContactVisibility } from "../../src/site-studio/packages/dimw-universal-business/enquiry-submission.js";

test("DIMW Universal Business schema and starter document pass the shared validators", () => {
  assert.deepEqual(validatePackageManifest(MANIFEST), []);
  assert.deepEqual(validateSiteDocument(DEFAULT_DOCUMENT, MANIFEST), []);
});

test("Universal Business exposes the complete editable section set and typed fields", () => {
  const expected = ["header","hero","about","services","products","pricing","gallery","portfolio","testimonials","faq","contact_info","enquiry_form","universal_form","footer","carousel"];
  assert.deepEqual(MANIFEST.sections.map(section => section.type), expected);
  for (const section of MANIFEST.sections) {
    if (section.stackModeOnly) continue;
    const fields = new Set(section.editor.map(field => field.path));
    for (const [key, propertySchema] of Object.entries(section.propsSchema.properties)) {
      // Backend-enforced DIMW enquiry requirements remain in the document schema for legacy saved sites, but are intentionally not editor controls.
      if (section.type === "enquiry_form" && ["nameRequired", "messageRequired"].includes(key)) continue;
      if (propertySchema.type === "object") {
        assert.ok([...fields].some(path => path.startsWith("props." + key + ".")), section.type + " is missing nested controls for " + key);
      } else {
        assert.ok(fields.has("props." + key), section.type + " is missing a control for " + key);
      }
    }
    for (const field of section.editor.filter(item => item.control === "collection")) {
      const property = section.propsSchema.properties[field.path.slice(6)];
      const declared = new Set(field.collection.itemFields.map(item => item.path));
      for (const key of Object.keys(property.items.properties)) {
        if (key !== "id") assert.ok(declared.has(key), section.type + " collection misses " + key);
      }
    }
  }
});

test("Five enquiry designs use the existing real submission callback, never fake success", async () => {
  const form = MANIFEST.sections.find(section => section.type === "enquiry_form");
  assert.deepEqual(form.propsSchema.properties.formStyle.enum, ["minimal","modern","elegant","creative","corporate"]);
  const source = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  assert.match(source, /await onSubmitEnquiry\(payload\)/);
  assert.doesNotMatch(source, /setTimeout|dangerouslySetInnerHTML|innerHTML\s*=/);
  assert.match(source, /data-bmw-id=/);
  assert.match(source, /"data-av-path"\s*:/);
  for (const path of ["props.formStyle","props.showEmail","props.showPhone","props.nameRequired","props.messageRequired","props.successMessage"]) {
    assert.ok(source.includes(path), "missing renderer binding for " + path);
  }
});

test("Former designs are archived without deleting their registry package entries", async () => {
  const registry = await readFile(new URL("../../src/site-studio/packages/registry.js", import.meta.url), "utf8");
  for (const name of ["Serene Studio","Solstice Roastery & Bakehouse","Bhavishya Residences","Maison Velour","Lumen Folio","Vibe Card","Import Your HTML"]) {
    const start = registry.indexOf('name: "' + name + '"');
    assert.notEqual(start, -1, name + " registry entry must remain");
    const status = registry.slice(start, registry.indexOf("status:", start) + 32);
    assert.ok(status.includes('"retired"'), name + " must be retired from new selection");
  }
  const universalStart = registry.indexOf('name: "DIMW Universal Business"');
  assert.notEqual(universalStart, -1);
  const universalStatus = registry.slice(universalStart, registry.indexOf("status:", universalStart) + 32);
  assert.ok(universalStatus.includes('"retired"'), "DIMW must remain registered but unavailable for new selection");
  const leadStart = registry.indexOf('name: "LeadFlow — Digital Agency Edition"');
  assert.notEqual(leadStart, -1);
  assert.ok(registry.slice(leadStart, registry.indexOf("status:", leadStart) + 32).includes('"retired"'));
  assert.equal((registry.match(/status: "active"/g) || []).length, 2);
  assert.ok(registry.includes("UNIVERSAL_BUSINESS_SCHEMA"));
});

test("DIMW Universal Business package release identity is declared without requiring a database migration", () => {
  assert.equal(MANIFEST.packageId, "tpl_dimw_universal_business_v1");
  assert.equal(MANIFEST.packageVersion, "1.0.0");
  assert.equal(DEFAULT_DOCUMENT.metadata.templateFamily, "universal-business");
  assert.equal(DEFAULT_DOCUMENT.metadata.starterVersion, 1);
});

test("Stack-only carousel section is excluded from existing Easy Editing controls", () => {
  const adapted = createUniversalSimpleEditingManifest(MANIFEST, DEFAULT_DOCUMENT);
  assert.ok(MANIFEST.sections.some(section => section.type === "carousel" && section.stackModeOnly === true));
  assert.ok(!adapted.sections.some(section => section.type === "carousel"));
  assert.ok(!adapted.simpleEditing.sections.some(section => section.sectionType === "carousel"));
});

test("native DIMW enquiry payload maps to the exact existing RPC contract", () => {
  assert.deepEqual(buildDimwEnquiryPayload({
    name: "  Ada Lovelace  ",
    email: " ada@example.com ",
    phone: " +91 98765 43210 ",
    message: "  Please contact me.  "
  }), {
    sender_name: "Ada Lovelace",
    sender_email: "ada@example.com",
    sender_phone: "+91 98765 43210",
    message: "Please contact me."
  });
});

test("native DIMW enquiry requires name, message and at least one contact method", () => {
  assert.throws(() => buildDimwEnquiryPayload({ name: "", email: "a@example.com", message: "Hello" }), /name/i);
  assert.throws(() => buildDimwEnquiryPayload({ name: "Ada", email: "a@example.com", message: "" }), /message/i);
  assert.throws(() => buildDimwEnquiryPayload({ name: "Ada", email: "", phone: "", message: "Hello" }), /email address or phone number/i);
  assert.deepEqual(buildDimwEnquiryPayload({ name: "Ada", phone: "1234567", message: "Hello" }), {
    sender_name: "Ada", sender_email: "", sender_phone: "1234567", message: "Hello"
  });
});

test("legacy DIMW form settings cannot hide every contact method", () => {
  assert.deepEqual(getDimwEnquiryContactVisibility({ showEmail: false, showPhone: false }), {
    showEmail: true, showPhone: false
  });
  assert.deepEqual(getDimwEnquiryContactVisibility({ showEmail: false, showPhone: true }), {
    showEmail: false, showPhone: true
  });
  assert.deepEqual(getDimwEnquiryContactVisibility({ showEmail: true, showPhone: false }), {
    showEmail: true, showPhone: false
  });
});

test("DIMW native name and message are always required and editor cannot disable them", async () => {
  const source = await readFile(new URL("../../src/site-studio/packages/dimw-universal-business/Template.jsx", import.meta.url), "utf8");
  const form = MANIFEST.sections.find(section => section.type === "enquiry_form");
  assert.match(source, /name="name"[^>]*required/);
  assert.match(source, /name="message"[^>]*required/);
  assert.doesNotMatch(form.editor.map(field => field.id).join(" "), /name_required|message_required/);
});

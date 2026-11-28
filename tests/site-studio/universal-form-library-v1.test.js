import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  UNIVERSAL_FORM_LIBRARY,
  getUniversalFormLibraryDefinition,
  validateUniversalFormLibraryDefinition
} from "../../src/site-studio/forms/form-catalogue.js";
import { buildUniversalFormSubmission } from "../../src/site-studio/forms/form-submission.js";
import { createUniversalFormLibrarySection } from "../../src/site-studio/forms/form-insertion.js";
import { evaluateUniversalFormCompatibility } from "../../src/site-studio/forms/form-compatibility.js";
import { getUniversalFormRuntimeCapabilities } from "../../src/site-studio/forms/form-template-capabilities.js";
import { validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const manifest = readJson("../../src/site-studio/packages/dimw-universal-business/schema.json");
const defaultDocument = readJson("../../src/site-studio/packages/dimw-universal-business/default-data.json");

test("six versioned forms are valid, distinct, and use the approved field pool", () => {
  assert.equal(UNIVERSAL_FORM_LIBRARY.length, 6);
  assert.deepEqual(UNIVERSAL_FORM_LIBRARY.map(form => form.formId), [
    "contact-form", "customer-feedback", "quote-request",
    "appointment-request", "product-inquiry", "service-request"
  ]);
  for (const form of UNIVERSAL_FORM_LIBRARY) {
    assert.equal(validateUniversalFormLibraryDefinition(form), true);
    const pool = new Map(form.approvedFieldPool.map(field => [field.fieldId, field.type]));
    assert.ok(form.fields.every(field => pool.get(field.fieldId) === field.type));
    assert.ok(form.editingPolicy.lockedFieldIds.every(id => form.fields.some(field => field.fieldId === id)));
  }
});

test("the six-form registry is immutable and version-addressable", () => {
  const contact = getUniversalFormLibraryDefinition("contact-form", "1.0.0");
  assert.ok(contact);
  assert.equal(Object.isFrozen(contact), true);
  assert.equal(Object.isFrozen(contact.fields), true);
  assert.equal(getUniversalFormLibraryDefinition("contact-form", "2.0.0"), null);
});

test("compatibility permits preview and insertion while explicitly marking live submission pending", () => {
  const form = getUniversalFormLibraryDefinition("appointment-request");
  const runtime = getUniversalFormRuntimeCapabilities("tpl_dimw_universal_business_v1");
  const result = evaluateUniversalFormCompatibility({ form, manifest, runtime });
  assert.equal(result.compatible, true);
  assert.equal(result.previewOnly, true);
  assert.equal(result.status, "previewOnly");
  assert.ok(result.issues.some(issue => issue.code === "structured_submission_pending"));
});

test("library insertion stores a complete validated snapshot and passes package document validation", () => {
  const form = getUniversalFormLibraryDefinition("customer-feedback");
  const section = createUniversalFormLibrarySection({ manifest, form });
  assert.equal(section.type, "universal_form");
  assert.equal(section.props.formId, form.formId);
  assert.equal(section.props.formVersion, 1);
  assert.deepEqual(JSON.parse(section.props.formConfig), form);
  const document = structuredClone(defaultDocument);
  const footerIndex = document.sections.findIndex(sectionItem => sectionItem.type === "footer");
  document.sections.splice(footerIndex, 0, section);
  assert.deepEqual(validateSiteDocument(document, manifest), []);
});

test("structured submissions retain each independent answer and immutable form snapshot metadata", () => {
  const form = getUniversalFormLibraryDefinition("appointment-request");
  const envelope = buildUniversalFormSubmission(form, {
    full_name: "Aarav",
    email: "aarav@example.com",
    phone: "+91 98765 43210",
    service_required: "initial_consultation",
    preferred_date: "2027-01-12",
    preferred_time: "morning_9_12",
    additional_message: "Please call before the visit."
  });
  assert.equal(envelope.adapterId, "dimw.unified.submission");
  assert.equal(envelope.formId, "appointment-request");
  assert.equal(envelope.formVersion, "1.0.0");
  assert.equal(envelope.summary.senderName, "Aarav");
  assert.equal(envelope.summary.senderEmail, "aarav@example.com");
  assert.equal(envelope.answers.find(answer => answer.fieldId === "service_required").value, "initial_consultation");
  assert.equal(envelope.answers.find(answer => answer.fieldId === "service_required").displayValue, "Initial Consultation");
  assert.equal("ownerUserId" in envelope, false);
  assert.equal("projectId" in envelope, false);
});

test("structured submission validation rejects unknown fields, invalid options, bad dates, and missing contact methods", () => {
  const quote = getUniversalFormLibraryDefinition("quote-request");
  assert.throws(() => buildUniversalFormSubmission(quote, {
    full_name: "Aarav", email: "aarav@example.com", phone: "+91 98765 43210",
    service_required: "not-approved", estimated_budget: "tier_1", project_description: "A sufficiently detailed project request."
  }), /choose a valid option/i);
  assert.throws(() => buildUniversalFormSubmission(quote, {
    full_name: "Aarav", email: "aarav@example.com", phone: "+91 98765 43210",
    service_required: "custom_project", estimated_budget: "tier_1", project_description: "A sufficiently detailed project request.", hidden: "no"
  }), /unknown field/i);
  const appointment = getUniversalFormLibraryDefinition("appointment-request");
  assert.throws(() => buildUniversalFormSubmission(appointment, {
    full_name: "Aarav", email: "aarav@example.com", phone: "+91 98765 43210",
    service_required: "initial_consultation", preferred_date: "2026-02-30",
    preferred_time: "morning_9_12", additional_message: ""
  }), /valid date/i);
  const contact = structuredClone(getUniversalFormLibraryDefinition("contact-form"));
  contact.fields.find(field => field.fieldId === "email").required = false;
  contact.fields.find(field => field.fieldId === "phone").required = false;
  assert.throws(() => buildUniversalFormSubmission(contact, {
    full_name: "Aarav", email: "", phone: "", subject: "Hello", message: "Please contact me."
  }), /at least Email Address or Phone Number/i);
});

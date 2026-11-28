import test from "node:test";
import assert from "node:assert/strict";
import { getUniversalFormLibraryDefinition } from "../../src/site-studio/forms/universal-form-library.js";
import {
  buildFormPrivacyNotice,
  resolveFormPrivacyConfig,
  validateFormPrivacyChoices,
  validateSitePrivacyConfig
} from "../../src/site-studio/forms/privacy-contract.js";

const form = getUniversalFormLibraryDefinition("contact-form");
const config = () => ({
  contract: "dimw.site-privacy",
  contractVersion: "1.0.0",
  noticeVersion: "1.0.0",
  dataFiduciary: {
    name: "Example Business LLP",
    contactEmail: "privacy@example.com",
    grievanceEmail: "grievance@example.com"
  },
  privacyPolicyUrl: "https://example.com/privacy",
  rightsInstructions: "Email the privacy contact to request access, correction or erasure.",
  recipientCategories: ["The website owner and authorised staff", "Disclosed hosting and database providers"],
  purposes: [{
    purposeId: "respond_to_enquiry",
    title: "Respond to your enquiry",
    description: "Use your contact details and message to respond to the request you sent.",
    kind: "service",
    processingGround: "consent",
    retention: { anchor: "closed_at", days: 120 }
  }],
  fieldPurposeMap: {
    full_name: "respond_to_enquiry",
    email: "respond_to_enquiry",
    phone: "respond_to_enquiry",
    subject: "respond_to_enquiry",
    message: "respond_to_enquiry"
  },
  intendedAudience: "adults",
  highRiskProcessing: false,
  ownerReviewedProcessingGrounds: true,
  ownerApprovedAt: "2026-11-24T10:00:00.000Z"
});

test("validates an owner-reviewed privacy contract against the active form fields", () => {
  assert.deepEqual(validateSitePrivacyConfig(config(), form), []);
});

test("builds a notice snapshot with each active field, required state, purpose and retention rule", () => {
  const notice = buildFormPrivacyNotice(config(), form);
  assert.equal(notice.noticeVersion, "1.0.0");
  assert.equal(notice.responsibleEntity, "Example Business LLP");
  assert.equal(notice.fields.length, form.fields.length);
  assert.equal(notice.fields.find(field => field.fieldId === "phone").required, false);
  assert.equal(notice.fields.find(field => field.fieldId === "message").purposeId, "respond_to_enquiry");
  assert.deepEqual(notice.purposes[0].retention, { anchor: "closed_at", days: 120 });
});

test("blocks missing field purposes, stale inactive-field mappings and unsupported audience", () => {
  const invalid = config();
  delete invalid.fieldPurposeMap.subject;
  invalid.fieldPurposeMap.legacy_field = "respond_to_enquiry";
  invalid.intendedAudience = "children";
  const issues = validateSitePrivacyConfig(invalid, form);
  assert.ok(issues.some(issue => issue.code === "field_purpose_missing"));
  assert.ok(issues.some(issue => issue.code === "inactive_field_mapping"));
  assert.ok(issues.some(issue => issue.code === "audience_not_supported"));
});

test("does not impose a universal retention duration and requires an explicit purpose rule", () => {
  const invalid = config();
  delete invalid.purposes[0].retention;
  assert.ok(validateSitePrivacyConfig(invalid, form).some(issue => issue.code === "retention_required"));
  const notice = buildFormPrivacyNotice(config(), form);
  assert.equal(notice.purposes[0].retention.days, 120);
});

test("requires affirmative consent only for consent-based service purposes", () => {
  const privacy = config();
  assert.ok(validateFormPrivacyChoices(privacy, {}).some(issue => issue.code === "required_consent_missing"));
  assert.deepEqual(validateFormPrivacyChoices(privacy, { respond_to_enquiry: true }), []);
  privacy.purposes[0].processingGround = "other-reviewed";
  privacy.purposes[0].otherGroundReviewNote = "Owner and legal reviewer documented the applicable ground.";
  assert.deepEqual(validateSitePrivacyConfig(privacy, form), []);
  assert.deepEqual(validateFormPrivacyChoices(privacy, {}), []);
});

test("keeps optional marketing consent separate and off by default", () => {
  const privacy = config();
  privacy.purposes.push({
    purposeId: "optional_updates",
    title: "Send occasional updates",
    description: "Send optional product and service updates by email.",
    kind: "marketing",
    processingGround: "consent",
    retention: { anchor: "last_interaction_at", days: 60 }
  });
  assert.deepEqual(validateSitePrivacyConfig(privacy, form), []);
  assert.deepEqual(validateFormPrivacyChoices(privacy, { respond_to_enquiry: true }), []);
  assert.deepEqual(validateFormPrivacyChoices(privacy, { respond_to_enquiry: true, optional_updates: false }), []);
  assert.deepEqual(validateFormPrivacyChoices(privacy, { respond_to_enquiry: true, optional_updates: true }), []);
});

test("rejects marketing as the purpose for a required form field", () => {
  const privacy = config();
  privacy.purposes[0].kind = "marketing";
  assert.ok(validateSitePrivacyConfig(privacy, form).some(issue => issue.code === "marketing_cannot_gate_form"));
});

test("rejects unknown consent choices and consent for non-consent purposes", () => {
  const privacy = config();
  assert.ok(validateFormPrivacyChoices(privacy, { unknown: true }).some(issue => issue.code === "unexpected_consent_choice"));
  privacy.purposes[0].processingGround = "other-reviewed";
  privacy.purposes[0].otherGroundReviewNote = "Reviewed.";
  assert.ok(validateFormPrivacyChoices(privacy, { respond_to_enquiry: true }).some(issue => issue.code === "unexpected_consent_choice"));
});

test("refuses to build a public notice from incomplete or unapproved configuration", () => {
  const invalid = config();
  invalid.ownerApprovedAt = null;
  assert.throws(() => buildFormPrivacyNotice(invalid, form), /owner-approved privacy notice/i);
});

test("resolves the privacy snapshot for the exact form version", () => {
  const alternate = { ...config(), noticeVersion: "2.0.0" };
  const snapshots = {
    ["contact-form@1.0.0"]: config(),
    ["quote-request@1.0.0"]: alternate
  };
  assert.equal(resolveFormPrivacyConfig(snapshots, form), snapshots["contact-form@1.0.0"]);
  assert.equal(resolveFormPrivacyConfig(snapshots, { formId: "quote-request", formVersion: "1.0.0" }), alternate);
  assert.equal(resolveFormPrivacyConfig(snapshots, { formId: "contact-form", formVersion: "2.0.0" }), null);
});

test("still accepts a single legacy privacy config object", () => {
  const legacy = config();
  assert.equal(resolveFormPrivacyConfig(legacy, form), legacy);
  assert.equal(resolveFormPrivacyConfig({}, form), null);
});

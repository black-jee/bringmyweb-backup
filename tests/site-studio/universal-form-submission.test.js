import test from "node:test";
import assert from "node:assert/strict";
import { UNIVERSAL_FORM_REGISTRY } from "../../src/site-studio/forms/form-catalogue.js";
import { buildLegacyEnquiryPayload } from "../../src/site-studio/forms/form-submission.js";

const contact = UNIVERSAL_FORM_REGISTRY.get("contact.basic", 1);

test("contact form maps to the exact existing public enquiry RPC payload", () => {
  assert.deepEqual(buildLegacyEnquiryPayload(contact, {
    full_name: "  Bhuvi  ",
    email: "hello@example.com",
    phone: "+91 98765 43210",
    message: "  Please contact me.  "
  }), {
    sender_name: "Bhuvi",
    sender_email: "hello@example.com",
    sender_phone: "+91 98765 43210",
    message: "Please contact me."
  });
});

test("optional email and phone map to empty values accepted by the existing adapter", () => {
  assert.deepEqual(buildLegacyEnquiryPayload(contact, {
    full_name: "A Person",
    email: "",
    phone: "",
    message: "Hello there"
  }), {
    sender_name: "A Person",
    sender_email: "",
    sender_phone: "",
    message: "Hello there"
  });
});

test("live mapping rejects missing required values and malformed email", () => {
  assert.throws(() => buildLegacyEnquiryPayload(contact, {
    full_name: "",
    email: "",
    phone: "",
    message: "Hello there"
  }), /required field/i);
  assert.throws(() => buildLegacyEnquiryPayload(contact, {
    full_name: "A Person",
    email: "not-an-email",
    phone: "",
    message: "Hello there"
  }), /valid email/i);
});

test("live mapping refuses preview-only forms and unmapped fields", () => {
  const previewOnly = { ...contact, submission: { adapter: "none", mode: "preview-only" } };
  assert.throws(() => buildLegacyEnquiryPayload(previewOnly, {}), /not configured/i);
  const unmapped = { ...contact, fields: [...contact.fields, { id: "extra", label: "Extra", type: "text", mapping: undefined }] };
  assert.throws(() => buildLegacyEnquiryPayload(unmapped, {
    full_name: "A Person", email: "", phone: "", message: "Hello there"
  }), /every live field/i);
});

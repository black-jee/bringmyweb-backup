import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateEnquiryContact } from "../../src/site-studio/renderer/enquiry-validation.js";

const sereneRenderer = readFileSync("src/site-studio/renderer/SereneStudioRenderer.jsx", "utf8");
const solsticeRenderer = readFileSync("src/site-studio/renderer/SolsticeRoasteryRenderer.jsx", "utf8");

test("Serene accepts a valid email without a phone number", () => {
  assert.equal(validateEnquiryContact({ email: "hello@example.com" }), "");
});

test("Serene accepts a valid phone number when email is omitted", () => {
  assert.equal(validateEnquiryContact({ phone: "9876543210" }), "");
});

test("phone values are trimmed before the database length contract is checked", () => {
  assert.equal(validateEnquiryContact({ phone: "  9876543210  " }), "");
});

test("a supplied phone shorter than seven characters is rejected", () => {
  assert.match(validateEnquiryContact({ email: "hello@example.com", phone: "123456" }), /between 7 and 30/);
});

test("a supplied phone longer than thirty characters is rejected", () => {
  assert.match(validateEnquiryContact({ phone: "1".repeat(31) }), /between 7 and 30/);
});

test("a contact method is required for Serene enquiries", () => {
  assert.match(validateEnquiryContact({}), /provide an email address or phone number/);
});

test("Solstice requires a phone number", () => {
  assert.match(validateEnquiryContact({ phoneRequired: true }), /add a phone number/);
});

test("Solstice accepts a valid required phone number", () => {
  assert.equal(validateEnquiryContact({ phone: "9876543210", phoneRequired: true }), "");
});

test("both published enquiry forms advertise the same 7–30 character phone bounds", () => {
  assert.match(sereneRenderer, /name="phone"[^>]*minLength="7"[^>]*maxLength="30"/);
  assert.match(solsticeRenderer, /name="phone"[^>]*minLength="7"[^>]*maxLength="30"/);
  assert.ok(sereneRenderer.includes("validateEnquiryContact(payload)"));
  assert.ok(solsticeRenderer.includes("validateEnquiryContact({phone,phoneRequired:true})"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const publicApp = await readFile(
  new URL("../../src/site-studio/SiteStudioPublicApp.jsx", import.meta.url),
  "utf8"
);

test("public enquiry and unified form release flags default off", () => {
  assert.match(publicApp, /VITE_SITE_PUBLIC_ENQUIRIES_ENABLED === "true"/);
  assert.match(publicApp, /VITE_SITE_PUBLIC_FORMS_ENABLED === "true"/);
});

test("public submission callbacks are not exposed unless their release flags are enabled", () => {
  assert.match(publicApp, /onSubmitEnquiry=\{PUBLIC_ENQUIRIES_ENABLED \? submitEnquiry : undefined\}/);
  assert.match(publicApp, /onSubmitUnifiedForm=\{PUBLIC_FORMS_ENABLED \? submitUnifiedForm : undefined\}/);
});

test("direct callback invocation also fails closed before calling Supabase RPCs", () => {
  assert.match(publicApp, /if \(!PUBLIC_ENQUIRIES_ENABLED\) throw new Error\("Enquiries are not currently available\."\);[\s\S]*rpc\("submit_site_enquiry"/);
  assert.match(publicApp, /if \(!PUBLIC_FORMS_ENABLED\) throw new Error\("Form submissions are not currently available\."\);[\s\S]*rpc\("submit_site_form"/);
});

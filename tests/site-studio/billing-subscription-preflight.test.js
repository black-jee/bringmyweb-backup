import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const functionPath = new URL("../../supabase/functions/billing-subscription-preflight/index.ts", import.meta.url);
const configPath = new URL("../../supabase/config.toml", import.meta.url);

test("billing preflight verifies a signed-in user and site ownership", async () => {
  const source = await readFile(functionPath, "utf8");
  assert.match(source, /auth\.getUser\(token\)/);
  assert.match(source, /Bearer\\s/);
  assert.match(source, /is_account_active_for_user/);
  assert.match(source, /from\("site_projects"\)/);
  assert.match(source, /project\.owner_user_id !== user\.id/);
  assert.match(source, /from\("site_billing_accounts"\)/);
  assert.match(source, /\.eq\("owner_user_id", user\.id\)/);
});

test("billing preflight fails closed while tax, terms, checkout or agreement recording is incomplete", async () => {
  const source = await readFile(functionPath, "utf8");
  assert.match(source, /tax_treatment_unconfirmed/);
  assert.match(source, /DIMW_BILLING_TERMS_SHA256/);
  assert.match(source, /customer_terms_not_approved/);
  assert.match(source, /customer_terms_document_review_not_verified/);
  assert.match(source, /tax_approval_not_verified/);
  assert.match(source, /adult_authorized_representative_verification_not_implemented/);
  assert.match(source, /checkout_disabled/);
  assert.match(source, /test_gateway_not_configured/);
  assert.match(source, /customer_agreement_recording_not_implemented/);
  assert.match(source, /canStartCheckout: false/);
  assert.doesNotMatch(source, /api\.razorpay\.com|fetch\([^\n]*razorpay/i);
});

test("billing preflight is JWT-protected and limited to the Preview origin", async () => {
  const [source, config] = await Promise.all([
    readFile(functionPath, "utf8"),
    readFile(configPath, "utf8"),
  ]);
  assert.match(source, /https:\/\/dimw-stack-preview-20261123-p0rm\.onrender\.com/);
  assert.match(source, /origin !== PREVIEW_ORIGIN/);
  assert.match(config, /\[functions\.billing-subscription-preflight\]\s*verify_jwt = true/);
});


test("billing preflight is permanently read-only and cannot enable checkout through environment flags", async () => {
  const source = await readFile(functionPath, "utf8");
  assert.ok(source.includes('canStartCheckout: false'), "checkout must remain hard-disabled");
  assert.ok(source.includes('blockers.push("customer_terms_document_review_not_verified")'));
  assert.ok(source.includes('blockers.push("tax_approval_not_verified")'));
  assert.ok(source.includes('blockers.push("adult_authorized_representative_verification_not_implemented")'));
  assert.ok(source.includes('blockers.push("customer_agreement_recording_not_implemented")'));
  assert.ok(!source.includes(".insert("), "preflight must not create billing or agreement records");
  assert.ok(!source.includes(".update("), "preflight must not mutate billing records");
  assert.ok(!source.includes(".upsert("), "preflight must not upsert billing records");
  assert.ok(!source.includes("razorpay.com"), "preflight must not call the payment provider");
  assert.ok(source.includes('admin.rpc("is_account_active_for_user"'), "the only RPC is the read-only account eligibility check");
});

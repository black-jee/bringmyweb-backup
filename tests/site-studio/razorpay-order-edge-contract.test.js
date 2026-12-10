import test from "node:test";
import assert from "node:assert/strict";
import {assessTestOrderAttempts} from "../../supabase/functions/_shared/test-reconciliation-transport.mjs";
import { readFile } from "node:fs/promises";

const orderFunction = await readFile(new URL("../../supabase/functions/create-site-publishing-order/index.ts", import.meta.url), "utf8");
const webhookFunction = await readFile(new URL("../../supabase/functions/razorpay-site-publishing-webhook/index.ts", import.meta.url), "utf8");
const paymentVerificationFunction = await readFile(new URL("../../supabase/functions/verify-site-publishing-payment/index.ts", import.meta.url), "utf8");
const reconciliationFunction = await readFile(new URL("../../supabase/functions/reconcile-site-publishing-order/index.ts", import.meta.url), "utf8");
const testModeReconciliationFunction = await readFile(new URL("../../supabase/functions/reconcile-site-test-payment-order/index.ts", import.meta.url), "utf8");
const config = await readFile(new URL("../../supabase/config.toml", import.meta.url), "utf8");
const [orderBaseSql, paymentEvidenceSql, checkoutSql, recoverySql] = await Promise.all([
  readFile(new URL("../../supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql", import.meta.url), "utf8"),
  readFile(new URL("../../supabase/migrations/20261204094311_site_publishing_customer_order_recovery.sql", import.meta.url), "utf8"),
]);
const orderSql = [orderBaseSql, paymentEvidenceSql, checkoutSql, recoverySql].join("\n");
const reconciliationCore = await readFile(new URL("../../supabase/functions/_shared/razorpay-reconciliation-core.js", import.meta.url), "utf8");
const providerCore = await readFile(new URL("../../supabase/functions/_shared/razorpay-provider-core.js", import.meta.url), "utf8");

test("order creation is JWT-protected and fail-closed until all approval gates are set", () => {
  assert.match(config, /\[functions\.create-site-publishing-order\]\s+verify_jwt = true/);
  assert.match(orderFunction, /DIMW_BILLING_CHECKOUT_ENABLED/);
  assert.match(orderFunction, /DIMW_BILLING_TERMS_APPROVED/);
  assert.match(orderFunction, /DIMW_BILLING_TAX_APPROVED/);
  assert.match(orderFunction, /DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED/);
  assert.match(orderFunction, /RAZORPAY_MODE[\s\S]{0,50}"test"/);
});

test("order creation derives plan price server-side and never accepts browser amount", () => {
  assert.match(orderFunction, /buildRazorpayOrderPayload\(plan\.id, order\.receipt\)/);
  assert.match(orderFunction, /create_site_publishing_order/);
  assert.match(orderFunction, /order\.amount_minor !== plan\.amountPaise/);
  assert.doesNotMatch(orderFunction, /body\.amount|body\.currency|body\.durationDays/);
});

test("provider credentials remain server-side and only the public key ID returns to checkout", () => {
  assert.match(orderFunction, /RAZORPAY_KEY_SECRET/);
  assert.match(providerCore, /Authorization:\s*\`Basic/);
  assert.match(orderFunction, /keyId,/);
  const successResponse = orderFunction.match(/const checkoutResponse = \(providerOrderId: string\) => reply\(origin, 200, \{([\s\S]*?)\n  \}\);/);
  assert.ok(successResponse, "checkout success response must be explicit");
  assert.match(successResponse[1], /\bkeyId\b/);
  assert.match(successResponse[1], /\borderRecordId\b/);
  assert.doesNotMatch(successResponse[1], /\bkeySecret\b/);
});

test("order webhook is public only because it verifies raw-body HMAC itself", () => {
  assert.match(config, /\[functions\.razorpay-site-publishing-webhook\]\s+verify_jwt = false/);
  assert.match(webhookFunction, /readBodyLimited/);
  assert.match(webhookFunction, /verifyRazorpayWebhookSignature\(rawBody, signature, webhookSecret\)/);
  assert.match(webhookFunction, /parseRazorpayOrderPaidEnvelope/);
  assert.match(webhookFunction, /record_site_publishing_payment_evidence/);
  assert.match(webhookFunction, /fulfill_site_publishing_payment_evidence/);
  assert.match(webhookFunction, /sha256Hex\(rawBody\)/);
  assert.match(webhookFunction, /RAZORPAY_MODE[\s\S]{0,50}"test"/);
});

test("webhook records signed evidence before fulfillment and acknowledges only durable outcomes", () => {
  assert.ok(webhookFunction.indexOf("record_site_publishing_payment_evidence") < webhookFunction.indexOf("fulfill_site_publishing_payment_evidence"));
  assert.match(webhookFunction, /evidenceError[\s\S]*?return json\(503/);
  assert.match(webhookFunction, /fulfillmentError[\s\S]*?return json\(503/);
  assert.match(webhookFunction, /typeof result\.applied !== "boolean"/);
  assert.match(webhookFunction, /duplicateEvent: evidence\.duplicate_event/);
  assert.match(webhookFunction, /evidenceRecorded: true/);
});

test("one-time order creation and finalization both block unresolved legacy billing rows", () => {
  assert.match(orderSql, /b\.billing_status = 'legacy_review'/);
  assert.match(orderSql, /b\.razorpay_subscription_id is not null or b\.billing_status = 'legacy_review'/);
  assert.match(orderSql, /legacy_billing_review_required/);
});

test("Razorpay order creation has a bounded provider request timeout", () => {
  assert.match(orderFunction, /requestRazorpayApi/);
  assert.match(providerCore, /AbortSignal\.timeout\(timeoutMs\)/);
  assert.match(providerCore, /redirect:\s*"error"/);
  assert.match(providerCore, /cache:\s*"no-store"/);
});

test("order creation requires a stable client request UUID and reuses the same intent", () => {
  assert.match(orderFunction, /valid_client_request_id_required/);
  assert.match(orderFunction, /p_client_request_id:\s*clientRequestId/);
  assert.match(orderFunction, /order_status === "created"/);
  assert.match(orderFunction, /checkoutResponse\(order\.provider_order_id\)/);
  assert.match(orderSql, /site_publishing_orders_intent_uidx/);
  assert.match(orderSql, /publishing_order_plan_change_blocked/);
  assert.match(orderSql, /publishing_order_already_in_progress/);
});

test("only one concurrent request can claim the provider call", () => {
  assert.match(orderFunction, /claim_site_publishing_provider_request/);
  assert.match(orderFunction, /claimed !== true/);
  assert.match(orderSql, /status = 'requesting'[\s\S]*provider_request_started_at = pg_catalog\.clock_timestamp\(\)/);
  assert.match(orderSql, /site_publishing_orders_one_active_per_project_uidx/);
});

test("ambiguous provider outcomes are never marked failed or resubmitted automatically", () => {
  assert.match(orderFunction, /mark_site_publishing_order_provider_unknown/);
  assert.match(orderFunction, /payment_order_reconciliation_pending/);
  assert.match(orderFunction, /providerResponse\.status >= 400 && providerResponse\.status < 500/);
  assert.match(orderSql, /status in \('requesting', 'pending'\)/);
  assert.match(orderSql, /status = 'provider_unknown'/);
  assert.match(orderSql, /stale claims become ambiguous, never auto-resubmitted/);
  assert.match(orderSql, /status = 'requesting'[\s\S]*paid_at is null[\s\S]*status = 'failed'/);
});

test("receipt reconciliation is internal-only and requires service role plus a separate high-entropy token", () => {
  assert.match(config, /\[functions\.reconcile-site-publishing-order\]\s+verify_jwt = true/);
  assert.match(reconciliationFunction, /DIMW_BILLING_RECONCILIATION_TOKEN/);
  assert.match(reconciliationFunction, /constantTimeEqual\(bearer, serviceRoleKey\)/);
  assert.match(reconciliationFunction, /match\(\/\^Bearer\\s\+\(\.\+\)\$\/i\)/);
  assert.match(reconciliationFunction, /constantTimeEqual\(suppliedToken, expectedToken\)/);
  assert.match(reconciliationFunction, /RAZORPAY_MODE[\s\S]{0,50}"test"/);
});

test("receipt reconciliation searches only the stored receipt and verifies exact price and currency", () => {
  assert.match(reconciliationFunction, /get_site_publishing_order_reconciliation_context/);
  assert.match(reconciliationFunction, /new URLSearchParams\(\{ receipt: context\.receipt, count: "100" \}\)/);
  assert.match(reconciliationFunction, /parseRazorpayReceiptOrderCollection/);
  assert.match(reconciliationFunction, /attach_site_publishing_provider_order/);
  assert.match(reconciliationCore, /reconciliation_multiple_receipt_matches/);
  assert.match(reconciliationCore, /reconciliation_order_mismatch/);
});

test("receipt reconciliation finalizes only one exact captured payment and keeps ambiguous results blocked", () => {
  assert.match(reconciliationFunction, /parseRazorpayCapturedPaymentCollection/);
  assert.match(reconciliationFunction, /record_site_publishing_payment_evidence/);
  assert.match(reconciliationFunction, /razorpayPaymentEvidenceHash\(\{/);
  assert.match(reconciliationFunction, /fulfill_site_publishing_payment_evidence/);
  assert.match(reconciliationFunction, /awaiting_verified_webhook/);
  assert.match(reconciliationFunction, /provider_order_requires_manual_review/);
  assert.match(reconciliationCore, /reconciliation_multiple_captured_payments/);
  assert.match(reconciliationCore, /reconciliation_payment_amount_or_currency_mismatch/);
  assert.match(orderSql, /get_site_publishing_order_reconciliation_context/);
  assert.match(orderSql, /grant execute on function public\.get_site_publishing_order_reconciliation_context\(uuid\)[\s\S]*to service_role/);
});

test("reconciliation is server-only, test-mode-only and verifies both internal credentials", () => {
  assert.match(config, /\[functions\.reconcile-site-publishing-order\]\s+verify_jwt = true/);
  assert.match(reconciliationFunction, /DIMW_BILLING_RECONCILIATION_TOKEN/);
  assert.match(reconciliationFunction, /constantTimeEqual\(bearer, serviceRoleKey\)/);
  assert.match(reconciliationFunction, /constantTimeEqual\(suppliedToken, expectedToken\)/);
  assert.match(reconciliationFunction, /RAZORPAY_MODE[\s\S]{0,50}"test"/);
  assert.match(reconciliationFunction, /Cache-Control": "no-store"/);
});

test("reconciliation uses stored receipt or known provider order and validates exact order identity", () => {
  assert.match(reconciliationFunction, /get_site_publishing_order_reconciliation_context/);
  assert.match(reconciliationFunction, /receipt: context\.receipt, count: "100"/);
  assert.match(reconciliationFunction, /api\.razorpay\.com\/v1\/orders\//);
  assert.match(reconciliationFunction, /parseRazorpayReceiptOrderCollection/);
  assert.match(reconciliationFunction, /attach_site_publishing_provider_order/);
  assert.match(reconciliationCore, /reconciliation_multiple_receipt_matches/);
  assert.match(reconciliationCore, /reconciliation_order_mismatch/);
});

test("reconciliation finalizes only a single captured payment and never grants from order status alone", () => {
  assert.match(reconciliationFunction, /parseRazorpayCapturedPaymentCollection/);
  assert.match(reconciliationFunction, /record_site_publishing_payment_evidence/);
  assert.match(reconciliationFunction, /fulfill_site_publishing_payment_evidence/);
  assert.match(reconciliationFunction, /awaiting_verified_webhook/);
  assert.match(reconciliationFunction, /provider_order_requires_manual_review/);
  assert.match(reconciliationCore, /reconciliation_multiple_captured_payments/);
  assert.match(reconciliationCore, /reconciliation_payment_amount_or_currency_mismatch/);
  assert.match(orderSql, /get_site_publishing_order_reconciliation_context/);
  assert.match(orderSql, /grant execute on function public\.get_site_publishing_order_reconciliation_context\(uuid\)[\s\S]*to service_role/);
});


test("one-time order webhook verifies test-mode raw-body HMAC before parsing or finalizing", () => {
  const methodGuard = webhookFunction.indexOf('if (req.method !== "POST")');
  const modeGuard = webhookFunction.indexOf('RAZORPAY_MODE');
  const bodyRead = webhookFunction.indexOf("readBodyLimited(req, 1_000_000)");
  const signatureCheck = webhookFunction.indexOf("verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)");
  const eventParse = webhookFunction.indexOf("parseRazorpayOrderPaidEnvelope(");
  const finalizer = webhookFunction.indexOf("record_site_publishing_payment_evidence");
  const fulfillment = webhookFunction.indexOf("fulfill_site_publishing_payment_evidence");
  assert.ok(methodGuard >= 0 && modeGuard > methodGuard);
  assert.ok(bodyRead > modeGuard && signatureCheck > bodyRead);
  assert.ok(eventParse > signatureCheck && finalizer > eventParse && fulfillment > finalizer);
  assert.ok(webhookFunction.includes('new TextDecoder("utf-8", { fatal: true })'));
  assert.match(webhookFunction, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.ok(webhookFunction.includes('error: "publishing_payment_fulfillment_pending"'));
});


test("one-time order webhook records event ID and raw-body digest in the durable ledger", () => {
  assert.match(webhookFunction, /p_event_id: event\.eventId/);
  assert.match(webhookFunction, /p_payload_sha256: await sha256Hex\(rawBody\)/);
  assert.match(webhookFunction, /parseRazorpayOrderPaidEnvelope/);
  assert.match(orderSql, /publishing_payment_event_id_collision/);
  assert.match(orderSql, /processing_status = 'processed'[\s\S]*processed_at = coalesce\(processed_at, statement_timestamp\(\)\)/);
});


test("checkout callback verifies the server-stored order, HMAC signature and captured provider payment", () => {
  assert.match(config, /\[functions\.verify-site-publishing-payment\]\s+verify_jwt = true/);
  assert.match(paymentVerificationFunction, /get_site_publishing_order_checkout_context/);
  assert.match(paymentVerificationFunction, /verifyRazorpayCheckoutSignature\(context\.provider_order_id, paymentId, signature, keySecret\)/);
  assert.match(providerCore, /api\.razorpay\.com\/v1/);
  assert.ok(paymentVerificationFunction.includes("path: `payments/${paymentId}`"));
  assert.match(paymentVerificationFunction, /providerPayment\.status !== "captured" \|\| providerPayment\.captured !== true/);
  assert.match(paymentVerificationFunction, /record_site_publishing_payment_evidence/);
  assert.match(paymentVerificationFunction, /razorpayPaymentEvidenceHash\(providerPayment\)/);
  assert.match(paymentVerificationFunction, /fulfill_site_publishing_payment_evidence/);
  assert.doesNotMatch(paymentVerificationFunction, /body\.amount|body\.currency|body\.durationDays/);
  assert.match(paymentVerificationFunction, /DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED/);
  assert.match(paymentVerificationFunction, /RAZORPAY_MODE[\s\S]{0,50}"test"/);
});


test("all Razorpay API calls are locked to Test Mode key IDs", () => {
  const guard = 'if (!/^rzp_test_[A-Za-z0-9]+$/.test(keyId))';
  assert.ok(orderFunction.includes(guard));
  assert.ok(reconciliationFunction.includes(guard));
  assert.ok(paymentVerificationFunction.includes(guard));
});


test("order creation and checkout verification share the injectable Test Mode provider transport", () => {
  assert.match(orderFunction, /requestRazorpayApi/);
  assert.match(paymentVerificationFunction, /requestRazorpayApi/);
  assert.match(providerCore, /fetchImpl = fetch/);
  assert.match(providerCore, /razorpay_test_credentials_required/);
  assert.match(providerCore, /razorpay_api_path_not_allowed/);
});


const historicalOrder={orderId:"order_fixture",amountPaise:30000,currency:"INR",status:"created",amountPaid:0,amountDue:30000,attempts:0};
const historicalAttempt={id:"pay_fixture",order_id:"order_fixture",amount:30000,currency:"INR",status:"failed",captured:false};
test("Test Mode reconciliation routes complete evidence to distinct unpaid, pending and review responses", () => {
  const start=testModeReconciliationFunction.indexOf("let assessment: ReturnType<typeof assessTestOrderAttempts>");
  const end=testModeReconciliationFunction.indexOf("const payment = assessment.capture;",start);
  assert.ok(start>=0&&end>start);
  const lookup=testModeReconciliationFunction.slice(start,end);
  assert.match(lookup,/assessment = assessTestOrderAttempts\(providerOrder, collection\)/);
  assert.match(lookup,/assessment.kind === "not_paid"[\s\S]*?respond\(200,[\s\S]*?payment: "not_paid"/);
  assert.match(lookup,/assessment.kind === "pending"[\s\S]*?respond\(202,[\s\S]*?awaiting_verified_webhook/);
  assert.match(lookup,/assessment.kind !== "capture" \|\| !assessment.capture[\s\S]*?respond\(409,[\s\S]*?manual_review/);
  assert.equal(assessTestOrderAttempts(historicalOrder,{count:0,items:[]}).kind,"not_paid");
  assert.equal(assessTestOrderAttempts({...historicalOrder,status:"attempted",attempts:1},{count:1,items:[historicalAttempt]}).kind,"pending");
  assert.equal(assessTestOrderAttempts({...historicalOrder,status:"paid",amountPaid:30000,amountDue:0},{count:0,items:[]}).kind,"review");
});
test("Test Mode reconciliation never treats provider transport or malformed-response errors as proof of no payment", () => {
  assert.match(testModeReconciliationFunction,/assessment = assessTestOrderAttempts\(providerOrder, collection\);\s*} catch \{\s*return respond\(503, \{ error: "provider_payment_lookup_unavailable" \}\)/);
  for(const collection of [null,{}, {count:1,items:[]},{count:1,items:[historicalAttempt]},{count:0,items:[historicalAttempt]}]){
    assert.equal(assessTestOrderAttempts(historicalOrder,collection).kind,"review");
  }
});
test("Test Mode reconciliation never calls an attempted order definitively unpaid", () => {
  for(const status of ["failed","authorized","created"]){
    const result=assessTestOrderAttempts({...historicalOrder,status:"attempted",attempts:1},{count:1,items:[{...historicalAttempt,status}]});
    assert.equal(result.kind,"pending");
    assert.equal(result.fulfillmentAllowed,false);
  }
  assert.equal(assessTestOrderAttempts({...historicalOrder,status:"attempted",attempts:1},{count:0,items:[]}).kind,"review");
});
test("Test Mode reconciliation persists capture evidence before a separate refund-safe fulfillment decision", () => {
  const record=testModeReconciliationFunction.indexOf('"record_site_test_payment_webhook_evidence"');
  const guard=testModeReconciliationFunction.indexOf("if (!assessment.fulfillmentAllowed)");
  const fulfill=testModeReconciliationFunction.indexOf('"fulfill_site_test_payment_webhook_evidence"');
  assert.ok(record>=0&&guard>record&&fulfill>guard);
  assert.match(testModeReconciliationFunction.slice(guard,fulfill),/payment: "captured_publication_pending"[\s\S]*?evidenceRecorded: true[\s\S]*?published: false/);
});

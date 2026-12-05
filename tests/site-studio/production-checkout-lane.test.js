import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url), "utf8");
const app = readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");
const customerRecovery = readFileSync(new URL("../../supabase/functions/reconcile-my-site-live-publishing-order/index.ts", import.meta.url), "utf8");
const recoveryMigration = readFileSync(new URL("../../supabase/migrations/20261204094311_site_publishing_customer_order_recovery.sql", import.meta.url), "utf8");
const supabaseConfig = readFileSync(new URL("../../supabase/config.toml", import.meta.url), "utf8");
const createOrderFunction = readFileSync(new URL("../../supabase/functions/create-site-live-publishing-order/index.ts", import.meta.url), "utf8");
const orderContractMigration = readFileSync(new URL("../../supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql", import.meta.url), "utf8");
const orderProposal = readFileSync(new URL("../../supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql", import.meta.url), "utf8");
const paymentEvidenceMigration = readFileSync(new URL("../../supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql", import.meta.url), "utf8");
const orderHistoryMigration = readFileSync(new URL("../../supabase/migrations/20261127050232_site_publishing_order_history_retention.sql", import.meta.url), "utf8");
const orderAnonymizationMigration = readFileSync(new URL("../../supabase/migrations/20261204094348_anonymize_site_publishing_orders_on_account_deletion.sql", import.meta.url), "utf8");



test("Render deployment environment is read by both the auth gate and workspace", () => {
  assert.match(app, /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
  assert.match(workspace, /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
  assert.match(workspace, /IS_PRODUCTION_DEPLOYMENT = SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "production"/);
});

test("Production never uses the Preview Test Mode checkout lane", () => {
  assert.match(workspace, /SITE_TEST_PAYMENT_LANE_ENABLED = !IS_PRODUCTION_DEPLOYMENT/);
  assert.match(workspace, /requested === "test-payments" \? "sites"/);
  assert.match(workspace, /!IS_PRODUCTION_DEPLOYMENT && <button className="studio-secondary" type="button" onClick=\{\(\) => setScreen\("test-payments"\)\}/);
  assert.match(workspace, /productionCheckout \? "create-site-live-publishing-order" : "create-site-test-payment-order"/);
  assert.match(workspace, /productionCheckout \? "verify-site-live-publishing-payment" : "verify-site-test-payment"/);
});

test("Production payment must be verified before the owner-bound publish RPC runs", () => {
  const productionBranch = workspace.slice(
    workspace.indexOf('if (productionCheckout) {', workspace.indexOf("const startPaidCheckout")),
    workspace.indexOf("let confirmed = verification;", workspace.indexOf("const startPaidCheckout"))
  );
  assert.match(productionBranch, /verificationError \|\| verification\?\.ok !== true/);
  assert.match(productionBranch, /supabase\.rpc\("publish_site_version"/);
  assert.match(productionBranch, /publication\?\.project_id/);
  assert.match(productionBranch, /Do not pay again/);
  assert.match(workspace, /productionPublicationPending/);
  assert.match(workspace, /Retry publishing/);
  assert.match(workspace, /productionBillingChecked/);
  assert.match(workspace, /phase: "fulfillment"/);
  assert.match(workspace, /phase: "verification"/);
  assert.match(workspace, /Check payment status/);
  assert.match(workspace, /if \(productionCheckout\) \{[\s\S]*?setScreen\("publish-plans"\)/);
  assert.match(workspace, /bringmyweb:production-payment-pending:/);
});

test("Production checkout is closed unless private delivery, entitlement enforcement and release flag are enabled", () => {
  assert.match(workspace, /SITE_PRODUCTION_PAYMENT_LANE_ENABLED = IS_PRODUCTION_DEPLOYMENT\s+&& PUBLISHING_ENTITLEMENTS_RELEASED\s+&& import\.meta\.env\.VITE_SITE_PRODUCTION_PAYMENT_LANE_ENABLED === "true"/);
  assert.match(workspace, /Production checkout not released yet/);
});

test("Production verification failures remain on the Production recovery screen", () => {
  const marker = workspace.indexOf("Payment status needs confirmation");
  const catchStart = workspace.lastIndexOf("} catch (reason) {", marker);
  const catchEnd = workspace.indexOf("} finally {", marker);
  const catchBlock = workspace.slice(catchStart, catchEnd);
  const productionCatch = catchBlock.slice(catchBlock.indexOf("if (productionCheckout) {"), catchBlock.indexOf("} else {"));
  assert.match(productionCatch, /phase: "verification"/);
  assert.match(productionCatch, /setScreen\("publish-plans"\)/);
  assert.doesNotMatch(productionCatch, /setScreen\("test-payments"\)/);
});

test("The browser never calls the internal Production reconciliation endpoint", () => {
  assert.doesNotMatch(workspace, /functions\.invoke\(["']reconcile-site-publishing-order["']/);
});

test("Customer Production recovery is authenticated and owner-scoped", () => {
  assert.match(supabaseConfig, /\[functions\.reconcile-my-site-live-publishing-order\]\s+verify_jwt = true/);
  assert.match(customerRecovery, /auth\.getUser\(bearer\)/);
  assert.match(customerRecovery, /get_my_site_live_publishing_order_reconciliation_context/);
  assert.match(recoveryMigration, /o\.owner_user_id = auth\.uid\(\)/);
  assert.match(recoveryMigration, /grant execute[\s\S]*to authenticated/i);
  assert.match(recoveryMigration, /revoke all[\s\S]*from public, anon/i);
});

test("Customer recovery never accepts client-supplied payment amount or provider order references", () => {
  assert.match(customerRecovery, /orderRecordId/);
  assert.match(customerRecovery, /context\.amount_minor/);
  assert.match(customerRecovery, /context\.receipt/);
  assert.match(customerRecovery, /record_site_live_publishing_payment_evidence/);
  assert.match(customerRecovery, /fulfill_site_live_publishing_payment_evidence/);
  assert.doesNotMatch(customerRecovery, /DIMW_BILLING_RECONCILIATION_TOKEN/);
  assert.match(customerRecovery, /Deno\.env\.get\("RAZORPAY_MODE"\) !== "live"/);
  // Existing-order recovery must remain available after new checkout is disabled.
  assert.doesNotMatch(customerRecovery, /DIMW_BILLING_(?:CHECKOUT|TERMS|TAX|ADULT|PUBLIC)/);
});

test("Production order recovery survives checkout dismissal and browser restarts", () => {
  assert.match(workspace, /window\.localStorage\.setItem\("bringmyweb:production-payment-pending:/);
  assert.match(workspace, /window\.localStorage\.getItem\("bringmyweb:production-payment-pending:/);
  assert.match(workspace, /window\.localStorage\.getItem\(requestStorageKey\)/);
  assert.match(workspace, /phase: "created"/);
  assert.match(workspace, /reconcile-my-site-live-publishing-order/);
  assert.match(workspace, /payment_order_reconciliation_pending/);
  assert.match(workspace, /clientRequestId, planId: plan.id, phase: "verification"/);
  assert.match(workspace, /This same order is still unpaid/);
});

test("Production checkout RPC matches the Edge Function's idempotent order contract", () => {
  assert.match(createOrderFunction, /p_client_request_id: clientRequestId/);
  assert.match(orderContractMigration, /create_site_publishing_order\([\s\S]*p_project_id uuid,[\s\S]*p_plan_id text,[\s\S]*p_client_request_id uuid[\s\S]*returns table\s*\([\s\S]*order_status text,[\s\S]*provider_order_id text/i);
  assert.match(orderContractMigration, /provider_request_started_at timestamptz/);
  assert.match(orderContractMigration, /'requesting', 'provider_unknown'/);
  assert.match(orderProposal, /create unique index site_publishing_orders_one_active_per_project_uidx[\s\S]*where status in \(\x27pending\x27, \x27requesting\x27, \x27provider_unknown\x27, \x27created\x27\)/i);
  assert.match(orderContractMigration, /publishing_order_plan_change_blocked/);
  assert.match(orderContractMigration, /multiple_open_site_publishing_orders_require_manual_review/);
});

test("One-time order migration is independent of the legacy subscription webhook ledger", () => {
  assert.equal(orderProposal.includes("private.razorpay_webhook_events"), false);
  assert.match(orderProposal, /drop constraint if exists site_billing_accounts_billing_plan_id_check/);
  assert.match(orderProposal, /^-- Production migration package module 1\/9[\s\S]*Replay-validated on disposable PostgreSQL 17/m);
  assert.match(orderProposal, /\nbegin;\s+[\s\S]*commit;\s*$/);
  assert.match(orderProposal, /add constraint site_billing_accounts_billing_plan_id_check/);
  assert.equal(paymentEvidenceMigration.includes("create table private.site_publishing_payment_evidence"), true);
  assert.match(paymentEvidenceMigration, /record_site_publishing_payment_evidence/);
  assert.match(paymentEvidenceMigration, /fulfill_site_publishing_payment_evidence/);
  assert.match(orderHistoryMigration, /SUPERSEDED[\s\S]*do not apply/i);
  assert.match(orderAnonymizationMigration, /alter column owner_user_id drop not null/);
  assert.match(orderAnonymizationMigration, /alter column project_id drop not null/);
  assert.match(orderAnonymizationMigration, /on delete set null/);
  assert.match(orderAnonymizationMigration, /guard_site_publishing_order_anonymization/);
});

test("The one-time-order PGlite test executes the canonical migration, not a divergent validation copy", () => {
  const pgliteTest = readFileSync(new URL("./one-time-orders-pglite.test.ts", import.meta.url), "utf8");
  const staleValidation = readFileSync(new URL("../../supabase/validation/site_studio_one_time_orders_proposal.sql", import.meta.url), "utf8");
  assert.equal(pgliteTest.includes("supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql"), true);
  assert.equal(pgliteTest.includes("supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql"), true);
  assert.equal(pgliteTest.includes("site_studio_one_time_orders_proposal.sql"), false);
  assert.match(staleValidation, /deprecated_one_time_orders_validation_copy_use_canonical_migration/);
});

test("Uncertain provider results preserve the original client intent until reconciliation", () => {
  const shared = readFileSync(new URL("../../supabase/functions/_shared/claimed-base-order.ts", import.meta.url), "utf8");
  assert.match(createOrderFunction, /createClaimedBaseOrder\("live", admin, order/);
  assert.doesNotMatch(createOrderFunction, /\.rpc\("fail_site_live_publishing_order"/);
  assert.match(shared, /if \(claim\.error \|\| claim\.data !== true\) return/);
  assert.ok(shared.indexOf("await admin.rpc(claimName, args)") < shared.indexOf("await post()"));
  assert.match(shared, /if \(!result\.ok\) return await uncertain\(\)/);
  assert.match(shared, /orderRecordId: order\.order_id, reconciliationRequired: true/);
  assert.match(shared, /await admin\.rpc\(unknownName,args\)/);
  assert.doesNotMatch(shared, /fail_site_(?:live_publishing|test_payment)_order/);
  const pendingBranch = workspace.slice(workspace.indexOf('if (productionCheckout && ["payment_order_reconciliation_pending"'), workspace.indexOf('if (productionCheckout && code === "payment_order_not_retryable")'));
  assert.match(pendingBranch, /setProductionPublicationPending/);
  assert.match(pendingBranch, /clientRequestId/);
  assert.doesNotMatch(pendingBranch, /removeItem/);
  assert.match(createOrderFunction, /return reply\(origin, 409, \{ error: "payment_order_not_retryable" \}\)/);
});

test("Production checkout UI handles the exact server retry response code", () => {
  assert.match(createOrderFunction, /payment_order_not_retryable/);
  assert.match(workspace, /code === "payment_order_not_retryable"/);
  assert.doesNotMatch(workspace, /code === "publishing_order_not_retryable"/);
  assert.match(workspace, /code === "payment_order_not_retryable"[\s\S]*?localStorage\.removeItem\(requestStorageKey\)/);
});

test("A saved unpaid Production order remains recoverable after checkout closes or the page reloads", () => {
  assert.match(workspace, /\["created", "verification", "fulfillment"\]\.includes\(productionPublicationPending\.phase\)/);
  assert.match(workspace, /\["created", "verification", "fulfillment"\]\.includes\(pending\.phase\)/);
  assert.match(workspace, /payment === "awaiting_payment"/);
});

const publishingWebhook = readFileSync(new URL("../../supabase/functions/razorpay-site-publishing-webhook/index.ts", import.meta.url), "utf8");
const webhookCore = readFileSync(new URL("../../supabase/functions/_shared/razorpay-webhook-core.js", import.meta.url), "utf8");

test("Production publishing webhook authenticates exact raw bytes before parsing or recording evidence", () => {
  const signatureCheck = publishingWebhook.indexOf("verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)");
  const parseEvent = publishingWebhook.indexOf("parseRazorpayOrderPaidEnvelope(");
  const recordEvidence = publishingWebhook.indexOf('"record_site_publishing_payment_evidence"');
  const fulfillEvidence = publishingWebhook.indexOf('"fulfill_site_publishing_payment_evidence"');
  assert.ok(signatureCheck >= 0 && signatureCheck < parseEvent);
  assert.ok(parseEvent < recordEvidence && recordEvidence < fulfillEvidence);
  assert.match(publishingWebhook, /req\.headers\.get\("x-razorpay-event-id"\)/);
  assert.match(publishingWebhook, /p_payload_sha256: await sha256Hex\(rawBody\)/);
  assert.match(publishingWebhook, /readBodyLimited\(req, 1_000_000\)/);
});

test("Publishing webhook accepts only captured order.paid evidence with exact INR amount and order identity", () => {
  assert.match(webhookCore, /payload\.event !== "order\.paid"/);
  assert.match(webhookCore, /payment\.status !== "captured" \|\| payment\.captured !== true/);
  assert.match(webhookCore, /payment\.order_id !== orderId/);
  assert.match(webhookCore, /order\.amount_paid !== order\.amount/);
  assert.match(webhookCore, /payment\.amount !== order\.amount/);
  assert.match(webhookCore, /order\.currency !== "INR" \|\| payment\.currency !== "INR"/);
});

test("Captured payment evidence webhook is not disabled by new-checkout legal release flags", () => {
  assert.match(publishingWebhook, /Deno\.env\.get\("RAZORPAY_MODE"\) !== "test"/);
  assert.doesNotMatch(publishingWebhook, /DIMW_BILLING_(?:CHECKOUT|TERMS|TAX|ADULT|PUBLIC)/);
  assert.match(publishingWebhook, /record_site_publishing_payment_evidence/);
  assert.match(publishingWebhook, /fulfill_site_publishing_payment_evidence/);
});

test("Definite provider rejection can fail a claimed request, but ambiguous outcomes cannot", () => {
  const failureRpc = orderContractMigration.slice(orderContractMigration.indexOf("create or replace function public.fail_site_publishing_order"));
  assert.match(failureRpc, /status = 'requesting'/);
  assert.doesNotMatch(failureRpc, /status in \([^)]*created/);
  assert.doesNotMatch(failureRpc, /status in \([^)]*provider_unknown/);
  assert.match(failureRpc, /grant execute[\s\S]*to service_role/i);
});

test("Successful Production publish recovery clears the completed client idempotency key", () => {
  assert.match(workspace, /const retryProductionPublication = async \(\) =>[\s\S]*?removeItem\("bringmyweb:publishing-order:" \+ activeDraft\.projectId \+ ":" \+ pending\.planId\)/);
});

test("Customer can resume an unclaimed order without retrying an in-flight provider request", () => {
  assert.match(customerRecovery, /context\.order_status === "pending"[\s\S]*?payment: "order_creation_pending", resumable: true/);
  assert.match(customerRecovery, /context\.order_status === "requesting"[\s\S]*?payment: "request_in_progress", resumable: false/);
  assert.match(workspace, /recovery\?\.payment === "order_creation_pending" && recovery\?\.resumable === true/);
  assert.match(workspace, /Keep the original clientRequestId in localStorage/);
  assert.match(workspace, /Your saved order has not reached Razorpay yet[\s\S]*no duplicate order or payment will be created/);
});

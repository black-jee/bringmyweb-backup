import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261128170000_site_test_payment_verified_publication.sql", import.meta.url),
  "utf8",
);
const activeAccountMigration = await readFile(
  new URL("../../supabase/migrations/20261128201500_site_test_payment_active_account_guard.sql", import.meta.url),
  "utf8",
);
const verifiedPaidRepairMigration = await readFile(
  new URL("../../supabase/migrations/20261128201505_site_test_payment_verified_paid_order_repair.sql", import.meta.url),
  "utf8",
);
const paidTrialRecoveryMigration = await readFile(
  new URL("../../supabase/migrations/20261128204136_repair_paid_trial_publication_finalization.sql", import.meta.url),
  "utf8",
);
const ownerReconciliationMigration = await readFile(
  new URL("../../supabase/migrations/20261128204338_owner_scoped_test_payment_reconciliation.sql", import.meta.url),
  "utf8",
);
const expiredTrialRecoveryMigration = await readFile(
  new URL("../../supabase/migrations/20261128204724_repair_expired_trial_paid_order_recovery.sql", import.meta.url),
  "utf8",
);
const publicEntitlementEnforcementMigration = await readFile(
  new URL("../../supabase/migrations/20261128205310_enable_site_public_entitlement_enforcement.sql", import.meta.url),
  "utf8",
);
const canonicalFinalizerMigration = await readFile(
  new URL("../../supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql", import.meta.url),
  "utf8",
);
const testOrderFunction = await readFile(
  new URL("../../supabase/functions/create-site-test-payment-order/index.ts", import.meta.url),
  "utf8",
);
const verifier = await readFile(
  new URL("../../supabase/functions/verify-site-test-payment/index.ts", import.meta.url),
  "utf8",
);
const webhook = await readFile(
  new URL("../../supabase/functions/razorpay-test-order-webhook/index.ts", import.meta.url),
  "utf8",
);
const webhookCore = await readFile(
  new URL("../../supabase/functions/_shared/razorpay-webhook-core.js", import.meta.url),
  "utf8",
);
const reconciliation = await readFile(
  new URL("../../supabase/functions/reconcile-site-test-payment-order/index.ts", import.meta.url),
  "utf8",
);
const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);

test("canonical checkout fails closed before provider-order creation when Preview readiness is false", () => {
  const createOrder = canonicalFinalizerMigration.slice(
    canonicalFinalizerMigration.indexOf("create or replace function public.create_site_test_payment_order"),
    canonicalFinalizerMigration.indexOf("comment on function public.create_site_test_payment_order"),
  );
  assert.match(createOrder, /as \$function\$[\s\S]*?if not coalesce\(private\.site_preview_publishing_release_ready\(\),false\) then/i);
  assert.match(createOrder, /site_publishing_entitlements_not_released/i);
  assert.match(createOrder, /pg_advisory_xact_lock[\s\S]*?site-test-payment:/i);
  assert.doesNotMatch(createOrder, /as \$\s*declare/i);
});

test("Test Mode webhook takes user and project locks before order and event rows", () => {
  const webhook = canonicalFinalizerMigration.slice(
    canonicalFinalizerMigration.indexOf("create or replace function public.complete_site_test_payment_from_webhook"),
    canonicalFinalizerMigration.indexOf("revoke all on function public.complete_site_test_payment_from_webhook"),
  );
  const userLock = webhook.indexOf("pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0))");
  const projectLock = webhook.indexOf("site-test-payment:");
  const orderLock = webhook.indexOf("select o.* into v_order");
  const eventInsert = webhook.indexOf("insert into private.site_test_payment_webhook_events");
  const finalizerCall = webhook.indexOf("from public.complete_site_test_payment_order(");
  assert.ok(userLock >= 0 && projectLock > userLock && orderLock > projectLock);
  assert.ok(eventInsert > orderLock && finalizerCall > eventInsert);
  assert.match(webhook, /p_payload_sha256 is null[\s\S]*?p_payload_sha256 !~/i);
});

test("verified Test Mode capture atomically creates paid entitlement and publishes the selected owner draft", () => {
  assert.match(migration, /^\s*(?:--[^\n]*\n\s*)*begin;/i);
  assert.match(migration, /commit;\s*$/i);
  assert.match(migration, /where settings\.singleton\s*=\s*true\s+and\s+settings\.enabled\s*=\s*true/i);
  assert.match(migration, /v_order\.status <> 'created'/i);
  assert.match(migration, /v_order\.amount_minor is distinct from p_amount_minor/i);
  assert.match(migration, /v_order\.currency is distinct from p_currency/i);
  assert.match(migration, /join public\.site_package_releases/i);
  assert.match(migration, /insert into public\.site_billing_accounts/i);
  assert.match(migration, /billing_status, first_published_at, trial_ends_at/i);
  assert.match(migration, /billing_period_end, last_payment_at/i);
  assert.match(migration, /insert into public\.site_versions/i);
  assert.match(migration, /insert into public\.site_publications/i);
  assert.match(migration, /set status = 'published'/i);
  assert.match(migration, /set status = 'paid'[\s\S]*verification_status = 'verified'/i);
  assert.match(migration, /drop trigger if exists site_test_payment_fixture_publication_guard/i);
});

test("paid reconciliation upgrades an existing trial without republishing or resetting its publication timestamp", () => {
  assert.match(paidTrialRecoveryMigration, /billing_status = 'trialing'/i);
  assert.match(paidTrialRecoveryMigration, /razorpay_order_id is null/i);
  assert.match(paidTrialRecoveryMigration, /razorpay_payment_id is null/i);
  assert.match(paidTrialRecoveryMigration, /billing_period_start is null/i);
  assert.match(paidTrialRecoveryMigration, /billing_period_end is null/i);
  assert.match(paidTrialRecoveryMigration, /v_already_published := true/i);
  assert.match(paidTrialRecoveryMigration, /if not v_already_published then[\s\S]*?insert into public\.site_versions/i);
  assert.match(paidTrialRecoveryMigration, /if not v_already_published then[\s\S]*?insert into public\.site_publications/i);
  assert.match(paidTrialRecoveryMigration, /coalesce\(v_published_at, v_now\)/i);
  assert.match(paidTrialRecoveryMigration, /v_now \+ make_interval\(days => v_order\.duration_days\)/i);
  assert.match(migration, /test_payment_payment_id_collision/i);
  assert.match(verifiedPaidRepairMigration, /test_payment_paid_order_entitlement_expired/i);
  assert.match(paidTrialRecoveryMigration, /execute v_definition/i);
});

test("public entitlement enforcement is enabled only after a no-hidden-sites preflight", () => {
  assert.match(publicEntitlementEnforcementMigration, /site_preview_publishing_release_ready/);
  assert.match(publicEntitlementEnforcementMigration, /site_public_asset_delivery_is_enabled/);
  assert.match(publicEntitlementEnforcementMigration, /public_enforcement_enabled=true/);
  assert.match(publicEntitlementEnforcementMigration, /site_public_entitlement_rollout_would_hide_sites/);
  assert.match(publicEntitlementEnforcementMigration, /site_project_has_public_entitlement/);
});

test("paid recovery remains possible after the trial expiry worker pauses the website", () => {
  assert.match(expiredTrialRecoveryMigration, /billing_status in \('trialing','paused'\)/i);
  assert.match(expiredTrialRecoveryMigration, /billing_status <> 'paused'/i);
  assert.match(expiredTrialRecoveryMigration, /trial_ends_at <= statement_timestamp\(\)/i);
  assert.match(expiredTrialRecoveryMigration, /updated_at=statement_timestamp\(\)/i);
});

test("owners can reconcile only their own existing Test Mode orders from transaction history", () => {
  assert.match(ownerReconciliationMigration, /o\.owner_user_id=auth\.uid\(\)/i);
  assert.match(ownerReconciliationMigration, /get_my_site_test_payment_reconciliation_context/i);
  assert.match(reconciliation, /get_my_site_test_payment_reconciliation_context/);
  assert.match(reconciliation, /userClient\.auth\.getUser\(bearer\)/);
  assert.match(reconciliation, /isAllowedSitePublishingOrigin/);
  assert.match(reconciliation, /OPTIONS/);
  assert.ok(reconciliation.indexOf("record_site_test_payment_webhook_evidence") < reconciliation.indexOf("fulfill_site_test_payment_webhook_evidence"));
  assert.match(workspace, /reconcileTestPaymentTransaction/);
  assert.match(workspace, /Reconcile existing order/);
  assert.match(workspace, /No new payment was created/);
});

test("an unpaid order under another plan is explained and safely resumed instead of duplicated", () => {
  assert.match(testOrderFunction, /test_payment_order_plan_change_blocked/);
  assert.match(workspace, /if \(code === "test_payment_order_plan_change_blocked"\)/);
  assert.match(workspace, /get_my_site_test_payment_transactions/);
  assert.match(workspace, /Continue existing/);
  assert.match(workspace, /startPaidCheckout\(existingPlan\)/);
  assert.match(workspace, /two payable Razorpay orders/);
});

test("checkout callback returns only after the database confirms the published site", () => {
  assert.match(verifier, /providerPayment\.status !== "captured"/);
  assert.ok(verifier.indexOf("record_site_test_payment_webhook_evidence") < verifier.indexOf("fulfill_site_test_payment_webhook_evidence"));
  assert.match(verifier, /typeof result\.slug !== "string"/);
  assert.match(verifier, /published: true/);
  assert.match(verifier, /publishedAt: result\.published_at/);
});

test("signed webhook records verified evidence before publication fulfillment", () => {
  assert.match(webhook, /verifyRazorpayWebhookSignature/);
  assert.ok(webhook.indexOf("record_site_test_payment_webhook_evidence") < webhook.indexOf("fulfill_site_test_payment_webhook_evidence"));
  assert.match(webhook, /typeof result\.slug !== "string"/);
  assert.match(webhook, /published: true/);
  assert.ok(reconciliation.indexOf("record_site_test_payment_webhook_evidence") < reconciliation.indexOf("fulfill_site_test_payment_webhook_evidence"));
  assert.match(reconciliation, /typeof final\.slug !== "string"/);
  assert.match(reconciliation, /published: true/);
  assert.match(migration, /from public\.complete_site_test_payment_order\([\s\S]*p_provider_payment_id/);
  assert.match(migration, /processing_status = 'processed'/);
});

test("customer UI returns to My Sites only after server-confirmed publication", () => {
  assert.match(workspace, /verification\?\.published !== true/);
  assert.match(workspace, /await loadSites\(\);[\s\S]*Your website is now published/);
  assert.match(workspace, /setScreen\("sites"\);/);
  assert.doesNotMatch(workspace, /verified and recorded in the isolated QA ledger/);
});


test("Test Mode order creation rejects inactive accounts using the canonical serialized write guard", () => {
  assert.match(activeAccountMigration, /private\.is_active_account_for_write\(\)/);
  assert.match(activeAccountMigration, /raise exception 'account_unavailable'/);
  assert.match(testOrderFunction, /"account_unavailable"/);
  assert.match(testOrderFunction, /code === "account_unavailable"[\s\S]*?\? 403/);
  assert.match(workspace, /code === "account_unavailable"[\s\S]*?temporarily unavailable for new checkout/);
});


test("checkout dismissal releases the UI without activating a plan", () => {
  assert.match(workspace, /ondismiss:\s*\(\)\s*=>\s*\{[\s\S]*?setCheckoutBusy\(false\)[\s\S]*?No new plan was activated[\s\S]*?setScreen\("publish-plans"\)/);
  assert.match(workspace, /payment\.failed[\s\S]*?setCheckoutBusy\(false\)[\s\S]*?Your existing website access is unchanged/);
});

test("paid checkout shows publication success only after durable server publication confirmation", () => {
  const start = workspace.indexOf("handler: async (payment) =>");
  const end = workspace.indexOf('checkout.on("payment.failed"', start);
  const handler = workspace.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(verifier.indexOf("record_site_test_payment_webhook_evidence") < verifier.indexOf("fulfill_site_test_payment_webhook_evidence"));
  assert.match(verifier, /published: true/);
  assert.match(verifier, /typeof result\.project_id !== "string"[\s\S]*?typeof result\.slug !== "string"[\s\S]*?typeof result\.published_at !== "string"/);
  assert.match(handler, /verificationError \|\| verification\?\.ok !== true \|\| verification\?\.published !== true/);
  assert.match(handler, /reconciled\?\.payment === "verified"[\s\S]*?reconciled\?\.published === true/);
  assert.match(handler, /confirmed\?\.published !== true \|\| typeof confirmed\?\.slug !== "string"/);
  assert.match(handler, /setScreen\("sites"\)/);
  assert.match(handler, /Payment verified successfully\. Your website is now published/);
  const success = handler.indexOf("Payment verified successfully. Your website is now published");
  const guard = handler.lastIndexOf('if (confirmed?.published !== true || typeof confirmed?.slug !== "string")');
  assert.ok(guard >= 0 && success > guard, "success notice must remain after the publication guard");
});

test("captured checkout automatically retries provider-backed reconciliation before showing success", () => {
  assert.match(workspace, /verify-site-test-payment/);
  assert.match(workspace, /reconcile-site-test-payment-order/);
  assert.match(workspace, /reconciled\?\.payment === "verified"[\s\S]*?reconciled\?\.published === true/);
  assert.match(workspace, /Payment received — publication pending/);
  assert.match(workspace, /Do not pay again/);
  assert.match(reconciliation, /respond\(202,[\s\S]*?payment: "captured_publication_pending"/);
  assert.match(reconciliation, /return respond\(202,/);
});


test("publishing plans explain that checkout attempts do not activate a plan", () => {
  assert.match(workspace, /A plan changes only after server-side payment verification/);
  assert.match(workspace, /The trial starts when the server confirms activation/);
  assert.match(workspace, /Closing checkout does not cancel an order or prove payment failure/);
  assert.match(workspace, /<strong>Razorpay Test Mode · Preview<\/strong>/);
  assert.match(workspace, /Checkout closed. No new plan was activated/);
});


test("checkout dismissal and payment failure are UI-only outcomes, never entitlement grants", () => {
  const checkoutStart = workspace.indexOf("const startPaidCheckout = async (plan)");
  const checkoutEnd = workspace.indexOf("const renameSite = async (site)", checkoutStart);
  const checkout = workspace.slice(checkoutStart, checkoutEnd);
  const dismissStart = checkout.indexOf("ondismiss:");
  const dismissEnd = checkout.indexOf("handler:", dismissStart);
  const dismiss = checkout.slice(dismissStart, dismissEnd);
  const failedStart = checkout.indexOf('checkout.on("payment.failed"');
  const failedEnd = checkout.indexOf("checkout.open()", failedStart);
  const failed = checkout.slice(failedStart, failedEnd);
  assert.ok(dismissStart >= 0 && failedStart >= 0);
  assert.match(dismiss, /setCheckoutBusy\(false\)/);
  assert.match(dismiss, /setScreen\("publish-plans"\)/);
  assert.match(dismiss, /No new plan was activated/);
  assert.match(dismiss, /loadTestPaymentTransactions\(\)/);
  assert.doesNotMatch(dismiss, /supabase\.functions\.invoke|setTrialEntitlement|setBillingAccounts/);
  assert.match(failed, /setCheckoutBusy\(false\)/);
  assert.match(failed, /setScreen\("publish-plans"\)/);
  assert.match(failed, /existing website access is unchanged/);
  assert.match(failed, /loadTestPaymentTransactions\(\)/);
  assert.doesNotMatch(failed, /supabase\.functions\.invoke|setTrialEntitlement|setBillingAccounts/);
});

test("checkout exit refreshes only owner-scoped order history and exposes resumable open orders", async () => {
  const commercial = await readFile(new URL("../../src/site-studio/commercial/CommercialCheckout.jsx", import.meta.url), "utf8");
  assert.match(commercial, /r\.project_id===projectId&&r\.draft_id===draftId/);
  assert.match(commercial, /if\(!sameSite\|\|!r\.order_id\)throw Error\(\);await report\(await reconcileCheckout\(client,r\.order_id\)\)/);
  assert.match(commercial, /Check and continue same order/);
  assert.match(commercial, /Check payment status/);
  const loaderStart = workspace.indexOf("const loadTestPaymentTransactions = useCallback");
  const loaderEnd = workspace.indexOf("const reconcileTestPaymentTransaction", loaderStart);
  const loader = workspace.slice(loaderStart, loaderEnd);
  assert.match(loader, /get_my_site_test_payment_transactions/);
  assert.match(loader, /p_project_id:\s*activeDraft\.projectId/);
  assert.match(loader, /setTestPaymentTransactions\(history\)/);
  assert.match(loader, /\["pending", "requesting", "provider_unknown", "created", "paid"\]\.includes\(item\.order_status\)/);
  assert.match(loader, /setBlockedPlanOrder\(\{ \.\.\.openOrder, plan: existingPlan \|\| null \}\)/);
  // Legacy orders keep their recovery card; commercial orders use the separate
  // same-site reconciliation panel rather than entering legacy checkout.
  assert.match(workspace, /blockedPlanOrder && !\(COMMERCIAL_CHECKOUT_UI && \["commercial_test_90d","commercial_test_365d","commercial_test_flex","commercial_test_monthly"\]\.includes\(blockedPlanOrder\.plan_id\)\) && <div className="bmw-billing-message" role="status"/);
  assert.match(workspace, /COMMERCIAL_CHECKOUT_UI && activeDraft\?\.draftId && <CommercialCheckout/);
  assert.match(workspace, /Continue existing/);
  assert.match(workspace, /blockedPlanOrder\.order_status === "paid"[\s\S]*?reconcileTestPaymentTransaction\(blockedPlanOrder\.transaction_id\)/);
  assert.match(workspace, /Reconcile paid order/);
  assert.match(workspace, /data\?\.payment === "captured_publication_pending"[\s\S]*?Payment capture is confirmed, but publication repair is still pending/);
  assert.match(workspace, /data\?\.payment === "awaiting_verified_webhook"[\s\S]*?signed webhook confirmation is pending/);
  const reconcileStart = workspace.indexOf("const reconcileTestPaymentTransaction = useCallback");
  const reconcileEnd = workspace.indexOf("useEffect(() => {\n    if (screen === \"test-payments\")", reconcileStart);
  const reconcile = workspace.slice(reconcileStart, reconcileEnd);
  assert.match(reconcile, /The existing order is preserved; do not pay again/);
});

test("success callback trusts only server verification for the exact created order and recovers without a second checkout", () => {
  const checkoutStart = workspace.indexOf("const startPaidCheckout = async (plan)");
  const checkoutEnd = workspace.indexOf("const renameSite = async (site)", checkoutStart);
  const checkout = workspace.slice(checkoutStart, checkoutEnd);
  const handlerStart = checkout.indexOf("handler: async (payment)");
  const failedStart = checkout.indexOf('checkout.on("payment.failed"', handlerStart);
  const handler = checkout.slice(handlerStart, failedStart);
  assert.match(handler, /orderRecordId:\s*order\.orderRecordId/);
  assert.match(handler, /paymentId:\s*payment\?\.razorpay_payment_id/);
  assert.match(handler, /signature:\s*payment\?\.razorpay_signature/);
  assert.match(handler, /verification\?\.ok !== true \|\| verification\?\.published !== true/);
  assert.match(handler, /body:\s*\{\s*orderId:\s*order\.orderRecordId\s*\}/);
  assert.match(handler, /payment === "captured_publication_pending"/);
  assert.match(handler, /setScreen\("test-payments"\)/);
  assert.match(handler, /Do not pay again/);
  assert.match(handler, /await loadSites\(\)/);
  assert.match(handler, /confirmed\?\.published !== true/);
  assert.match(handler, /setScreen\("sites"\)/);
  assert.doesNotMatch(handler, /startPaidCheckout\(/);
});

test("transaction reconciliation refreshes both payment history and My Sites after server-confirmed publication", () => {
  const start = workspace.indexOf("const reconcileTestPaymentTransaction = useCallback");
  const end = workspace.indexOf("useEffect(() => {\n    if (screen === \"test-payments\")", start);
  const reconcile = workspace.slice(start, end);
  assert.match(reconcile, /data\?\.payment === "verified" && data\?\.published === true/);
  assert.match(reconcile, /await loadTestPaymentTransactions\(\)/);
  assert.match(reconcile, /await loadSites\(\)/);
  assert.match(reconcile, /No new payment was created/);
  assert.match(reconcile, /do not pay again/);
});

test("publishing-plan recovery reloads open orders and fails closed when history is unavailable", () => {
  assert.match(workspace, /if \(screen === "publish-plans" \|\| screen === "test-payments"\)\s*\{\s*void loadTestPaymentTransactions\(\);\s*\}/);
  assert.match(workspace, /testPaymentLoading \|\| Boolean\(testPaymentError\) \|\| Boolean\(blockedPlanOrder\)/);
  assert.match(workspace, /Order status unavailable — retry check/);
  assert.match(workspace, /testPaymentError && <div className="studio-alert" role="alert">[\s\S]*?Retry order check/);
  assert.match(workspace, /Resolve existing order first/);
  const checkoutStart = workspace.indexOf("const startPaidCheckout = async (plan)");
  const checkoutEnd = workspace.indexOf("const renameSite = async (site)", checkoutStart);
  const checkout = workspace.slice(checkoutStart, checkoutEnd);
  assert.doesNotMatch(checkout, /setBlockedPlanOrder\(null\)/);
  assert.match(checkout, /Razorpay Test Mode checkout could not be started[\s\S]*?void loadTestPaymentTransactions\(\);/);
});

test("plan entry starts in an unknown/loading state and checkout refuses to start until history is checked", () => {
  assert.match(workspace, /const \[testPaymentLoading, setTestPaymentLoading\] = useState\(true\)/);
  assert.match(workspace, /if \(next === "publish-plans" \|\| next === "test-payments"\) setTestPaymentLoading\(true\)/);
  assert.match(workspace, /setTestPaymentLoading\(true\);\s*setScreen\("publish-plans"\)/);
  assert.match(workspace, /checkoutBusy \|\| testPaymentLoading \|\| Boolean\(testPaymentError\)/);
  assert.match(workspace, /setTestPaymentLoading\(true\); setScreen\("publish-plans"\)/);
});


test("late webhook processing cannot revive a definitively failed Test Mode order", async () => {
  // This endpoint accepts only order.paid, not payment.failed browser/provider
  // notifications. Its parser requires a paid order and a captured payment.
  assert.match(webhookCore, /if \(payload\.event !== "order\.paid"\)/);
  assert.match(webhookCore, /if \(order\.status !== "paid"\)/);
  assert.match(webhookCore, /payment\.status !== "captured" \|\| payment\.captured !== true/);
  // Finalization is limited to a still-created order (or an already-paid,
  // same-payment idempotent replay); failed rows cannot be promoted.
  assert.match(migration, /if\s+v_order\.status\s*=\s*'paid'\s+then[\s\S]*?if\s+v_order\.status\s*<>\s*'created'\s+then/i);
  const shared = await readFile(new URL("../../supabase/functions/_shared/claimed-base-order.ts", import.meta.url), "utf8");
  assert.match(testOrderFunction, /createClaimedBaseOrder\("test", admin, order/);
  assert.doesNotMatch(testOrderFunction, /\.rpc\("fail_site_test_payment_order"/);
  assert.match(shared, /if \(!result\.ok\) return await uncertain\(\)/);
  assert.match(shared, /mark_site_test_payment_order_provider_unknown/);
  assert.match(shared, /orderRecordId: order\.order_id, reconciliationRequired: true/);
  assert.match(testOrderFunction, /order\.order_status === "provider_unknown" \|\| order\.order_status === "requesting"/);
  assert.ok(webhook.indexOf("record_site_test_payment_webhook_evidence") < webhook.indexOf("fulfill_site_test_payment_webhook_evidence"));
});

test("publishing and billing pages explain paid plan benefits before selecting a plan", () => {
  const benefits = workspace.slice(workspace.indexOf("function PublishingPlanBenefits()"), workspace.indexOf("const clone ="));
  for (const term of ["one website", "selected template", "shareable public website link", "without paying for each update", "no automatic renewal", "public access pauses", "saved content remains available to edit", "cannot be transferred", "custom domain is not included"]) {
    assert.ok(benefits.includes(term), "Missing customer-facing term: " + term);
  }
  for (const [start, end] of [['if (screen === "publish-plans" && activeDraft)', 'if (screen === "test-payments"'], ['if (screen === "billing")', null]]) {
    const offset = workspace.indexOf(start);
    assert.ok(offset >= 0);
    const page = workspace.slice(offset, end ? workspace.indexOf(end, offset) : undefined);
    assert.ok(page.indexOf("<PublishingPlanBenefits/>") >= 0);
    assert.ok(page.indexOf("<PublishingPlanBenefits/>") < page.indexOf("PUBLISHING_PLANS.map"));
  }
});

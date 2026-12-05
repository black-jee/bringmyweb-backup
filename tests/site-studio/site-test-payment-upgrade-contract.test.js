import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("upgrade checkout endpoints authenticate owners and keep amounts server-derived", async () => {
  const [create, verify, reconcile] = await Promise.all([
    read("../../supabase/functions/create-site-test-payment-upgrade-order/index.ts"),
    read("../../supabase/functions/verify-site-test-payment-upgrade/index.ts"),
    read("../../supabase/functions/reconcile-site-test-payment-upgrade-order/index.ts"),
  ]);
  assert.match(create, /authorization\.match\(\/\^Bearer\\s\+/);
  assert.match(verify, /authorization\.match\(\/\^Bearer\\s\+/);
  assert.match(create, /reserve_site_test_payment_upgrade_order/);
  assert.match(create, /Number\(order\.amount_minor\)/);
  assert.doesNotMatch(create, /body\.(amount|credit|sourcePlan|sourceAmount)/);
  assert.match(verify, /verifyRazorpayCheckoutSignature/);
  assert.match(verify, /payment\.status !== "captured" \|\| payment\.captured !== true/);
  assert.match(verify, /record_site_test_payment_upgrade_evidence/);
  assert.match(verify, /fulfill_site_test_payment_upgrade_evidence/);
  assert.match(reconcile, /get_site_test_payment_upgrade_reconciliation_context/);
  assert.match(reconcile, /reconcile_site_test_payment_upgrade_provider_order/);
  assert.match(reconcile, /provider_reconciliation_temporarily_unavailable/);
  assert.doesNotMatch(reconcile, /return reply\((?!origin,)/, "every reconciliation response must preserve the request origin for CORS");
});

test("upgrade webhook verifies original bytes before parsing and records evidence before fulfillment", async () => {
  const webhook = await read("../../supabase/functions/razorpay-test-payment-upgrade-webhook/index.ts");
  const signatureCheck = webhook.indexOf("verifyRazorpayWebhookSignature(rawBody, signature, secret)");
  const parse = webhook.indexOf("parseRazorpayOrderPaidEnvelope(");
  const evidence = webhook.indexOf("record_site_test_payment_upgrade_evidence");
  const fulfill = webhook.indexOf("fulfill_site_test_payment_upgrade_evidence");
  assert.ok(signatureCheck >= 0 && parse > signatureCheck);
  assert.ok(evidence > parse && fulfill > evidence);
  assert.match(webhook, /upgrade_order_reconciliation_pending/);
  assert.match(webhook, /p_verification_source: "webhook"/);
});

test("provider API transport allows only Test Mode orders and payment reads", async () => {
  const helper = await read("../../supabase/functions/_shared/razorpay-provider-core.js");
  assert.ok(helper.includes("orders\\/order_"));
  assert.ok(helper.includes("orders\\?count=100"));
  assert.match(helper, /razorpay_api_path_not_allowed/);
  assert.match(helper, /rzp_test_/);
});

test("upgrade SQL is complete, deduplicated and service-role restricted", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql");
  assert.match(sql, /APPROVAL-GATED COMPONENT/);
  assert.match(sql, /Do not apply this component separately/);
  assert.equal((sql.match(/create or replace function public\.reconcile_site_test_payment_upgrade_provider_order/g) || []).length, 1);
  assert.match(sql, /p_provider_order_id !~ '\^order_\[A-Za-z0-9_\-\]\{1,120\}\$'/);
  assert.match(sql, /get_site_test_payment_upgrade_reconciliation_context/);
  assert.match(sql, /get_site_test_payment_upgrade_webhook_context/);
  assert.match(sql, /record_site_test_payment_upgrade_evidence/);
  assert.doesNotMatch(sql, /unique\s*\(\s*upgrade_order_id\s*,\s*provider_payment_id\s*\)/i);
  assert.match(sql, /e\.provider_payment_id\s*=\s*p_provider_payment_id[\s\S]*?e\.upgrade_order_id\s*<>\s*v_order\.id/);
  assert.match(sql, /if v_order\.status='paid'[\s\S]*?provider_payment_id is distinct from v_event\.provider_payment_id/);
  assert.match(sql, /fulfill_site_test_payment_upgrade_evidence/);
  assert.match(sql, /processing_status='processed'[\s\S]*?processed_at=coalesce/);
  assert.doesNotMatch(sql, /status in \('reserved','provider_unknown','created','paid','failed','abandoned'\)/);
  assert.match(sql, /grant execute on function public\.reconcile_site_test_payment_upgrade_provider_order[\s\S]*?to service_role/i);
  assert.match(sql, /grant execute on function public\.fulfill_site_test_payment_upgrade_evidence[\s\S]*?to service_role/i);
  assert.doesNotMatch(sql, /or p_provider_order_id !~ '\^order_[^\n]*\n--/);
});

test("billing page only loads owner payment history behind its release flag", async () => {
  const workspace = await read("../../src/site-studio/SiteStudioWorkspace.jsx");
  assert.match(workspace, /SITE_BILLING_HISTORY_ENABLED/);
  assert.match(workspace, /get_my_site_publishing_payment_history/);
  assert.match(workspace, /Payment history/);
  assert.match(workspace, /provider_order_reference_masked/);
  assert.match(workspace, /provider_payment_reference_masked/);
  assert.match(workspace, /Downloadable tax invoices are not available/);
});

test("customer payment-history proposal is owner-scoped and read-only", async () => {
  const sql = await read("../../supabase/validation/site_publishing_payment_history_rpc_proposal.sql");
  assert.match(sql, /APPROVAL-GATED COMPONENT/);
  assert.match(sql, /Do not apply this component separately/);
  assert.match(sql, /security definer/);
  assert.match(sql, /o\.owner_user_id = v_owner/);
  assert.match(sql, /p\.owner_user_id = v_owner/);
  assert.match(sql, /provider_order_reference_masked/);
  assert.match(sql, /provider_payment_reference_masked/);
  assert.match(sql, /private\.site_test_payment_upgrade_orders o/);
  assert.match(sql, /o\.amount_due_minor::integer as amount_minor/);
  assert.match(sql, /'upgrade'::text as order_kind/);
  assert.doesNotMatch(sql, /\b(insert into|update|delete from)\b/i);
  assert.match(sql, /grant execute on function public\.get_my_site_publishing_payment_history/);
});

test("first-launch workspace exposes per-website billing and contextual support actions", async () => {
  const [workspace, siteCard] = await Promise.all([
    read("../../src/site-studio/SiteStudioWorkspace.jsx"),
    read("../../src/site-studio/refresh/StudioSiteCard.jsx"),
  ]);
  assert.match(siteCard, /Billing &amp; plans/);
  assert.match(siteCard, /Report a problem/);
  assert.match(workspace, /initialProjectId=\{supportProjectId\}/);
  assert.match(workspace, /billing_plan_id/);
  assert.match(workspace, /Time remaining:/);
  assert.match(workspace, /Latest recorded plan amount:/);
  assert.match(workspace, /Latest payment recorded:/);
  assert.match(workspace, /No automatic renewal/);
  assert.match(workspace, /Manage this website/);
});

test("upgrade checkout confirms the authoritative Razorpay order amount when a quote moves", async () => {
  const workspace = await read("../../src/site-studio/SiteStudioWorkspace.jsx");
  assert.match(workspace, /order\.amount !== dueMinor/);
  assert.match(workspace, /Credit locked into this order/);
  assert.match(workspace, /Exact amount in the existing Razorpay order/);
  assert.match(workspace, /checkout was not opened/);
  assert.match(workspace, /amountMinor: order\.amount/);
});

test("definitively rejected upgrade reservations are cleared for safe retry", async () => {
  const [edge, workspace] = await Promise.all([
    read("../../supabase/functions/create-site-test-payment-upgrade-order/index.ts"),
    read("../../src/site-studio/SiteStudioWorkspace.jsx"),
  ]);
  assert.match(edge, /order\.order_status === "failed"[\s\S]*?terminal: true/);
  assert.match(workspace, /errorPayload\.terminal === true/);
  assert.match(workspace, /window\.localStorage\.removeItem\(storageKey\)/);
});

test("idempotent upgrade retries recover paid orders and release only definitively failed reservations", async () => {
  const [edge, workspace] = await Promise.all([
    read("../../supabase/functions/create-site-test-payment-upgrade-order/index.ts"),
    read("../../src/site-studio/SiteStudioWorkspace.jsx"),
  ]);
  assert.match(edge, /order\.order_status === "paid"/);
  assert.match(edge, /status: "paid"/);
  assert.match(edge, /order\.order_status === "failed"/);
  assert.match(edge, /terminal: true/);
  assert.match(workspace, /order\?\.status === "paid"/);
  assert.match(workspace, /await reconcileUpgradePayment\(order\.orderRecordId\)/);
});

test("internal proration arithmetic helper is not directly executable by API roles", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_quote_proposal.sql");
  assert.match(sql, /revoke all on function private\.calculate_site_upgrade_proration\(bigint,bigint,bigint,bigint\)/);
  assert.match(sql, /from public,\s*anon,\s*authenticated,\s*service_role/);
});

test("upgrade finalizer accepts a newer publication version of the same template", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql");
  const start = sql.indexOf("create or replace function public.fulfill_site_test_payment_upgrade_evidence");
  const end = sql.indexOf("$function$;", start);
  const finalizer = sql.slice(start, end);
  assert.match(finalizer, /version\.id=v_publication\.version_id/);
  assert.match(finalizer, /v_version\.package_id is distinct from v_order\.package_id/);
  assert.doesNotMatch(finalizer, /v_publication\.version_id is distinct from v_order\.published_version_id/);
  assert.doesNotMatch(finalizer, /v_version\.package_version is distinct from v_order\.package_version/);
  assert.doesNotMatch(finalizer, /v_version\.schema_version is distinct from v_order\.schema_version/);
});

test("upgrade finalizer qualifies billing ownership columns against output variables", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql");
  const start = sql.indexOf("create or replace function public.fulfill_site_test_payment_upgrade_evidence");
  const end = sql.indexOf("$function$;", start);
  const finalizer = sql.slice(start, end);
  assert.match(finalizer, /update public\.site_billing_accounts as billing/);
  assert.match(finalizer, /where billing\.project_id=v_order\.project_id/);
  assert.match(finalizer, /and billing\.owner_user_id=v_order\.owner_user_id/);
});

test("captured upgrade fulfillment is not blocked by disabling future Test Mode orders", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql");
  const start = sql.indexOf("create or replace function public.fulfill_site_test_payment_upgrade_evidence");
  assert.ok(start >= 0);
  const finalizer = sql.slice(start);
  assert.doesNotMatch(finalizer, /site_test_payment_lane_settings/);
  assert.doesNotMatch(finalizer, /site_preview_publishing_release_ready/);
});

test("new upgrade reservations respect the Site Studio schema-installation barrier", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql");
  assert.match(sql, /private\.site_studio_schema_installation_ready\(\)/);
  assert.match(sql, /raise exception 'site_studio_schema_not_ready'/);
  const reserveStart = sql.indexOf("create or replace function public.reserve_site_test_payment_upgrade_order");
  const reserveEnd = sql.indexOf("$function$;", reserveStart);
  const reserve = sql.slice(reserveStart, reserveEnd);
  const retryLookupIndex = reserve.indexOf("o.client_request_id=p_client_request_id");
  const schemaGateIndex = reserve.indexOf("private.site_studio_schema_installation_ready");
  assert.ok(retryLookupIndex >= 0 && schemaGateIndex > retryLookupIndex);
});

test("upgrade reservation binds each idempotency key to exactly one target plan", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql");
  const edge = await read("../../supabase/functions/create-site-test-payment-upgrade-order/index.ts");
  assert.match(sql, /v_existing\.target_plan_id is distinct from p_target_plan_id/);
  assert.match(sql, /test_payment_upgrade_idempotency_conflict/);
  assert.match(edge, /"test_payment_upgrade_idempotency_conflict"/);
});

test("customer payment history uses stable order IDs despite masked receipt collisions", async () => {
  const [sql, workspace] = await Promise.all([
    read("../../supabase/validation/site_publishing_payment_history_rpc_proposal.sql"),
    read("../../src/site-studio/SiteStudioWorkspace.jsx"),
  ]);
  assert.match(sql, /order_id uuid/);
  assert.match(sql, /o\.id as order_id/);
  assert.match(workspace, /item\.order_kind \+ ":" \+ item\.order_id/);
});

test("customer payment history distinguishes checkout preparation and provider uncertainty", async () => {
  const [sql, workspace] = await Promise.all([
    read("../../supabase/validation/site_publishing_payment_history_rpc_proposal.sql"),
    read("../../src/site-studio/SiteStudioWorkspace.jsx"),
  ]);
  assert.match(sql, /o\.status = 'provider_unknown' then 'checking_payment'/);
  assert.match(sql, /o\.status = 'created' then 'awaiting_payment'/);
  assert.match(sql, /o\.status = 'reserved' then 'preparing'/);
  assert.match(workspace, /Checking payment with provider/);
  assert.match(workspace, /Awaiting payment/);
  assert.match(workspace, /Preparing checkout/);
});

test("proration quote requires the matching paid source order and payment evidence", async () => {
  const sql = await read("../../supabase/validation/site_test_payment_upgrade_quote_proposal.sql");
  assert.match(sql, /private\.site_publishing_orders source_order/);
  assert.match(sql, /private\.site_test_payment_orders source_test_order/);
  assert.match(sql, /source_test_order\.verification_status = 'verified'/);
  assert.match(sql, /private\.site_test_payment_webhook_events source_evidence/);
  assert.match(sql, /source_evidence\.processing_status = 'processed'/);
  assert.match(sql, /source_evidence\.verification_source in \('checkout_api','webhook','reconciliation_api'\)/);
  assert.match(sql, /private\.site_test_payment_upgrade_orders prior_upgrade/);
  assert.match(sql, /prior_upgrade\.target_plan_id = v_billing\.billing_plan_id/);
  assert.match(sql, /prior_upgrade\.provider_payment_id = v_billing\.razorpay_payment_id/);
  assert.match(sql, /source_order\.status = 'paid'/);
  assert.match(sql, /source_order\.provider_order_id = v_billing\.razorpay_order_id/);
  assert.match(sql, /source_order\.provider_payment_id = v_billing\.razorpay_payment_id/);
  assert.match(sql, /test_payment_upgrade_source_payment_evidence_missing/);
});

test("upgrade reconciliation recovers paid orders and searches Razorpay by exact receipt", async () => {
  const [sql, endpoint] = await Promise.all([
    read("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql"),
    read("../../supabase/functions/reconcile-site-test-payment-upgrade-order/index.ts"),
  ]);
  assert.match(sql, /o\.status in \('reserved','provider_unknown','created','paid'\)/);
  assert.match(endpoint, /context\.order_status === "paid"/);
  assert.match(endpoint, /payment: "captured"/);
  assert.match(endpoint, /entitlement: "applied"/);
  assert.match(endpoint, /receipt: context\.receipt/);
});

test("closing upgrade checkout reconciles the same provider order and never treats dismissal as failure", async () => {
  const workspace = await read("../../src/site-studio/SiteStudioWorkspace.jsx");
  assert.match(workspace, /Checkout closed\. We could not confirm the provider state yet/);
  assert.match(workspace, /await reconcileUpgradePayment\(order\.orderRecordId\)/);
  assert.match(workspace, /previous upgrade order is still open/);
  assert.match(workspace, /Resume same upgrade checkout/);
  assert.doesNotMatch(workspace, /ondismiss:[\s\S]{0,500}status:\s*["']abandoned["']/);
});

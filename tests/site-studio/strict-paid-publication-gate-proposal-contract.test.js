import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const [proposal, validation, checkout, paymentEvidenceMigration, orderMigration, expiryMigration, accountWriteGuardMigration, accountDeletionMigration, accountDeletionOrderGuardMigration, orderHistoryRetentionMigration, orderAnonymizationProposal] = await Promise.all([
  readFile(new URL("supabase/migrations/20261204094325_strict_paid_site_publication_gate.sql", root), "utf8"),
  readFile(new URL("docs/production/STRICT_PAID_PUBLICATION_GATE_VALIDATION.md", root), "utf8"),
  readFile(new URL("supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261130094238_restore_publication_project_lock_protocol.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261113100000_site_studio_active_account_write_guards.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261030090000_retry_safe_account_deletion.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261204094318_block_account_deletion_with_open_site_orders.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261127050232_site_publishing_order_history_retention.sql", root), "utf8"),
  readFile(new URL("supabase/migrations/20261204094348_anonymize_site_publishing_orders_on_account_deletion.sql", root), "utf8"),
]);

function routine(source, signature, nextSignature) {
  const start = source.indexOf(signature);
  assert.ok(start >= 0, `missing SQL routine: ${signature}`);
  const functionEnd = source.indexOf("$function$;", start);
  const dollarEnd = source.indexOf(String.fromCharCode(36, 36) + ";", start);
  const end = nextSignature
    ? source.indexOf(nextSignature, start)
    : [functionEnd, dollarEnd].filter((position) => position > start).sort((a, b) => a - b)[0] ?? -1;
  assert.ok(end > start, `unterminated SQL routine: ${signature}`);
  return source.slice(start, end);
}

test("paid predicate is strict, owner/project scoped, and uses a post-lock clock", () => {
  const predicate = routine(
    proposal,
    "create or replace function private.site_project_has_paid_publishing_entitlement(",
  );
  assert.match(predicate, /language sql\s+volatile\s+security definer/i);
  assert.match(predicate, /p_checked_at timestamptz/);
  assert.match(predicate, /p_checked_at is not null/);
  assert.match(predicate, /billing\.project_id = p_project_id[\s\S]*billing\.owner_user_id = p_owner_user_id/);
  assert.match(predicate, /billing_status = 'active'[\s\S]*currency = 'INR'[\s\S]*pricing_version = 'dimw-one-time-v1'/);
  assert.match(predicate, /publish_1_month' and billing\.amount_minor = 30000/);
  assert.match(predicate, /publish_3_months' and billing\.amount_minor = 70000/);
  assert.match(predicate, /publish_6_months' and billing\.amount_minor = 120000/);
  assert.match(predicate, /razorpay_order_id/);
  assert.match(predicate, /razorpay_payment_id/);
  assert.match(predicate, /last_payment_at is not null/);
  assert.match(predicate, /last_payment_at <= p_checked_at/);
  assert.match(predicate, /billing_period_start <= p_checked_at/);
  assert.match(predicate, /billing_period_end > p_checked_at/);
  assert.match(predicate, /razorpay_subscription_id is null[\s\S]*cancelled_at is null/);
  assert.match(predicate, /private\.site_publishing_orders as paid_order[\s\S]*paid_order\.status = 'paid'[\s\S]*paid_order\.provider_order_id = billing\.razorpay_order_id[\s\S]*paid_order\.provider_payment_id = billing\.razorpay_payment_id/);
  assert.match(predicate, /private\.site_publishing_payment_evidence as evidence[\s\S]*evidence\.processing_status = 'processed'[\s\S]*evidence\.event_created_at <= p_checked_at[\s\S]*evidence\.processed_at <= p_checked_at/);
  assert.ok(proposal.includes("revoke all on function private.site_project_has_paid_publishing_entitlement(uuid, uuid, timestamptz)"));
});

test("public publication RPC follows the shared owner-project-draft-project-row lock protocol before paid authorization", () => {
  const publish = routine(
    proposal,
    "create or replace function public.publish_site_version(",
  );
  const ownerGuard = publish.indexOf("private.is_active_account_for_write");
  const projectLookup = publish.indexOf("select draft.project_id into v_project_id");
  const projectMutex = publish.indexOf("'site-test-payment:'");
  const draftRowLock = publish.indexOf("select draft.* into v_draft");
  const projectRowLock = publish.indexOf("perform 1 from public.site_projects");
  const paidCheck = publish.indexOf("private.site_project_has_paid_publishing_entitlement");
  const versionInsert = publish.indexOf("insert into public.site_versions");
  const publicationInsert = publish.indexOf("insert into public.site_publications");

  assert.ok(ownerGuard >= 0 && projectLookup > ownerGuard);
  assert.ok(projectMutex > projectLookup && draftRowLock > projectMutex);
  assert.ok(projectRowLock > draftRowLock && paidCheck > projectRowLock);
  assert.ok(versionInsert > paidCheck && publicationInsert > paidCheck);
  const unlockedLookup = publish.slice(projectLookup, projectMutex);
  assert.doesNotMatch(unlockedLookup, /for update/i, "resolve project before taking the project mutex");
  assert.match(publish, /pg_catalog\.pg_advisory_xact_lock\([\s\S]*pg_catalog\.hashtextextended\('site-test-payment:'/);
  const accountWriteGuard = routine(accountWriteGuardMigration, "create or replace function private.is_active_account_for_write(");
  assert.match(accountWriteGuard, /pg_catalog\.hashtextextended\(v_user_id::text, 0\)/, "publication must use the same owner advisory-lock key as account deletion and payment finalization");
  assert.match(publish, /v_draft\.project_id is distinct from v_project_id/);
  assert.match(publish, /v_draft\.revision <> p_expected_revision/);
  const publicationTime = publish.indexOf("v_published_at := pg_catalog.clock_timestamp()");
  assert.ok(publicationTime > projectRowLock && publicationTime < paidCheck, "one post-lock timestamp must be captured before and supplied to paid authorization");
  assert.ok(publish.includes("private.site_project_has_paid_publishing_entitlement(v_project_id, v_user_id, v_published_at)"));
  assert.match(publish, /draft\.owner_user_id = v_user_id/);
  assert.match(publish, /project\.owner_user_id = v_user_id/);
  assert.match(publish, /release\.is_active/);
  assert.match(publish, /on conflict on constraint site_publications_pkey/i);
  assert.match(publish, /set search_path = ''/i);
  assert.match(proposal, /grant execute on function public\.publish_site_version\(uuid, bigint\) to authenticated/i);
});

test("validation document supersedes historical proposal-only wording and preserves concurrency requirements", () => {
  assert.match(proposal, /Production migration package module 6\/9[\s\S]*Replay-validated on disposable PostgreSQL 17/i);
  assert.match(validation, /Status: historical validation plan, superseded by the current Production reconciliation addendum/i);
  assert.match(validation, /Do not replay or reinstall them/i);
  assert.match(validation, /Current Production and validation reconciliation[\s\S]*20261204094657/i);
  assert.match(validation, /20 real two-session concurrency races/i);
  assert.match(validation, /Start publication while[\s\S]*paid period expire/i);
  assert.match(validation, /cancel_at_period_end = true/i);
  assert.match(validation, /Checkout guard is not an entitlement proof/i);
  assert.match(validation, /Active row with future period start[\s\S]*manual review/i);
  assert.match(validation, /historical pre-install statements above/i);
  assert.match(validation, /Do not install this proposal/i);
});


test("checkout migration preflights ambiguous requesting rows before tightening constraints", () => {
  const preflight = checkout.indexOf("do $preflight_request_timestamp$");
  const constraintDrop = checkout.indexOf("drop constraint if exists site_publishing_order_provider_refs_check");
  assert.ok(preflight >= 0 && constraintDrop > preflight, "ambiguous requesting rows must be checked before replacing the constraint");
  const preflightSql = checkout.slice(preflight, constraintDrop);
  assert.ok(preflightSql.includes("status = 'requesting'") && preflightSql.includes("provider_request_started_at is null"));
  assert.match(checkout.slice(preflight, constraintDrop), /requesting_site_publishing_orders_missing_provider_start_time_require_manual_review/);
});

test("checkout locks and classifies existing billing before order creation", () => {
  const start = checkout.indexOf("create or replace function public.create_site_publishing_order(");
  const end = checkout.indexOf("$function$;", start);
  assert.ok(start >= 0 && end > start, "checkout function must exist");
  const createOrder = checkout.slice(start, end);
  const ownerLock = createOrder.indexOf("private.is_active_account_for_write");
  const sharedProjectMutex = createOrder.indexOf("'site-test-payment:'");
  const projectRowLock = createOrder.indexOf("for update");
  const checkoutMutex = createOrder.indexOf("'site-publishing-order:'");
  const billingRowLock = createOrder.indexOf("from public.site_billing_accounts b");
  const orderLookup = createOrder.indexOf("from private.site_publishing_orders o");
  const newOrderInsert = createOrder.indexOf("insert into private.site_publishing_orders");
  assert.ok(ownerLock >= 0 && sharedProjectMutex > ownerLock && projectRowLock > sharedProjectMutex);
  assert.ok(checkoutMutex > projectRowLock && orderLookup > checkoutMutex);
  assert.ok(billingRowLock > orderLookup && newOrderInsert > billingRowLock);
  const orderStateCapture = createOrder.indexOf("v_has_existing_order := found;");
  const paidRecovery = createOrder.indexOf("if v_has_existing_order and v_order.status = 'paid'");
  assert.ok(orderStateCapture > orderLookup && orderStateCapture < billingRowLock, "capture order lookup before billing SELECT overwrites PL/pgSQL FOUND");
  assert.ok(paidRecovery > orderStateCapture && paidRecovery < billingRowLock, "paid idempotent orders must recover before active-billing rejection");
  assert.match(createOrder, /if v_has_existing_order then[\s\S]*publishing_order_plan_change_blocked/);
  assert.match(createOrder, /pg_advisory_xact_lock\([\s\S]*hashtextextended\('site-test-payment:'/);
  assert.match(createOrder, /pg_advisory_xact_lock\([\s\S]*hashtextextended\('site-publishing-order:'/);
  assert.match(createOrder, /for update;/i);
  assert.match(createOrder, /pg_catalog\.clock_timestamp\(\)/);
  assert.match(createOrder, /billing_status = 'active'[\s\S]*billing_period_end > v_checked_at/);
  assert.match(createOrder, /pricing_version = 'dimw-one-time-v1'/);
  assert.match(createOrder, /billing_period_start is not null/);
  assert.match(createOrder, /billing_period_end is not null/);
  assert.match(createOrder, /billing_period_start <= v_checked_at/);
  assert.match(createOrder, /razorpay_order_id[\s\S]*razorpay_payment_id[\s\S]*last_payment_at[\s\S]*last_payment_at <= v_checked_at/);
  const paidOrderEvidence = createOrder.indexOf("from private.site_publishing_orders as paid_order");
  const paidStatus = createOrder.indexOf("paid_order.status = 'paid'", paidOrderEvidence);
  const evidenceJoin = createOrder.indexOf("join private.site_publishing_payment_evidence as evidence", paidOrderEvidence);
  const evidenceProcessed = createOrder.indexOf("evidence.processing_status = 'processed'", evidenceJoin);
  const evidenceEventTime = createOrder.indexOf("evidence.event_created_at <= v_checked_at", evidenceProcessed);
  const evidenceProcessedTime = createOrder.indexOf("evidence.processed_at <= v_checked_at", evidenceEventTime);
  assert.ok(paidOrderEvidence >= 0 && evidenceJoin > paidOrderEvidence && paidStatus > evidenceJoin);
  assert.ok(evidenceProcessed > evidenceJoin && evidenceEventTime > evidenceProcessed && evidenceProcessedTime > evidenceEventTime, "paid billing shape must be backed by processed, time-bounded payment evidence");
  assert.match(createOrder, /billing_record_manual_review_required/);
  assert.match(createOrder, /site_publishing_already_active/);
  assert.match(createOrder, /billing_status = 'trialing'[\s\S]*checkout/);
});

test("checkout migration reuses retry-safety unique indexes instead of duplicating them", () => {
  assert.ok(checkout.includes("prerequisite retry-safety migration already creates the equivalent") && checkout.includes("Do not create duplicate indexes"));
  assert.doesNotMatch(checkout, /create unique index if not exists site_publishing_orders_(client_request|one_open)/i);
});


test("publication evidence predicate matches the installed payment-ledger schema and fulfillment lifecycle", () => {
  const orderTable = orderMigration.slice(
    orderMigration.indexOf("create table private.site_publishing_orders"),
    orderMigration.indexOf(");", orderMigration.indexOf("create table private.site_publishing_orders")) + 2,
  );
  for (const column of ["id uuid", "project_id uuid", "owner_user_id uuid", "plan_id text", "amount_minor integer", "currency text", "provider_order_id text", "provider_payment_id text", "status text", "paid_at timestamptz"]) {
    assert.ok(orderTable.includes(column), `paid-order schema missing ${column}`);
  }

  const evidenceTable = paymentEvidenceMigration.slice(
    paymentEvidenceMigration.indexOf("create table private.site_publishing_payment_evidence"),
    paymentEvidenceMigration.indexOf(");", paymentEvidenceMigration.indexOf("create table private.site_publishing_payment_evidence")) + 2,
  );
  for (const column of ["order_id uuid", "provider_order_id text", "provider_payment_id text", "amount_minor integer", "currency text", "event_created_at timestamptz", "processing_status text", "processed_at timestamptz"]) {
    assert.ok(evidenceTable.includes(column), `payment-evidence schema missing ${column}`);
  }

  const fulfill = routine(paymentEvidenceMigration, "create or replace function public.fulfill_site_publishing_payment_evidence(");
  const finalizer = fulfill.indexOf("public.complete_site_publishing_order(");
  const markProcessed = fulfill.indexOf("set processing_status = 'processed'");
  assert.ok(finalizer >= 0 && markProcessed > finalizer, "evidence must be marked processed only after entitlement finalization succeeds");
  assert.match(fulfill, /processed_at = coalesce\(processed_at, statement_timestamp\(\)\)/);
});

test("Production entitlement expiry worker shares the owner lock before billing mutation", () => {
  const expiry = routine(expiryMigration, "create or replace function public.expire_site_publication_entitlements(");
  const ownerLock = expiry.indexOf("pg_advisory_xact_lock(");
  const projectLock = expiry.indexOf("'site-test-payment:'");
  const billingRowLock = expiry.indexOf("select billing.* into v_billing");
  const billingWrite = expiry.indexOf("update public.site_billing_accounts billing");
  assert.ok(ownerLock >= 0 && projectLock > ownerLock, "expiry must acquire owner then project lock");
  assert.ok(billingRowLock > projectLock && billingWrite > billingRowLock, "expiry must lock and recheck billing before mutation");
  assert.match(expiry, /where billing\.project_id = v_candidate\.project_id/);
  assert.match(proposal, /private\.is_active_account_for_write\(\)/);

  const finalizer = routine(paymentEvidenceMigration, "create or replace function public.complete_site_publishing_order(");
  const finalizerOwnerLock = finalizer.indexOf("pg_advisory_xact_lock(hashtextextended(v_lock_owner_id::text, 0))");
  const finalizerProjectLock = finalizer.indexOf("'site-test-payment:'");
  const orderRowLock = finalizer.indexOf("for update;");
  const billingMutation = finalizer.indexOf("insert into public.site_billing_accounts");
  assert.ok(finalizerOwnerLock >= 0 && finalizerProjectLock > finalizerOwnerLock);
  assert.ok(orderRowLock > finalizerProjectLock && billingMutation > orderRowLock, "payment finalizer must serialize before billing mutation");
  assert.ok(paymentEvidenceMigration.includes("revoke all on function public.complete_site_publishing_order(text,text,integer,text)\n  from public, anon, authenticated;"));
  assert.ok(paymentEvidenceMigration.includes("grant execute on function public.complete_site_publishing_order(text,text,integer,text)\n  to service_role;"));
  assert.ok(paymentEvidenceMigration.includes("revoke all on function public.record_site_publishing_payment_evidence(\n  text,text,text,integer,text,timestamptz,text,text\n) from public, anon, authenticated;"));
  assert.ok(paymentEvidenceMigration.includes("grant execute on function public.record_site_publishing_payment_evidence(\n  text,text,text,integer,text,timestamptz,text,text\n) to service_role;"));
  assert.ok(paymentEvidenceMigration.includes("revoke all on function public.fulfill_site_publishing_payment_evidence(text)\n  from public, anon, authenticated;"));
  assert.ok(paymentEvidenceMigration.includes("grant execute on function public.fulfill_site_publishing_payment_evidence(text)\n  to service_role;"));
});


test("provider order attach and definite-failure transitions share owner-project locks", () => {
  const attach = routine(checkout, "create or replace function public.attach_site_publishing_provider_order(");
  const fail = routine(checkout, "create or replace function public.fail_site_publishing_order(");
  for (const [name, body] of [["attach", attach], ["fail", fail]]) {
    const ownerLookup = body.indexOf("select o.owner_user_id, o.project_id");
    const ownerLock = body.indexOf("hashtextextended(v_owner_id::text, 0)");
    const projectLock = body.indexOf("'site-test-payment:'");
    const orderMutation = body.indexOf("update private.site_publishing_orders");
    assert.ok(ownerLookup >= 0 && ownerLock > ownerLookup && projectLock > ownerLock, name + " must resolve first then lock owner and project");
    assert.ok(orderMutation > projectLock, name + " must mutate order only after shared locks");
    assert.match(body, /o\.owner_user_id = v_owner_id/);
    assert.match(body, /o\.project_id = v_project_id/);
    assert.match(body, /security definer[\s\S]*set search_path = ''/i);
  }
  assert.match(attach, /status in \('requesting', 'provider_unknown'\)/);
  assert.match(attach, /status in \('created', 'paid'\)/);
  assert.match(fail, /status = 'requesting'/);
  assert.match(fail, /paid_at is null/);
  assert.match(checkout, /revoke all on function public\.attach_site_publishing_provider_order\(uuid, text\)[\s\S]*from public, anon, authenticated/i);
  assert.match(checkout, /grant execute on function public\.attach_site_publishing_provider_order\(uuid, text\)[\s\S]*to service_role/i);
  assert.match(checkout, /revoke all on function public\.fail_site_publishing_order\(uuid\)[\s\S]*from public, anon, authenticated/i);
  assert.match(checkout, /grant execute on function public\.fail_site_publishing_order\(uuid\)[\s\S]*to service_role/i);
});


test("legacy provider-request claim and unknown transitions use shared owner-project locks", () => {
  const claim = routine(checkout, "create or replace function public.claim_site_publishing_provider_request(");
  const unknown = routine(checkout, "create or replace function public.mark_site_publishing_order_provider_unknown(");
  for (const [name, body] of [["claim", claim], ["provider-unknown", unknown]]) {
    const ownerLookup = body.indexOf("select o.owner_user_id, o.project_id");
    const ownerLock = body.indexOf("hashtextextended(v_owner_id::text, 0)");
    const projectLock = body.indexOf("'site-test-payment:'");
    const orderMutation = body.indexOf("update private.site_publishing_orders");
    assert.ok(ownerLookup >= 0 && ownerLock > ownerLookup && projectLock > ownerLock, name + " must resolve first then lock owner and project");
    assert.ok(orderMutation > projectLock, name + " must mutate order only after shared locks");
    assert.match(body, /o\.owner_user_id = v_owner_id/);
    assert.match(body, /o\.project_id = v_project_id/);
    assert.match(body, /security definer[\s\S]*set search_path = ''/i);
  }
  assert.match(claim, /status = 'pending'/);
  assert.match(claim, /status = 'requesting'/);
  const ownerLock = claim.indexOf("hashtextextended(v_owner_id::text, 0)");
  const accountCheck = claim.indexOf("from auth.users account");
  const projectLock = claim.indexOf("'site-test-payment:'");
  assert.ok(accountCheck > ownerLock && accountCheck < projectLock, "provider request claim must recheck account state after owner lock and before project lock");
  assert.match(claim, /account_suspended/);
  assert.match(claim, /private\.account_deletion_jobs/);
  assert.match(unknown, /status in \('requesting', 'pending'\)/);
  assert.match(checkout, /revoke all on function public\.claim_site_publishing_provider_request\(uuid\)[\s\S]*from public, anon, authenticated/i);
  assert.match(checkout, /grant execute on function public\.claim_site_publishing_provider_request\(uuid\)[\s\S]*to service_role/i);
  assert.match(checkout, /revoke all on function public\.mark_site_publishing_order_provider_unknown\(uuid\)[\s\S]*from public, anon, authenticated/i);
  assert.match(checkout, /grant execute on function public\.mark_site_publishing_order_provider_unknown\(uuid\)[\s\S]*to service_role/i);
});


test("account deletion preparation serializes with checkout and payment using the shared owner lock", () => {
  const deletion = routine(accountDeletionMigration, "create or replace function public.prepare_account_deletion(");
  const ownerLock = deletion.indexOf("pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0))");
  const deletionJobInsert = deletion.indexOf("insert into private.account_deletion_jobs");
  const relationalCleanup = deletion.indexOf("delete from public.payment_evidence");
  assert.ok(ownerLock >= 0 && deletionJobInsert > ownerLock, "deletion barrier must be committed under the shared owner lock");
  assert.ok(relationalCleanup > deletionJobInsert, "deletion job must exist before account data cleanup begins");
  assert.match(deletion, /platform owner accounts are protected/);
  assert.match(checkout, /hashtextextended\(v_owner_id::text, 0\)/);
  assert.match(paymentEvidenceMigration, /hashtextextended\(v_lock_owner_id::text, 0\)/);
  assert.match(paymentEvidenceMigration, /account_deletion_jobs/);
  assert.match(paymentEvidenceMigration, /account_unavailable/);
});


test("account deletion blocks unresolved Site Studio provider orders under the shared owner lock", () => {
  const deletion = routine(accountDeletionOrderGuardMigration, "create or replace function public.prepare_account_deletion(");
  const ownerLock = deletion.indexOf("pg_catalog.pg_advisory_xact_lock(");
  const ownerLockKey = deletion.indexOf("pg_catalog.hashtextextended(p_user_id::text, 0)", ownerLock);
  const openOrderCheck = deletion.indexOf("from private.site_publishing_orders publishing_order");
  const jobInsert = deletion.indexOf("insert into private.account_deletion_jobs");
  assert.ok(ownerLock >= 0 && ownerLockKey > ownerLock && openOrderCheck > ownerLockKey && jobInsert > openOrderCheck);
  assert.match(deletion.slice(openOrderCheck, jobInsert), /site_publishing_payment_pending/);
  assert.match(deletion, /select job\.object_paths[\s\S]*for update/);
  assert.match(deletion, /status in \('requesting', 'provider_unknown', 'created'\)/);
  assert.match(deletion, /site_publishing_payment_pending/);
  assert.match(checkout, /hashtextextended\(v_owner_id::text, 0\)/);
  assert.match(checkout, /private\.account_deletion_jobs/);
});

test("account deletion retains Site Studio payment history while gating unresolved provider orders", () => {
  const deletion = routine(accountDeletionOrderGuardMigration, "create or replace function public.prepare_account_deletion(");
  assert.match(deletion, /private\.site_publishing_orders/);
  assert.match(deletion, /status in \('requesting', 'provider_unknown', 'created'\)/);

  // The old RESTRICT-FK removal proposal is superseded: it retained raw
  // customer UUIDs after deletion. Use the one-way SET NULL proposal instead.
  assert.match(orderHistoryRetentionMigration, /SUPERSEDED[\s\S]*do not apply/i);
  assert.match(orderAnonymizationProposal, /alter column project_id drop not null/i);
  assert.match(orderAnonymizationProposal, /alter column owner_user_id drop not null/i);
  assert.match(orderAnonymizationProposal, /foreign key \(project_id\) references public\.site_projects\(id\) on delete set null/i);
  assert.match(orderAnonymizationProposal, /foreign key \(owner_user_id\) references auth\.users\(id\) on delete set null/i);
  assert.match(orderAnonymizationProposal, /guard_site_publishing_order_anonymization/i);
  assert.match(paymentEvidenceMigration, /order_id uuid not null[\s\S]*references private\.site_publishing_orders\(id\) on delete restrict/i);

  assert.match(validation, /blocks self-service deletion when an order is/i);
  assert.match(validation, /No automatic provider-order void or refund workflow is included/i);
});

test("checkout migration defines exactly one lock-correct provider failure RPC", () => {
  const definitions = [...checkout.matchAll(/create or replace function public\.fail_site_publishing_order\(p_order_id uuid\)/gi)];
  assert.equal(definitions.length, 1, "a later duplicate definition must not overwrite the lock-correct RPC");
  assert.equal((checkout.match(/^\s*begin;/gim) || []).length, 1, "checkout migration must have one transaction start");
  assert.equal((checkout.match(/^\s*commit;/gim) || []).length, 1, "checkout migration must be atomic through its final commit");
  const fail = routine(checkout, "create or replace function public.fail_site_publishing_order(");
  const ownerLookup = fail.indexOf("select o.owner_user_id, o.project_id");
  const ownerLock = fail.indexOf("hashtextextended(v_owner_id::text, 0)");
  const projectLock = fail.indexOf("site-test-payment:");
  const update = fail.indexOf("update private.site_publishing_orders");
  assert.ok(ownerLookup >= 0 && ownerLock > ownerLookup);
  assert.ok(projectLock > ownerLock && update > projectLock);
  assert.match(fail, /o\.status = 'requesting'/);
  assert.match(fail, /o\.paid_at is null/);
});

test("account deletion payment barrier matches the live Production baseline schema", () => {
  assert.match(accountDeletionOrderGuardMigration, /auth\.jwt\(\) ->> 'role'[\s\S]*service_role/i);
  assert.match(accountDeletionOrderGuardMigration, /pg_catalog\.hashtextextended\(p_user_id::text, 0\)/i);
  assert.match(accountDeletionOrderGuardMigration, /private\.site_publishing_orders[\s\S]*requesting[\s\S]*provider_unknown[\s\S]*created/);
  assert.match(accountDeletionOrderGuardMigration, /private\.account_deletion_jobs/);
  for (const testingOnlyTable of ["public.organizers", "public.events", "public.registrations", "public.payment_evidence", "public.organizer_event_access", "public.audit_logs", "public.organizer_applications"]) {
    assert.ok(!accountDeletionOrderGuardMigration.includes(testingOnlyTable), `must not reference Testing001-only relation ${testingOnlyTable}`);
  }
  assert.match(accountDeletionOrderGuardMigration, /set search_path = ''/i);
});


test("payment evidence ingestion and fulfillment preserve the same owner-project-order-evidence lock order", () => {
  const record = routine(paymentEvidenceMigration, "create or replace function public.record_site_publishing_payment_evidence(");
  const fulfill = routine(paymentEvidenceMigration, "create or replace function public.fulfill_site_publishing_payment_evidence(");
  const finalizer = routine(paymentEvidenceMigration, "create or replace function public.complete_site_publishing_order(");

  const recordOwnerLock = record.indexOf("hashtextextended(v_lock_owner_id::text, 0)");
  const recordProjectLock = record.indexOf("'site-test-payment:'");
  const paymentMutex = record.indexOf("'razorpay-payment:'");
  const recordOrderLock = record.indexOf("for update;");
  const evidenceInsert = record.indexOf("insert into private.site_publishing_payment_evidence");
  assert.ok(recordOwnerLock >= 0 && recordProjectLock > recordOwnerLock);
  assert.ok(paymentMutex > recordProjectLock && recordOrderLock > paymentMutex);
  assert.ok(evidenceInsert > recordOrderLock, "evidence ingestion must lock and validate the immutable order before recording evidence");

  const fulfillOwnerLock = fulfill.indexOf("hashtextextended(v_owner_id::text, 0)");
  const fulfillProjectLock = fulfill.indexOf("'site-test-payment:'");
  const fulfillOrderLock = fulfill.indexOf("for update of o");
  const fulfillEvidenceLock = fulfill.indexOf("for update;", fulfillOrderLock);
  const complete = fulfill.indexOf("public.complete_site_publishing_order(");
  const processed = fulfill.indexOf("set processing_status = 'processed'");
  assert.ok(fulfillOwnerLock >= 0 && fulfillProjectLock > fulfillOwnerLock);
  assert.ok(fulfillOrderLock > fulfillProjectLock && fulfillEvidenceLock > fulfillOrderLock);
  assert.ok(complete > fulfillEvidenceLock && processed > complete, "fulfillment must lock order/evidence, finalize entitlement, then mark evidence processed");

  const finalizerOwnerLock = finalizer.indexOf("hashtextextended(v_lock_owner_id::text, 0)");
  const finalizerProjectLock = finalizer.indexOf("'site-test-payment:'");
  const finalizerOrderLock = finalizer.indexOf("for update;");
  const billingWrite = finalizer.indexOf("insert into public.site_billing_accounts");
  assert.ok(finalizerOwnerLock >= 0 && finalizerProjectLock > finalizerOwnerLock);
  assert.ok(finalizerOrderLock > finalizerProjectLock && billingWrite > finalizerOrderLock);
  const paidTimestamp = finalizer.indexOf("v_paid_at := pg_catalog.clock_timestamp()");
  const paidOrderWrite = finalizer.indexOf("paid_at = v_paid_at");
  const billingPeriodWrite = finalizer.indexOf("billing_period_start =");
  assert.ok(paidTimestamp > finalizerOrderLock, "paid timestamp must be captured only after the order row lock");
  assert.ok(paidOrderWrite > paidTimestamp && billingPeriodWrite > paidTimestamp);
  assert.match(finalizer, /v_paid_at \+ make_interval\(days => v_order\.duration_days\)/);
  assert.match(finalizer, /last_payment_at = v_paid_at[\s\S]*updated_at = v_paid_at/);
  assert.doesNotMatch(finalizer.slice(paidTimestamp), /now\(\)/, "entitlement dates must not use the transaction-start timestamp after lock waits");
  assert.match(record, /provider_event_id\) do nothing/);
  assert.match(record, /publishing_payment_event_id_collision/);
  assert.match(record, /publishing_payment_id_order_collision/);
  assert.match(fulfill, /account_unavailable|complete_site_publishing_order/);
});


test("payment evidence rejects provider timestamps more than five minutes in the future", () => {
  const record = routine(
    paymentEvidenceMigration,
    "create or replace function public.record_site_publishing_payment_evidence(",
  );
  assert.match(record, /p_event_created_at is null[\s\S]*p_event_created_at > pg_catalog\.statement_timestamp\(\) \+ interval '5 minutes'/);
  assert.match(record, /invalid_site_publishing_payment_evidence/);
  assert.match(proposal, /evidence\.event_created_at <= p_checked_at/);
});


test("anonymized paid orders retain late webhook evidence without restoring customer identity or entitlement", () => {
  const record = routine(
    paymentEvidenceMigration,
    "create or replace function public.record_site_publishing_payment_evidence(",
  );
  const fulfill = routine(
    paymentEvidenceMigration,
    "create or replace function public.fulfill_site_publishing_payment_evidence(",
  );
  const finalizer = routine(
    paymentEvidenceMigration,
    "create or replace function public.complete_site_publishing_order(",
  );

  assert.match(orderAnonymizationProposal, /foreign key \(owner_user_id\) references auth\.users\(id\) on delete set null/i);
  assert.match(orderAnonymizationProposal, /foreign key \(project_id\) references public\.site_projects\(id\) on delete set null/i);
  assert.match(paymentEvidenceMigration, /order_id uuid not null[\s\S]*references private\.site_publishing_orders\(id\) on delete restrict/i);
  assert.match(record, /v_order\.status not in \('created', 'paid'\)/);
  assert.match(record, /This permits durable evidence capture without inventing\/restoring identity/);
  assert.match(fulfill, /complete_site_publishing_order\(/);
  assert.match(finalizer, /where account\.id = v_lock_owner_id/);
  assert.match(finalizer, /raise exception 'account_unavailable'/);
});

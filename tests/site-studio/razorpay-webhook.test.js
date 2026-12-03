import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  canonicalRazorpayPaymentEvidence,
  parseRazorpayWebhookEnvelope,
  razorpayPaymentEvidenceHash,
  sha256Hex,
  verifyRazorpayWebhookSignature,
} from "../../supabase/functions/_shared/razorpay-webhook-core.js";

const migrationPath = new URL("../../supabase/migrations/20261124092716_site_billing_razorpay_webhook_ledger.sql", import.meta.url);
const processingMigrationPath = new URL("../../supabase/migrations/20261124093248_process_razorpay_webhook_events.sql", import.meta.url);
const activeProcessorMigrationPath = new URL("../../supabase/migrations/20261124121500_preserve_expired_billing_grace_state.sql", import.meta.url);
const deferredMigrationPath = new URL("../../supabase/migrations/20261124111323_defer_unlinked_razorpay_webhook_events.sql", import.meta.url);
const graceLifecycleMigrationPath = new URL("../../supabase/migrations/20261124121500_preserve_expired_billing_grace_state.sql", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const functionPath = new URL("../../supabase/functions/razorpay-webhook/index.ts", import.meta.url);
const configPath = new URL("../../supabase/config.toml", import.meta.url);

function sign(bytes, secret) {
  return createHmac("sha256", secret).update(bytes).digest("hex");
}

const validPayload = {
  event: "subscription.activated",
  created_at: 1795500000,
  payload: {
    subscription: { entity: { id: "sub_test_123" } },
  },
};

test("Razorpay HMAC verifies the exact raw bytes", async () => {
  const secret = "test-only-webhook-secret";
  const bytes = new TextEncoder().encode(JSON.stringify(validPayload));
  assert.equal(await verifyRazorpayWebhookSignature(bytes, sign(bytes, secret), secret), true);
  assert.equal(await sha256Hex(bytes), createHash("sha256").update(bytes).digest("hex"));
  const changed = new TextEncoder().encode(JSON.stringify({ ...validPayload, event: "subscription.cancelled" }));
  assert.equal(await verifyRazorpayWebhookSignature(changed, sign(bytes, secret), secret), false);
});


test("captured payment evidence hash is canonical and ignores mutable provider metadata", async () => {
  const payment = {
    id: "pay_evidence_123",
    order_id: "order_evidence_123",
    amount: 70000,
    currency: "INR",
    status: "captured",
    captured: true,
    created_at: 1795900000,
    fee: 1234,
    tax: 222,
    acquirer_data: { bank_transaction_id: "mutable" },
  };
  const canonical = {
    id: payment.id,
    order_id: payment.order_id,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    captured: payment.captured,
    created_at: payment.created_at,
  };
  assert.equal(canonicalRazorpayPaymentEvidence(payment), JSON.stringify(canonical));
  assert.equal(
    await razorpayPaymentEvidenceHash(payment),
    createHash("sha256").update(JSON.stringify(canonical)).digest("hex"),
  );
  assert.equal(
    await razorpayPaymentEvidenceHash({ ...payment, fee: 9999, acquirer_data: { bank_transaction_id: "changed" } }),
    await razorpayPaymentEvidenceHash(payment),
  );
  assert.notEqual(
    await razorpayPaymentEvidenceHash({ ...payment, amount: 71000 }),
    await razorpayPaymentEvidenceHash(payment),
  );
  assert.throws(() => canonicalRazorpayPaymentEvidence({ ...payment, captured: false }), /invalid_captured_payment_evidence/);
});

test("Razorpay HMAC rejects missing secrets and malformed signatures", async () => {
  const bytes = new TextEncoder().encode("{}");
  assert.equal(await verifyRazorpayWebhookSignature(bytes, "", "secret"), false);
  assert.equal(await verifyRazorpayWebhookSignature(bytes, "not-a-signature", "secret"), false);
  assert.equal(await verifyRazorpayWebhookSignature(bytes, "a".repeat(64), ""), false);
});

test("webhook envelope extracts only the subscription and payment identifiers", () => {
  const body = JSON.stringify({
    event: "subscription.charged",
    created_at: 1795500000,
    payload: {
      subscription: { entity: { id: "sub_test_456", status: "active", current_start: 1795000000, current_end: 1797600000 } },
      payment: { entity: { id: "pay_test_456", subscription_id: "sub_test_456" } },
    },
  });
  const event = parseRazorpayWebhookEnvelope(body, "evt_test_456");
  assert.deepEqual(event, {
    eventId: "evt_test_456",
    eventType: "subscription.charged",
    subscriptionId: "sub_test_456",
    paymentId: "pay_test_456",
    eventCreatedAt: new Date(1795500000 * 1000).toISOString(),
    billingPeriodStart: new Date(1795000000 * 1000).toISOString(),
    billingPeriodEnd: new Date(1797600000 * 1000).toISOString(),
    providerSubscriptionStatus: "active",
  });
});

test("subscription status in a webhook remains an event-time snapshot, not an inferred current state", () => {
  const body = JSON.stringify({
    event: "payment.captured",
    created_at: 1795500000,
    payload: {
      subscription: { entity: { id: "sub_snapshot", status: "pending", current_start: 1795000000, current_end: 1797600000 } },
      payment: { entity: { id: "pay_snapshot", subscription_id: "sub_snapshot", status: "captured" } },
    },
  });
  const event = parseRazorpayWebhookEnvelope(body, "evt_snapshot");
  // The subscription entity is the event-time snapshot. A captured payment
  // status must not be substituted for the subscription's own status.
  assert.equal(event.providerSubscriptionStatus, "pending");
  assert.equal(event.paymentId, "pay_snapshot");
  assert.equal(event.billingPeriodStart, new Date(1795000000 * 1000).toISOString());
});

test("webhook envelope rejects missing event IDs, unsupported events and non-subscription payments", () => {
  const body = JSON.stringify(validPayload);
  assert.throws(() => parseRazorpayWebhookEnvelope(body, ""), /invalid_webhook_event_id/);
  assert.throws(() => parseRazorpayWebhookEnvelope(JSON.stringify({ ...validPayload, event: "order.paid" }), "evt_1"), /unsupported_webhook_event/);
  assert.throws(() => parseRazorpayWebhookEnvelope(JSON.stringify({
    event: "payment.captured",
    created_at: 1795500000,
    payload: { payment: { entity: { id: "pay_oneoff" } } },
  }), "evt_2"), /subscription_reference_required/);
});

test("webhook envelope rejects malformed timestamps and invalid JSON", () => {
  assert.throws(() => parseRazorpayWebhookEnvelope("{", "evt_1"), /invalid_webhook_json/);
  assert.throws(() => parseRazorpayWebhookEnvelope(JSON.stringify({ ...validPayload, created_at: "yesterday" }), "evt_2"), /invalid_webhook_created_at/);
});

test("webhook ledger is private, idempotent and stores no raw payload", async () => {
  const sql = await readFile(migrationPath, "utf8");
  assert.match(sql, /create table private\.razorpay_webhook_events/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on table private\.razorpay_webhook_events[\s\S]*?service_role/);
  assert.match(sql, /on conflict \(provider_event_id\) do nothing/);
  assert.match(sql, /razorpay_webhook_event_id_collision/);
  assert.match(sql, /grant execute on function public\.record_razorpay_webhook_event[\s\S]*?to service_role/);
  assert.doesNotMatch(sql, /grant .*private\.razorpay_webhook_events to (public|anon|authenticated)/i);
  assert.doesNotMatch(sql, /raw_body|payload jsonb/i);
});

test("public webhook endpoint is signature-authenticated and locked to Test Mode", async () => {
  const [source, config] = await Promise.all([
    readFile(functionPath, "utf8"),
    readFile(configPath, "utf8"),
  ]);
  assert.match(source, /RAZORPAY_MODE/);
  assert.match(source, /!== "test"/);
  assert.match(source, /x-razorpay-signature/);
  assert.match(source, /verifyRazorpayWebhookSignature\(rawBodyBytes, signature, webhookSecret\)/);
  assert.match(source, /x-razorpay-event-id/);
  assert.match(source, /record_razorpay_webhook_event/);
  assert.match(source, /process_razorpay_webhook_event/);
  assert.match(source, /p_billing_period_start: event\.billingPeriodStart/);
  assert.match(source, /readBodyLimited\(req, 1_000_000\)/);
  assert.match(source, /safeErrorCode/);
  assert.match(source, /processing_state_incomplete/);
  assert.match(source, /!\["processed", "ignored"\]\.includes\(processed\.processing_status\)/);
  assert.doesNotMatch(source, /console\.(log|error)\([^)]*(rawBodyBytes|signature|error\.message|error\.details)/i);
  assert.match(config, /\[functions\.razorpay-webhook\]\s*verify_jwt = false/);
});


test("subscription event processor is ordered, idempotent and does not gate public sites", async () => {
  const schemaSql = await readFile(processingMigrationPath, "utf8");
  const sql = await readFile(activeProcessorMigrationPath, "utf8");
  assert.match(schemaSql, /add column (if not exists )?last_webhook_event_at timestamptz/);
  assert.match(schemaSql, /add column (if not exists )?last_webhook_event_priority smallint/);
  assert.match(sql, /'authorized'/);
  assert.match(sql, /'completed'/);
  assert.match(sql, /create or replace function public\.process_razorpay_webhook_event/);
  assert.match(sql, /security definer[\s\S]*?set search_path = ''/);
  assert.match(schemaSql, /grant execute on function public\.process_razorpay_webhook_event\(text\)[\s\S]*?to service_role/);
  assert.match(sql, /stale_event_order/);
  assert.match(sql, /subscription_terminal/);
  assert.ok(sql.includes("for update"));
  assert.ok(sql.includes("if v_event.processing_status <> 'received' then"));
  assert.ok(sql.includes("return query select v_event.processing_status, v_next_status, v_event.processing_note;"));
  assert.match(sql, /event_created_at \+ interval '3 days'/);
  assert.match(sql, /last_payment_at = v_last_payment_at/);
  assert.doesNotMatch(sql, /get_published_site|unpublish_site|update public\.site_publications/i);
});

test("webhook processor serializes event and subscription updates atomically", async () => {
  const sql = await readFile(activeProcessorMigrationPath, "utf8");
  const eventLockStart = sql.indexOf("where e.provider_event_id = btrim(p_event_id)");
  const eventLock = sql.indexOf("for update", eventLockStart);
  const accountLockStart = sql.indexOf("where b.razorpay_subscription_id = v_event.razorpay_subscription_id");
  const accountLock = sql.indexOf("for update", accountLockStart);
  const accountUpdate = sql.indexOf("update public.site_billing_accounts b");
  const eventProcessed = sql.indexOf("set processing_status = 'processed'");
  assert.ok(eventLock >= 0, "event row must be locked before processing");
  assert.ok(accountLock > eventLock, "subscription row must be locked after the event row");
  assert.ok(accountUpdate > accountLock, "subscription update must follow its row lock");
  assert.ok(eventProcessed > accountUpdate, "event must be marked processed only after the subscription update");
  assert.doesNotMatch(sql, /exception when others/i, "processor must not swallow database failures");
});

test("equal-timestamp events with equal priority preserve first-committed ordering", async () => {
  const sql = await readFile(activeProcessorMigrationPath, "utf8");
  const staleStart = sql.indexOf("if v_account.last_webhook_event_at is not null");
  const staleEnd = sql.indexOf("if v_account.billing_status in ('cancelled', 'completed')", staleStart);
  assert.ok(staleStart >= 0 && staleEnd > staleStart);
  const staleGuard = sql.slice(staleStart, staleEnd);
  assert.match(staleGuard, /v_event\.event_created_at = v_account\.last_webhook_event_at\s+and\s+v_priority <= v_account\.last_webhook_event_priority/);
  // Provider event IDs are deduplication keys, not documented chronological sequence numbers.
  assert.doesNotMatch(staleGuard, /last_webhook_event_id\s*[<>]|provider_event_id\s*[<>]/);
});

test("webhook processor rejects stale order and protects terminal subscription states", async () => {
  const sql = await readFile(activeProcessorMigrationPath, "utf8");
  const staleStart = sql.indexOf("if v_account.last_webhook_event_at is not null");
  const staleEnd = sql.indexOf("if v_account.billing_status in ('cancelled', 'completed')", staleStart);
  assert.ok(staleStart >= 0 && staleEnd > staleStart);
  const staleGuard = sql.slice(staleStart, staleEnd);
  assert.match(staleGuard, /v_event.event_created_at < v_account.last_webhook_event_at/);
  assert.match(staleGuard, /v_priority <= v_account.last_webhook_event_priority/);
  assert.match(staleGuard, /processing_note = 'stale_event_order'/);
  const terminalEnd = sql.indexOf("v_next_status := v_account.billing_status", staleEnd);
  assert.ok(terminalEnd > staleEnd);
  const terminalGuard = sql.slice(staleEnd, terminalEnd);
  assert.match(terminalGuard, /v_account.billing_status in \('cancelled', 'completed'\)/);
  assert.match(terminalGuard, /not in \('subscription.cancelled', 'subscription.completed'\)/);
  assert.match(terminalGuard, /processing_note = 'subscription_terminal'/);
});

test("Billing UI explains authorization-complete and completed subscriptions", async () => {
  const workspace = await readFile(workspacePath, "utf8");
  assert.match(workspace, /status === "authorized"[\s\S]*Authorization complete/);
  assert.match(workspace, /status === "completed"[\s\S]*Subscription completed/);
});

test("webhook envelope rejects mismatched subscription references", () => {
  const body = JSON.stringify({
    event: "subscription.charged",
    created_at: 1795500000,
    payload: {
      subscription: { entity: { id: "sub_from_subscription" } },
      payment: { entity: { id: "pay_mismatch", subscription_id: "sub_from_payment" } },
    },
  });
  assert.throws(() => parseRazorpayWebhookEnvelope(body, "evt_mismatched_subscription"), /subscription_reference_mismatch/);
});

test("webhook envelope rejects non-string subscription references", () => {
  const body = JSON.stringify({
    event: "payment.failed",
    created_at: 1795500000,
    payload: {
      payment: { entity: { id: "pay_bad_reference", subscription_id: 12345 } },
    },
  });
  assert.throws(() => parseRazorpayWebhookEnvelope(body, "evt_bad_reference_type"), /invalid_payment_subscription_reference/);
});

test("subscription events cannot fall back to a payment-only subscription reference", () => {
  const body = JSON.stringify({
    event: "subscription.updated",
    created_at: 1795500000,
    payload: {
      payment: { entity: { id: "pay_wrong_shape", subscription_id: "sub_payment_only" } },
    },
  });
  assert.throws(() => parseRazorpayWebhookEnvelope(body, "evt_subscription_missing_entity"), /subscription_reference_required/);
});

test("payment-only subscription events resolve their linked subscription safely", () => {
  const body = JSON.stringify({
    event: "payment.failed",
    created_at: 1795500000,
    payload: {
      payment: { entity: { id: "pay_test_fallback", subscription_id: "sub_test_fallback" } },
    },
  });
  assert.deepEqual(parseRazorpayWebhookEnvelope(body, "evt_test_fallback"), {
    eventId: "evt_test_fallback",
    eventType: "payment.failed",
    subscriptionId: "sub_test_fallback",
    paymentId: "pay_test_fallback",
    eventCreatedAt: new Date(1795500000 * 1000).toISOString(),
    billingPeriodStart: null,
    billingPeriodEnd: null,
    providerSubscriptionStatus: null,
  });
});

test("webhook envelope rejects invalid or reversed billing-cycle timestamps", () => {
  const reversed = {
    event: "subscription.charged",
    created_at: 1795500000,
    payload: {
      subscription: { entity: { id: "sub_test_period", current_start: 1797600000, current_end: 1795000000 } },
    },
  };
  assert.throws(() => parseRazorpayWebhookEnvelope(JSON.stringify(reversed), "evt_test_reversed"), /invalid_billing_period/);

  const malformedStart = {
    ...reversed,
    payload: { subscription: { entity: { id: "sub_test_period", current_start: "1795000000" } } },
  };
  assert.throws(() => parseRazorpayWebhookEnvelope(JSON.stringify(malformedStart), "evt_test_bad_start"), /invalid_billing_period_start/);
});


test("unlinked subscription events stay pending and cause a retryable webhook response", async () => {
  const sql = await readFile(deferredMigrationPath, "utf8");
  const unlinkedStart = sql.indexOf("if not found then", sql.indexOf("where b.razorpay_subscription_id = v_event.razorpay_subscription_id"));
  const unlinkedEnd = sql.indexOf("if v_account.billing_status = 'legacy_review'", unlinkedStart);
  assert.ok(unlinkedStart >= 0 && unlinkedEnd > unlinkedStart);
  const unlinkedPath = sql.slice(unlinkedStart, unlinkedEnd);
  assert.match(unlinkedPath, /return query select 'deferred'::text, null::text, 'subscription_not_linked'::text/);
  const activeSql = await readFile(activeProcessorMigrationPath, "utf8");
  const activeUnlinkedStart = activeSql.indexOf("if not found then", activeSql.indexOf("where b.razorpay_subscription_id = v_event.razorpay_subscription_id"));
  const activeUnlinkedEnd = activeSql.indexOf("if v_account.billing_status = 'legacy_review'", activeUnlinkedStart);
  assert.ok(activeUnlinkedStart >= 0 && activeUnlinkedEnd > activeUnlinkedStart, "latest processor must retain deferred handling");
  assert.match(activeSql.slice(activeUnlinkedStart, activeUnlinkedEnd), /return query select 'deferred'::text, null::text, 'subscription_not_linked'::text/);
  assert.doesNotMatch(unlinkedPath, /processing_status\s*=\s*'ignored'|processed_at\s*=/);
  const handler = await readFile(functionPath, "utf8");
  assert.match(handler, /!\["processed", "ignored"\]\.includes\(processed\.processing_status\)/);
  assert.match(handler, /processing_state_incomplete/);
});

test("duplicate webhook deliveries always re-enter the processor for pending-event recovery", async () => {
  const handler = await readFile(functionPath, "utf8");
  const duplicateResult = handler.indexOf("const result = Array.isArray(data) ? data[0] : data;");
  const processorCall = handler.indexOf('admin.rpc("process_razorpay_webhook_event"', duplicateResult);
  assert.ok(duplicateResult >= 0 && processorCall > duplicateResult);
  const between = handler.slice(duplicateResult, processorCall);
  assert.doesNotMatch(between, /if\s*\(\s*result\.duplicate\s*\)/);
  assert.match(handler, /if \(!\["processed", "ignored"\]\.includes\(processed\.processing_status\)\)\s*\{[\s\S]*?return json\(503,/);
});


test("late failure events cannot reopen an already-expired grace period", async () => {
  const sql = await readFile(graceLifecycleMigrationPath, "utf8");
  const caseStart = sql.lastIndexOf("case v_event.event_type");
  const caseEnd = sql.indexOf("end case;", caseStart);
  assert.ok(caseStart >= 0 && caseEnd > caseStart);
  const transitions = sql.slice(caseStart, caseEnd);
  for (const label of ["when 'subscription.pending', 'payment.failed' then", "when 'subscription.halted' then"]) {
    const start = transitions.indexOf(label);
    const next = transitions.indexOf("when '", start + label.length);
    const branch = transitions.slice(start, next < 0 ? transitions.length : next);
    assert.match(branch, /v_grace_ends_at <= now\(\) then 'paused'/);
    assert.match(branch, /else 'grace'/);
    assert.match(branch, /v_grace_ends_at := coalesce\(v_grace_ends_at, v_event\.event_created_at \+ interval '3 days'\)/);
  }
});

test("webhook event ID collisions are rejected while identical duplicates remain recoverable", async () => {
  const ledger = await readFile(processingMigrationPath, "utf8");
  const handler = await readFile(functionPath, "utf8");
  const typeCollision = ledger.indexOf("v_existing_event_type is distinct from p_event_type");
  const hashCollision = ledger.indexOf("v_existing_payload_sha256 is distinct from p_payload_sha256");
  const collisionCode = ledger.indexOf("errcode = '23514'", hashCollision);
  assert.ok(typeCollision >= 0 && hashCollision > typeCollision && collisionCode > hashCollision, "event ID reuse with changed event type or payload hash must be rejected");
  assert.match(handler, /if \(error\.code === "23514"\) return json\(409, \{ error: "webhook_event_id_collision" \}\)/);
  const recordCall = handler.indexOf('admin.rpc("record_razorpay_webhook_event"');
  const processCall = handler.indexOf('admin.rpc("process_razorpay_webhook_event"');
  assert.ok(recordCall >= 0 && processCall > recordCall, "every accepted ledger insert or duplicate must reach processing");
});

test("Billing status constraint includes every internal state written by the webhook processor", async () => {
  const sql = await readFile(processingMigrationPath, "utf8");
  const constraintStart = sql.indexOf("add constraint site_billing_accounts_billing_status_check");
  const constraintEnd = sql.indexOf("));", constraintStart);
  assert.ok(constraintStart >= 0 && constraintEnd > constraintStart, "canonical migration must define the Billing status constraint");
  const constraint = sql.slice(constraintStart, constraintEnd);
  for (const status of ["trialing", "authorization_required", "authorized", "active", "grace", "paused", "cancelled", "completed", "legacy_review"]) {
    assert.ok(constraint.includes("'" + status + "'"), "Billing constraint must allow " + status);
  }
});

test("paused subscription state is represented by both the webhook contract and local Billing constraint", async () => {
  const sql = await readFile(processingMigrationPath, "utf8");
  const core = await readFile(new URL("../../supabase/functions/_shared/razorpay-webhook-core.js", import.meta.url), "utf8");
  assert.match(sql, /'paused'/);
  assert.match(sql, /'subscription\.paused'/);
  assert.match(core, /"subscription\.paused"/);
});

test("webhook subscription snapshots accept only documented lifecycle statuses", () => {
  const statuses = ["created", "authenticated", "active", "pending", "halted", "paused", "cancelled", "completed", "expired"];
  for (const status of statuses) {
    const body = JSON.stringify({
      event: "subscription.updated",
      created_at: 1795500000,
      payload: { subscription: { entity: { id: "sub_status_test", status } } },
    });
    assert.equal(parseRazorpayWebhookEnvelope(body, "evt_" + status).providerSubscriptionStatus, status);
  }
  const unknown = {
    event: "subscription.updated",
    created_at: 1795500000,
    payload: { subscription: { entity: { id: "sub_status_test", status: "mystery_state" } } },
  };
  assert.throws(() => parseRazorpayWebhookEnvelope(JSON.stringify(unknown), "evt_unknown_status"), /invalid_webhook_subscription_status/);
  const malformed = {
    ...unknown,
    payload: { subscription: { entity: { id: "sub_status_test", status: 42 } } },
  };
  assert.throws(() => parseRazorpayWebhookEnvelope(JSON.stringify(malformed), "evt_numeric_status"), /invalid_webhook_subscription_status/);
});

test("subscription lifecycle events map to the intended billing states", async () => {
  const sql = await readFile(graceLifecycleMigrationPath, "utf8");
  const caseStart = sql.lastIndexOf("case v_event.event_type");
  const caseEnd = sql.indexOf("end case;", caseStart);
  assert.ok(caseStart >= 0 && caseEnd > caseStart, "processor must retain an explicit event transition map");
  const transitions = sql.slice(caseStart, caseEnd);
  const branch = (label) => {
    const start = transitions.indexOf(label);
    assert.ok(start >= 0, "missing transition: " + label);
    const next = transitions.indexOf("when '", start + label.length);
    return transitions.slice(start, next < 0 ? transitions.length : next);
  };
  const contains = (text, fragments, label) => {
    for (const fragment of fragments) assert.ok(text.includes(fragment), label + " must contain " + fragment);
  };
  contains(branch("when 'subscription.activated' then"), ["v_next_status := 'active'"], "activation");
  contains(branch("when 'subscription.charged', 'payment.captured' then"), ["v_next_status := 'active'", "v_grace_ends_at := null"], "successful payment");
  contains(branch("when 'subscription.pending', 'payment.failed' then"), ["v_grace_ends_at := coalesce", "v_grace_ends_at <= now()", "then 'paused'", "else 'grace'", "interval '3 days'"], "payment failure and expired-grace preservation");
  contains(branch("when 'subscription.halted' then"), ["v_grace_ends_at <= now()", "then 'paused'", "else 'grace'"], "halted subscription and expired-grace preservation");
  contains(branch("when 'subscription.paused' then"), ["v_next_status := 'paused'"], "pause");
  contains(branch("when 'subscription.resumed' then"), ["v_next_status := 'active'", "v_grace_ends_at := null"], "resume");
  contains(branch("when 'subscription.cancelled' then"), ["v_next_status := 'cancelled'", "v_cancelled_at := v_event.event_created_at"], "cancellation");
  contains(branch("when 'subscription.completed' then"), ["v_next_status := 'completed'", "v_completed_at := v_event.event_created_at"], "completion");
  contains(branch("when 'subscription.updated' then"), ["v_provider_status := coalesce"], "subscription update");
});


test("unexpected ledger and processor failures remain retryable for Razorpay", async () => {
  const handler = await readFile(functionPath, "utf8");
  const recordCall = handler.indexOf('admin.rpc("record_razorpay_webhook_event"');
  const ledgerErrorStart = handler.indexOf("if (error) {", recordCall);
  const ledgerErrorEnd = handler.indexOf("const result =", ledgerErrorStart);
  const ledgerErrorPath = handler.slice(ledgerErrorStart, ledgerErrorEnd);
  assert.ok(ledgerErrorStart > recordCall && ledgerErrorEnd > ledgerErrorStart);
  assert.ok(ledgerErrorPath.includes('return json(409, { error: "webhook_event_id_collision" })'));
  assert.ok(ledgerErrorPath.includes('return json(400, { error: "invalid_webhook_payload" })'));
  assert.ok(ledgerErrorPath.includes('return json(503, { error: "webhook_temporarily_unavailable" })'));

  const processErrorStart = handler.indexOf("if (processError)");
  const processErrorEnd = handler.indexOf("const processed =", processErrorStart);
  const processErrorPath = handler.slice(processErrorStart, processErrorEnd);
  assert.ok(processErrorStart >= 0 && processErrorEnd > processErrorStart);
  assert.ok(processErrorPath.includes('return json(503, { error: "webhook_temporarily_unavailable" })'));

  const invalidResponseStart = handler.indexOf('if (!processed || typeof processed.processing_status !== "string")');
  const invalidResponseEnd = handler.indexOf("// Acknowledge only terminal states.", invalidResponseStart);
  const invalidResponsePath = handler.slice(invalidResponseStart, invalidResponseEnd);
  assert.ok(invalidResponseStart >= 0 && invalidResponseEnd > invalidResponseStart);
  assert.ok(invalidResponsePath.includes('return json(503, { error: "webhook_temporarily_unavailable" })'));
});

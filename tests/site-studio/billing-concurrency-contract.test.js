import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const [trialSql, orderBaseSql, paymentEvidenceSql, checkoutSql] = await Promise.all([
  read("supabase/validation/site_studio_account_trial_claim_proposal.sql"),
  read("supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql"),
  read("supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql"),
  read("supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql"),
]);
const orderSql = [orderBaseSql, paymentEvidenceSql, checkoutSql].join("\n");
const webhookLedgerSql = paymentEvidenceSql;

function functionBody(source, signature) {
  const start = source.lastIndexOf(signature);
  assert.ok(start >= 0, `missing SQL routine: ${signature}`);
  const delimiter = source.slice(start).match(/\\bas\\s+(\\$[A-Za-z_0-9]*\\$)/i)?.[1];
  assert.ok(delimiter, `missing SQL routine delimiter: ${signature}`);
  const end = source.indexOf(`${delimiter};`, start);
  assert.ok(end > start, `unterminated SQL routine: ${signature}`);
  return source.slice(start, end);
}

test("one owner can win only one account trial claim, including competing site IDs", () => {
  assert.match(trialSql, /owner_user_id uuid primary key/);
  const claim = functionBody(trialSql, "create or replace function private.claim_site_account_trial(");
  assert.match(claim, /on conflict \(owner_user_id\) do nothing/);
  assert.match(claim, /where c\.owner_user_id = v_owner[\s\S]*?for update/);
  assert.match(claim, /v_claim\.claimed_project_id is distinct from p_project_id/);
  assert.match(claim, /account_trial_already_claimed_for_another_site/);
});

test("simultaneous order intents for one project serialize and reuse the same client request", () => {
  assert.match(orderSql, /create unique index site_publishing_orders_intent_uidx[\s\S]*?owner_user_id, project_id, client_request_id/);
  assert.match(orderSql, /create unique index site_publishing_orders_one_active_per_project_uidx[\s\S]*?where status in \('pending', 'requesting', 'provider_unknown', 'created'\)/);
  const createOrder = functionBody(orderSql, "create or replace function public.create_site_publishing_order(\n  p_project_id uuid,\n  p_plan_id text,\n  p_client_request_id uuid");
  const projectLock = createOrder.indexOf("for update");
  const intentLookup = createOrder.indexOf("o.client_request_id = p_client_request_id");
  const activeCheck = createOrder.indexOf("publishing_order_already_in_progress");
  assert.ok(projectLock >= 0 && intentLookup > projectLock && activeCheck > intentLookup);
  assert.match(createOrder, /publishing_order_plan_change_blocked/);
});

test("only one worker can claim the external provider-order request", () => {
  const claim = functionBody(orderSql, "create or replace function public.claim_site_publishing_provider_request(");
  assert.match(claim, /set status = 'requesting'[\s\S]*provider_request_started_at = pg_catalog.clock_timestamp\(\)[\s\S]*status = 'pending'/);
  const staleHandling = functionBody(orderSql, "create or replace function public.create_site_publishing_order(");
  assert.match(staleHandling, /status = 'requesting'[\s\S]*provider_request_started_at < now\(\) - interval '2 minutes'[\s\S]*set status = 'provider_unknown'/);
  const fail = functionBody(orderSql, "create or replace function public.fail_site_publishing_order(");
  assert.match(fail, /where o\.id = p_order_id[\s\S]*o\.status = 'requesting'[\s\S]*o\.paid_at is null/);
  assert.doesNotMatch(fail, /status in \('pending', 'created'\)/);
});

test("duplicate paid finalization locks the order and cannot extend entitlement twice", () => {
  const finalize = functionBody(orderSql, "create or replace function public.complete_site_publishing_order(");
  assert.match(finalize, /where o\.provider_order_id = p_provider_order_id[\s\S]*for update/);
  assert.match(finalize, /if v_order\.status = 'paid' then[\s\S]*provider_payment_id is distinct from p_provider_payment_id/);
  assert.match(finalize, /return query select false, v_order\.project_id, v_period_end/);
  assert.match(finalize, /publishing_order_payment_collision/);
  assert.match(finalize, /on conflict on constraint site_billing_accounts_pkey do update/);
  assert.match(finalize, /where billing\.owner_user_id = v_order\.owner_user_id/);
  assert.doesNotMatch(finalize, /where public\.site_billing_accounts\.owner_user_id/);
});

test("captured-payment evidence is idempotent and fulfillment is a separate locked step", () => {
  assert.match(webhookLedgerSql, /provider_event_id text primary key/);
  const record = functionBody(webhookLedgerSql, "create or replace function public.record_site_publishing_payment_evidence(");
  const fulfill = functionBody(webhookLedgerSql, "create or replace function public.fulfill_site_publishing_payment_evidence(");
  assert.match(record, /on conflict \(provider_event_id\) do nothing/);
  assert.match(record, /where e\.provider_event_id = btrim\(p_event_id\)[\s\S]*?for update/);
  assert.match(record, /publishing_payment_event_id_collision/);
  assert.match(record, /delivery_count = evidence\.delivery_count \+ 1/);
  assert.match(fulfill, /pg_advisory_xact_lock[\s\S]*site-test-payment:/);
  assert.match(fulfill, /complete_site_publishing_order\([\s\S]*?processing_status = 'processed'/);
  assert.match(fulfill, /processed_at = coalesce\(processed_at, statement_timestamp\(\)\)/);
});

test("provider order attachment accepts only the same provider reference on retry", () => {
  const attach = functionBody(orderSql, "create or replace function public.attach_site_publishing_provider_order(");
  assert.match(attach, /status in \('requesting', 'provider_unknown'\)/);
  assert.match(attach, /o\.provider_order_id = p_provider_order_id[\s\S]*?return true/);
  assert.match(attach, /publishing_order_not_attachable/);
});

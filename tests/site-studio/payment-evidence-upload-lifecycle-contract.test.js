import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../supabase/migrations/20261130094305_durable_payment_evidence_upload_lifecycle.sql", import.meta.url),
  "utf8"
);
const endpoint = await readFile(
  new URL("../../supabase/functions/register-esports/index.ts", import.meta.url),
  "utf8"
);
const worker = await readFile(
  new URL("../../supabase/functions/payment-evidence-cleanup-worker/index.ts", import.meta.url),
  "utf8"
);
const config = await readFile(
  new URL("../../supabase/config.toml", import.meta.url),
  "utf8"
);
const workflow = await readFile(
  new URL("../../.github/workflows/payment-evidence-cleanup.yml", import.meta.url),
  "utf8"
);
const manualDeleteMigration = await readFile(
  new URL("../../supabase/migrations/20261201090000_payment_evidence_manual_delete_lifecycle.sql", import.meta.url),
  "utf8"
);
const deleteEndpoint = await readFile(
  new URL("../../supabase/functions/delete-payment-evidence/index.ts", import.meta.url),
  "utf8"
);

test("payment evidence upload intent is durable and private", () => {
  assert.match(migration, /create table if not exists private\.payment_evidence_upload_jobs/);
  assert.match(migration, /status in \('pending', 'cleanup_pending', 'recorded'\)/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on table private\.payment_evidence_upload_jobs[\s\S]*?from public, anon, authenticated, service_role/);
});

test("upload RPCs are service-role only and validate owner, registration, and object path", () => {
  assert.match(migration, /public\.begin_payment_evidence_upload/);
  assert.match(migration, /public\.finish_payment_evidence_upload/);
  assert.match(migration, /public\.fail_payment_evidence_upload/);
  assert.match(migration, /public\.list_payment_evidence_upload_recovery_queue/);
  assert.match(migration, /public\.resolve_abandoned_payment_evidence_upload/);
  assert.match(migration, /public\.list_stale_payment_evidence_upload_intents/);
  assert.match(migration, /p_confirm_no_request_in_flight is distinct from true/);
  assert.match(migration, /public\.confirm_payment_evidence_upload_cleanup/);
  assert.match(migration, /public\.defer_payment_evidence_upload_cleanup/);
  assert.match(migration, /cleanup_attempt_count integer not null default 0/);
  assert.match(migration, /payment_evidence_upload_jobs[\s\S]*?where u\.status = 'cleanup_pending'[\s\S]*?not exists[\s\S]*?account_deletion_jobs/);
  const queueStart = migration.indexOf("create or replace function public.list_payment_evidence_upload_recovery_queue");
  const queueEnd = migration.indexOf("create or replace function", queueStart + 1);
  assert.ok(queueStart >= 0 && queueEnd > queueStart);
  assert.doesNotMatch(migration.slice(queueStart, queueEnd), /u\.status = 'pending'/);
  assert.doesNotMatch(migration.slice(migration.indexOf("create or replace function public.finish_payment_evidence_upload"), migration.indexOf("create or replace function public.fail_payment_evidence_upload")), /file_size_bytes/);
  assert.match(migration, /organizers o[\s\S]*?o\.owner_user_id = p_owner_user_id/);
  assert.match(migration, /registrations r[\s\S]*?r\.organizer_id = p_organizer_id/);
  assert.match(migration, /payment evidence object path is invalid/);
  assert.match(migration, /grant execute on function public\.begin_payment_evidence_upload[\s\S]*?to service_role/);
});

test("account deletion blocks in-flight uploads and absorbs settled orphan paths", () => {
  assert.match(migration, /u\.status = 'pending'[\s\S]*?payment evidence upload is still in flight/);
  assert.match(migration, /array_agg\(distinct u\.object_path/);
  assert.match(migration, /new\.object_paths := array/);
  assert.match(migration, /before insert on private\.account_deletion_jobs/);
  assert.match(migration, /delete from private\.payment_evidence_upload_jobs[\s\S]*?where owner_user_id = p_user_id/);
});

test("registration creates durable intent before Storage upload and finalizes through RPC", () => {
  const intent = endpoint.indexOf('rpc("begin_payment_evidence_upload"');
  const upload = endpoint.indexOf('.upload(objectPath, imageBytes');
  const finish = endpoint.indexOf('rpc("finish_payment_evidence_upload"');
  assert.ok(intent >= 0 && upload > intent && finish > upload);
  assert.match(endpoint, /rpc\("fail_payment_evidence_upload"/);
  assert.match(endpoint, /payment_evidence_upload_intent_still_pending/);
  assert.match(endpoint, /payment_evidence_upload_outcome_unknown/);
  assert.match(endpoint, /const firstFinish[\s\S]*?const retryFinish/);
  assert.match(endpoint, /registrationCleanupError/);
  assert.match(endpoint, /fail_payment_evidence_upload_before_storage/);
  assert.doesNotMatch(endpoint, /from\("payment_evidence"\)\.insert/);
});

test("cleanup schedule is low-frequency, single-flight, and has no push trigger", () => {
  assert.ok(workflow.includes('cron: "17 */6 * * *"'));
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /group: payment-evidence-cleanup/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /timeout-minutes: 3/);
  assert.match(workflow, /secrets\.SUPABASE_URL/);
  assert.match(workflow, /https:\/\/vctyqqzedytovfsayqae\.supabase\.co/);
  assert.match(workflow, /Refusing to invoke any Supabase project other than Testing001/);
  assert.match(workflow, /secrets\.SUPABASE_ANON_KEY/);
  assert.match(workflow, /secrets\.PAYMENT_EVIDENCE_CLEANUP_TOKEN/);
  assert.match(workflow, /apikey: \$SUPABASE_ANON_KEY/);
  assert.doesNotMatch(workflow, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(workflow, /^  push:/m);
  assert.doesNotMatch(workflow, /^  pull_request:/m);
});

test("cleanup worker is secret-gated and only processes settled cleanup intents", () => {
  assert.match(config, /\[functions\.payment-evidence-cleanup-worker\][\s\S]*?verify_jwt = false/);
  assert.match(worker, /PAYMENT_EVIDENCE_CLEANUP_TOKEN/);
  assert.match(worker, /x-payment-evidence-cleanup-token/);
  assert.match(worker, /constantTimeEqual/);
  assert.match(worker, /list_payment_evidence_upload_recovery_queue/);
  assert.match(worker, /candidate\.upload_status !== "cleanup_pending"/);
  assert.match(worker, /\.from\("payment-evidence"\)[\s\S]*?\.remove\(/);
  assert.match(worker, /paymentEvidenceObjectExists/);
  assert.match(worker, /\.from\("payment-evidence"\)[\s\S]*?\.list\(/);
  assert.match(worker, /confirm_payment_evidence_upload_cleanup/);
  assert.match(worker, /defer_payment_evidence_upload_cleanup/);
  assert.match(worker, /resolve_abandoned_payment_evidence_upload/);
  assert.match(worker, /list_stale_payment_evidence_upload_intents/);
  assert.match(worker, /stale_pending_intents/);
  assert.match(worker, /x-confirm-no-request-in-flight/);
  assert.match(worker, /confirmedNoRequestInFlight/);
  assert.match(workflow, /confirm_no_request_in_flight:[\s\S]*?type: boolean[\s\S]*?default: false/);
  assert.match(workflow, /recovery_upload_id:[\s\S]*?type: string/);
});

test("manual organiser deletion transitions recorded uploads into the cleanup queue", () => {
  assert.match(manualDeleteMigration, /mark_payment_evidence_upload_manually_deleted/);
  assert.match(manualDeleteMigration, /pg_advisory_xact_lock/);
  assert.match(manualDeleteMigration, /account_deletion_jobs/);
  assert.match(manualDeleteMigration, /status = 'cleanup_pending'/);
  assert.match(manualDeleteMigration, /grant execute[\s\S]*?to service_role/i);
  assert.match(manualDeleteMigration, /revoke all on function public\.resolve_abandoned_payment_evidence_upload\(uuid, boolean\)[\s\S]*?from public, anon, authenticated/i);
  assert.match(manualDeleteMigration, /grant execute on function public\.resolve_abandoned_payment_evidence_upload\(uuid, boolean\)[\s\S]*?to service_role/i);
  assert.match(manualDeleteMigration, /payment_evidence_manual_delete_lifecycle_acl_invalid/);
  for (const [name, signature] of [
    ["mark_payment_evidence_upload_manually_deleted", "uuid, text"],
    ["fail_payment_evidence_upload_before_storage", "uuid, text"],
    ["resolve_abandoned_payment_evidence_upload", "uuid, boolean"],
  ]) {
    const start = manualDeleteMigration.indexOf(`create or replace function public.${name}`);
    assert.ok(start >= 0, `missing ${name}`);
    const next = manualDeleteMigration.indexOf("create or replace function", start + 1);
    const body = manualDeleteMigration.slice(start, next < 0 ? manualDeleteMigration.length : next);
    assert.match(body, /security definer/i, `${name} must be SECURITY DEFINER`);
    assert.match(body, /set search_path = ''/i, `${name} must pin an empty search_path`);
    assert.match(body, /auth\.jwt\(\) ->> 'role'[\s\S]*?service_role/i, `${name} must reject non-service callers`);
    assert.match(manualDeleteMigration, new RegExp(`revoke all on function public\\.${name}\\(${signature.replace(/ /g, "\\s*")}\\)[\\s\\S]*?from public, anon, authenticated`, "i"));
    assert.match(manualDeleteMigration, new RegExp(`grant execute on function public\\.${name}\\(${signature.replace(/ /g, "\\s*")}\\)[\\s\\S]*?to service_role`, "i"));
  }
  assert.match(manualDeleteMigration, /fail_payment_evidence_upload_before_storage/);
  assert.match(manualDeleteMigration, /delete from public\.registrations/);
  assert.ok(deleteEndpoint.indexOf('storage.from("payment-evidence").remove') <
    deleteEndpoint.indexOf('mark_payment_evidence_upload_manually_deleted'));
  assert.ok(deleteEndpoint.indexOf('mark_payment_evidence_upload_manually_deleted') <
    deleteEndpoint.indexOf('.delete().eq("id", evidence.id)'));
});

test("upload lifecycle serializes every state transition with account deletion", () => {
  const lock = /pg_advisory_xact_lock\([\s\S]*?hashtextextended\([^)]*owner_user_id::text, 0\)/;
  for (const functionName of [
    "begin_payment_evidence_upload",
    "finish_payment_evidence_upload",
    "fail_payment_evidence_upload",
    "resolve_abandoned_payment_evidence_upload",
    "confirm_payment_evidence_upload_cleanup",
  ]) {
    const start = migration.indexOf(`create or replace function public.${functionName}`);
    assert.ok(start >= 0, `missing ${functionName}`);
    const next = migration.indexOf("create or replace function", start + 1);
    const body = migration.slice(start, next < 0 ? migration.length : next);
    assert.match(body, lock, `${functionName} must share the per-owner advisory lock`);
  }
  assert.match(migration, /before insert on private\.account_deletion_jobs/);
  assert.match(manualDeleteMigration, /pg_advisory_xact_lock\([\s\S]*?hashtextextended\(p_owner_user_id::text, 0\)/);
  assert.match(manualDeleteMigration, /fail_payment_evidence_upload_before_storage/);
  assert.match(manualDeleteMigration, /delete from public\.registrations/);
});

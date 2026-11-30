import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sql = readFileSync("supabase/validation/website_problem_reports_proposal.sql", "utf8");
const edge = readFileSync("supabase/functions/submit-website-problem-report/index.ts", "utf8");
const config = readFileSync("supabase/config.toml", "utf8");
const pgTap = readFileSync("supabase/tests/website_problem_reports.test.sql", "utf8");
const preflight = readFileSync("supabase/validation/website_problem_reports_preflight.sql", "utf8");
const runtimeTest = readFileSync("supabase/functions/submit-website-problem-report/index_test.ts", "utf8");

test("Edge Function exposes a testable handler and has isolated Deno runtime coverage", () => {
  assert.match(edge, /export async function handleRequest\(req: Request,\s*dependencies: HandlerDependencies = \{\}\): Promise<Response>/);
  assert.match(edge, /Deno\.serve\(\(req: Request\) => handleRequest\(req\)\)/);
  assert.match(edge, /await import\("https:\/\/esm\.sh\/@supabase\/supabase-js@2\.57\.0"\)/);
  assert.match(runtimeTest, /Deno\.test\(/);
  assert.match(runtimeTest, /unconfigured origin must be rejected/);
  assert.match(runtimeTest, /intake must remain unavailable while the feature flag is off/);
  assert.match(runtimeTest, /oversized request bodies must be rejected/);
  assert.match(runtimeTest, /failed Turnstile verification must reject the report/);
  assert.match(runtimeTest, /valid challenge reaches the database RPC/);
  assert.match(runtimeTest, /database rate-limit sentinel maps to HTTP 429/);
});

test("problem report intake is disabled unless explicit server configuration enables it", () => {
  assert.match(edge, /REPORT_INTAKE_ENABLED[\s\S]*?===\s*"true"/);
  assert.match(edge, /REPORT_ALLOWED_ORIGINS/);
  assert.match(edge, /TURNSTILE_SECRET_KEY/);
  assert.match(edge, /RATE_LIMIT_PEPPER/);
  assert.match(config, /\[functions\.submit-website-problem-report\]\s*verify_jwt\s*=\s*false/);
});

test("problem report intake uses exact HTTPS origins, bounded payloads and verified Turnstile", () => {
  assert.match(edge, /isCanonicalHttpsOrigin/);
  assert.match(edge, /allowedOrigins\.has\(origin\)/);
  assert.match(edge, /readBodyLimited\(req, MAX_BODY_BYTES\)/);
  assert.match(edge, /contentType !== "application\/json"/);
  assert.match(edge, /challenges\.cloudflare\.com\/turnstile\/v0\/siteverify/);
  assert.match(edge, /result\.action !== TURNSTILE_ACTION/);
  assert.match(edge, /result\.hostname\?\.toLowerCase\(\)/);
  assert.doesNotMatch(edge, /Access-Control-Allow-Origin["']?\s*[:,]\s*["']\*["']/);
});

test("visitor rate identity is HMAC-only and never falls back to forwarded client input", () => {
  assert.match(edge, /cf-connecting-ip/);
  assert.match(edge, /name:\s*"HMAC"/);
  assert.match(edge, /crypto\.subtle\.sign\("HMAC"/);
  assert.doesNotMatch(edge, /x-forwarded-for/i);
  assert.doesNotMatch(sql, /\braw_ip\b|\buser_agent\b|\bfingerprint\b/i);
  assert.match(sql, /visitor keys are keyed HMAC values only/i);
});

test("reports, audit events and rate counters stay in the private schema with no direct API grants", () => {
  for (const table of [
    "platform_problem_reports",
    "platform_problem_report_events",
    "platform_problem_report_rate_limits",
  ]) {
    assert.match(sql, new RegExp(`create table private\\.${table}\\b`, "i"));
    assert.match(sql, new RegExp(`alter table private\\.${table} enable row level security`, "i"));
    assert.match(sql, new RegExp(`revoke all on private\\.${table} from public, anon, authenticated, service_role`, "i"));
  }
  assert.match(sql, /references public\.site_projects\(id\) on delete cascade/i);
  assert.match(sql, /references public\.site_versions\(id\) on delete cascade/i);
  assert.match(sql, /create policy platform_problem_reports_deny_direct_access/i);
  assert.match(sql, /create policy platform_problem_report_events_deny_direct_access/i);
  assert.match(sql, /create policy platform_problem_report_rate_limits_deny_direct_access/i);
  assert.match(sql, /position\('\?' in page_path\)/i);
  assert.match(sql, /position\('#' in page_path\)/i);
  assert.match(sql, /position\(chr\(92\) in page_path\)/i);
});

test("owner RPCs enforce the password-only owner-role and active-account helpers", () => {
  assert.match(sql, /private\.is_platform_owner_aal2\(\)/);
  assert.match(sql, /private\.is_active_account\(\)/);
  assert.match(sql, /Owner access required/);
  assert.match(sql, /grant execute on function public\.list_platform_problem_reports[\s\S]*?to authenticated/i);
  assert.match(sql, /grant execute on function public\.get_platform_problem_report[\s\S]*?to authenticated/i);
  assert.match(sql, /grant execute on function public\.update_platform_problem_report_status[\s\S]*?to authenticated/i);
  assert.match(sql, /grant execute on function public\.delete_platform_problem_report[\s\S]*?to authenticated/i);
  assert.match(sql, /revoke all on function public\.submit_platform_problem_report[\s\S]*?from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.submit_platform_problem_report[\s\S]*?to service_role/i);
});

test("rate-limit rejection rolls back earlier scope counters atomically", () => {
  assert.match(sql, /Keep all three counters in one subtransaction/i);
  assert.match(sql, /exception\s+when sqlstate 'P0001'\s+then\s+return false/i);
  const limiter = sql.split("create or replace function private.consume_platform_problem_report_limits")[1]
    .split("revoke all on function private.consume_platform_problem_report_limits")[0];
  assert.equal((limiter.match(/raise exception 'report_rate_limited' using errcode = 'P0001'/g) ?? []).length, 3);
});

test("privileged SQL functions pin an empty search path and retention cleanup is bounded", () => {
  assert.match(sql, /security definer\s+set search_path = ''/i);
  assert.match(sql, /limit v_batch\s+for update skip locked/i);
  assert.match(sql, /cron\.schedule\(/);
  assert.match(sql, /interval '90 days'/);
  assert.match(sql, /interval '180 days'/);
});

test("pgTAP source covers table grants, function boundaries, password-only owner access and inactive accounts", () => {
  assert.match(pgTap, /begin;[\s\S]*select no_plan\(\)/i);
  assert.match(pgTap, /platform_problem_reports/);
  assert.match(pgTap, /anon cannot (?:call|list|read)/i);
  assert.match(pgTap, /AAL1 owner is authorized/i);
  assert.match(pgTap, /AAL1 owner can list reports/i);
  assert.match(pgTap, /organizer is denied/i);
  assert.match(pgTap, /suspended owner is denied/i);
  assert.match(pgTap, /pending-deletion owner is denied/i);
  assert.match(pgTap, /AAL2 owner can list reports/i);
  assert.match(pgTap, /rollback;/i);
});

test("public intake accepts only exact configured origins and POST or preflight", () => {
  assert.match(edge, /const origin = req\.headers\.get\("origin"\)/);
  assert.match(edge, /if \(!originAllowed\)[\s\S]*?403/);
  assert.match(edge, /if \(req\.method === "OPTIONS"\)/);
  assert.match(edge, /if \(req\.method !== "POST"\)/);
  assert.match(edge, /Access-Control-Allow-Methods", "POST, OPTIONS"/);
  assert.doesNotMatch(edge, /Access-Control-Allow-Origin", "\*"/);
});

test("Turnstile verification fails closed on hostname, action, success or timestamp mismatch", () => {
  assert.match(edge, /result\.success !== true/);
  assert.match(edge, /result\.hostname\?\.toLowerCase\(\) !== expectedHostname\.toLowerCase\(\)/);
  assert.match(edge, /result\.action !== TURNSTILE_ACTION/);
  assert.match(edge, /age >= -30_000 && age <= 5 \* 60_000/);
  assert.match(edge, /catch \{[\s\S]*?return false;/);
});

test("visitor payload is allowlisted and URL paths are restricted to the request origin", () => {
  assert.match(edge, /const allowedKeys = new Set\(\["slug", "category", "pagePath", "description", "contactEmail", "turnstileToken"\]\)/);
  assert.match(edge, /Object\.keys\(raw\)\.some\(\(key\) => !allowedKeys\.has\(key\)\)/);
  assert.match(edge, /parsed\.origin !== origin/);
  assert.match(edge, /path\.startsWith\("\/\/"\)/);
  assert.match(edge, /path\.includes\("\\\\"\)/);
  assert.match(edge, /MAX_BODY_BYTES = 8_192/);
});

test("database intake derives the project and publication version from the published slug", () => {
  const intake = sql.split("create or replace function private.submit_platform_problem_report_internal")[1]
    .split("revoke all on function private.submit_platform_problem_report_internal")[0];
  assert.match(intake, /join public\.site_publications as publication/);
  assert.match(intake, /publication\.is_published = true/);
  assert.match(intake, /publication\.version_id/);
  assert.match(intake, /project\.slug = v_slug/);
  assert.match(intake, /project\.status = 'published'/);
  assert.match(intake, /version\.project_id = project\.id/);
  assert.doesNotMatch(intake, /p_(?:project|version|owner)_id/);
});

test("audit rows cascade with both the site project and its published version", () => {
  const events = sql.split("create table private.platform_problem_report_events")[1]
    .split("create table private.platform_problem_report_rate_limits")[0];
  assert.match(events, /site_project_id uuid not null references public\.site_projects\(id\) on delete cascade/);
  assert.match(events, /published_version_id uuid not null references public\.site_versions\(id\) on delete cascade/);
  assert.doesNotMatch(events, /\b(description|contact_email|raw_ip|user_agent|fingerprint)\b/i);
  assert.match(sql, /v_report\.published_version_id[\s\S]*?manual_deleted/);
  assert.match(pgTap, /deleting a published version cascades its content-free report audit events/);
});

test("status lifecycle and retention windows are encoded in the private owner routine", () => {
  const updater = sql.split("create or replace function private.update_platform_problem_report_status")[1]
    .split("revoke all on function private.update_platform_problem_report_status")[0];
  assert.match(updater, /v_report\.status in \('resolved','closed'\) and p_status <> 'reviewing'/);
  assert.match(updater, /v_report\.status = 'new' and p_status not in \('reviewing','resolved','closed'\)/);
  assert.match(updater, /v_report\.status = 'reviewing' and p_status not in \('new','resolved','closed'\)/);
  assert.match(updater, /when p_status in \('resolved','closed'\) then v_now \+ interval '90 days'/);
  assert.match(updater, /else v_report\.created_at \+ interval '180 days'/);
  assert.match(updater, /insert into private\.platform_problem_report_events/);
});

test("Testing001 preflight is read-only and checks every required dependency", () => {
  const executable = preflight.replace(/^--.*$/gm, "");
  assert.match(executable, /^\s*with checks as \(/i);
  assert.match(executable, /select check_name,/i);
  assert.match(executable, /from checks/i);
  assert.doesNotMatch(executable, /^\s*(insert|update|delete|create|alter|drop|grant|revoke|truncate)\b/im);
  for (const name of [
    "legacy platform-owner helper exists",
    "active account helper exists",
    "pg_cron is installed",
    "pgTAP is available in extension catalogue",
    "report tables are not already present",
    "report RPC names are unused",
    "report retention job name is unused",
    "site_versions",
    "pg_cron schedule signature exists",
    "auth user fixture columns exist",
    "owner profile fixture shape is compatible",
    "pending deletion fixture shape is compatible",
  ]) assert.ok(preflight.includes(name), `missing preflight check: ${name}`);
});

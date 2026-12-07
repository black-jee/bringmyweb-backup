import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const files = {
  register: "supabase/functions/register-esports/index.ts",
  consultation: "supabase/functions/request-consultation/index.ts",
  viewEvidence: "supabase/functions/view-payment-evidence/index.ts",
  deleteAccount: "supabase/functions/delete-account/index.ts",
  manageAccounts: "supabase/functions/manage-user-accounts/index.ts",
  deleteEvidence: "supabase/functions/delete-payment-evidence/index.ts",
  sharedCors: "supabase/functions/_shared/site-publishing-cors.js",
};

const source = Object.fromEntries(
  Object.entries(files).map(([name, path]) => [name, readFileSync(path, "utf8")]),
);

for (const [name, content] of Object.entries(source)) {
  if (name === "deleteAccount" || name === "sharedCors") continue;
  assert.match(content, /company-001\.vercel\.app/, `${name} must explicitly allow its pinned Vercel production origin`);
  assert.doesNotMatch(content, /\*\.vercel\.app/i, `${name} must not allow arbitrary Vercel preview origins`);
  assert.doesNotMatch(content, /hostname\.endsWith\(/i, `${name} must not trust arbitrary Vercel preview hostnames`);
  assert.doesNotMatch(content, /company-001\.pages\.dev|company-001\.bhavishyanamdeo23\.workers\.dev/i, `${name} must not trust legacy Pages or Workers origins`);
}

// Account deletion shares Site Studio CORS. Validate the shared policy against
// the verified Production domain attached to the BringMyWeb Vercel project.
assert.match(source.deleteAccount, /site-publishing-cors\.js/, "deleteAccount must use the shared Site Studio CORS policy");
assert.match(source.deleteAccount, /!isAllowedSitePublishingOrigin\(origin\)/, "deleteAccount must reject origins outside the shared allowlist");
assert.match(source.deleteAccount, /getSitePublishingCorsHeaders\(origin\)/, "deleteAccount must emit CORS headers from the shared policy");
assert.match(source.sharedCors, /bringmyweb-backup\.vercel\.app/, "shared CORS policy must allow the verified BringMyWeb Production Vercel domain");
assert.match(source.sharedCors, /bringmyweb-backup\.onrender\.com/, "shared CORS policy must retain the configured temporary Render origin");
assert.doesNotMatch(source.sharedCors, /\*\.vercel\.app/i, "shared CORS policy must not allow every Vercel project");
assert.doesNotMatch(source.sharedCors, /hostname\.endsWith\(/i, "shared CORS policy must not trust arbitrary Vercel hostnames");
assert.doesNotMatch(source.deleteAccount, /ALLOWED_ORIGINS/, "deleteAccount must not inherit unverified legacy origins from environment configuration");
for (const name of ["register", "manageAccounts"]) {
  assert.match(
    source[name],
    /const allowedOrigins = \["https:\/\/company-001\.vercel\.app"\]/,
    `${name} must pin its allowlist to the exact production Vercel origin`,
  );
  assert.doesNotMatch(source[name], /ALLOWED_ORIGINS/, `${name} must not inherit unverified legacy origins from environment configuration`);
  assert.doesNotMatch(
    source[name],
    /allowedOrigins\.includes\(["']\*["']\)/,
    `${name} must never treat wildcard as an allowed origin`,
  );
}

const registerOriginGuard = source.register.indexOf('if (origin && !allowedOrigins.includes(origin))');
const registerOptionsHandler = source.register.indexOf('if (req.method === "OPTIONS")');
const registerBodyRead = source.register.indexOf('readBodyLimited(req, 4_000_000)');
assert.ok(
  registerOriginGuard !== -1 &&
    registerOriginGuard < registerOptionsHandler &&
    registerOriginGuard < registerBodyRead,
  "register must reject unapproved browser origins before preflight/body processing",
);
assert.match(
  source.register,
  /const origin = req\.headers\.get\(["']origin["']\)\s*\?\?\s*["']['"]/,
  "register must preserve originless server-to-server requests without using a wildcard sentinel",
);

assert.doesNotMatch(source.manageAccounts, /origin\s*\|\|\s*["*]/, "manageAccounts must not emit wildcard CORS for originless requests");
assert.match(source.manageAccounts, /origin\s*\|\|\s*allowedOrigins\[0\]/, "manageAccounts must use its pinned originless response fallback");
assert.match(source.manageAccounts, /!origin\s*\|\|\s*allowedOrigins\.includes\(origin\)/, "manageAccounts must preserve authenticated originless server requests");
assert.match(source.sharedCors, /return !origin \|\| allowedOrigins\.has\(origin\) \|\| isBringMyWebVercelDeployment\(origin\)/, "shared CORS policy must preserve originless server-to-server requests");
assert.match(source.register, /allowedOrigins\.includes\(origin\)\s*\?\s*origin\s*:\s*allowedOrigins\[0\]/, "register must use the exact Vercel origin for originless responses");
assert.match(source.consultation, /const FALLBACK_SITE_ORIGIN = "https:\/\/company-001\.vercel\.app"/, "consultation must use Vercel as its originless response fallback");
assert.ok(source.consultation.includes('"https://bringmyweb-bhavishyacodzs-projects.vercel.app"'), "consultation must explicitly allow the verified BringMyWeb production origin");
assert.ok(source.consultation.includes('"https://bringmyweb-backup.vercel.app"'), "consultation must allow the verified bringmyweb-backup Vercel production domain");
assert.ok(source.consultation.includes('"https://bringmyweb-backup.onrender.com"'), "consultation must allow the verified Render production domain");
assert.match(source.viewEvidence, /const FALLBACK_SITE_ORIGIN = "https:\/\/company-001\.vercel\.app"/, "evidence viewing must use Vercel as its originless response fallback");
assert.match(source.deleteEvidence, /origin\s*\|\|\s*"https:\/\/company-001\.vercel\.app"/, "evidence deletion must use Vercel as its originless response fallback");
for (const name of ["consultation", "viewEvidence", "deleteEvidence"]) {
  assert.match(source[name], /if\s*\(!origin\)\s*return true/, `${name} must preserve originless server-to-server requests`);
}

for (const name of ["consultation", "viewEvidence", "deleteEvidence"]) {
  assert.match(source[name], /parsed\.protocol\s*!==\s*["']https:["']/, `${name} must reject non-HTTPS origins`);
  assert.match(source[name], /parsed\.origin\s*!==\s*origin/, `${name} must reject non-canonical origins`);
}

assert.match(source.deleteEvidence, /Authorization/i, "payment evidence deletion must retain authenticated access");
assert.match(source.deleteEvidence, /auth\.getUser\(/, "payment evidence deletion must validate the caller session");
assert.match(source.deleteEvidence, /owner_user_id/, "payment evidence deletion must retain organiser ownership checks");

// Keep authorization and business invariants covered while the origin policy changes.
assert.match(source.register, /clean\(form\.get\("website"/, "registration must retain its honeypot");
assert.match(source.register, /consume_registration_rate_limit/, "registration must retain rate limiting");
assert.match(source.register, /\.eq\("status", "published"\)/, "registration must require a published event");
assert.match(source.register, /\.eq\("organizers\.status", "approved"\)/, "registration must require an approved organiser");
assert.match(source.register, /admin\.rpc\(\s*"is_account_active_for_user"/, "registration must verify organiser account activity");
assert.match(source.register, /organizerAccountActive !== true/, "registration must reject suspended organiser accounts");
assert.match(source.consultation, /str\(raw\.website, 200\)/, "consultation must retain its honeypot");
assert.match(source.consultation, /consume_registration_rate_limit/, "consultation must retain rate limiting");
assert.match(source.consultation, /consultation_requests"\)\.insert/, "consultation must retain its enquiry persistence path");

assert.match(source.viewEvidence, /authClient\.auth\.getUser\(token\)/, "evidence viewing must validate the caller session");
assert.match(source.viewEvidence, /admin\.rpc\(\s*"is_account_active_for_user"/, "evidence viewing must verify account activity");
assert.match(source.viewEvidence, /profile\?\.platform_role === "owner"/, "platform owners must remain excluded from participant evidence");
assert.match(source.viewEvidence, /organizer\?\.owner_user_id !== user\.id \|\| organizer\?\.status !== "approved"/, "evidence viewing must require approved organiser ownership");
assert.match(source.viewEvidence, /createSignedUrl\(evidence\.private_object_path, 60\)/, "evidence viewing must retain 60-second signed URLs");

assert.match(source.deleteAccount, /admin\.auth\.getUser\(token\)/, "account deletion must verify the JWT");
// Recent sign-in is based on the AMR of the exact already-authenticated JWT.
assert.match(source.deleteAccount, /!hasRecentInteractiveSignIn\(token, user\.id\)/, "account deletion must require recent authentication");
assert.ok(source.deleteAccount.indexOf("admin.auth.getUser(token)") < source.deleteAccount.indexOf("!hasRecentInteractiveSignIn(token, user.id)") &&
  source.deleteAccount.indexOf("!hasRecentInteractiveSignIn(token, user.id)") < source.deleteAccount.indexOf("completeAccountDeletion(admin, user.id, cleanupR2)"),
  "JWT validation and the recent interactive sign-in gate must precede destructive work");
const recentSignIn = readFileSync("supabase/functions/_shared/recent-sign-in.ts", "utf8");
assert.match(recentSignIn, /decoded\.sub !== userId/, "recent sign-in must bind the verified identity");
assert.match(recentSignIn, /decoded\.role !== 'authenticated'/, "recent sign-in must require an authenticated user");
assert.match(recentSignIn, /decoded\.is_anonymous !== false/, "anonymous identities cannot self-delete through this endpoint");
assert.match(recentSignIn, /decoded\.session_id/, "recent sign-in must require a session identifier");
assert.match(recentSignIn, /decoded\.amr\.some/, "recent sign-in must inspect signed authentication method timestamps");
assert.match(recentSignIn, /INTERACTIVE\.has\(method\)/, "only interactive authentication methods qualify");
assert.match(recentSignIn, /timestamp>=nowSeconds-600/, "the ten-minute reauthentication window must be retained");
assert.match(recentSignIn, /timestamp<=nowSeconds\+60/, "future-dated authentication timestamps must be bounded");
assert.doesNotMatch(recentSignIn, /decoded\.(?:iat|auth_time)\b/, "token issue/refresh time must not substitute for interactive sign-in");
assert.match(source.deleteAccount, /body\.confirmation !== "DELETE"/, "account deletion must require exact DELETE confirmation");
assert.match(source.deleteAccount, /body\.email\.trim\(\)\.toLowerCase\(\) !== \(user\.email \?\? ""\)/, "account deletion must require matching email");
assert.match(source.deleteAccount, /profile\?\.platform_role === "owner"/, "self-service deletion must protect the platform owner");
assert.match(source.deleteAccount, /completeAccountDeletion\(admin, user\.id, cleanupR2\)/, "account deletion must retain its durable workflow");

assert.match(source.manageAccounts, /admin\.auth\.getUser\(token\)/, "account management must verify the caller JWT");
assert.match(source.manageAccounts, /admin\.rpc\(\s*"is_account_active_for_user"/, "account management must independently verify owner account activity");
assert.match(source.manageAccounts, /p_user_id:\s*actor\.id/, "account management must check the authenticated actor, not the target account");
const activeOwnerCheckPosition = source.manageAccounts.indexOf('const { data: actorActive, error: actorStatusError } = await admin.rpc(');
const ownerProfileReadPosition = source.manageAccounts.indexOf('const actorProfile = await must(admin.from("profiles")');
assert.ok(
  activeOwnerCheckPosition !== -1 && activeOwnerCheckPosition < ownerProfileReadPosition,
  "account management must verify the owner account is active before reading its owner role",
);
assert.match(source.manageAccounts, /if \(actorStatusError\) fail\("Could not verify account access\."\);/, "account management must fail closed when active-account verification errors");
assert.match(source.manageAccounts, /actorActive !== true/, "suspended owners must be denied account management");
assert.match(source.manageAccounts, /actorProfile\?\.platform_role !== "owner"/, "account management must remain owner-only");
assert.match(source.manageAccounts, /targetId === actor\.id/, "account management must prevent self-targeting");
assert.match(source.manageAccounts, /targetProfile\?\.platform_role === "owner"/, "account management must protect owner targets");
assert.match(source.manageAccounts, /body\.confirmation !== "DELETE"/, "account deletion through owner management must require exact confirmation");
for (const sourceFile of [source.deleteAccount, source.manageAccounts]) {
  assert.match(sourceFile, /const cleanupR2 = createR2DeletionGate\(/, "account deletion must construct the R2 cleanup boundary");
  assert.match(sourceFile, /r2-deletion-gate\.mjs/, "account deletion must import the reviewed R2 cleanup boundary");
}
assert.match(source.manageAccounts, /completeAccountDeletion\(admin, targetId, cleanupR2\)/);
assert.match(source.manageAccounts, /resumeAccountDeletion\(admin, body\.userId, cleanupR2\)/);

assert.match(source.deleteEvidence, /admin\.rpc\("is_account_active_for_user"/, "evidence deletion must verify account activity");
assert.match(source.deleteEvidence, /profile\?\.platform_role === "owner"/, "platform owners must remain excluded from evidence deletion");
assert.match(source.deleteEvidence, /organizer\?\.owner_user_id !== user\.id \|\| organizer\?\.status !== "approved"/, "evidence deletion must require approved organiser ownership");

const activeAccountMigration = readFileSync(
  "supabase/migrations/20261030110000_enforce_suspension_at_rls_boundary.sql",
  "utf8",
);
assert.match(activeAccountMigration, /create or replace function public\.is_account_active_for_user\(p_user_id uuid\)/i, "active-account RPC must remain available to trusted Edge Functions");
assert.match(activeAccountMigration, /security definer[\s\S]*?set search_path = pg_catalog, auth/i, "active-account RPC must retain its constrained SECURITY DEFINER context");
assert.match(activeAccountMigration, /revoke all on function public\.is_account_active_for_user\(uuid\) from public, anon, authenticated/i, "active-account RPC must remain unavailable to browser roles");
assert.match(activeAccountMigration, /grant execute on function public\.is_account_active_for_user\(uuid\) to service_role/i, "active-account RPC must remain service-role only");
assert.match(activeAccountMigration, /u\.banned_until is null or u\.banned_until <= now\(\)/i, "active-account RPC must check Auth bans");
assert.match(activeAccountMigration, /raw_app_meta_data ->> 'account_suspended'/i, "active-account RPC must check suspension metadata");

const accountDeletionLockMigration = readFileSync(
  "supabase/migrations/20261113140000_block_active_account_writes_during_deletion.sql",
  "utf8",
);
assert.match(
  accountDeletionLockMigration,
  /not exists\s*\([\s\S]*?from private\.account_deletion_jobs job[\s\S]*?job\.user_id = u\.id/i,
  "accounts with pending deletion jobs must be inactive at the RLS boundary",
);

const foreignKeyIndexMigrationPath =
  "supabase/migrations/20261113120000_add_platform_finance_fk_indexes.sql";
if (existsSync(foreignKeyIndexMigrationPath)) {
  const foreignKeyIndexMigration = readFileSync(foreignKeyIndexMigrationPath, "utf8");
  for (const index of [
    ["platform_finance_entries_organizer_id_idx", "platform_finance_entries", "organizer_id"],
    ["platform_finance_entries_recorded_by_idx", "platform_finance_entries", "recorded_by"],
    ["platform_storage_settings_updated_by_idx", "platform_storage_settings", "updated_by"],
  ]) {
    const [name, table, column] = index;
    assert.match(
      foreignKeyIndexMigration,
      new RegExp(`create\\s+index\\s+if\\s+not\\s+exists\\s+${name}\\s+on\\s+public\\.${table}\\s*\\(\\s*${column}\\s*\\)`, "i"),
      `foreign-key index ${name} must cover ${table}(${column}) without changing table data`,
    );
  }
  assert.equal(
    (foreignKeyIndexMigration.match(/create\s+index\s+if\s+not\s+exists/gi) ?? []).length,
    3,
    "the advisor follow-up migration must contain exactly the three reviewed foreign-key indexes",
  );
} else {
  console.log("SKIP: finance/storage FK-index migration is intentionally excluded from this release branch.");
}

const ownerReviewMigrationPath =
  "supabase/migrations/20261113130000_guard_suspended_platform_owner_review_rpcs.sql";
if (existsSync(ownerReviewMigrationPath)) {
  const ownerReviewMigration = readFileSync(ownerReviewMigrationPath, "utf8");
  const ownerReviewTests = readFileSync("supabase/tests/owner_mfa.test.sql", "utf8");

  for (const rpc of ["review_event_publication", "review_organizer_application"]) {
    assert.match(
      ownerReviewMigration,
      new RegExp(`create\\s+or\\s+replace\\s+function\\s+public\\.${rpc}\\b`, "i"),
      `${rpc} must be included in the active-owner hardening migration`,
    );
  }
  assert.equal(
    (ownerReviewMigration.match(/not coalesce\(\(select private\.is_active_account\(\)\), false\)/g) ?? []).length,
    2,
    "both privileged review RPCs must independently require an active account",
  );
  assert.match(ownerReviewTests, /select plan\(29\)/, "owner authorization pgTAP suite must include twenty-nine assertions");
  assert.match(
    ownerReviewTests,
    /on conflict \(id\) do update set[\s\S]*raw_app_meta_data\s*=\s*excluded\.raw_app_meta_data[\s\S]*banned_until\s*=\s*null/i,
    "owner auth fixtures must deterministically reset metadata and suspension state",
  );
  assert.match(ownerReviewTests, /select \* from finish\(\);\s*rollback;/i, "owner pgTAP fixtures must roll back after assertions");
  assert.equal(
    (ownerReviewTests.match(/\bselect (?:is|throws_ok|ok)\(/g) ?? []).length,
    29,
    "owner authorization pgTAP suite must contain exactly twenty-nine assertions",
  );
  for (const expected of [
    "SECURITY DEFINER",
    "empty search_path",
    "authenticated retains the event publication review grant",
    "service_role retains the existing event publication review grant",
    "anon cannot execute event publication review",
    "authenticated retains the organizer application review grant",
    "service_role retains the existing organizer application review grant",
    "anon cannot execute organizer application review",
    "platform owner with AAL1 is authorized through password-only owner access",
    "owner authorization does not depend on an aal claim",
    "AAL1 owner passes event publication authorization",
    "AAL1 owner passes organiser application authorization",
    "platform owner with AAL2 is authorized for sensitive review",
    "AAL2 owner passes event publication authorization",
    "AAL2 owner passes organiser application authorization",
    "pending deletion job is inactive",
  ]) {
    assert.ok(ownerReviewTests.includes(expected), `owner authorization tests must cover: ${expected}`);
  }
  assert.match(
    ownerReviewTests,
    /account_suspended\s*["']?\s*:\s*true/i,
    "owner authorization tests must include a suspended-owner fixture",
  );
  assert.match(
    ownerReviewTests,
    /review_event_publication[\s\S]*?42501[\s\S]*?review_organizer_application[\s\S]*?42501/i,
    "both review RPCs must be covered by suspended-owner permission-denied assertions",
  );
} else {
  console.log("SKIP: active-owner review-RPC migration is intentionally excluded from this release branch.");
}

console.log("Supabase Edge Function production-origin and authorization contracts passed.");

# Site Studio database mutation-boundary review — 29 Nov 2026

Status: source-only review of the current branch. Focused on the canonical Test Mode payment migration and its database-side writes. No migration was applied and no database was changed.

## Scope

Reviewed `supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql` around:
- `public.create_site_test_payment_order(uuid,text,uuid)`
- `public.complete_site_test_payment_order(text,text,integer,text)`
- `public.complete_site_test_payment_from_webhook(...)`
- `private.publish_site_version_internal(uuid,bigint)`
- `private.unpublish_site_internal(uuid)`
- `public.expire_site_publication_entitlements(timestamptz,integer)`

This is not yet a complete inventory of every historical provider-request/reconciliation helper. Several helper RPC definitions are supplied by earlier migrations and need to be traced separately before a readiness migration can be designed.

## Database mutation map

| Function | Caller / privilege observed in canonical source | Mutation boundary | Existing safeguards observed | Separate schema-install readiness guard |
|---|---|---|---|---|
| `create_site_test_payment_order` | Authenticated user; SECURITY DEFINER | Inserts private payment order; locks project and may lock/reuse prior orders | Auth UID, preview-publishing release predicate, active-account/deletion guard, Test Mode DB setting, project owner/status, template registration, project advisory lock | Not present |
| `complete_site_test_payment_order` | service_role only; PUBLIC/anon/authenticated revoked | Updates private order; creates/updates versions, publication, billing, project | immutable provider/order/amount checks; owner account and deletion-job check; user/project advisory locks; preview release predicate; Test Mode DB setting; row-lock/revalidation protocol | Not present |
| `complete_site_test_payment_from_webhook` | service_role only (ACL statements in migration) | Webhook event/order/finalization path; delegates to canonical finalizer | wrapper-specific event validation and lock protocol are in migration | Not present |
| `publish_site_version_internal` | Authenticated; SECURITY DEFINER | Inserts version/publication; updates project | auth.uid, active-account guard, project advisory lock, owner/revision revalidation | Not present |
| `unpublish_site_internal` | Authenticated; SECURITY DEFINER | Updates publication and project | auth.uid, active-account guard, project advisory lock | Not present |
| `expire_site_publication_entitlements` | Scheduled/privileged worker; SECURITY DEFINER | Updates billing, publication, project | bounded batch, candidate recheck, per-user deletion lock, project lock, publication→billing→project row-lock order | Not present |

## Important distinctions

- `private.site_preview_publishing_release_ready()` is a publication/Preview release predicate. It is not proof that every required schema migration, RPC, ACL, trigger, and policy is installed.
- The Test Mode DB setting is a payment-lane control. It must remain enabled as requested and must not be reused as a schema readiness signal.
- The active-account/deletion guard protects user lifecycle races. It must remain independent and must not be disabled by a readiness rollout.
- The canonical paid finalizer has a service-role-only execute grant, but that is not itself a readiness guard. RLS does not protect SECURITY DEFINER writes in the ordinary way.
- The expiry worker is a system safety path. Do not indiscriminately block expiry/account-deletion cleanup when ordinary customer writes are not ready; define and test the intended safe behavior for partial installation.
- The public asset proxy's existing delivery, entitlement and reservation RPCs do not establish schema installation readiness. Direct service-role access to project/version metadata and Storage also needs to be covered by a complete caller/write-path review.

## Readiness design requirements sharpened by this review

1. Define a database-owned predicate that checks a specific, reviewed schema contract/version and required object/privilege invariants. It must not be a free-floating manually set boolean.
2. Add the guard inside each customer/business mutation RPC, including SECURITY DEFINER and service-role-only paths, not just in Edge Functions.
3. Add defense-in-depth Edge preflight to every endpoint, but never treat it as the only enforcement layer.
4. Make installation atomic or staged so the readiness predicate stays false until all required components are installed and validated.
5. Keep a deliberately small, documented exemption set for account deletion, deletion-job resumption, and security recovery. Each exemption needs a specific authorization and test.
6. Test false/missing/error readiness, partial migration state, and direct RPC calls bypassing Edge.
7. Keep public entitlement activation, Test Mode payment enablement, and schema installation readiness as three separate controls.

## Remaining source trace before implementation

Still required:
- Find and inspect the migration definitions for `claim_site_test_payment_provider_request`, `fail_site_test_payment_order`, `mark_site_test_payment_order_provider_unknown`, `attach_site_test_payment_provider_order`, and reconciliation context RPCs.
- Trace legacy publishing equivalents and every service-role caller.
- Inspect all direct SQL and Storage writes in the full Edge handlers and any background workers.
- Inspect grants and function ownership for every RPC, including inherited grants not reasserted in the canonical migration.
- Build the full object dependency graph and migration replay only in a disposable database.

## Explicit non-actions

No source function or migration was edited by this review. No SQL executed against Testing001 or Production. No secrets, flags, payment provider, Edge runtime, Storage objects, cron jobs, CI, or deployment were touched. PR #2 remains draft/open/unmerged.

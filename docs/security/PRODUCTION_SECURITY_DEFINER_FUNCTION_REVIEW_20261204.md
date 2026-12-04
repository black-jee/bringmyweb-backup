# SECURITY DEFINER function-by-function review — Production

Date: 2026-12-04  
Project: `bringmyweb-production` / `gttcbcmwibafbvkebhhh`  
Scope: read-only inspection of live PostgreSQL function definitions and effective EXECUTE privileges. No database changes were made.

## Findings summary

The current advisor's 15 authenticated-executable SECURITY DEFINER functions were inspected by reading their live definitions. The reviewed set has three distinct categories:

- Two public read functions and one boolean entitlement wrapper are executable by `anon` and `authenticated`.
- Twelve owner/admin or checkout functions are executable by `authenticated`, not `anon`.
- All inspected functions are owned by `postgres` and set `search_path = ''`.

This is a source/ACL review, not a substitute for adversarial runtime tests with real JWT claims and RLS. In particular, SQL Editor calls made as postgres cannot prove the behavior of PostgREST requests made as anon/authenticated.

## Function review matrix

| Function | Effective EXECUTE | Authorization visible in live body | Assessment |
|---|---|---|---|
| `admin_list_site_entitlement_monitor(text)` | authenticated | Requires `auth.uid()` and `private.is_platform_owner_aal2()`; validates filter | Owner-gated; test non-owner, owner without AAL2, and owner with AAL2 |
| `admin_send_site_expiry_reminder(uuid)` | authenticated | Requires platform-owner AAL2; validates project and writes reminder to that project's owner | Owner-gated; test non-owner/AAL1 rejection and valid owner flow |
| `create_site_draft(...)` | authenticated | Requires authenticated active account; validates document size/type and active package release; writes with `auth.uid()` ownership | Owner-scoped; runtime cross-user test required |
| `create_site_publishing_order(uuid,text,uuid)` | authenticated, service_role | Requires auth UID, active account, project owned by UID; serializes checkout; validates plans and billing/payment evidence | Owner-scoped; verify service_role caller expectations separately |
| `get_my_site_entitlement_notifications(integer)` | authenticated | Filters rows by `owner_user_id = auth.uid()`; validates limit | Owner-scoped read |
| `get_my_site_publishing_order_reconciliation_context(...)` | authenticated, service_role | Requires auth UID; resolves order only for that owner; repeats owner filter after lock | Owner-scoped; verify service_role is not used as a bypassing caller |
| `get_site_publishing_order_checkout_context(uuid)` | authenticated, service_role | Requires auth UID and order owner UID match | Owner-scoped; verify service_role caller expectations separately |
| `mark_my_site_entitlement_notification_read(bigint)` | authenticated | Updates only notification owned by auth UID | Owner-scoped write |
| `publish_site_version(uuid,bigint)` | authenticated | Requires active account, owned draft/project, revision match, paid publishing entitlement after shared locks, active package release | Strong publication gate visible; preserve unchanged |
| `rename_site_project(uuid,text)` | authenticated | Requires active account; updates only project owned by auth UID | Owner-scoped write |
| `save_site_draft(...)` | authenticated | Requires active account; locks draft/project owned by auth UID; optimistic revision and package identity match | Owner-scoped write; concurrency regression tests remain important |
| `unpublish_site(uuid)` | authenticated | Requires active account; shared project mutex; updates only project/publication owned by auth UID | Owner-scoped write |
| `get_published_site(text)` | anon, authenticated | Published slug lookup, published status, publication/version ownership match, then entitlement wrapper | Public read is intentional, but entitlement wrapper exposure should be removed without breaking public read |
| `get_public_site_availability(text)` | anon, authenticated | Validates slug; returns unavailable while public enforcement is disabled; only emits coarse expired/unavailable status | Public coarse status endpoint; data-minimization review, not an automatic revoke |
| `site_project_has_public_entitlement(uuid)` | anon, authenticated, service_role | SECURITY DEFINER wrapper over private entitlement predicate | Unnecessary direct public boolean RPC surface; remove only after callers and privacy policy are migrated |

## Important call-graph and RLS observations

- `get_published_site` calls `public.site_project_has_public_entitlement`.
- `private.list_public_site_reviews` (also SECURITY DEFINER) calls the same public wrapper, while limiting results to approved reviews for a published project.
- The anon SELECT policy `public reads only active publication privacy snapshots` on `public.site_privacy_config_versions` also calls the public wrapper.
- The authenticated owner-read policy on that table checks `owner_user_id = auth.uid()`.
- The private predicate `private.site_project_has_public_entitlement_at(uuid,timestamptz)` checks published project state, publication/version ownership consistency, and the entitlement state/time window. Direct EXECUTE for anon/authenticated was not present in the inspected privilege checks.
- `private` schema USAGE exists for anon/authenticated. Therefore the effective PostgREST exposed schema list must be confirmed before choosing a private helper as a replacement. A private schema name alone does not prove that a function cannot be exposed as RPC.

## Recommended disposable PostgreSQL 17 test matrix

Run only against a disposable replay database, never Production:

1. Seed users A and B, active and inactive account profiles, platform owner with and without AAL2, and distinct site projects for A and B.
2. Under anon JWT: published slug lookup succeeds only for an intentionally public, published, entitled fixture; draft, unpublished, unknown slug and expired-entitlement fixtures return no public document. Confirm privacy snapshot rows are only those linked to the active publication.
3. Under anon JWT: direct call to the boolean entitlement wrapper is rejected after proposed ACL change; public site lookup and approved review listing continue to work.
4. Under authenticated user A: A can read/update A's own draft and notifications; A cannot read, rename, save, publish, unpublish, checkout, or reconcile B's project/order/notifications by substituting UUIDs.
5. Under authenticated non-owner: admin monitor and reminder RPCs reject. Owner with AAL1 rejects. Platform owner with AAL2 can use the intended admin functions.
6. Under authenticated owner: publish with valid paid entitlement succeeds; trial-only, expired, malformed evidence, missing payment, mismatched owner, stale revision and inactive account reject.
7. Verify the private policy helper cannot be called as a direct anon/authenticated RPC under the actual PostgREST schema configuration.
8. Verify role ACLs after migration: public wrapper not executable by anon/authenticated; only intended internal callers and service-role operations retain the necessary grants.
9. Run catalog checks, RLS tests, SQL-level function tests, and HTTP/PostgREST integration tests using anon and authenticated JWTs. SQL Editor-only tests are insufficient.

## Outstanding configuration evidence

- `current_setting('pgrst.db_schemas', true)` and `current_setting('pgrst.db_extra_search_path', true)` both returned NULL in the SQL session. This does not identify the effective PostgREST exposed schemas.
- Available Supabase connector actions do not expose Auth provider/redirect settings, leaked-password-protection configuration, or the effective PostgREST API schema configuration. The live advisor reports leaked-password protection disabled.
- Verify these in Supabase Dashboard/Management API before changing grants or considering launch readiness.

## Explicit non-actions

No ACLs, policies, functions, Auth settings, secrets, payment Edge Functions, or release flags were changed. Public enforcement, preview publishing, and private asset delivery remain disabled. This review does not authorize a Production migration or release.

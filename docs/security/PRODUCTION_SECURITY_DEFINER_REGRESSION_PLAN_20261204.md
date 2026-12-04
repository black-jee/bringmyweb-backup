# Production SECURITY DEFINER remediation — disposable regression plan

Date: 2026-12-04  
Target: `bringmyweb-production` baseline, PostgreSQL 17  
Status: test plan only; no remediation migration has been authored or applied.

## Why this is a separate gate

The live public entitlement wrapper is used by two SECURITY DEFINER read functions and one anonymous RLS policy. Removing its anon/authenticated EXECUTE grant before replacing all three dependencies can silently break public site rendering, approved reviews, or active privacy snapshots. A schema name such as `private` does not prove a helper is unreachable through PostgREST; the effective exposed schema list is still unknown.

The existing repository tests cover owner isolation, MFA, public entitlement behavior, and general ACL boundaries. They do not yet assert the proposed replacement call graph and post-remediation public wrapper ACL as a single integrated change. Do not edit existing tests to encode a future state until a migration proposal exists.

## Proposed migration scope — deliberately narrow

A future proposal should:

1. Add a narrowly scoped private helper suitable for use by the anonymous privacy-snapshot RLS policy, or use an equivalent reviewed policy expression. It must only answer the entitlement predicate for the requested project and must not return billing details.
2. Change `public.get_published_site(text)` to call the private entitlement predicate directly while preserving its existing published slug, project status, publication/version owner-consistency checks, return shape, and public access behavior.
3. Change `private.list_public_site_reviews(text,integer)` to call the private predicate directly while preserving approved-review filtering, published project/publication checks, ordering, and limit bounds.
4. Replace the privacy-snapshot policy's call to the public wrapper with the narrowly scoped policy helper/expression.
5. Revoke direct EXECUTE on `public.site_project_has_public_entitlement(uuid)` from `anon` and `authenticated` only after the prior changes are installed. Retain a grant only for a confirmed legitimate caller; do not assume service_role needs it.
6. Keep the private predicate itself inaccessible as a direct RPC to anon/authenticated unless a reviewed, narrowly scoped policy helper explicitly requires its own EXECUTE grant. If such a grant is needed, prove the schema is not exposed as a PostgREST RPC surface or redesign the helper accordingly.

No payment, checkout, expiry, publication writer, account deletion, asset delivery, or release-switch logic belongs in this remediation.

## Disposable PostgreSQL 17 regression matrix

Run on a clean local Supabase/PostgreSQL 17 replay of the exact frozen Production baseline, then apply only the proposed remediation migration. Use transaction-scoped synthetic fixtures with rollback. No remote DB URL, Production key, or customer data may be present.

### A. ACL and catalog checks

- Assert `anon` cannot EXECUTE `public.site_project_has_public_entitlement(uuid)`.
- Assert `authenticated` cannot EXECUTE the public wrapper.
- Assert the private timestamped entitlement predicate remains non-executable by anon/authenticated directly.
- Assert the new policy helper's EXECUTE grant is no broader than required by the RLS policy.
- Assert all changed SECURITY DEFINER functions retain owner `postgres`, empty `search_path`, and expected result signatures.
- Assert the privacy snapshot policy no longer references the public wrapper.
- Assert the two SECURITY DEFINER public read callers and the private review caller no longer reference the public wrapper.
- Assert no function, view, policy, or trigger exposes billing/payment evidence or entitlement internals.

### B. Anonymous public read behavior

Seed synthetic projects representing: paid and current; expired; unpaid/trial-only; unpublished; mismatched publication/version owner; and a valid public site with an active privacy snapshot. Include only synthetic published content.

As `anon` using PostgREST-equivalent JWT claims:
- Valid paid/current published site: existing public site payload is returned with the same shape.
- Expired, unpaid/trial-only, unpublished, invalid slug and mismatched ownership fixtures: no public site payload is returned.
- Approved reviews for the valid public site remain visible; pending/rejected reviews remain hidden.
- Valid active privacy snapshot remains readable.
- Superseded, inactive, unpublished, expired-entitlement, and cross-project privacy snapshots remain hidden.
- Direct RPC call to the public boolean wrapper is rejected.
- Direct RPC call to the private predicate/helper is rejected (or is proven not exposed through actual PostgREST configuration).

### C. Authenticated owner isolation

Create owner A and owner B with separate projects and publication fixtures. Authenticate each through request JWT claims:
- A can access only A's intended public/owner data.
- A cannot use B's project UUID or slug to obtain B's private data or privacy configuration.
- B cannot access A's owner-only privacy snapshots.
- Authenticated users cannot invoke the public boolean wrapper directly.
- Public read behavior for published/entitled sites remains identical to anon behavior where intended.

### D. Entitlement boundary and regression

For each public read surface, test:
- paid period strictly in the future;
- paid period exactly at expiry boundary;
- paid period in the past;
- malformed billing evidence;
- owner/project mismatch;
- publication/version mismatch;
- scheduled cancellation with paid time remaining;
- manually unpublished project;
- legacy-review state.

Capture a baseline result before the proposed change and assert the same expected public visibility after the change. Do not introduce a new grace/trial rule or change the canonical private predicate's business logic.

### E. HTTP/PostgREST integration

SQL role switching is necessary but insufficient. Against a disposable local Supabase stack:
- issue real HTTP requests to `/rest/v1/rpc/get_published_site` and the review/public table endpoints using the local anon key;
- repeat with synthetic authenticated JWTs for owners A and B;
- verify wrapper/helper direct RPC calls return permission/not-found errors;
- inspect the effective exposed schema list from the local PostgREST configuration;
- verify no new private helper appears as an RPC endpoint.

## Required evidence before any Production request

- PostgreSQL 17 baseline replay passes.
- Proposed migration applies cleanly and is idempotent on the disposable stack.
- Every test group A–E passes.
- Public site JSON/result contract is unchanged for valid entitled fixtures.
- No public data leaks for expired/unpublished/cross-owner fixtures.
- Diff reviewed against live function definitions, not reconstructed from assumptions.
- A new Production approval request contains the exact migration filename, SHA-256, SQL diff, test run URL, and rollback/recovery plan.

## Current state and non-actions

- This plan does not include executable SQL and does not alter the database.
- Production Auth, PostgREST, grants, policies, functions, secrets and release settings remain unchanged.
- Supabase advisor still reports leaked-password protection disabled; configure it separately through the supported Auth settings surface after reviewing impact.
- Google OAuth and redirect URLs remain unverified.
- Effective PostgREST exposed schemas remain unverified; SQL `current_setting('pgrst.db_schemas', true)` returned NULL and is inconclusive.


## Live Production definition inspection — 2026-12-04 follow-up

Read-only catalog inspection on the Production project confirmed the following exact call graph and properties:

| Routine | Security mode | Owner | Direct API grants | Current dependency |
|---|---|---|---|---|
| `public.get_published_site(text)` | SECURITY DEFINER, STABLE, empty search_path | postgres | Existing public read RPC | Calls public entitlement wrapper |
| `private.list_public_site_reviews(text,integer)` | SECURITY DEFINER, STABLE, empty search_path | postgres | EXECUTE to anon and authenticated | Calls public entitlement wrapper |
| `public.site_project_has_public_entitlement(uuid)` | SECURITY DEFINER, STABLE, empty search_path | postgres | EXECUTE to anon, authenticated, service_role | Calls timestamped private predicate |
| `private.site_project_has_public_entitlement_at(uuid,timestamptz)` | SECURITY DEFINER, empty search_path | postgres | Owner-only EXECUTE | Canonical entitlement decision |

The anonymous policy on `public.site_privacy_config_versions` is named `public reads only active publication privacy snapshots`. Its current predicate requires a matching active publication and calls `site_project_has_public_entitlement(publication.project_id)`. The authenticated owner policy is separate and checks `owner_user_id = auth.uid()`.

The timestamped private predicate itself verifies project status, publication/version owner consistency, release enforcement, and the existing legacy-review/trial/active/grace billing rules. This review must not rewrite those business rules.

### Safer candidate call graph

The likely narrow design is now more concrete:

1. Add `private.site_project_has_current_public_entitlement(uuid)`, a SECURITY DEFINER STABLE wrapper that supplies `statement_timestamp()` internally and delegates to the existing timestamped private predicate. It must return only boolean and preserve the canonical entitlement logic.
2. Change `public.get_published_site(text)` and `private.list_public_site_reviews(text,integer)` to call the new private current-time helper (or the timestamped predicate with `statement_timestamp()`) directly.
3. Change the anonymous privacy snapshot policy to call the private current-time helper.
4. Grant EXECUTE on that narrowly scoped private helper only to the roles that need to evaluate the RLS policy / internal read path. The existing private review RPC already has anon/authenticated EXECUTE.
5. Revoke anon/authenticated/service_role EXECUTE on the public boolean wrapper only after all dependencies are replaced; remove any unneeded wrapper entirely only after a full dependency search.
6. Keep direct EXECUTE on the timestamped private predicate owner-only.

This design is conditional on proof that Production PostgREST does not expose the `private` schema. The repository's local `supabase/config.toml` exposes only `public` and `graphql_public`, and its extra search path is `public` and `extensions`; that is useful local-test configuration, **not proof of Production's effective Dashboard/Management API setting**. Production's runtime setting could not be established from SQL (`current_setting('pgrst.db_schemas', true)` returned NULL). Therefore no migration should be authored/applied and no private helper EXECUTE grant should be added until the live exposed-schema setting is independently verified.

### Additional observation

`private.list_public_site_reviews(text,integer)` currently has EXECUTE grants to anon and authenticated. That is intentional only if the private schema is excluded from PostgREST RPC exposure and this function is called through a trusted application path. The proposed HTTP tests must verify both (a) the intended application path still works and (b) direct `/rest/v1/rpc/list_public_site_reviews` is not exposed. Do not treat a schema name of `private` as sufficient evidence by itself.

### Current read-only verification boundary

- Catalog definitions, policy expression, function owner, SECURITY DEFINER flag, search_path and ACLs were inspected directly.
- No Production function, grant, policy, schema setting, Auth setting, secret or release switch was changed.
- No customer records were queried; Production Site Studio project, billing and publication tables remain empty per the earlier count verification.

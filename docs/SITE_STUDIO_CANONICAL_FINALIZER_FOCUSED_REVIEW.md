# Site Studio canonical Test Mode finalizer — focused source review

Date: 2026-11-29  
Branch: `fix/razorpay-testing001-preview-cors`  
Scope: read-only comparison of the pending canonical migration with Testing001 live definitions, constraints, and repository tests. No database or deployment changes.

## Outcome

**Do not apply `20261129220000_site_test_payment_canonical_finalizer.sql` yet.** The migration improves the lock protocol, but this source review found a webhook validation defect that should be corrected and covered by regression tests before any isolated replay or Testing001 approval.

## 1. Confirmed live/source mismatch

Testing001 currently has the older implementations:
- `expire_site_publication_entitlements` still uses a materialized candidate CTE with `FOR UPDATE SKIP LOCKED`, then updates billing/publication/project through sibling data-modifying CTEs. It has no per-user or project advisory-lock protocol.
- `create_site_test_payment_order` takes a project row lock directly and has no project advisory lock.
- `complete_site_test_payment_order` and the webhook wrapper are older than the pending canonical definitions.
- `private.publish_site_version_internal` and `private.unpublish_site_internal` are installed definitions that must be reconciled with the pending guarded replacements.

The pending migration's intended lock order is materially safer: per-user advisory lock, account/deletion recheck, project advisory lock, then order/publication/billing/project row locks. Its expiry path locks publication -> billing -> project rows sequentially. This remains source-level evidence only; no two-session PostgreSQL test has been run.

## 2. Webhook input validation is currently a no-op

In the pending replacement for `public.complete_site_test_payment_from_webhook`, the initial validation block has this shape:

```sql
if invalid_input_predicate then
end if;
```

There is no `RAISE` (or other action) inside the branch. Thus the stated validation predicate does not reject malformed input. In particular, the predicate's payload-hash regular expression is `^[0-9a-f]{64}` without a terminal `$`, so even if a raise were added, a 64-character lowercase hex prefix followed by extra characters would match.

The finalizer subsequently checks the provider order/payment ID patterns, amount, and INR currency, but the webhook wrapper should independently reject malformed event identifiers and payload hashes before recording an event. **Corrected in commit \`ffd11b60713aba0690dd567c3830b6a7948ef5d4\`:** the branch now raises \`invalid_test_payment_webhook_event\`, checks exact provider-reference formats, positive amount, INR currency, and a fully anchored 64-character lowercase SHA-256 hash. Added static regression coverage in \`tests/site-studio/canonical-finalizer-validation.test.js\` (commit \`f259ea657389495a7bdfca73e88a580b3543cf12\`). The test has not been run. Runtime cases still required:
- invalid/blank/overlong event IDs;
- non-hex hashes;
- hashes shorter or longer than exactly 64 characters;
- valid 64-character lowercase SHA-256 hex;
- malformed provider references, non-positive or mismatched amount, and non-INR currency.

## 3. Revalidate both immutable association fields

The canonical finalizer reads `project_id` and `owner_user_id` from the order before acquiring the user/project advisory locks. After it locks the order row, it currently revalidates the project ID but does not compare the locked row's owner ID to the previously observed owner ID.

The webhook wrapper does compare both fields. **Corrected in commit \`ffd11b60713aba0690dd567c3830b6a7948ef5d4\`:** the finalizer now checks both project and owner association against the pre-lock values. Static regression coverage was added in \`tests/site-studio/canonical-finalizer-validation.test.js\`; it has not been executed. The locked-row check is now symmetric:
- locked `project_id` must equal the pre-lock project ID;
- locked `owner_user_id` must equal the pre-lock owner ID.

This is defense in depth around the assumption that the order's owner/project association is immutable. Testing001's order table has owner/project foreign keys and uniqueness constraints, but the inspected table has no user-defined trigger enforcing association immutability. A mismatch should fail closed before any entitlement writes.

## 4. Existing PGlite coverage is not sufficient

The repository has extensive PGlite payment-ledger fixtures and static lock-order assertions. A new focused Node test now asserts the webhook validation guard and owner recheck. It complements, but does not replace, runtime PGlite coverage.

The PGlite test file itself has not been executed in this review. Static source assertions are not runtime proof. Even after PGlite passes, real two-session PostgreSQL tests remain required for:
- deletion vs finalization;
- webhook delivery vs browser verification;
- expiry vs publish/unpublish;
- concurrent finalizers for different orders on one project.

## 5. Existing privilege observation

Testing001 reports RLS enabled on `private.site_test_payment_orders`; the inspected `service_role` does not have direct UPDATE privilege on that table. The canonical migration's separate revocation of `service_role` direct DML on `public.site_publications` is still required because Testing001 previously had service-role INSERT/UPDATE/DELETE there.

## 6. Required next steps

1. Correct the webhook validation branch and anchor the payload-hash regex.
2. Revalidate owner and project association after locking the finalizer order row.
3. Add focused regression tests for both defects.
4. Run the complete PGlite/Node test suite in a disposable environment and capture actual output.
5. Replay the complete reconciled migration set in disposable PostgreSQL and run real multi-session lock tests.
6. Reconcile all pending definitions against Testing001 live objects, then seek separate explicit approval before any Testing001 SQL application.

No SQL was applied. No live rows, grants, functions, cron jobs, Storage objects, Auth settings, payment records, deployments, CI workflows, or PR state were changed.

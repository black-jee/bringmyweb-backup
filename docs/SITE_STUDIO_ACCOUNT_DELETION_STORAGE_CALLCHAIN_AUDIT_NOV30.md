# Site Studio account-deletion and Storage cleanup call-chain audit — Nov 30

Target database: Testing001 (`vctyqqzedytovfsayqae`).
Repository source inspected: `black-jee/bringmyweb-backup`, branch `fix/razorpay-testing001-preview-cors`.
Important provenance limitation: repository branch source is not proof of the exact deployed Edge Function bundle. The database function definitions below are live catalog evidence; Edge Function files are branch-source evidence only. No code was deployed and no database writes were made.

## 1. Live deletion-job manifest

Live `private.account_deletion_jobs` columns:
- `user_id uuid PRIMARY KEY`
- `object_paths text[] NOT NULL DEFAULT '{}'`
- `site_asset_paths text[] NOT NULL DEFAULT '{}'`
- `created_at timestamptz NOT NULL DEFAULT now()`

No table-level trigger was returned for this table in the catalog inspection.

### Live `public.prepare_account_deletion(uuid)`

- Service-role only.
- Serializes retries by user ID with transaction advisory lock.
- Protects platform-owner accounts.
- Requires the Auth user still exists.
- Returns an existing job's payment-evidence paths if already prepared.
- Otherwise captures payment-evidence paths, creates the deletion job, and removes relational organiser data in the same transaction.

### Live `public.prepare_site_asset_deletion(uuid)`

- Service-role only.
- Takes the same user-keyed advisory transaction lock.
- Requires an existing deletion job.
- Enumerates all objects under every owned Site Studio project ID in both buckets:
  - `site-studio-assets` (legacy/public)
  - `site-studio-assets-private` (private)
- Prefix matching is project-ID scoped (`<project-uuid>/...`).
- Stores the manifest in `account_deletion_jobs.site_asset_paths`.
- Encodes private bucket paths with a `private:` prefix.

This is a durable manifest, not a browser deletion flow. The account deletion job is visible to `private.is_active_account()`, so once prepared it blocks owner account activity while cleanup is pending.

### Resume and completion

- `public.resume_account_deletion_storage(uuid)` is service-role only and returns both persisted manifests only after the Auth user no longer exists.
- `public.complete_account_deletion_storage(uuid)` is service-role only and deletes the job row. It must be called only after object deletion and Auth deletion are confirmed.
- The job row is the safety barrier against a concurrent owner upload creating new orphaned assets during deletion.

## 2. Branch Edge Function call sequence (not deployed-source proof)

Inspected branch files:
- `supabase/functions/delete-account/index.ts`
- `supabase/functions/_shared/account-deletion.ts`

The branch sequence is:
1. Validate bearer token with Auth `getUser()`.
2. Require recent interactive authentication (`auth_time` within 10 minutes).
3. Require explicit DELETE confirmation and matching account email.
4. Reject platform-owner account.
5. Call `prepare_account_deletion`.
6. Call `prepare_site_asset_deletion`.
7. Remove payment-evidence objects in batches of 100.
8. Remove legacy/public Site Studio objects in batches of 100.
9. Remove private Site Studio objects in batches of 100.
10. Delete the Auth user.
11. Call `complete_account_deletion_storage` only after Auth deletion is confirmed.
12. If Auth has already been deleted after an earlier partial failure, resume from the persisted manifests rather than recomputing paths from cascaded-away rows.

The code correctly treats missing or malformed manifest responses as failure, not as an empty list. Failed Storage deletion leaves the durable job in place for retry.

## 3. What this proves about browser Storage DELETE policies

The inspected account-deletion flow does not rely on authenticated browser-side Storage DELETE. It uses a service-role Edge Function and durable server-generated path manifests for both Site Studio buckets.

However, this does **not** yet prove that browser DELETE policies are unused across the entire product. Repository code search did not return indexed results for the relevant `.remove()` strings, and the branch source is not proof of every runtime caller or deployed bundle.

Therefore:
- Do not remove the two authenticated DELETE policies yet.
- First enumerate all client-side Storage `remove` calls, upload compensation paths, admin cleanup workflows, and deployed Edge Function callers.
- If a legitimate owner asset-delete feature exists, migrate it to an owner-authorized server-side deletion RPC/Edge Function that validates project ownership, active-account status, path prefix and object metadata, and writes an auditable deletion intent.
- Preserve service-role account-deletion cleanup as a separate privileged path.
- Do not allow arbitrary client-supplied object paths or cross-project/bucket deletion.

## 4. Payment/webhook and account deletion interaction

The publishing payment webhook wrapper currently:
- Inserts or locks a durable event row.
- Checks event type, payment ID and payload SHA-256 on duplicate delivery.
- Calls `complete_site_publishing_order`.
- Marks the event processed in the same database transaction as entitlement finalization.
- If finalization fails, the event ledger update rolls back and the Edge Function returns 503, allowing provider retry.

The Test payment webhook wrapper locks the order, records/locks the event, calls the Test finalizer, and marks event/order processed in the same transaction.

The normal subscription webhook path persists signed event evidence first, then processes it in a separate RPC. It returns 503 for non-terminal/deferred states. It uses event timestamp and priority to reject stale provider events and preserves events whose subscription mapping is not yet available.

**Unresolved concurrency issue:** account deletion creates a deletion-job barrier and removes relational rows, while payment finalizers lock order/project/billing rows. We have not yet established one global lock order across deletion, order creation, webhook finalization, publication triggers, and Storage cleanup. A race could otherwise finalize a paid order while deletion is beginning, or block deletion on retained RESTRICT foreign keys. This requires explicit two-session tests and FK/cascade review before modifying any finalizer.

## 5. Readiness-gate design implications

- Do not gate provider webhook evidence ingestion on owner workspace readiness. A genuine provider event must remain durably recorded and retryable.
- Do gate new owner payment-order creation on schema installation readiness.
- Do not let the existing publishing finalizer activate entitlement while the schema is unready; redesign it around durable payment evidence plus separately retryable fulfillment.
- Account deletion and its service-role Storage cleanup must remain available regardless of Site Studio readiness.
- The deletion manifest and job barrier must not be blocked by a pending Site Studio setup.
- Public visitor submission/readiness semantics remain separate from owner account active-state checks.
- Keep both browser DELETE policies until complete caller inventory proves no supported flow depends on them.

## 6. Outstanding checks

1. Inspect all FKs from Site Studio payment/order/webhook/billing tables to Auth users, projects, billing accounts and publications; determine RESTRICT/CASCADE behavior during account deletion.
2. Inspect all account deletion callers, scheduled retries and operational runbooks.
3. Enumerate all Storage `remove` calls in every branch source and deployed function version where source is recoverable.
4. Inspect upload cleanup/compensation code and prove whether it uses client delete or service-role deletion.
5. Map account-deletion locks against payment finalizer/order creation/trial/publication lock acquisition.
6. Write concurrent transaction tests for deletion vs paid webhook, order creation vs deletion, Storage upload vs deletion manifest, and retry after partial object deletion.
7. Verify deployed Edge Function source/version correspondence before any rollout.

No SQL changes, migration application, storage object changes, Edge Function deployments, Auth changes, environment changes, or hosting deployments were performed.

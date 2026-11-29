# Site Studio account-deletion RPC hardening review — Nov 30

Target: Testing001 Supabase project `vctyqqzedytovfsayqae`.
Sources: live PostgreSQL function definitions/ACL/RLS catalog and current PR branch `_shared/account-deletion.ts`.
No live changes, no function deployment, and no Auth/Storage deletion performed.

## 1. Live deletion transaction sequence

### `public.prepare_account_deletion(uuid)`
- SECURITY DEFINER; fixed search_path `pg_catalog, public, private, auth`.
- EXECUTE ACL: postgres and service_role only.
- Requires `auth.role()='service_role'`, non-null target, target Auth identity exists, and target is not a platform owner.
- Acquires transaction advisory lock derived from target user UUID.
- Returns existing deletion-job payment-evidence manifest on retry (FOR UPDATE on job row).
- Otherwise captures organiser/payment-evidence Storage paths, inserts `private.account_deletion_jobs`, and deletes ordinary organiser relational data in the same transaction.
- Does not delete Site Studio rows in the inspected body.

### `public.prepare_site_asset_deletion(uuid)`
- SECURITY DEFINER; empty search_path.
- EXECUTE ACL: postgres and service_role only.
- Requires JWT role service_role, non-null target and an existing deletion job.
- Acquires the same per-user advisory transaction lock.
- Enumerates paths scoped by every owned Site Studio project UUID in both `site-studio-assets` and `site-studio-assets-private`.
- Encodes private bucket entries using a `private:` prefix and persists the manifest to the job row.

### `public.resume_account_deletion_storage(uuid)`
- SECURITY DEFINER; empty search_path.
- EXECUTE ACL: postgres and service_role only.
- Requires service_role, non-null target, and Auth identity already absent.
- Returns both previously persisted manifests from the deletion job. It does not reconstruct paths from project rows.

### `public.complete_account_deletion_storage(uuid)`
- SECURITY DEFINER; search_path `pg_catalog, private, auth`.
- EXECUTE ACL: postgres and service_role only.
- Requires service_role, then unconditionally deletes the deletion-job row by user ID and returns whether a row was deleted.
- The live body does not independently verify that the Auth identity is absent.
- It also cannot prove that the Edge Function actually removed all Storage objects; that proof is currently represented by the trusted caller's sequencing.

## 2. Current Edge Function shared flow

Branch `supabase/functions/_shared/account-deletion.ts`:
1. Calls `prepare_account_deletion`.
2. If that errors, calls `resume_account_deletion_storage` and validates both manifests.
3. Otherwise calls `prepare_site_asset_deletion` and validates its manifest.
4. Removes payment-evidence, legacy Site Studio, and private Site Studio objects in batches of 100.
5. Deletes Auth user; if delete reports error, calls `getUserById` and accepts only a definitely missing identity.
6. Calls `complete_account_deletion_storage` only after Auth deletion is confirmed.
7. Any Storage failure stops before Auth deletion; any completion error leaves a retryable cleanup condition.

This sequencing is good at the application layer and has mocked unit coverage. It is not a database-enforced precondition on the final cleanup RPC.

## 3. Hardening issue: final RPC can clear the durable barrier too early

The deletion job is the durable account-write barrier: `private.is_active_account()` returns false while a job exists.

The live `complete_account_deletion_storage(uuid)` body deletes that barrier without checking `auth.users`. A service-role caller that invokes it early can remove the barrier while the Auth identity still exists. If the caller then fails to delete Auth or has not completed Storage cleanup, the account may become active again and can potentially create new data/assets.

The current shared Edge Function does not do this in its normal path, but a privileged RPC should defend its own critical invariant rather than rely exclusively on caller ordering.

Required change for a future reviewed migration:
- Under the per-user advisory lock, require that `auth.users.id = p_user_id` no longer exists before deleting the job row.
- Keep the job row when Auth still exists; raise a stable SQLSTATE/message.
- Consider a separate explicit completion marker for Storage cleanup if the system needs database-verifiable proof. Do not claim the DB can independently prove external Storage deletion without an authenticated receipt/manifest-completion protocol.
- Ensure the finalizer cannot race a retry or clear a job for a different deletion generation.
- Add tests: attempt completion while Auth still exists (must fail and preserve job); after Auth deletion and manifest removal (must succeed); duplicate completion (well-defined idempotent result); retry after Auth deletion (resume still works).

## 4. Bigger blocker: retained Site Studio FKs still prevent Auth deletion

Live RESTRICT relationships remain on trial claims, Test/publishing payment orders and Test fixture pointers. `prepare_account_deletion` does not detach or tombstone those records. Therefore, after Storage cleanup, the Auth delete can still fail at the database FK boundary for affected accounts. The current mocked Edge Function tests do not model this.

Do not weaken these FKs to CASCADE. First design a retained subject/tombstone model that preserves:
- trial uniqueness and claim history;
- pending/provider_unknown order reconciliation;
- paid/verified provider evidence and webhook idempotency;
- immutable accepted billing agreement records;
- fixture pair semantics and audit trail.

The tombstone model and retention periods need explicit product/legal approval before implementation.

## 5. RLS / function boundary observations

- `private.account_deletion_jobs` has RLS enabled; FORCE RLS is false.
- The four RPCs above are SECURITY DEFINER and EXECUTE is limited to postgres/service_role.
- The deletion job's visibility to private account activity checks makes it a critical security barrier. Preserve its private schema and do not grant browser roles access.
- All four functions use fixed search_path settings (the two latest asset/resume functions use empty search_path).
- The two preparation RPCs use different role-claim accessors (`auth.role()` vs `auth.jwt()->>'role'`). Both are service-role-only in ACL, but future normalization should avoid changing JWT/service-role semantics without testing the deployed Supabase runtime.

## 6. Current decision

No migration has been authored or applied for these findings. First implement a disposable PostgreSQL test fixture with the real RESTRICT FKs and account-deletion job, then add:
1. real FK failure test for a user with retained trial/payment rows;
2. tombstone transfer/backfill invariants;
3. final RPC early-completion rejection;
4. deletion retry after Auth removal;
5. two-session deletion/payment lock tests.

PR #2 remains draft/open/unmerged. No live Auth, Storage, database, Edge Function, or hosting changes occurred.

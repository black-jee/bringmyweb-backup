# Historical Site Studio Payment Migration Reconstruction Packages — 30 Nov 2026

## Purpose and safety status

This document is a provenance-aware reconstruction package for the two migration identities that are present in the Testing001 migration ledger but whose original applied SQL bodies have not been recovered:

- `20261127050231_site_studio_one_time_publishing_orders`
- `20261128064423_site_studio_test_payment_ledger`

**This is not a recovered historical migration archive and is not executable migration SQL.** It separates (a) source files currently present in the branch, (b) current Testing001 catalog state, and (c) historical facts that remain unknowable from the evidence available. Do not apply either proposal file under its historical version, do not rewrite `schema_migrations`, and do not use this document as a migration replay substitute.

## Evidence provenance

Branch: `fix/razorpay-testing001-preview-cors`  
Inspected commit: `1a7d7ceed63c49da30aed40a33783bd69b1cd6a5`  
Supabase target inspected read-only: Testing001 (`vctyqqzedytovfsayqae`).

| Historical identity | Current branch file | Git blob SHA-1 | Source status |
|---|---|---|---|
| `20261127050231_site_studio_one_time_publishing_orders` | `supabase/migrations/20261127050231_site_studio_one_time_publishing_orders.sql` | `3501cb67df32fbb6a1b786a661be53fa7a0f1d2b` | Begins with **PROPOSAL ONLY**; contains initial DDL plus later retry-safety delta. Not evidence of the exact applied body. |
| `20261128064423_site_studio_test_payment_ledger` | `supabase/migrations/20261128064423_site_studio_test_payment_ledger.sql` | `726b4d0502b86632f987306a3d0f0456ba6df523` | Begins with **PROPOSAL ONLY**; contains isolated QA/Test Mode ledger design. Not evidence of the exact applied body. |

The values above are Git blob object IDs (SHA-1), **not SHA-256 checksums of the SQL bytes** and not comparison hashes for the SQL that was applied remotely. No original archive, original SQL byte stream, or trusted checksum of either applied body was found in the checked repository history or Library search. Therefore exact historical recovery and hash reconciliation are still unproven.

## Package A — one-time publishing orders

### What is evidenced in the current Testing001 catalog

Current table: `private.site_publishing_orders`.

Current columns:

- `id uuid NOT NULL DEFAULT gen_random_uuid()`
- `project_id uuid NOT NULL`
- `owner_user_id uuid NOT NULL`
- `plan_id text NOT NULL`
- `amount_minor integer NOT NULL`
- `currency text NOT NULL DEFAULT 'INR'`
- `duration_days integer NOT NULL`
- `receipt text NOT NULL`
- `provider_order_id text NULL`
- `provider_payment_id text NULL`
- `status text NOT NULL DEFAULT 'pending'`
- `created_at timestamptz NOT NULL DEFAULT now()`
- `provider_order_created_at timestamptz NULL`
- `paid_at timestamptz NULL`
- `client_request_id uuid NULL`
- `provider_request_started_at timestamptz NULL`

Current constraints include:
- FK `project_id -> public.site_projects(id) ON DELETE RESTRICT`
- FK `owner_user_id -> auth.users(id) ON DELETE RESTRICT`
- primary key on `id`; unique `receipt`, `provider_order_id`, and `provider_payment_id`
- allowlisted plan IDs, INR currency, amount values 30000/70000/120000, duration values 30/90/180, and exact plan/amount/duration combinations
- lifecycle state check for pending/requesting/provider_unknown/created/paid/failed, including provider-reference and paid_at consistency.

Current indexes include:
- PK/unique indexes for id, receipt, provider order, provider payment
- `site_publishing_orders_owner_idx(owner_user_id, created_at DESC)`
- `site_publishing_orders_pending_idx(created_at)` for pending/created
- `site_publishing_orders_intent_uidx(owner_user_id, project_id, client_request_id)` where request ID is not null
- `site_publishing_orders_one_active_per_project_uidx(project_id)` for pending/requesting/provider_unknown/created.

Current table posture observed: RLS enabled, not forced; no direct SELECT/INSERT/UPDATE/DELETE privilege was reported for anon, authenticated, or service_role in the catalog privilege check. The table has no non-internal triggers in the current catalog.

### Current functions observed referencing this table

Catalog definitions were inspected for current functions including:
- `create_site_publishing_order(uuid, text, uuid)`
- `claim_site_publishing_provider_request(uuid)`
- `attach_site_publishing_provider_order(uuid, text)`
- `mark_site_publishing_order_provider_unknown(uuid)`
- `fail_site_publishing_order(uuid)`
- `get_site_publishing_order_checkout_context(uuid)`
- `get_site_publishing_order_reconciliation_context(uuid)`
- `complete_site_publishing_order(text, text, integer, text)`
- evidence-first functions added in the current branch proposal: `record_site_publishing_payment_evidence(...)` and `fulfill_site_publishing_payment_evidence(text)`.

These are **current-state definitions**, not proof of which exact function bodies existed immediately after the historical migration was applied. Later migrations have replaced or extended several routines.

### Historical unknowns

The original applied file's exact statement order, initial column set, initial function signatures/bodies, initial grants, comments, intermediate constraint/index names, and whether any statements were subsequently edited before application cannot be proven from the current catalog. Current catalog state is the result of the entire later migration chain and cannot identify every intermediate state.

## Package B — Test Mode payment ledger

### What is evidenced in the current Testing001 catalog

Current table: `private.site_test_payment_orders`.

Current columns:

- `id uuid NOT NULL DEFAULT gen_random_uuid()`
- `project_id uuid NOT NULL`
- `owner_user_id uuid NOT NULL`
- `client_request_id uuid NOT NULL`
- `plan_id text NOT NULL`
- `amount_minor integer NOT NULL`
- `currency text NOT NULL DEFAULT 'INR'`
- `duration_days integer NOT NULL`
- `receipt text NOT NULL`
- `provider_order_id text NULL`
- `provider_payment_id text NULL`
- `status text NOT NULL DEFAULT 'pending'`
- `verification_status text NOT NULL DEFAULT 'not_started'`
- `webhook_status text NOT NULL DEFAULT 'not_received'`
- `duplicate_event_count integer NOT NULL DEFAULT 0`
- `created_at timestamptz NOT NULL DEFAULT now()`
- `updated_at timestamptz NOT NULL DEFAULT now()`
- `provider_order_created_at timestamptz NULL`
- `checkout_verified_at timestamptz NULL`
- `webhook_received_at timestamptz NULL`
- `webhook_processed_at timestamptz NULL`
- `paid_at timestamptz NULL`

Current constraints include:
- FKs to `public.site_projects(id)` and `auth.users(id)`, both `ON DELETE RESTRICT`
- unique owner/project/client-request tuple, receipt, provider order, and provider payment
- INR, allowlisted plan/amount/duration, lifecycle status, verification status, webhook status, nonnegative duplicate count
- paid-state invariant requiring provider payment ID, paid_at, and verified status
- provider-order reference/lifecycle consistency.

Current indexes include:
- unique indexes for id, receipt, provider order, provider payment, and owner/project/client-request
- partial unique `site_test_payment_one_open_intent_uidx(owner_user_id, project_id)` for pending/requesting/provider_unknown/created
- `site_test_payment_orders_owner_idx(owner_user_id, project_id, created_at DESC)`.

Current table posture observed: RLS enabled, not forced; no direct SELECT/INSERT/UPDATE/DELETE privilege was reported for anon, authenticated, or service_role in the catalog privilege check. No non-internal triggers were present.

Current table: `private.site_test_payment_webhook_events`.

Current columns: `provider_event_id` (PK), `order_id`, `provider_payment_id`, `payload_sha256`, `event_created_at`, `delivery_count` (default 1), `processing_status` (default received), `duplicate_of_event_id`, `received_at` (default now), and `processed_at`.

Current constraints include FK `order_id -> private.site_test_payment_orders(id) ON DELETE RESTRICT`, SHA-256 hex format, positive delivery count, and received/processed/failed status. RLS is enabled, not forced; no direct table privileges for anon, authenticated, or service_role were reported. No non-internal triggers were present.

### Current functions observed referencing these tables

Catalog definitions were inspected for current functions including:
- `create_site_test_payment_order(uuid, text, uuid)`
- `claim_site_test_payment_provider_request(uuid)`
- `attach_site_test_payment_provider_order(uuid, text)`
- `mark_site_test_payment_order_provider_unknown(uuid)`
- `fail_site_test_payment_order(uuid)`
- `get_site_test_payment_checkout_context(uuid)`
- `get_site_test_payment_order_reconciliation_context(uuid)`
- `get_my_site_test_payment_reconciliation_context(uuid)`
- `get_my_site_test_payment_transactions(uuid)`
- `complete_site_test_payment_order(text, text, integer, text)`
- `complete_site_test_payment_from_webhook(...)`
- current-branch evidence-first functions: `record_site_test_payment_webhook_evidence(...)` and `fulfill_site_test_payment_webhook_evidence(text)`.

Again, these definitions reflect the current catalog after later changes, not the original historical application moment.

### Historical unknowns

The exact original ledger schema, initial fixture allowlist and fixture publication guard, original RPC signatures/bodies, ACLs, statement order, and any subsequent manual changes before later migrations cannot be reconstructed uniquely from current state. The current source proposal is not proof of the applied historical body.

## Replay and payment deployment gates

1. Do not replay either proposal file against Testing001 or Production.
2. A clean disposable migration replay must start from the exact trusted baseline and include every migration in order; this reconstruction note is not a replacement for missing historical SQL.
3. The branch's current evidence-first dependency migrations are:
   - `20261130030000_split_test_payment_webhook_evidence_and_fulfillment.sql`
   - `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`
4. These dependencies must pass isolated SQL integration tests and be explicitly approved/applied to Testing001 before deploying the six updated payment handlers.
5. The six handlers' current branch source uses evidence recording followed by separate fulfillment. Testing001 still has legacy deployed versions; no handler deployment is implied by this package.
6. Test Mode validation must use an explicitly designated disposable fixture and Razorpay Test Mode credentials. Verify webhook, checkout verification, reconciliation, duplicate delivery, event-ID collision, captured-payment-but-fulfillment-withheld, and later retry/fulfillment. Never use a real payment or public Production entitlement for this validation.

## Current completion assessment

- Historical SQL bodies recovered byte-for-byte: **No**.
- Current-state schema reconstruction from Testing001 catalog: **Partially documented here**.
- Original-body SHA-256 reconciliation: **Not possible with evidence currently available**.
- Duplicate timestamp/body reconciliation: **Not fully proven**; Git blob IDs are not applied-SQL checksums.
- Full clean disposable migration replay: **Not yet evidenced**.
- Six updated handlers deployed to Testing001: **No**; their SQL dependencies have not been installed.
- Real Test Mode end-to-end flows: **Not yet evidenced**.

This package is intentionally conservative: it preserves the distinction between an observed current state, a proposed reconstruction, and an authenticated historical migration body.


## Recovery correction — applied-ledger body verification

The Testing001 `supabase_migrations.schema_migrations.statements` column was subsequently queried directly. Both historical rows contain one complete statement. The complete statement strings were retrieved and compared character-for-character against the corresponding repository migration files.

| Historical identity | Ledger characters | Ledger MD5 | Exact repository-file match |
|---|---:|---|---|
| `20261127050231_site_studio_one_time_publishing_orders` | 31,206 | `44b95d500a7481b05e63a1f20db52edf` | Yes |
| `20261128064423_site_studio_test_payment_ledger` | 22,070 | `fff2b19954372ce3d3256a10e0c9d35c` | Yes |

This establishes that the current repository files are byte-for-byte-equivalent at the text/character level to the SQL bodies stored in the Testing001 applied migration ledger. The leading “PROPOSAL ONLY” comments are genuinely part of those applied statements and have been preserved. The files are recovered historical bodies; do not execute them again because their versions are already recorded as applied.

The eight duplicate-timestamp SQL bodies were also retrieved from the same ledger and compared character-for-character against their canonical earlier-version files. All eight comparisons passed. The current branch tree contains 113 SQL migration files and no duplicate 14-digit migration timestamps. The 29 Nov duplicate executable copies have been retired; the canonical applied-version files remain.

**Hash terminology:** the MD5 values above are the database ledger's MD5 of the stored SQL text, useful as provenance checksums. They are not SHA-256 hashes. Git blob object IDs are SHA-1 and should not be described as applied-SQL SHA-256 checksums.

## Updated completion status

- Both historical bodies: recovered from the applied ledger and exact-matched to repository files.
- Eight duplicate bodies: exact-matched to canonical applied ledger bodies; duplicate timestamp copies retired.
- Clean disposable full migration replay: still not evidenced.
- Payment/storage/ACL/duplicate-event/recovery test suite: still not evidenced as a complete passing run.
- Evidence-first SQL dependencies: not applied to Testing001.
- Six Edge Functions: still on legacy live versions; deployment remains gated on SQL validation and approved Testing001 migration application.

# Site Studio migration collision and dependency review — 29 Nov 2026

## Scope and safety

Static source review only, on branch `fix/razorpay-testing001-preview-cors`. No SQL was applied to Testing001, no migration ledger was changed, and no settings were toggled. Testing001 remains the only inspected database; Supabase Primary remains out of scope. Test Mode remains enabled.

This review covers the four duplicate-version groups in the current 106-file migration tree. It is not a full proof of every migration dependency or a license to rename/resequence historical migrations.

## Duplicate timestamp groups

| Version | Files | Collision / dependency |
|---|---:|---|
| `20261129130000` | 2 | One file replaces the canonical paid Test Mode finalizer using exact text anchors; the other defines the trial-claim and checkout/finalizer release-gate bodies. |
| `20261129140000` | 2 | Owner-scoped Test Mode reconciliation context plus a second release-gate migration that adds private-asset delivery readiness and replaces trial/checkout/finalizer functions again. |
| `20261129150000` | 3 | One exact-text paid-order recovery patch; two migrations create/replace the same three public asset-budget RPCs and shared table. The two budget bodies disagree on max byte reservation (3 MiB vs 5 MiB). |
| `20261129160000` | 2 | One migration turns `public_enforcement_enabled` on after checking release predicates; the other replaces the private-asset release predicate and the service-role asset-delivery function with bucket-size/type checks. |

Supabase migration versions must be unique. These files cannot all be safely installed under their present duplicate version identifiers. Do not resolve by arbitrarily renaming files alphabetically or by editing the live migration ledger.

## Concrete ordering constraints

### 13:00 paid-trial repair vs release-gate function definitions

- `20261129130000_site_studio_publish_activation_release_gate.sql` defines/replaces `private.claim_site_account_trial`, `public.create_site_test_payment_order`, and `public.complete_site_test_payment_order`.
- `20261129130000_repair_paid_trial_publication_finalization.sql` reads the current `public.complete_site_test_payment_order(text,text,integer,text)` body using `pg_get_functiondef`, then performs seven exact text-anchor replacements and executes the resulting definition. It is not an independent additive migration.
- The repair must run against the intended final base function body. If a later migration replaces that function afterward, the repair behavior can be silently lost. The migration must fail closed if any expected anchor is absent; retain that property.
- This repair also preserves an already-published trial site and converts only the exact trial-only billing row. It must be tested against the post-gate function, not an earlier function version.

### 14:00 release gate and owner-scoped read

- `20261129140000_site_studio_private_asset_release_gate.sql` adds `private_asset_delivery_enabled`, defines `private.site_publication_release_ready()`, replaces `public.site_public_asset_delivery_is_enabled()`, and redefines the trial/checkout/finalizer functions again to use the database release predicate.
- `20261129140000_owner_scoped_test_payment_reconciliation.sql` adds a separate owner-scoped read RPC. It is logically distinct, but shares the migration version and therefore still needs a unique version.
- The private asset gate's function replacements must be treated as the final base before any exact-text repair intended to survive them.

### 15:00 paid-order recovery patch

- `20261129150000_repair_expired_trial_paid_order_recovery.sql` also rewrites `public.complete_site_test_payment_order` by exact text anchors. It expects the previous trial-only branch and changes it to allow the narrowly defined expired `paused` trial row. It is order-dependent on the earlier paid-trial repair and the final intended base function.
- The later canonical finalizer at `20261129220000_site_test_payment_canonical_finalizer.sql` replaces the finalizer again. Its current body does not retain the expired paid one-time renewal path. Therefore the migration sequence has a functional regression unless the canonical finalizer is amended with an equivalent tested branch or a deliberate supported recovery design. Do not assume that the earlier patch remains active after the canonical replacement.

### 15:00 duplicate asset-budget RPCs

- Both `20261129150000_site_public_asset_proxy_budget.sql` and `20261129150000_site_studio_public_asset_abuse_budget.sql` create/replace the same functions:
  - `public.reserve_site_public_asset_request_budget(uuid,integer,integer)`
  - `public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)`
  - `public.prune_site_public_asset_budget_windows(integer)`
- Both also create the same `private.site_public_asset_budget_windows` table and retention index.
- The proxy-budget variant caps byte reservation at **3 MiB**; the abuse-budget variant caps it at **5 MiB**. The current Edge compatibility path can reserve up to 5 MiB for legacy bucket fallback, while the served object/bucket cap remains 3 MiB. Those are different limits: reservation allowance and actual object size.
- Applying the 3 MiB version last can break the 5 MiB fallback reservation path; applying the 5 MiB version last preserves the reservation contract. Prefer one canonical migration body with an explicit comment/test proving 5 MiB reservation ceiling and 3 MiB served-object ceiling. Do not retain two same-version definitions and rely on order.

### 16:00 activation and bucket guard

- `20261129160000_site_studio_asset_delivery_bucket_guard.sql` replaces `private.site_publication_release_ready()` and `public.site_public_asset_delivery_is_enabled()` with checks for a private bucket, a 3 MiB bucket limit, and allowed image MIME types.
- `20261129160000_enable_site_public_entitlement_enforcement.sql` calls `private.site_preview_publishing_release_ready()` (defined by the 19:00 migration) and `public.site_public_asset_delivery_is_enabled()` (the guarded function from the other 16:00 migration), then sets `public_enforcement_enabled=true` and verifies no published project would be hidden.
- Consequently, the activation migration depends on the 18:00 private bucket and 19:00 preview switch, plus the 16:00 bucket guard. It cannot be treated as an early standalone migration.
- Activation is a real behavior change to public entitlement enforcement, not a schema-only prerequisite. It must remain a separately approved release action. A failed inventory check should roll back the transaction and leave the setting unchanged.

## Recommended resolution process

1. Recover the two missing applied migration bodies (versions `20261127050231` and `20261128064423`) from authoritative archives or commit history before touching migration provenance.
2. Build an explicit DAG for all 29 Nov migrations and the baseline already represented in Testing001. Include the exact function body each DO/replace migration expects.
3. Choose unique new version identifiers only for migrations that are confirmed unapplied everywhere; do not rewrite already-applied versions or invent original timestamps.
4. Collapse duplicate asset-budget function definitions into one canonical source. Keep 5 MiB reservation allowance distinct from the 3 MiB served-object limit.
5. Reconcile the paid-trial repair and expired-trial recovery against the final canonical payment finalizer. Add tests for replay, already-published trial, expired paused trial, provider references, and exact entitlement values.
6. Keep the entitlement activation migration separate from schema installation and require explicit release approval after preview/private asset gates and public inventory checks pass.
7. Run a fresh ordered install and upgrade from the exact supported baseline on disposable PostgreSQL; inspect resulting function bodies, ACLs, settings, RLS and Storage policies. No live Testing001 SQL until a separate explicit approval.

## Not approved / not performed

- No duplicate migration was renamed, reordered, applied, or deleted.
- No live schema, policy, grants, Storage objects, payment state, provider state, or enforcement setting was changed.
- No Test Mode setting was changed.
- No CI, deployment, or merge was triggered.


## Correction from live asset-proxy reconciliation

The 3 MiB proxy-budget migration's comment that Edge integration is "not implemented" is stale. Current `supabase/functions/site-public-asset/index.ts` calls both request and byte budget RPCs, checks entitlement before request reservation, reserves 5 MiB before download, and independently rejects/serves no object above 3 MiB.

Read-only Testing001 confirms the live byte-reservation function accepts up to 5 MiB and is service_role-only; the live body matches the 5 MiB contract, not the competing 3 MiB source variant. Live buckets are:
- Legacy `site-studio-assets`: public bucket, 5 MiB upload limit.
- Preview `site-studio-assets-private`: private bucket, 3 MiB upload limit.

Therefore retain the 5 MiB reservation ceiling and 3 MiB maximum served-object/bucket cap as separate controls. The public legacy bucket remains a compatibility fallback and must not be mistaken for a private bucket. The current live RPC bodies/counters exist despite the 29 Nov migration ledger not recording the corresponding 29 Nov migration; this is migration-history drift requiring reconciliation, not permission to reapply SQL.

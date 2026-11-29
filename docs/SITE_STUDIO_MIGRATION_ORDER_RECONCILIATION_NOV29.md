# Site Studio migration ordering and duplicate-version reconciliation — 29 Nov

Status: source audit only. No SQL was applied to Testing001 or Production.

## Why this review exists

The current branch contains 106 SQL migration files. Four version prefixes are duplicated:

| Version | Files | Finding |
|---|---:|---|
| 20261129130000 | 2 | Paid-trial finalizer repair and publish-activation release gate |
| 20261129140000 | 2 | Owner-scoped payment reconciliation and private-asset release gate |
| 20261129150000 | 3 | Expired-trial recovery and two competing public-asset budget definitions |
| 20261129160000 | 2 | Public entitlement activation and asset-delivery bucket guard |

Supabase migration versions are the numeric filename prefixes. Two files with one prefix cannot safely be treated as a deterministic ordered sequence. Testing001's recorded migration ledger ends at `20261128205310`; no Nov 29 migration from this batch is recorded there. This is not evidence about any other project, which has deliberately not been inspected.

## Confirmed dependency and semantic conflicts

### 1. The 16:00 public-enforcement activation is ordered before its prerequisites

`20261129160000_enable_site_public_entitlement_enforcement.sql` calls:

- `private.site_preview_publishing_release_ready()`
- `public.site_public_asset_delivery_is_enabled()`

The preview-readiness function is first introduced by `20261129180000_site_studio_preview_private_asset_bucket.sql`, then tightened by `20261129190000_site_studio_preview_publish_activation_switch.sql` (which adds and checks the `preview_publishing_enabled` setting). The public asset-delivery predicate is introduced in `20261129160000_site_studio_asset_delivery_bucket_guard.sql`, which shares the activation migration's version prefix, and is then replaced by the 18:00 migration to check the private bucket. Thus the activation file has an unresolved same-version dependency and definite later-version dependencies on the 18:00/19:00 final readiness definitions.

The activation migration must be ordered after the 18:00 and 19:00 private-bucket/preview-readiness definitions, not before them merely to preserve its current timestamp. Its rollout side effect (setting `public_enforcement_enabled=true`) must remain separately reviewed. The Edge proxy budget integration is explicitly described as not yet implemented in the 15:00 proxy-budget migration, so the activation path must not be considered release-ready solely because SQL predicates exist.

### 2. Two 15:00 migrations compete to define the same budget RPCs

`20261129150000_site_public_asset_proxy_budget.sql` and `20261129150000_site_studio_public_asset_abuse_budget.sql` both create/replace:

- `private.site_public_asset_budget_windows`
- `public.reserve_site_public_asset_request_budget(uuid,integer,integer)`
- `public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)`
- `public.prune_site_public_asset_budget_windows(integer)`

The proxy-budget version caps the RPC reservation argument at 3,145,728 bytes (3 MiB). The abuse-budget version permits 5,242,880 bytes (5 MiB). Both define the same table and RPCs, so whichever runs last replaces the effective byte-argument cap.

The Edge handler and the already-applied validation proposal resolve which cap is required: the handler serves at most 3 MiB (`MAX_ASSET_BYTES`) but reserves the full 5 MiB legacy bucket upload ceiling (`MAX_ASSET_RESERVATION_BYTES`) before download, because it can fall back to the legacy `site-studio-assets` bucket. The private preview bucket is capped at 3 MiB, but the legacy bucket is 5 MiB. The 5 MiB proposal is also what the existing PGlite test expects and what the Edge handler actually passes to `reserve_site_public_asset_bytes`.

Therefore the 5 MiB definition is the compatible reservation contract for the current dual-bucket handler; the 3 MiB migration is stale/incompatible. If the 3 MiB definition runs last, the Edge's 5 MiB reservation call raises `invalid_site_public_asset_byte_parameters` and asset delivery fails closed (503). Retire or replace the stale 3 MiB migration before a fresh replay; do not choose ordering that makes it the final function body. This does not mean the proxy serves 5 MiB objects: the handler still rejects objects over 3 MiB. The reservation is intentionally conservative to cover a metadata race against a 5 MiB bucket ceiling.

The proxy-budget file's comment says the Edge handler does not yet call the RPCs, but that comment is stale: current `supabase/functions/site-public-asset/index.ts` calls both budget RPCs. Update the stale comment as part of source reconciliation. Do not apply both definitions as-is.

### 3. The two 13:00 migrations have different roles but a function-definition dependency

- `20261129130000_repair_paid_trial_publication_finalization.sql` edits the existing `public.complete_site_test_payment_order(text,text,integer,text)` definition using exact text anchors.
- `20261129130000_site_studio_publish_activation_release_gate.sql` replaces trial-claim and test-payment-order functions and gates them on `private.site_billing_enforcement_settings.public_enforcement_enabled`.

The repair migration must be applied only after the exact canonical base function it expects is installed. Its text-anchor approach is brittle by design and raises if the target function shape differs. The activation gate must be tested against the final function body after all canonical payment changes, not assumed to compose safely by timestamp.

### 4. The 14:00 and 16:00 duplicates require exact-object reconciliation

- `20261129140000_owner_scoped_test_payment_reconciliation.sql` and `20261129140000_site_studio_private_asset_release_gate.sql` are distinct workstreams; inspect their object dependencies and exact live drift before assigning a deterministic order.
- `20261129160000_site_studio_asset_delivery_bucket_guard.sql` creates/replaces release-readiness functions while the same-version activation migration calls one of them. The bucket guard also checks the legacy `site-studio-assets` bucket, whereas the private preview bucket is separately introduced by the 18:00 migration. Do not infer that a readiness predicate for one bucket proves the other bucket is safe.

## Known sequence constraints before a fresh replay

The following are dependency constraints, not a final approved renumbering:

1. Existing foundation through the live ledger's last version must be reconciled first.
2. Account trial-claim table/function and public entitlement foundation must exist before dependent trial, billing, and publication gates.
3. Private preview bucket and its owner-scoped Storage policies must exist before preview readiness is evaluated.
4. Preview activation readiness function must exist before any migration calls it.
5. Public asset budget must have one canonical 3 MiB definition; Edge handler integration and tests remain a separate blocker.
6. Version-asset delete guard must be reviewed together with the account-deletion cleanup worker and both Storage buckets.
7. Canonical payment checkout/finalizer must be reconciled with the trial conversion repair and expired-paid-renewal requirements. The current canonical finalizer still lacks the paid one-time renewal state.
8. Public enforcement activation must be last among the prerequisites and must not set the release flag until the exact target project's storage state, public-site inventory, and runtime Edge integration are proven safe.

## Migration filename repair policy

Do not simply change duplicate prefixes to arbitrary sequential numbers. Before renaming:
- Build a complete object-level dependency graph for all 18 Nov 29 files.
- Compare every target function/table/policy with the read-only Testing001 definitions and migration ledger.
- Identify which SQL files are superseded, which must be combined, and which require forward corrective migrations.
- Preserve the source history and explain every removed/superseded file; do not make two files with the same semantic body execute in an arbitrary order.
- Assign unique versions strictly after the reconciled existing ledger and in dependency order. Verify there are no collisions against all repository migrations and the target ledger.
- Replay the complete ordered migration set on disposable PostgreSQL, including repeatability, rollback-on-failure, policy/grant assertions, and two-session concurrency tests.

## Explicit non-actions

- No Testing001 or Production migration was applied.
- No migration ledger, RLS policy, grant, Storage bucket/object, cron job, payment setting, or release flag was changed.
- Test Mode remains enabled.
- No CI run, deployment, or merge was initiated.
- PR #2 remains draft/open/unmerged.

## Current blockers

- Four duplicate migration-version groups.
- Conflicting 3 MiB/5 MiB public-asset budget definitions.
- Public enforcement migration dependency inversion.
- Canonical paid renewal missing from the finalizer.
- Expiry worker lock-order/deletion-barrier work remains unproven under concurrent sessions.
- Edge asset-proxy budget integration and server-side schema-readiness enforcement remain incomplete.
- Full disposable PostgreSQL replay and repository test suite remain outstanding.


## Correction after tracing the actual Edge caller

The initial short summary of the 3 MiB versus 5 MiB conflict was incomplete. Direct source inspection of `supabase/functions/site-public-asset/index.ts` shows:

- `MAX_ASSET_BYTES = 3 * 1024 * 1024`: maximum object size served.
- `MAX_ASSET_RESERVATION_BYTES = 5 * 1024 * 1024`: full reservation before download.
- The handler first checks `site-studio-assets-private` (3 MiB cap), then falls back to `site-studio-assets` (legacy bucket with 5 MiB cap).
- It passes the 5 MiB reservation constant to `reserve_site_public_asset_bytes`.

The existing validation proposal and `public-asset-budget-pglite.test.ts` also assert that 5 MiB is the accepted reservation ceiling. Consequently the 5 MiB budget definition is compatible with the current handler; the 3 MiB migration is not. The correct resolution is to supersede/retire the stale 3 MiB migration, preserve the 5 MiB reservation cap, and retain the separate 3 MiB served-object maximum. No SQL has been applied.


## Exact Edge/bucket contract

The current Edge function uses a dual-bucket read path:
- Primary: `site-studio-assets-private`, private, 3 MiB object limit.
- Legacy fallback: `site-studio-assets`, public, 5 MiB bucket limit.
- Proxy serves no object larger than 3 MiB.
- It reserves 5 MiB before download because the legacy bucket allows up to 5 MiB and object metadata could change between `.info()` and `.download()`.

This is why the budget RPC must accept a 5 MiB reservation even though the private bucket and served-object maximum are 3 MiB. The public-delivery migration's comment saying the Edge integration is not implemented is outdated: the current handler calls both RPCs. The stale 3 MiB budget migration should be removed from the executable migration sequence after checking migration history for every target environment; until then, do not apply the duplicated 15:00 prefix batch.


## Additional function-replacement chain discovered

The trial-payment function definitions are repeatedly replaced:

- 12:00 expired-entitlement migration defines the renewal helper and the first renewal-aware checkout/finalizer.
- 13:00 publish-activation gate replaces trial-claim, checkout, and finalizer functions.
- 14:00 private-asset release gate replaces those same trial-claim/checkout/finalizer functions again.
- 18:00 private-preview bucket migration replaces them again while adding the private Preview asset boundary.
- 22:00 canonical finalizer replaces checkout/finalizer again and establishes the shared project lock, order association recheck, row-lock order, and persisted publication replay identity.

The 13:00 repair migration patches the then-current finalizer with v_already_published and v_entitlement_already_applied, but the separate 13:00 release-gate file then replaces that function; the 14:00 and 18:00 files replace it again. The 22:00 canonical finalizer has its own exact trial-conversion and paused-trial-restore branches, but it still rejects expired paid renewals. Therefore the 13:00 text-anchor repair is transient in a complete replay, not a durable substitute for the canonical finalizer's state machine. Keep it in the historical source inventory until all target migration ledgers are known; do not assume it supplies the final behavior.

The final canonical payment migration must remain after the 18:00 and 19:00 readiness prerequisites because its checkout and finalizer call private.site_preview_publishing_release_ready(). It should be tested as the authoritative payment implementation, with the earlier function replacements treated as intermediate migration history only.

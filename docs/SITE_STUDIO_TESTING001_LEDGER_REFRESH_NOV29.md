# Site Studio Testing001 migration-ledger refresh — 29 Nov 2026

Status: read-only refresh. No SQL, migration, Edge Function, Storage, payment, or deployment action was performed.

## Target identity and health

- Project: `Testing001`
- Project ref: `vctyqqzedytovfsayqae`
- Region: `ap-northeast-2`
- PostgreSQL: `17.11.0.011` (Postgres 17)
- Supabase project status at refresh: `ACTIVE_HEALTHY`
- Only the explicitly approved Testing001 connection was used. The Primary project connection was not used.

## Migration ledger result

The current Testing001 migration ledger still ends at:

`20261128205310 enable_site_public_entitlement_enforcement`

There are no recorded Nov 29 migration versions in the live ledger. The last applied Site Studio migrations include:

| Version | Name |
|---|---|
| 20261128190550 | site_studio_account_trial_claim |
| 20261128190727 | site_studio_selected_site_trial_publication_integration |
| 20261128190836 | site_studio_public_entitlement_enforcement |
| 20261128191744 | site_test_payment_expired_entitlement_renewal |
| 20261128192208 | site_studio_publish_activation_release_gate |
| 20261128192904 | site_studio_private_asset_release_gate |
| 20261128193158 | site_public_asset_proxy_budget |
| 20261128193326 | site_studio_public_asset_abuse_budget |
| 20261128193640 | site_studio_asset_delivery_bucket_guard |
| 20261128194539 | site_studio_preview_private_asset_bucket |
| 20261128194915 | site_studio_preview_publish_activation_switch |
| 20261128201505 | site_test_payment_verified_paid_order_repair |
| 20261128204136 | repair_paid_trial_publication_finalization |
| 20261128204338 | owner_scoped_test_payment_reconciliation |
| 20261128204724 | repair_expired_trial_paid_order_recovery |
| 20261128205310 | enable_site_public_entitlement_enforcement |

This refresh confirms the previously documented boundary; it does not prove that another Supabase project has the same ledger or schema.

## Reconciliation implications

1. The Nov 29 source migrations remain unapplied to Testing001.
2. The four duplicate Nov 29 version-prefix groups remain a source-sequence defect and must be resolved before a fresh replay.
3. The Nov 29 16:00 public-enforcement activation migration remains dependency-inverted relative to the 18:00/19:00 readiness definitions. Do not install it as an ordinary migration or use it to flip the live release flag.
4. The 3 MiB versus 5 MiB reservation conflict remains unresolved in source. Current Edge caller behavior requires a 5 MiB reservation ceiling while rejecting served objects above 3 MiB.
5. The canonical 22:00 payment finalizer remains unsuitable for installation as-is because expired paid one-time renewal is not supported.
6. The pending account-deletion inbox guard migration is not applied. Its status-only grant boundary must remain unchanged.
7. The live Test Mode setting must remain enabled; this ledger refresh did not inspect or change it.

## Release and source state

At the time of this refresh:

- PR #2 is open, draft, and unmerged.
- Branch: `fix/razorpay-testing001-preview-cors`
- Head: `fed7952fc1ef1ab8d05c38025fb9feb33b837c6d`
- PR base: `fix/pglite-test-dollar-quoting`
- PR reports 367 commits and 83 changed files.
- No CI run, deployment, merge, or database mutation was initiated.

## Explicit non-actions

- No Primary project access.
- No migration application or ledger write.
- No SQL DDL/DML, grants, RLS, Storage, cron, or Auth changes.
- No payment/order/refund action.
- No Edge Function deployment or invocation.
- No Test Mode or release-readiness flag change.
- No deployment through Vercel or Render.

## Next safe work

Continue source-only review and disposable-environment validation. Before renumbering any migration, construct the complete object-level dependency graph and preserve the live Testing001 migration boundary above. Keep schema installation and readiness activation as separate approval steps. Obtain separate explicit approval before any Testing001 migration application or deployment.

# Site Studio RPC source-trace supplement — 29 Nov 2026

Status: source-only inspection on `fix/razorpay-testing001-preview-cors`. No SQL was executed and no database or deployment was changed.

## Exact additional definitions inspected

### Owner-scoped Test Mode reconciliation context

Source: `supabase/migrations/20261129140000_owner_scoped_test_payment_reconciliation.sql`

Function: `public.get_my_site_test_payment_reconciliation_context(uuid)`

- SECURITY DEFINER, empty `search_path`.
- Requires `auth.uid()` and non-null order ID.
- Selects only the caller's own order and only statuses `requesting`, `provider_unknown`, `created`, or `paid`.
- ACL: PUBLIC and anon revoked; authenticated granted.
- Read-only: no order mutation, provider call, entitlement write, or publication write in this RPC.
- It does not check account-deletion state or schema readiness. Since it is read-only and owner-scoped, classify it separately from mutation RPCs; decide whether schema-not-ready should suppress even this limited reconciliation context to prevent a partial UI workflow. The Edge reconciliation endpoint must still gate before any provider lookup or subsequent mutation.

### Test Mode paid-order renewal helper and superseded checkout

Source: `supabase/migrations/20261129120000_site_test_payment_expired_entitlement_renewal.sql`

Function: `private.site_test_payment_entitlement_renewable(uuid,uuid,timestamptz)`

- SQL, STABLE, SECURITY DEFINER, empty `search_path`.
- EXECUTE revoked from PUBLIC, anon, authenticated, and service_role.
- Read-only predicate; no direct mutation.
- Encodes expired trial, expired one-time paid, and expired grace states, requiring exact persisted payment/order evidence for paid renewals.

That migration also replaced `create_site_test_payment_order` and `complete_site_test_payment_order` with a renewal-capable version. The Nov 29 22:00 canonical migration later replaces those functions again, so the renewal helper's existence does not mean the canonical finalizer supports renewal. The previously documented expired paid renewal regression remains a hard blocker.

### Public asset budget RPCs

Source variants:
- `supabase/migrations/20261129150000_site_public_asset_proxy_budget.sql`
- `supabase/migrations/20261129150000_site_studio_public_asset_abuse_budget.sql`

Both define the same three SECURITY DEFINER RPC signatures with `search_path = pg_catalog, private`:
- `public.reserve_site_public_asset_request_budget(uuid,integer,integer)`
- `public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)`
- `public.prune_site_public_asset_budget_windows(integer)`

ACL in both variants: PUBLIC, anon and authenticated revoked; service_role granted.

Mutation classification:
- Request reservation: inserts global/project window rows and increments both request counters under global-then-project row locks.
- Byte reservation: inserts global/project window rows and increments both byte counters under the same lock order.
- Prune: deletes old budget-window rows older than 48 hours in a bounded batch. This is maintenance/cleanup, not a customer entitlement write; if schema readiness is false, it should generally remain operable as a narrow maintenance exemption, subject to the same service-role ACL and bounded batch validation.

**Critical same-prefix migration conflict remains:** the proxy-budget variant rejects byte reservations above 3 MiB, while the abuse-budget variant permits up to 5 MiB. The current Edge handler reserves up to 5 MiB to account for the legacy-bucket fallback but separately rejects served assets above 3 MiB. These are different limits. A clean migration sequence must retain the 5 MiB reservation ceiling and 3 MiB served-object ceiling; do not install the stale 3 MiB reservation definition last.

Neither reservation RPC checks a schema-installation readiness predicate. They are direct service-role mutation boundaries and must fail closed on schema-not-ready before inserting/updating counters. The prune RPC is a distinct cleanup class.

## Readiness enforcement classification update

| RPC | Read/write | Caller | Existing guard | Readiness treatment |
|---|---|---|---|---|
| `get_my_site_test_payment_reconciliation_context` | Read-only | authenticated owner | auth.uid + owner/status filter | Not a mutation boundary; optionally gate the larger Edge workflow before provider lookup |
| `private.site_test_payment_entitlement_renewable` | Read-only predicate | internal function use | no public execute | Not a mutation boundary; canonical renewal regression still must be fixed |
| `reserve_site_public_asset_request_budget` | Writes counters | service_role | bounded parameters, row locks, service_role ACL | Must be readiness-guarded before reservation |
| `reserve_site_public_asset_bytes` | Writes counters | service_role | bounded parameters, 3/5 MiB variant discrepancy, row locks, service_role ACL | Must be readiness-guarded before reservation |
| `prune_site_public_asset_budget_windows` | Deletes expired counter rows | service_role | bounded batch, 48-hour retention | Narrow maintenance exemption candidate; confirm scheduler/caller and test |
| Provider request claim/attach/fail/unknown helpers | Order-state writes | service_role | restricted ACL; legacy audit documents missing owner/project lock protocol | Must be individually readiness-guarded; retain separate lifecycle and idempotency checks |

## Outstanding exact source work

The provider-request helper definitions for Test Mode and legacy publishing are not in the changed migration set inspected above; their current deployed bodies were previously inspected read-only and summarized in `docs/SITE_STUDIO_LEGACY_ORDER_HELPERS_AUDIT.md`. Before editing them, fetch the exact historical migration/source definitions from the branch's complete migration history and compare with Testing001's live definitions. Do not synthesize replacement SQL from the audit summary.

Also still required:
- Find the exact definition and ACL of internal service-role Test Mode reconciliation context `get_site_test_payment_order_reconciliation_context(uuid)`.
- Trace all legacy publishing helper definitions and finalizer grants against the active Edge caller source.
- Inventory every direct Storage write policy and every authenticated direct table write in the workspace.
- Resolve duplicate 15:00 asset-budget migrations and all other timestamp-prefix collisions as a dependency graph, not by renaming files in isolation.
- Disposable PostgreSQL replay plus concurrency and direct-RPC readiness-negative tests.

## Explicit non-actions

No SQL or live function was changed. No Testing001/Production query was run during this source-only pass. No Test Mode setting, payment, Storage object, Edge Function, cron, secret, CI, Vercel, or Render deployment was touched. PR #2 remains draft/open/unmerged.

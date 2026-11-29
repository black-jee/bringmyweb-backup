# Migration replay compatibility correction — 2026-11-30

## Why this change exists

A clean chronological Supabase replay stopped while compiling the function
`private.claim_site_account_trial(uuid)`. The two earlier timestamped
migrations declared a PL/pgSQL variable as
`private.site_account_trial_claims%rowtype`, but the relation is introduced
only by the later migration
`20261129100000_site_studio_account_trial_claim.sql`.

PostgreSQL resolves a `%ROWTYPE` relation reference when compiling the
function declaration. Consequently, the earlier migrations could not be
replayed from an empty database in timestamp order.

## Exact historical timestamp restored

A read-only Testing001 ledger comparison then identified that the table-creation migration's repository filename timestamp was also wrong:

- Repository filename before correction: `20261129100000_site_studio_account_trial_claim.sql`.
- Testing001 applied ledger version: `20261128190550_site_studio_account_trial_claim`.
- The full SQL statement body stored in Testing001 was compared with the repository file and matched exactly (12,752 characters).
- The file was renamed to `20261128190550_site_studio_account_trial_claim.sql`; its SQL body was not edited.

This restores the evidenced historical order: the trial-claim table is created before the 28 19:22 release-gate migration. It also reduces divergence between the repository filename version and the applied Testing001 version for this migration.

The prior manual run on commit `c23e5f5bd5f81090ec3613a24bce334780500873` failed because that older commit still declared `v_claim private.site_account_trial_claims%rowtype` in the earlier release-gate function. The current branch declares `v_claim record` in both affected functions. That correction remains in place as a replay-compatibility safeguard.

## Source correction

In both earlier migrations:

- `20261128192208_site_studio_publish_activation_release_gate.sql`
- `20261128192904_site_studio_private_asset_release_gate.sql`

the local PL/pgSQL variable `v_claim` is now declared as `record` rather
than the not-yet-created table's `%ROWTYPE`. The function still selects
the row from `private.site_account_trial_claims` and uses the same fields,
locking clauses, checks, return values, and error behavior. PL/pgSQL record
fields are populated by the existing `SELECT ... INTO` statements when the
function executes, after the later migration has created the table.

No table definition, constraint, RLS policy, grant, function signature,
authorization condition, or entitlement behavior was intentionally changed.

## Migration-history and deployment warning

This is an explicitly approved source-history compatibility correction.
The two SQL file bodies no longer byte-match any environment's already
applied historical migration bodies. Do not attempt to re-apply either
migration to Testing001 or Production, and do not repair a live migration
ledger by deleting or rewriting rows. Existing databases keep their already
applied schema and function definitions. The correction is for reproducible
clean-database replay and future source maintenance.

Before any Testing001 change, separately verify the current schema, applied
migration ledger, and resulting function definitions. Production remains
out of scope and untouched.

## Validation status at time of writing

- Static source inspection: the two premature `%ROWTYPE` declarations were
  the dependency-order defect identified in the failed clean replay.
- Clean chronological PostgreSQL replay: **not yet rerun** after this change.
- ACL/RLS, Storage API, concurrency, payment, and account-deletion suites:
  **not yet rerun** against the corrected branch.
- Testing001 migrations and Edge Function deployments: **not performed**.
- Production changes: **none**.

The branch remains a draft PR; no merge or website deployment is authorized
by this correction.

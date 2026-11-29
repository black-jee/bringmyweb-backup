# Migration replay diagnosis correction — 2026-11-30

## What the failed run actually proved

The failed clean-replay workflow run inspected during this investigation used
commit `c23e5f5bd5f81090ec3613a24bce334780500873`. Its migration log applied
`20261128180000_repair_verified_paid_test_order_publication.sql` and then
attempted `20261128192208_site_studio_publish_activation_release_gate.sql`.
It did not apply `20261128190550_site_studio_account_trial_claim.sql`.

The current branch contains `20261128190550_site_studio_account_trial_claim.sql`.
This filename was restored to the exact Testing001 ledger version after a
read-only comparison showed that the SQL body matched the applied migration.
It creates `private.site_account_trial_claims` before the two later release
gate migrations. The old failed run predates that filename correction, so it
does not establish a current-branch `%ROWTYPE` dependency-order failure.

## Reverted unnecessary experiment

During investigation, two earlier migrations were temporarily changed from
`v_claim private.site_account_trial_claims%rowtype` to `v_claim record`.
Once the older workflow SHA and the current timestamped migration inventory
were compared, that change was no longer justified. Both migrations have
been restored byte-for-byte to their pre-experiment source versions:

- `20261128192208_site_studio_publish_activation_release_gate.sql`
- `20261128192904_site_studio_private_asset_release_gate.sql`

No historical SQL behavior change remains from that experiment.

## Next required validation

Run the manual validation workflow against the current branch head and
confirm the log applies `20261128190550_site_studio_account_trial_claim.sql`
before `20261128192208`. Then inspect any subsequent failure from that
actual run; do not infer it from the older run.

- Current migration inventory observed: 113 SQL files.
- The previously failed run used an older SHA and predates the migration
  filename correction.
- Current-head clean PostgreSQL replay: not yet run.
- ACL/RLS, Storage API, concurrency, payment, account-deletion and full build
  gates: not yet verified on the current branch head.
- Testing001 and Production: unchanged by this investigation.
- Edge Functions: not deployed.
- Website: not deployed.
- PR #2 remains draft, open and unmerged.


## Second dependency-order correction — entitlement settings table

A read-only inspection of Testing001's migration ledger and schema identified
the actual dependency behind the next clean-replay failure:

- Testing001 records migration version
  `20261128190836` as
  `site_studio_public_entitlement_enforcement`.
- Testing001 contains
  `private.site_billing_enforcement_settings`, including the
  `public_enforcement_enabled`, `private_asset_delivery_enabled`, and
  `preview_publishing_enabled` columns.
- The branch had the same migration body under the later filename
  `20261129110000_site_studio_public_entitlement_enforcement.sql`.
  That moved table creation after
  `20261128192904_site_studio_private_asset_release_gate.sql` and
  `20261128205310_enable_site_public_entitlement_enforcement.sql`, both of
  which reference the table.

The branch migration has now been restored to the Testing001 ledger timestamp
as
`20261128190836_site_studio_public_entitlement_enforcement.sql`; the
misordered later copy was removed. This restores the intended chronological
dependency without changing the SQL body or adding a new migration version.
The branch still contains 113 unique migration files.

The manual validation workflow now also runs on pushes to this one working
branch, so the next commit triggers a current-head validation without requiring
a manual dispatch. It remains manual-dispatch capable. This trigger does not
deploy or mutate any remote environment.

- Current-head clean replay after this correction: pending.
- ACL/RLS, Storage API, concurrency and production build gates: pending.
- Testing001 and Production schema/data: unchanged by this correction.
- Edge Functions and website: not deployed.

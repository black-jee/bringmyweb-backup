# Testing001 full financial preservation rehearsal — 10 December 2026

Status: PASS for rollback-only schema integration and monitored data preservation. Not permanent installation or commercial release approval.

## Source and execution evidence

- Branch: work/commercial-launch-20261209
- Last complete financial workflow: [#31](https://github.com/black-jee/bringmyweb-backup/actions/runs/48492676598), success.
- Read-only installed-definition baseline: 19/19 matched.
- Original 28-module and 5-module activation generator pins independently checked against remote blobs: 33/33 matched.
- Additional 14 financial proposals pinned in scripts/generate-commercial-test-financial-rehearsal.mjs, commit 2cab31b0a48acac0ce9b10a60ec39ec206d71afc.
- Exact ordered source list checked for 47 modules. Only explicitly validated outer BEGIN/COMMIT pairs in appended proposals removed. Assembled 613424-character SQL batch with a single outer BEGIN and ROLLBACK, no COMMIT, local lock_timeout 2s and statement_timeout 40s.
- Target: Testing001 only (vctyqqzedytovfsayqae).
- Result returned directly by PostgreSQL: 47-proposal candidate preservation rehearsal passed; unchanged_tables=15; preserved_rows=464.
- Previous immutable SQL cache blobs used for the first 28 modules: f3811c0c732e6be84b273555d206a65aab035ec1 and 63fdccb091d1d48bcb011d11268e766cf6969a76. Appended 14-module temporary Git blob: ad60e2ed9e8d38892c6cb3b508fa198e58a13690. These are unreferenced repository objects, not installed migrations or deployed code.
- Independent post-rollback query: terms, settlements, dispute events, refund entitlement release and public dispute ingestion RPC all absent; acquisitions=7, quotes=0, reservations=0.

## Interpretation and limitations

Existing rows and original columns in 15 monitored relations were fingerprinted before and after proposal DDL. 464 is the aggregate number of monitored rows, not a customer count. The rehearsal retained the original baseline and activation ACL/release assertions and added financial ingestion, private evidence, closed release and empty new-evidence assertions.

No permanent database installation occurred. Production was neither queried nor modified. No actual provider event, secret, transfer, live payment or endpoint deployment was performed. Rollback rehearsal cannot establish functional equivalence for every existing customer, actual provider compatibility, migration tracking, or browser acceptance.

Next: compare existing public/preview entitlement decisions before and during the full rollback rehearsal; prepare one reviewed, version-pinned atomic Testing001 migration with preservation assertions and closed gates. Install only on Testing001, independently verify the committed schema and role grants, then exercise Test Mode payment and dispute paths before enabling release switches.

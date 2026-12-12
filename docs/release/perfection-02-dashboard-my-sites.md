# Final Perfection Programme — Chat 02: Customer Dashboard & My Sites

Status: inventory and source audit started; not validated or release approved.
Base: a24716daa66eb4e05b36f0b33f39e7fa513588d6 (remote master at inspection; 67 commits ahead of f3059fa641d11faa89ebfa4ddad59645e315e6b4).
Latest observed unified Vercel Preview: dpl_CzF9ZcBvJPisCGtXEqqEeG9kaDeX READY, commit 7135b3e7e9f0e8861c7b56a366598d9dbbc32eb7. Do not conflate deployed and source checkpoints.
Concurrent heads: My Sites 5056b25c72d46eb5121fd83611610737a93702fb (ancestor of base); Landing/Auth Chat 01 4226ae943da63b0ac760fbe345a0b87ca9550c21; Billing 5e067f388b3a4a44c9e88628173a7ee994a9e938; Studio b713d5096c7544d8f94328d46f7907abbf444150; Support 570b143839c379e7ae6c212d7a8366d260afec43. Reverify before handoff.

## Ownership
Own My Sites presentation, site-card status/read lifecycle, gallery presentation, website management dialogs and corresponding tests. Shared SiteStudioWorkspace.jsx changes must be narrowly scoped and reconciled with auth, studio, billing, support and other workstreams. Preserve template registry, feature flags, authoritative RPCs, entitlement and payment semantics. No new features. Vercel branch exclusion included before ref creation; Render manifest targets another branch.

## Initial source inventory
- Dashboard: empty/loading/error/retry, count metrics, status filters, search/sort/grid/list, saved preview, account and navigation shell.
- Gallery: active package filter excludes imported website; category and tier filters; preview and creation; optional request path remains flag-gated.
- My Sites: edit, private preview, public open/copy, rename, make private, site-scoped plan/payment history routing, status refresh, problem reporting, form-capable enquiries.
- Protection: publication presentation distinguishes held/unknown/private states; card payment guidance does not authorize checkout; owner-scoped draft reads and cancellable bounded read lifecycle; copy success only after confirmation.
- Deletion: feature-gated guarded RPC; stale revision and confirmation name; only eligible unused drafts; protect payment/trial, previous publication, dependent records and asset history. Existing SQL proposal includes active-account, ownership and lock checks. No claim of installed DB behavior from source alone.
- Account deletion, billing mutations, publishing, editor internals and support implementation are shared boundaries, not scope expansion.

## Gates
1. Complete inventory including route and every opened panel.
2. Functional and security audit: source, fixture, actual browser and deployed evidence distinguished.
3. Reproduce root causes and cross-feature conflicts.
4. Fix verified defects only.
5. Visual review of every existing interior on mobile and desktop.
6. Targeted regression plus combined validation conserving CI.
7. Independent exact-commit recheck and concurrent-head reconciliation.
8. Freeze validated commit and prepare handoff; no integration without approval.

Current limits: source inspection only; no new runtime/browser test result or full build, no actual deletion or payment tests. No verified defect fixed yet. No CI dispatch, merge, deployment, migration, refund, activation or Production modification authorized.

## Executed evidence
- Initial audit commit c593c756695382f1bd8fffed07c44a3f5e1c209a verified on isolated remote branch. Vercel deploymentEnabled=false; branch deployment count 0. Only audit record and deployment config changed (also preserves Chat 01 exclusion).
- Node 22.16.0 isolated local test: node --test tests/site-studio/my-sites-read-lifecycle.test.js — 3 passed, 0 failed, 0 skipped. Source blob c53a15597d0be886cc7e101985929c2d7cc234bc and test blob 346b1b4684fd729a8c4d1112b5132e6b850e9d98 independently matched with git hash-object before execution. Tests cover superseded reads, bounded concurrent enquiry reads/cancellation, and stalled preview error handling. No CI minutes consumed by this local test.
- Historical CI 48964650002 verify job success; not validation of current branch.
- Workspace source confirms template availability gate, owner-scoped draft lookup, stale request protection, website-bound management routes, guarded rename/unpublish/deletion and error handling. Full checkout blocked by DNS resolution of github.com from local execution environment. Full regression, authenticated actual browser acceptance, installed DB authorization and mobile/desktop interior screenshots remain unverified. No defect is declared repaired without evidence.

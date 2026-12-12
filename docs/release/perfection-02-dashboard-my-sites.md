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

## Deep audit continuation
- Reverified starting head f14ac5cd25ba7089ab92ed166f627f1862fd8815; observed master 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b (one workflow-only commit ahead of original base). All ten specialist branches observed. Master coordination manifest at 0ed51268eacc40dca43bf6263a445f62fd10cdd8 assigns this scope and requires hunk-level reconciliation of SiteStudioWorkspace.jsx.
- Source-confirmed defect: URL used activeDraft.projectId before inboxSite.id even for inbox, so editing A then opening B could write A into B's history entry. Popstate did not restore inbox project and initial restoration duplicated inbox loading, omitted template metadata and treated loaded rows as exact counts. Late inbox query/status-update results were not invalidated when leaving the inbox.
- Candidate commits 21c8c35918da4f6082b17b212b82ed29cc993f70 (route binding, owner-scoped history restoration, exact-count loader reuse, request generation guards) and 86aedc67ad6fe75d17813149d42732b6d4c4e0c3 (retain existing timeout/error handling for inbox reads). History uses existing full reload restoration path; no new authorization, RPC or feature flags. Missing inbox project falls back to My Sites. Actual browser Back/Forward behavior still needs acceptance.
- Actual local Node 22.16.0 test on source blob 8ffb427f445194d27fdc0db798fd5c88c1dbf3e1 and test blob fe847509520e1c85e101439260f7a8ee2e4a9539, independently hash-matched: 4 passed, 0 failed, 0 skipped. Added route-project selection regression; the other 3 existing lifecycle tests also pass. Same blobs verified at 86aedc67. This is unit evidence only; JSX integration and full regression not executed.
- Read-only Testing001 database catalog inspection: RLS enabled on site_projects, site_drafts, site_enquiries and site_form_submissions; authenticated DELETE and anon SELECT grants false on all four. Owner/active-account policies present; structured response read/update additionally requires owned project. Public published-project policy exists but anonymous table SELECT grant is absent; public publishing is a separate workstream. Five create/rename/unpublish/deletion-status/deletion RPCs have authenticated execute and no anon execute. Installed deletion status and deletion RPCs bind auth.uid(), active account and owned project; deletion checks expected revision/name, advisory and row locks, and reclassifies before deleting. Installed private classifier denies direct execution to anon/authenticated and protects Finance V2 orders plus prior financial/trial/publication, dependent and image storage history. No deletion, creation, update, or other mutation attempted; no cross-account JWT exercise, runtime race test or full database certification.
- Rechecked candidate diff: exactly SiteStudioWorkspace.jsx, my-sites-read-lifecycle.js and its test; no financial or database changes. Vercel exclusion false for Chat 02 and zero deployments observed. No CI dispatch.
- Open: actual gallery/creation/rename/unpublish/deletion browser operations with disposable fixtures, visual acceptance at mobile and desktop widths, full regression, shared-file reconciliation and independent final freeze. Local full checkout remains unavailable (github.com DNS). Scope inventory/source review advanced, not final integration-ready. Preserve existing payment and deletion protections.

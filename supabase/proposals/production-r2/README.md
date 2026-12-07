## Shared Cloudflare R2 budget partition — 2026-12-07

Application ceilings: Preview 1,000,000,000 reserved bytes, 100,000 Class A, 1,000,000 Class B per UTC month; Production 7,000,000,000 bytes, 700,000 A, 7,000,000 B. Combined 8 GB / 800k A / 8m B, leaving 20% margin against the currently documented Standard free allowance of 10 GB-month / 1m A / 10m B (https://developers.cloudflare.com/r2/pricing/). This is a conservative partition, not an account-wide provider billing guarantee: management calls, other clients/buckets, provider storage metadata and permanent markers, provider billing rounding, billing-period differences, Worker usage and other metered services remain outside these app counters. Keep buckets Standard and private, verify actual billing and monitor actual usage before activation; do not infer zero charges. Current Cloudflare account inventory: one Preview bucket, zero stored/uploaded object payload/metadata bytes at readback, subscription billing endpoint still 403. All eight Preview Worker flags false, empty origins, no cron, public/version routing off, v10 unchanged at 100%.

Candidate source f4ff453e5a2012d0686b8e990557d5c4ea8c3942. Initial run 47824715099 failed only in synthetic Preview fixture SQL quoting; corrected without removing checks. CI [47824861092](https://github.com/black-jee/bringmyweb-backup/actions/runs/47824861092), job 146648425523 completed success. Both lanes passed exact storage cap/overrun, Class A and B limit/counter integrity; existing payment, R2 behavioral and atomic closed-install/rollback suites also passed. Preview fixture used actual previous catalog function definitions in a synthetic Preview-shaped DB, not full hosted Preview parity. Production overlay included before final closed ACL revocation in atomic candidate; no Production execution.

Installed exact tested Preview-only SQL blob 392b39a6c3af01212fd46bef4ce7d6b05e3c438b using guarded migration 20261207125513_r2_preview_validated_shared_budget_partition in Testing001 vctyqqzedytovfsayqae. Ledger 148->149, four function cap checks and service-only ACL readback passed, zero reservations/bytes/month counters unchanged; historical counters not reset. Expanded hosted activation preflight 42/42 (previous 37 plus migration and four limit checks). Production ledger remains 37, zero R2 tables. No Worker activation, secrets, customer data writes, Production change, new bucket or paid upgrade. Remaining storage gates: actual provider billing verification, dedicated Production Worker and separate bucket/credentials/origin, deletion recovery integration, and authenticated Preview image lifecycle/credential handshake. Live payment keys still last.

---

## Production R2 atomic closed-install candidate validated — 2026-12-07

Exact source 9dcd0d0070acc7cf33fb663d979043ec1f6e0cbe, CI [47823331453](https://github.com/black-jee/bringmyweb-backup/actions/runs/47823331453), job 146643167521 completed success; actual logs reviewed. New review-only assembler combines the eleven exact Git-pinned R2 modules inside one transaction, with an environment/closed-release/absence/deletion pre-install guard and a final explicit ACL closure. All 29 new functions (20 public, nine private) deny all three API roles (87 checks), six registry tables have RLS and no API-role table/column permissions, and five triggers remain enabled. No broad service-role project SELECT or existing deletion RPC permission change. Two separate disposable network-isolated PostgreSQL 17 replays succeeded, including the prior R2 behavioral and payment regressions. Actual closed service/client calls denied; legacy draft creation and empty-registry deletion job completion remained functional; unregistered R2 references rejected. A malformed existing document intentionally failed the final guard and left zero R2 registry tables; correcting the synthetic document allowed a clean atomic retry. No real data modified. Node 20 checkout deprecation warning remains nonfatal.

Hosted Production read-only preflight rerun 13/13. No hosted installation, credentials, deployment, grants or feature activation. Candidate still blocked pending shared Cloudflare budget allocation, exact Production Worker/bucket/origin and tested account deletion recovery integration, authenticated Preview image lifecycle and explicit approval. SQL candidate is intentionally unusable by API roles until a separately reviewed release package. No claim of complete production readiness.

---

## Production R2 isolated full-baseline replay passed — 2026-12-07

CI [47822623348](https://github.com/black-jee/bringmyweb-backup/actions/runs/47822623348), exact source 7147d6356cc4f9fc227a93ad44ffc7a59f595a60, job 146640742618: completed success; reviewed actual logs. Fresh network-none PostgreSQL 17 container, Unix socket and fixture DB guard, exact Git blob pins. Replayed 20 historical baseline modules, owner bootstrap plus nine payment/publication migrations, atomic 11-module Live payment candidate, then all 11 R2 modules (three Production adaptations and eight previously reviewed sources). Existing trial lifecycle, 30 RPC/90 closed-role/90 intended-role checks, 11 payment RLS tables and Live upgrade integrity passed. New synthetic R2 fixture passed six registry/RLS tables, 20 service RPCs and client-denial/search-path checks, no broad service project SELECT, invalid/expired/revoked sessions, cross-owner denial, oversized/duplicate reservations, terminal receipt and metadata, owner read, unpublished/paused/closed delivery denial, active trial read, referenced-image protection, quarantine reintroduction denial, wrong cleanup claim denial, durable deletion barrier and manifest. Test grants and synthetic data rolled back. No external storage writes, no hosted credentials. CI checkout action emitted Node 20 deprecation warning (runner used Node 24); no failures. No claim of full Production equivalence: Auth/Storage are fixture stubs and no actual provider, browser, expiry race or production R2 paid-image lifecycle tested.

Read-only Production rerun after CI: 13/13 expected closed baseline checks, 37 migrations, zero private R2 tables, all three asset release settings false. No hosted mutations. SQL replay is validated, but not a closed-install package: service grants, shared account-wide Cloudflare quota, separate Production Worker/bucket/origin and Edge deletion integration remain launch blockers. Keep Preview and Production separate; do not run these proposals on hosted resources.

---

# Production R2 compatibility candidate — review only

Source baseline: 5093b37048b115877a7e20b7206e2d31b05ee45a. Target: Production gttcbcmwibafbvkebhhh, never Testing001 vctyqqzedytovfsayqae. This directory is not a Supabase migration directory. Do not install, enable routes, or grant release access. The original Preview SQL and Worker are unchanged.

## Actual hosted findings (2026-12-07)

Read-only Production preflight passed 13/13 expected **closed-baseline** checks. Production has one draft, zero versions, zero R2 reference candidates by raw substring scan, zero pending account deletion jobs, zero R2 tables. The account and entitlement Preview helpers and Preview flags table are absent. Production has its own private.site_asset_release_settings and private.site_project_has_public_entitlement_at(uuid,timestamptz), which checks current published identity, public enforcement and verified Live paid period or active trial. Service_role has private schema USAGE but not direct SELECT on public.site_projects.

Three SQL compatibility adaptations are staged here, not executed:
- Quota foundation: a narrow pinned-search-path account availability predicate checks trusted Auth account state and durable deletion job. The narrowly scoped project ownership boolean replaces direct service-role project table reads, without broadening table ACLs.
- Public read authorization: the Production asset settings and strict Live/trial entitlement predicate replace Preview-specific dependencies. Retains owner/session checks, exact current publication and Worker reference membership requirements.
- Terminal PUT receipt: uses the same ownership predicate and preserves cleanup_pending behavior.

## Ordered source inventory

All source files below are pinned to the reviewed repository baseline. Rows without an adapted candidate still require review and replay against the full Production baseline and payment package, not just an isolated Preview fixture. No automatic concatenation or apply.

| Order | Original proposal | Source Git blob | Disposition |
|---|---|---|---|
| 1 | `r2-asset-quota-foundation.sql` | `ace3bf14614ba12991be2124905ffb523a9e618a` | Adapted candidate: 01-quota-foundation.sql |
| 2 | `r2-read-authorization.sql` | `c482fad6dcd6eca11a5b9fbffca20a4d434e8744` | Adapted candidate: 02-read-authorization.sql |
| 3 | `r2-account-cleanup.sql` | `be2562503a688b2b1b4e81285c0296f55a6b4b90` | Review existing proposal, no hosted replay |
| 4 | `r2-upload-session-authorization.sql` | `8174fd6fc58da1a3e5605c32954408e2b1264cbc` | Review existing proposal, no hosted replay |
| 5 | `r2-put-receipt.sql` | `d7d8154087fbac14fe27fbd4aed65d51a01f83ed` | Adapted candidate: 05-put-receipt.sql |
| 6 | `r2-uncertain-put-fence.sql` | `d90aad5438f86bd272cb9bf3e08b3d414f5f296c` | Review existing proposal, no hosted replay |
| 7 | `r2-active-account-recovery-discovery.sql` | `48e9c955e5bb72671a304d690657beeb64ff051a` | Review existing proposal, no hosted replay |
| 8 | `r2-active-account-recovery-claim.sql` | `800dd5f7a49288768fd1887d9bf1b459bccafcab` | Review existing proposal, no hosted replay |
| 9 | `r2-active-account-recovery-finalizer.sql` | `a6f7af4a5bba9b87158dc36df3669be0599e3f88` | Review existing proposal, no hosted replay |
| 10 | `r2-active-account-recovery-retry.sql` | `99209be3fbf631951fe300f5237c326e412c426c` | Review existing proposal, no hosted replay |
| 11 | `r2-stored-orphan-protection.sql` | `f1830e883102e270068c9e88cce71ee36bd45e9a` | Review existing proposal, no hosted replay |

## Release blockers (not waived by this candidate)

1. Replay against disposable PostgreSQL 17 with the exact Production baseline and Live payment package, including no direct service_role project SELECT. Add positive and negative session/ownership tests, closed release flag denial, expired/wrong-mode evidence denial, account deletion and reference-lock concurrency. Check all document parsing before adding writer triggers. Review closed-install ACLs separately: existing proposals grant service_role RPC execution and are not an approved closed-install package.
2. Production Worker must be a distinct Worker with distinct private bucket, exact Production project pin and dedicated encrypted credentials. Existing Worker adapter, browser origin checks, build guard and Edge deletion gate intentionally restrict Testing001; do not remove those protections or use Preview credentials. Choose and verify exact Production bucket/Worker/origin before implementing bindings.
3. Production account deletion Edge functions must enforce the R2 manifest before Auth removal, including uncertain PUT recovery and retries. Do not install/enable the R2 deletion completion trigger without compatible recovery handlers and tested deletion contract.
4. The existing Preview ceilings (8,000,000,000 bytes / 800,000 Class A / 8,000,000 Class B operations) are not independent Cloudflare free allowances for each environment. Reserve aggregate budget across Preview and Production, account for other buckets, permanent markers and external operations, verify billing status and avoid paid upgrades. The draft keeps original constants solely for isolated replay; it is blocked from release until combined budget is validated.
5. Finish actual authenticated Preview upload/save/read/publish/replace/cleanup acceptance, secure credential runtime handshake and final release review. No Live key needed for these storage checks.

Production stays closed. No hosted mutation, payment, deployment, or CI run performed in this checkpoint. The three candidates passed exact replacement/static boundary checks only; SQL execution remains unverified.

# Production pre-installation snapshot — 2 Dec 2026

Status: read-only snapshot only. No Production database or Supabase configuration writes were performed during this check.

## Target

- Project: `bringmyweb-production`
- Project ref: `gttcbcmwibafbvkebhhh`
- URL: `https://gttcbcmwibafbvkebhhh.supabase.co`
- Region: Mumbai (`ap-south-1`)
- PostgreSQL: 17.12
- Supabase status: `ACTIVE_HEALTHY`
- Snapshot check time: 2 Dec 2026, approximately 07:23 IST

## Application catalog and data baseline

| Read-only check | Result |
|---|---:|
| Application relations in `public` / `private` | 0 |
| Application functions in `public` / `private` | 0 |
| Application triggers in `public` / `private` | 0 |
| Application RLS policies in `public` / `private` | 0 |
| Storage buckets | 0 |
| Auth users | 0 |
| Supabase application migration ledger | Absent |
| Deployed Production Edge Functions | 0 |

Security, performance and health advisor queries returned no lints at the time of this check.

The platform-managed Auth and Storage schemas exist; that is not evidence that the BringMyWeb application schema is installed.

## Application connection safety

Vercel project: `bringmyweb-backup`.

- Production `VITE_SUPABASE_URL` now targets `gttcbcmwibafbvkebhhh`.
- Production `VITE_SUPABASE_PUBLISHABLE_KEY` is configured from the Production project's publishable key.
- Preview for `fix/razorpay-testing001-preview-cors` and Development remain pointed at Testing001 (`vctyqqzedytovfsayqae`); the environments are separated from Production.
- Production `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=false`.
- Production `VITE_SITE_TRIAL_ACTIVATION_ENABLED=false`.
- Production `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=false`.
- No website deployment was triggered. The latest Vercel deployment inspected was canceled and the project reported `live=false`.

No service-role key was added to Vercel client-side variables. Public publishable keys are not service-role secrets.

## Installation and backup gates

- This is a logical read-only pre-installation snapshot of project metadata and catalog counts. A provider-supported backup/PITR snapshot was **not** created: the connected Supabase operations do not expose a backup/snapshot creation action. The owner has directed proceeding without a provider restore point. This read-only check is not a restorable backup; the installer requires explicit no-backup risk acknowledgement plus all other gates.
- The frozen candidate SQL package is documented in `PRODUCTION-BASELINE-MANIFEST-2026-12-02.md`, with 20 ordered module paths, Git blob IDs and sizes.
- Prior disposable PostgreSQL 17 replay evidence exists for all 20 modules on commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`.
- The corrected full manual Supabase/Auth/Storage validation has not passed on the current source head. The latest full manual run failed on older commit `95eda592d3d3cdbbd2641bf0bdd6b8f431263b99`; the corrected workflow has not been dispatched on the latest branch head.
- Exact Production SQL approval is still required. No SQL, Auth provider, Storage bucket, Edge Function, Supabase secret, scheduler, payment setting or schema-readiness release was changed on Production.

## Required next gates

1. Run the corrected full manual validation on the latest branch head and review every job.
2. Complete the real local Supabase Auth/Storage integration and account-deletion recovery tests.
3. Prepare the Production-only versioned installation wrapper and tested partial-install recovery plan from the exact 20 modules.
4. Obtain a provider-supported Production restore point.
5. Present the exact final SQL package and operational plan for explicit approval.
6. Only then install and independently verify Production.


## Recheck — 3 Dec 2026 (read-only)

The dedicated Production project was re-read directly using the connected Supabase project integration:

- Project `bringmyweb-production`, ref `gttcbcmwibafbvkebhhh`, Mumbai (`ap-south-1`), status `ACTIVE_HEALTHY`, PostgreSQL `17.12`.
- Read-only SQL returned 0 application relations, 0 application routines, 0 application triggers, 0 application RLS policies, 0 Storage buckets, 0 Storage objects and 0 Auth users. The Supabase migration ledger relation is absent.
- Supabase migration listing returned an empty list; Edge Function listing returned an empty list; security/performance/health checks completed with 0 issues.
- No writes were performed. The project remains empty and uninstalled.

Validation evidence was also refreshed:

- [Manual Validation run #67](https://github.com/black-jee/bringmyweb-backup/actions/runs/47031178725), commit `b8fed09c4dc13ecc5f944c14cb4f55982f99ed13`, completed successfully with all 17 steps passing.
- [Production baseline identity contracts #117](https://github.com/black-jee/bringmyweb-backup/actions/runs/46707755064), commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`, completed successfully; all 20 modules replayed on PostgreSQL 17 and the isolated identity contract passed.
- Important distinction: the current Manual Validation run's real local Supabase Auth/Storage integration exercises the legacy migration stack. The 20-module candidate has PostgreSQL 17 stub replay and isolated identity-contract evidence, but still needs its own real local Supabase Auth/Storage integration pass.

At snapshot time, candidate-specific integration and tested recovery remained outstanding. The owner subsequently directed continuing without a provider restore point; none is claimed. The latest installer hardening still requires a fresh disposable integration run. Exact SQL approval and a fresh read-only Production recheck remain required. No Production change was made.

## Fresh Production recheck — 3 Dec 2026

The read-only Production recheck was completed on 3 Dec 2026 through the Supabase account link that exposes the dedicated Production project. The Primary link returned permission denied, but the separate Testing001-linked account listed and permitted read-only access to the Production project. No writes were performed and Testing001 was not modified.

- Project `bringmyweb-production`, ref `gttcbcmwibafbvkebhhh`: `ACTIVE_HEALTHY`, Mumbai (`ap-south-1`), PostgreSQL `17.12.0.002`.
- Explicit read-only catalog query: 0 application relations, 0 application routines, 0 application triggers, 0 application RLS policies, 0 Auth users, 0 Storage buckets, 0 Storage objects, and no application migration ledger.
- Explicit `public` and `private` table listing returned no tables.
- Supabase migration listing returned an empty list; Edge Function listing returned an empty list.
- Supabase security, performance and health checks completed with 0 reported issues.

This confirms the application database is still empty immediately before installation, but it is not a restorable backup. No backup/PITR creation or inspection action is available in the connected Supabase tool set. The owner has explicitly directed proceeding without a provider backup. No restore point is claimed; the installer now requires the explicit no-backup acknowledgement. This does not approve the SQL package or waive the other installation gates.

The candidate-specific installer and partial-failure/restart integration run passed on source commit `a9da95d3144ab998df9fb4c56253ad1760f1ec21` (GitHub Actions run [#3](https://github.com/black-jee/bringmyweb-backup/actions/runs/47038099838)). The documentation update itself is on a later commit; it does not change the SQL package or installer. PR #2 remains draft/open/unmerged. No Production SQL, Auth, Storage, Edge Function, secret, scheduler, payment, or hosting configuration was changed.

## Superseding status update — 3 Dec 2026

This section supersedes earlier statements in this snapshot that the candidate-specific integration workflow or installer recovery test had not yet run.

- Candidate-specific installer/Auth/Storage integration passed in [workflow run #3](https://github.com/black-jee/bringmyweb-backup/actions/runs/47038099838) on source commit `a9da95d3144ab998df9fb4c56253ad1760f1ec21`. The run tested an injected stop after module 8, verified the eight committed ledger rows, restarted, skipped the verified first eight modules, and completed modules 9–20 with checksum-ledger verification.
- Real local Supabase Auth/Storage assertions passed in that disposable run, including role-metadata isolation, owner-only private Storage access, trusted service-role access, and account-deletion asset cleanup/recovery.
- This is local disposable validation only. Production remains uninstalled and unchanged.
- A fresh read-only Production check on 3 Dec confirms `ACTIVE_HEALTHY`, PostgreSQL `17.12.0.002`, zero application tables/routines/triggers/RLS policies, zero Auth users, zero Storage buckets/objects, no application migration ledger, no Supabase migrations, no Edge Functions, and no reported security/performance/health issues. The one platform routine `pgbouncer.get_auth` is platform-managed and is not an application routine.
- No provider-supported Production backup/PITR restore point has been confirmed. The connected Supabase operations do not expose backup creation/inspection. The owner-directed no-backup acknowledgement path is documented in the approval checkpoint; it is not a claim that a backup exists.
- The exact frozen 20-module package still requires separate explicit approval. No Production SQL, Auth, Storage, Edge Function, secret, scheduler, payment, hosting or release-flag changes were made. PR #2 remains open, draft and unmerged.

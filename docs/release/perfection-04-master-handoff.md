# Chat 04 — Controlled master integration handoff

Date: 2026-12-12. Status: focused-tested candidate, handoff prepared for review; NOT fully validated, NOT release-frozen, NOT authorization to integrate or deploy.

## Immutable inputs and exact allowlist

Master application base: 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b.
Chat 04 evidence head before this record: 70f60fd0699a44681364324f7422311a3181228e.
Application correction: 540df247ea9508074bf3a8d2dd83e373e7b09140 (exact two-file commit). Both current blobs independently re-fetched and match the tested artifacts:
- src/site-studio/packages/skillbridge-education/flow-form.js — 6edd0ce947b434116d9a6faeb04cc3e3a709c5d2 (master original 90751a4446399c327dbbcbe70676e88d70a236f1).
- tests/site-studio/perfection-04-skillbridge-email.test.js — 9ceb1bde48d91ef08f22197d0ceabb78a3761120 (new).

One-line package-local email shape/length validation; preserve optional contact, hidden email, phone-only and server authority. No pricing, financial logic, entitlement, database, registry, public renderer CSS, shared editor/workspace, dependencies or feature flags changed. Do not copy whole branch. After explicit authorization and base/lease recheck, apply reviewed two-file patch only; retain docs/release/perfection-04-templates-published.md and this record as provenance. Reconcile vercel.json separately by unioning false exclusions, never replacing master map with this earlier branch copy. Preserve Render exclusion and existing workflow triggers. No specialist workflow added by Chat 04.

## Concurrent coordination snapshot

All ten workstream heads and branch comparisons retrieved; ahead/behind are relative to observed master application base.
| Chat | Head | Ahead / behind |
|---|---|---|
| 01 | 86b2fe87a8e5f52ec73cb22ebed0972ca5ff63f5 | 6 / 7 |
| 02 | 2945431e9bacc6bd17c86b104ab37413fb859534 | 10 / 1 |
| 03 | e9727ae94f9266e4b81f477aa9eecd0e4ec58ee0 | 4 / 0 |
| 04 | 70f60fd0699a44681364324f7422311a3181228e | 6 / 0 |
| 05 | b7084c1bcb2c5eabbba23c6560cb62c8cd42524d | 7 / 0 |
| 06 | 42b8db6ee4c0192dac40936685cba2d54d110b77 | 6 / 0 |
| 07 | dd6de2f347800fd83621ba3849309292fe6a9a9a | 7 / 68 |
| 08 | b4416c3a0b721b3db90f289cd1bd6ac1ac002490 | 6 / 0 |
| 09 | 013bfe0598807ba9f31384399031201a4fec821a | 4 / 0 |
| 10 | aaf4040a007bb57e1d42b1937e2f7fc242be0e61 | 4 / 0 |

No common application/test filename with Chat 04's exact package in observed branch diffs. Shared vercel.json only. Semantic checks still mandatory: Chat 01 public route/auth entry, Chat 02 inbox/late read and owner binding, Chat 03 customer view device and preview simulation, Chat 05 public expiry/entitlement labels, Chat 09 assets and privacy. Preserve unrelated work and don't copy divergent old base. Chat 10 existing manifest docs/release/perfection-10-master-release.md reviewed at aaf4040a007bb57e1d42b1937e2f7fc242be0e61; existing matrix already includes SkillBridge contract and BioStudio no inbox. This record supplements, not overwrites, master plan. Coordination via repository record; no claim other chats were messaged or automatically updated.

## Evidence already collected (do not double-count)

- Six targeted Node tests passed repeatedly; six distinct tests, not cumulative new tests. Original reproduction 2 failures/4 passes; patched 6/6. Offline Chromium contract fixture 12/12 assertions (six per viewport at 390x844 and 1280x900). Not React full render, real submit, or actual inbox.
- Earlier 8 focused route/WhatsApp unit assertions passed. Historical Studio CI 48959347586 and integrated CI 48964650002 succeeded at older checkpoints. Artifact 16613017185: 34 historical rendered editor screenshots reviewed; not evidence for every public layout or current candidate.
- Testing001 read-only installed RLS/ACL and entitlement triggers inspected. 161 projects: 125 drafts denied public lookup; 36 published visible; 12 expired hints, none visible (subset of denied). Simulated SQL authenticated owner A 84 own drafts, owner B 24, no foreign drafts/enquiries/structured responses/privacy drafts/assets. Synthetic non-owner zero protected rows. Both asset buckets private. No real JWT/browser identity, positive enquiry delivery, worker asset bytes or held transition tested. Counts are historical snapshots; not new queries in this handoff.
- No additional application defect demonstrated. No public-facing layout redesign justified. No guarantee of exhaustive security or visual quality.

## Required combined CI gate — planned, not dispatched

Use one approved deployment-excluded master candidate, exact pinned SHA, existing locked npm ci, synthetic Preview environment, no hosted credentials, mock external traffic. Reuse existing combined CI and specialist scripts where compatible; do not bring duplicate push-trigger workflows or weaken test coverage. Check SHA and exclusions before execution and verify all artifacts match it. Required existing prebuild/build and postbuild (npm run build includes prebuild; avoid running duplicate full suites), including test:release, test:site-studio (glob includes new Chat 04 file), legal, entitlement, billing/financial, R2 and public asset runtime. Run focused new test explicitly only if not already covered; verify all 6 listed. Disposable PostgreSQL 17 fixtures for entitlement, public publication, submit authorization, replay/concurrency, cross-owner and financial state. Never point fixtures at Testing001 or Production; no migration installation. If a new fixture is necessary, review independently first and keep synthetic data. Keep existing Chat 09 legacy privilege/MFA investigation separate; no unreviewed policy change.

| Gate | Required combined acceptance |
|---|---|
| Public routing | Valid/invalid/encoded/missing slugs; load/available/unavailable/error/expired/held/deleted; draft-only inaccessible; only authoritative published version and project identity |
| Responsive public render | Both active packages; each existing supported layout variant and palette, full section inventory and long/missing text/image states; 320, 390, 768, 1280, 1440 widths, 844x390 landscape; no horizontal overflow, clipping, unreachable controls; keyboard/focus, reduced motion; actual screenshots with named viewport/preset/section and outcome |
| BioStudio | Product/service links and correctly encoded WhatsApp destination; invalid phone safely suppressed; no enquiry form/inbox; isolated editor links must not navigate externally |
| SkillBridge | Native/legacy/structured form versions, visible/hidden/required contact, invalid/valid email/phone, disabled/unavailable, consent and immutable privacy snapshot, pending/duplicate/uncertain retry, success/error/retry, mapped eligible form only; mock exactly one allowed submission, preview zero writes; form hidden/disabled/unentitled rejection at backend |
| My Sites/Studio | Editor save/reload and responsive customer view preserve own package/project; preview sandbox isolation; inbox only eligible SkillBridge, exact owner/project counts, stale read/account change; no duplicate implementation of Chat 02/03 |
| Data and assets | Anonymous, non-owner, active owner, suspended/deletion-pending, wrong-project negative access; public only referenced published assets with active entitlement, expired/held and cross-project denial; verify byte budgets and owner signed/leased URLs without actual hosted mutation |
| Financial integration | Existing trial/publish/re-publish, upgrade, refund/hold, recovery, payment mode isolation and expiry gates preserved; no real payments or activation; check Chat 05 and 06 shared semantics |
| Release controls | All current workstream/master deployment exclusions, no Production connectivity, no enabling disabled features; CI jobs/logs/test totals/artifacts inspected and failures resolved only when verified |

Record actual viewport/layout coverage count, test outcomes, artifact identifiers, exact candidate SHA, missing cases, nonfatal warnings. No generic "all green" claim based on historical CI. Browser fixtures must use actual React renderers, not isolated validator HTML. Existing synthetic tests may not cover full public matrix; enumerate supported presets from registry and prove coverage, do not invent passing rows. Real authorised two-session Testing001 browser save/read/asset and positive enquiry->inbox acceptance require separate explicit approval if any write or deployment is needed. Until then record as blocked; never perform them to satisfy this handoff.

## Disposition

Phases 1–3 substantially reviewed, Phase 4 focused correction validated, Phase 5/6 incomplete, Phase 7 scoped recheck only, Phase 8 handoff documentation prepared but no final freeze. Full local checkout previously blocked by DNS and missing locked React/Vite, connector call limits prevented exhaustive matching-source matrix. No new CI or browser run in this handoff, no merge, deployment, DB modifications, migrations, financial operation, service activation or Production access. Chat 10 must reverify latest heads, reconcile exact candidate allowlists, and obtain explicit authorization before integration/CI or any hosted action. Final release certification depends on actual combined and approved remaining acceptance evidence.

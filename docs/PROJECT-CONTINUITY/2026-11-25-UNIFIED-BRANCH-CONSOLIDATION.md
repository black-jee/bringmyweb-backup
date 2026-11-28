# Unified Platform Branch Consolidation

Date: 25 November 2026

## Canonical working branch

- New integration branch: `work/unified-platform-20261125`
- Created from: `work/dimw-universal-business-template-20261123`
- The source branch is the current integrated Preview line for Bring My Web and BHAVISHYA.
- This is a non-production working branch. No branch was deleted, no existing branch was rewritten, and no production deployment was changed.

## Why this baseline was selected

The source branch already contains the latest integrated implementation and continuity records for:

- Bring My Web customer workspace, Help & Feedback navigation, and customer support ticket UI.
- Public website reviews with star ratings and approval-first moderation in BHAVISHYA.
- BHAVISHYA owner dashboard, private support inbox, review moderation, and owner access/recovery.
- Publish plans, 24-hour trial flow preparation, billing dashboard and reminders.
- Razorpay billing source, webhook safeguards, and disabled checkout safety gates.
- Site Studio template factory, template packages, Easy Editing and editor work.
- Recent Render Preview build records and test results.

The branch's own continuity documentation records a Preview build with 1,026 Node tests, 6 Deno tests, 4 disposable PGlite tests, and a successful Vite build. Those records are historical evidence for that branch's recorded deployment, not proof that this newly created integration branch has been rebuilt or redeployed.

## Branches requiring selective reconciliation

| Branch | Initial disposition | Reason |
|---|---|---|
| `work/login-only-help-feedback-20261125` | Selective port/review required | Contains a separate `site_feedback` and `/bhavishya-dashboard` implementation. It overlaps the current Help & Feedback, customer support, public reviews, and `/bhavishya` owner dashboard architecture. Do not merge wholesale. |
| `work/enquiry-form-stack-presets-20261123` | Compare selectively | Contains a separate 51-commit line with workspace/editor changes; inspect for unique changes before porting. |
| `work/loading-skeleton-and-theme-ux-20261123` | Compare selectively | Contains overlapping workspace, editor, shell, and styling changes. |
| `work/universal-stack-presets-touch-stability-20261122` | Compare selectively | Contains editor and template package changes that may overlap later integrated versions. |
| `work/site-studio-authorization-audit-20261123` | Security review required | Contains authorization migration and SQL tests; reconcile against current migration history before any database action. |
| `work/bring-my-web-rebrand-20261123` | Compare selectively | Overlaps app entry, workspace, auth, editor, and navigation. |
| `work/database-security-integrity-final-20261115` | Migration review required | Contains three database migrations; do not apply or merge without checking whether equivalent fixes are already present. |
| `work/pagespeed-auth-polish-20261115` | Compare selectively | Older auth/performance changes may already be superseded. |
| `work/public-performance-loading-20261113` | Compare selectively | Older editor performance changes may already be superseded. |
| `work/template-factory-foundation-20261111` | Historical source/reference | Older foundation line; do not merge wholesale into the newer integrated branch. |
| `work/template-uploading-base-continuation-20261116-final` | Historical source/reference | Large older divergent line; inspect only for unique changes not already present. |

## Consolidation rules

1. Keep `work/unified-platform-20261125` as the single integration destination while consolidation is in progress.
2. Do not merge every branch wholesale. Compare file-level changes and behavior first; port only unique, still-required work.
3. Preserve the current `/bhavishya` dashboard architecture and its owner authentication boundary. Do not reintroduce the older `/bhavishya-dashboard` route implementation without an explicit architectural decision.
4. Preserve the current customer support ticket system and public review system. Decide whether the separate star-rated Help & Feedback intake adds a genuinely distinct customer need before integrating it.
5. Review SQL migrations for duplicates, ordering, grants, RLS, RPC authorization, and environment scope. Do not apply migrations to Testing001 or Production as part of branch consolidation.
6. Keep checkout disabled and do not change Razorpay account settings, live payment settings, Production Supabase, customer data, or production deployment.
7. Run the complete configured test suite and production build on the unified branch after each logical integration batch.
8. Deploy only to Preview after tests pass; do not merge to `main` until the consolidated Preview is verified.

## Current status

- [x] Created the unified integration branch from the latest integrated Preview line.
- [x] Audited the branch inventory and compared the main candidate work branches.
- [x] Identified the Help & Feedback branch as an overlapping alternative implementation rather than a safe wholesale merge.
- [ ] Complete file-by-file reconciliation of all candidate branches.
- [ ] Port any confirmed unique features into this branch.
- [ ] Update `DOCUMENTATION.md` and `docs/PROJECT-CONTINUITY/START-HERE.md` with the final consolidated state.
- [ ] Run tests and build on this branch.
- [ ] Verify the unified Preview deployment.
- [ ] Only then prepare a reviewed PR to `main`.

## Safety note

Creating this branch does not mean all branches have already been merged. Existing branches remain unchanged as recovery/reference points. This document deliberately distinguishes the consolidation destination from completed feature integration.

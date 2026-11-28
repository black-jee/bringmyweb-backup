# Account-wide free publishing trial — 26 November 2026

## Approved product rule

- A newly eligible account receives exactly one free publishing trial.
- The free trial is bound permanently to the first website/project that successfully claims it.
- That one website is public for exactly 24 hours from the server-recorded first publication time.
- When the 24-hour window ends, public access must stop and the website must be marked/unpublished as paused. It must not be publicly resumable without a verified paid entitlement.
- The same account cannot claim a free trial for a second website, even if it chooses a different template or creates a new project.
- Every second or later website requires its own verified paid publishing plan.
- Buying a plan for a website must not grant a publishing entitlement to another website.
- Expiry and pause preserve the website draft, saved content, assets, versions and submissions.
- Paid plans are one-time purchases with manual renewal and no automatic renewal.

## Required server-side invariants

1. The owner account is derived from the authenticated server context, never from a client-supplied owner ID.
2. A private owner-keyed unique claim row serializes trial claims and binds the account to one project.
3. Claim creation and first publication/billing-row creation must be one transaction. Retries for the same project are idempotent; a different project is rejected.
4. Publishing, public page resolution, public version reads, public assets and form/enquiry submission all check the same current entitlement.
5. Trial expiry is evaluated using database time. A bounded worker must pause/unpublish expired trial sites; public reads must fail closed even if the worker is delayed.
6. Resume requires a captured and verified one-time payment for that exact project, followed by server-side entitlement finalization.
7. Expiry/pause must not delete drafts, assets, versions or submissions.
8. Existing legacy billing/publication rows must be reconciled explicitly; no automatic mass trial grants or unpublishing.

## Repository changes in this checkpoint

- `supabase/functions/_shared/site-publishing-plans.js` now exposes explicit policy flags for one trial website per account, immutable project binding, paid second websites and paid resume after trial expiry.
- `src/site-studio/SiteStudioWorkspace.jsx` now explains these exact rules in the Publish chooser and Billing page. It still accurately states that activation and checkout are disabled in this Preview.
- `tests/site-studio/publish-plan-gate.test.js` adds regression assertions for the account-wide one-site rule and user-facing copy.
- `tests/site-studio/entitlement-pglite.test.ts` now additionally models an unpaid second-site rejection, a second-site publication with a synthetic server-finalized paid entitlement, same-site republish without extending the trial, a failed attempt to resume the expired first site without payment, and a successful republish of a separately paid second site. These are test fixtures, not live payments.
- Added `supabase/validation/site_studio_publish_rpc_entitlement_guard_proposal.sql` so the owner-facing publish RPC rejects expired/paused sites before writing a new publication version. The first publication is allowed only when there is no existing billing or publication row, leaving the atomic account-claim trigger to grant the first trial.
- The existing account-keyed SQL claim, first-publication integration and public entitlement/expiry SQL are still proposal files, not deployed migrations.

## Release status — not activated

This is a source/UI policy update, not a live publishing-system activation. The following blockers remain:

- Testing001 currently has legacy billing rows and multiple trial rows under an owner; reconciliation/grandfathering is required before enforcing the new policy against existing customers.
- The account-keyed claim and selected-site publication SQL proposals have not been applied.
- Public entitlement/expiry enforcement is not active in the deployed schema; public asset storage is still a public bucket.
- The one-time order SQL and Edge Functions are not deployed; checkout is disabled.
- Real PostgreSQL multi-session concurrency and full public resolver/storage/form tests are still required.
- The Render Preview service tracks `work/unified-platform-20261125`, not `bravo-merging`; therefore these commits are not confirmed deployed to Preview.
- Production and live payment collection remain out of scope. Any real merchant onboarding or payment-provider administration requires an authorized adult merchant representative; continue only with test/sandbox validation.

## Acceptance tests required before activation

- First eligible account + first website: exactly one 24-hour claim is created and publication is allowed.
- Same account + second website/template: rejected without a paid entitlement.
- Concurrent claims for two different websites under one account: exactly one project wins.
- Same-account retry for the original website: idempotent; expiry timestamp is unchanged.
- At expiry: public page, public version, assets and form submission access are denied; project content remains intact.
- Resume after expiry without payment: denied.
- Verified captured payment for site A: site A resumes; site B under the same account remains blocked.
- Paid entitlement for site B: site B publishes independently; site A's expired trial remains paused.
- Attempt to re-enable the first site's publication pointer after expiry without paid entitlement: public resolver still returns no site.
- Owner publish RPC called on an expired first site: rejects before updating publication; owner publish RPC called on a second site with a current paid entitlement: succeeds.
- Duplicate payment/webhook events: no duplicate entitlement extension.
- Paid plan expires: that exact site pauses; content remains preserved.


## Owner-scoped trial status API — 27 November 2026

- Added the read-only `public.get_my_site_publishing_entitlement(project_id)` proposal routine. It verifies `auth.uid()` owns the project and returns only the current project's `eligible`, `active`, `expired`, or `unavailable` state plus its entitlement type and dates.
- It uses database time, requires an active account for new eligibility, refuses to infer eligibility from missing billing history when the account has other billing records, and never returns another project's claim binding.
- The Site Studio Publish chooser now displays the server-reported state. A missing RPC or failed request is shown as unavailable. This is status display only; trial activation and publication remain disabled until the claim, trigger, publish guard, public access gate and private asset delivery are reviewed and activated.
- Node/PGlite test source was extended for the four states and ownership checks. Tests have not been executed in this session.


## Trial-status hardening follow-up — 27 November 2026

- Follow-up source commit: `5dee7ce564724ec28652b6beda4dca7c6c366b84`.
- The owner status RPC now reports malformed trial timestamp pairs as `unavailable`, not as active or expired. Paused paid entitlements use the paid-period end; paused trials use the immutable trial end. This avoids misleading customer status for inconsistent billing rows.
- PGlite test source now includes a malformed-trial timestamp case.
- Full Node/PGlite/Deno tests remain unexecuted. Vercel's Git integration continues to block Preview checks with a team-invite requirement for Git author `bhavishyacodz` in the `Sudesh` team; no build ran and no new deployment is READY. The latest code remains source-only.

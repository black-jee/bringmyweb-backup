# Owner and customer UI/UX visibility review — 12 December 2026

Source baseline: validated Preview 70d7a0d21dad314fcf0f3fa61246f2a38dc273e1. Testing001 only.

## Verified gaps and changes
- Refund intake and queue existed but were nested under Pricing > Financial review. Dedicated owner Refund requests navigation is now second after Overview, with a priority card and notification-bell summary. Aggregate counts are exact across all unresolved requests, not capped at a page size. The count API uses active owner + explicit AAL2, does not poll customer contact information and never mutates financial records. A count failure shows unknown, not zero. Approval and provider execution gates remain unchanged.
- Testing001 contained one genuine requested ₹249 Test Mode refund at audit time. No refund was approved or rejected. Four rollback authorization/count checks passed for the new aggregate endpoint.
- Financial review, Customer insights and Billing privacy & retention get direct Overview shortcuts. Existing controls retained; the dedicated refund queue is no longer duplicated inside the financial review page in normal owner navigation.
- Customer workspace bell previously showed only transient notice/error state. Existing own-account refund events now load every 30 seconds in the Preview workspace, with session-local read acknowledgement and the latest three events. Billing offers a direct refund path using existing Help & Feedback. No external email, SMS or push delivery added.
- SkillBridge response inbox was conditional on the latest draft's active form or a positive count. It now stays available even for a disabled form or unavailable count. BioStudio remains WhatsApp-first. Direct selected-site response action, refresh, exact totals and explicit loaded-page limit notice. No new form data or cross-tenant access.
- Testing001 audit: 26 BioStudio and 13 SkillBridge sites with latest draft metadata; zero recorded legacy or structured submissions for these templates at check time. This does not validate visitor submission.
- Website problem reports displayed a design-only placeholder despite installed private tables and list/detail APIs. Testing001 had zero stored reports. New read-only owner list/detail uses existing RPCs and truthful empty/error states, not public intake or deletion. Five rollback permission checks passed against actual database roles, including non-owner and anonymous denial. The historical helper named is_platform_owner_aal2 actually delegates to owner role only (password-only dashboard compatibility); this is not an MFA guarantee. No change to shared login guard or financial MFA gate. Public intake activation/retention review remain separate.
- Additional review still needed: overlapping legacy/current pricing controls in Growth Studio versus Finance V2; affiliate payout/application notifications, support and policy/complaint intake, real authenticated mobile/desktop journeys. Do not infer these are broken merely because visibility needs review.

No deployment, real payment, Production change or automatic financial action. Database count-only migration installed in Testing001; browser and source validation pending consolidated CI.

## Follow-up
- CI 48898672236 failed one prebuild source contract because account-menu prop order changed; restored email-first structure rather than removing the check. The accessible bell label was already stable. Browser acceptance was not reached.
- Verified Finance V2 is the current Preview purchase path and its database release flags indicate retired legacy checkout. Growth Studio now explicitly distinguishes earlier pricing/campaign/rate controls and routes current paid pricing and affiliate rates to the existing owners' screens, preserving complimentary access and earlier records.
- At audit time 2 pending affiliate applications, 0 pending test payout destinations, 0 outstanding earlier/Finance V2 legacy/net withdrawal requests. Aggregate-only owner MFA RPC validated with 4 rollback checks and installed Testing001. Added direct owner workspace entry and bell contribution. Counts refresh every 30 seconds; no payout or application decision made. CI pending.

## Follow-up — verified Testing001 and Preview release candidate
- CI 48903620256 at 3237130612ea0e59a590e9c2baad47243cd0fa1a passed the complete existing regression/build, synthetic mobile/desktop refund/billing/identity/discovery/visibility tests, complaint status UI and provider type checks. This is not authenticated end-to-end browser acceptance.
- Exact count-only owner queue API, support request idempotency, complaint status ambiguity repair and BioStudio legacy enquiry guard were installed in Testing001. Support retry and report transitions tested with rollback, preserving all genuine records. The public complaint intake Edge Function is present in source but absent from the deployed Testing001 Edge Function list. Do not activate it until trusted ingress, exact allowed origins, Turnstile and rate-limit pepper configuration are verified. Existing complaint retention cron active; five latest observed runs succeeded.
- Actual anonymous SkillBridge legacy enquiry submission reached its correct project and owner in rollback. Direct BioStudio legacy RPC incorrectly accepted an enquiry before the guard. Narrow installed fix rejected that request while preserving SkillBridge.
- Structured form submit callback was absent on the published route. Commit 39d8e47f861d660758ac9f521eb70d3fc38a8613 connects it for SkillBridge Testing001 Preview only and supplies authoritative published privacy snapshots, never draft privacy data. Commit bb80935677f034901a79da01f8a5416106dfc7f2 retains the same submission ID for unchanged in-component retries.
- Installed active public form submission guards from proposal 9060adab6097aedb2a315e42fb22eec452c03fc1. Actual rollback tests: published structured quote-request fixture (existing LeadFlow publication) stored correctly, replay returned original ID, missing consent denied, disabled structured form denied, enabled legacy SkillBridge accepted and disabled legacy SkillBridge denied. BioStudio excluded by structured lookup as well. No customer settings changed permanently; zero synthetic structured records after rollback. New SkillBridge structured form has no existing published privacy-snapshot fixture; authenticated publish and visitor browser acceptance still required.
- Latest frontend source contract tests committed at 103613e6f3a2c9305f5ee5ca79c7ae180102888b. CI and Preview release must be verified separately. No Production changes.

### Testing001 migration ledger reconciliation
Verified installed versions directly from supabase_migrations.schema_migrations:
| Version | Name |
| --- | --- |
| 20261211235147 | owner_workspace_queue_count |
| 20261212000350 | support_request_idempotency |
| 20261212000836 | platform_problem_report_status_repair |
| 20261212001633 | biostudio_legacy_enquiry_guard |
| 20261212002335 | active_public_form_submission_guards |

These are Testing001-only installations. Keep proposals outside automatic Production migrations until the reviewed release installation procedure is approved. CI 48905464590 passed 95/95 focused tests, but the full frontend suite failed one public document source-contract assertion (2014/2015 passed). Correction 852cd2d3920a9886f4a37e6310da10f605f9b5c4 retains the original public document for all non-structured routes; 06a90f902c48b686a198d5a73942a352a2fdf365 strengthens the sample-content isolation test for the structured route. Await full CI confirmation before deployment.

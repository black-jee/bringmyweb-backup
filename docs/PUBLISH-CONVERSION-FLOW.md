# Publish Conversion Flow — Product and Engineering Contract

**Status:** Approved product direction; preview/source specification only. This document does not authorize payment collection, checkout activation, database migration, Edge Function deployment, merchant onboarding, or production changes.

## Customer journey

When an owner presses **Publish**, show one focused plan-selection step before changing public visibility.

### Choices

| Choice | Price | Entitlement | Payment |
|---|---:|---:|---|
| 1-day free trial | ₹0 | 24 hours | Not required |
| 1 month | ₹300 | 30 days | Required |
| 3 months | ₹700 | 90 days | Required |
| 6 months | ₹1,200 | 180 days | Required |

All paid plans are one-time purchases. No automatic renewal. The trial is once per account and is permanently bound to the first website that claims it. It requires no payment method and does not silently convert to a paid plan. Every second or later website requires a paid plan.

### Trial path

1. The owner selects **Start free 1-day trial**.
2. The server atomically claims the account's single trial entitlement and publishes the selected site.
3. The UI shows a success state with the public URL, Copy Link, and Open Website actions.
4. The dashboard shows the exact trial end date/time and remaining time.
5. The trial cannot be restarted by creating another project, changing a site slug, or opening another browser session. A second website under the same account must use its own paid plan.

### Paid path

1. The owner selects a paid duration and sees the exact total, duration, one-time nature, and no-auto-renewal disclosure.
2. Publishing remains pending until the server confirms the payment for the matching owner, project, order, amount, currency, and selected plan.
3. Only the verified server-side payment finalizer may grant the paid entitlement and make the site public.
4. A failed, abandoned, pending, mismatched, or ambiguous payment must not publish the site. An ambiguous provider request must be reconciled, not blindly resubmitted.
5. The UI must never treat a browser redirect or client-side success flag as proof of payment.

## Trial reminders and expiry

Use honest, time-based reminders with a visible dismiss/acknowledge control; do not manufacture urgency or imply a payment is already due.

- At 12 hours remaining: dashboard banner and in-app notification.
- At 3 hours remaining: stronger reminder with the exact expiry time and an Upgrade action.
- At 1 hour remaining: final reminder with the exact expiry time and an Upgrade action.
- Deduplicate reminders per account/site/threshold so refreshes and repeated visits do not create duplicates.
- Show a persistent but non-blocking trial status card in the dashboard throughout the trial.

After the 24-hour entitlement expires, the server must stop returning the site from the public-site resolver and mark publication unavailable/private. The website is paused, not deleted. Resuming that same website requires a verified paid plan. A second website under the same account also requires its own paid plan. Keep the project, draft, content, media, submissions, and owner dashboard intact. Explain that the public link is paused and offer paid upgrade. Do not delete customer work.

Reminder delivery is a product requirement, not yet proof of a configured push/email channel. In-app dashboard notifications can be the first supported channel; external email/push requires separately approved delivery infrastructure and consent handling.

## Server-side invariants

- The server is authoritative for plan IDs, rupee/paise amount, duration, trial eligibility, start/end timestamps, and publication status.
- Client-supplied amount, duration, payment state, and trial eligibility are never trusted.
- Trial claim and first publication must be one atomic operation.
- Paid publication and entitlement grant must be one atomic finalization after trusted payment verification.
- Public read access must check the current entitlement at request time; hiding a button in React is not access control.
- Trial is once per account, not once per project, and is permanently bound to one selected project.
- Any second website under the same account requires its own verified paid entitlement.
- Resuming a website after trial expiry requires a verified paid entitlement.
- Existing `legacy_review`, subscription-linked, expired, or otherwise ambiguous billing records must be preserved and routed to review; never overwrite them with a new trial or paid state.
- A valid paid entitlement must survive a later republish and must not accidentally consume the free trial.
- Expiry processing must be idempotent and safe to retry. Public access is denied even if a scheduled expiry job is delayed.
- All timestamps are UTC instants; the UI formats them in the owner's local timezone.
- Renewal is manual. A new paid period begins according to the server's defined period-extension rule and must not shorten already-earned access.

## UI requirements

- The Publish action opens the plan chooser; it must not directly call the existing publish RPC before an entitlement is selected.
- Each plan card shows amount, duration, one-time payment, and no-auto-renewal text.
- Trial card states “No payment details required” and “One trial per account”.
- Paid confirmation states that publication happens only after confirmed payment.
- Success screen provides a copyable public link and a clear trial/paid expiry timestamp.
- Billing dashboard shows per-site status: Not started, Trial active, Paid active, Expiring soon, Expired / public link paused, or Legacy review required.
- On expiry, keep the editor available and make the upgrade path clear.
- Android layout must keep the primary action visible and avoid a cramped multi-column plan chooser.

## Current implementation findings (25 November 2026)

- Shared server plan catalogue already defines ₹300/30 days, ₹700/90 days, ₹1,200/180 days, and a payment-free 24-hour once-per-account trial.
- The Billing dashboard currently labels trial activation, checkout, and automatic expiry as unavailable in Preview.
- The existing editor passes a `publish` callback into its editor experiences; the Publish action therefore needs to be routed through a plan-selection gate before any public state change.
- The current public-site page relies on the server RPC `get_published_site`; this is the correct boundary to enforce entitlement at read time.
- Existing one-time order SQL and payment Edge Function source are proposals/source-only. They have not been applied/deployed. Checkout remains disabled.

## Safe delivery sequence

1. Implement and test the plan-selection UI and publish-intent state machine in Preview without enabling payment.
2. Implement trial eligibility and publication only in an isolated disposable test environment with synthetic owners/sites; do not use existing Testing001 customer records as fixtures.
3. Add dashboard countdown and deduplicated in-app reminder state; verify 12h/3h/1h boundaries with synthetic timestamps.
4. Add public resolver entitlement checks and expiry behavior; verify content remains saved after expiry.
5. Complete source, SQL, authorization, race, and browser/mobile QA.
6. Any provider account administration, legal/tax approval, payment collection, or activation must be handled separately by an authorized adult merchant representative. Do not enable checkout or alter production as part of this specification.

## Acceptance tests

- First eligible account can claim exactly one 24-hour trial for its first selected website and receives a public URL.
- A second project/template on the same account cannot claim another trial and requires a paid plan.
- After 24 hours, the first website pauses; resuming it without verified payment is denied.
- Trial selection never creates a payment order or asks for payment details.
- Each paid plan maps to exactly 30/90/180 days and ₹300/₹700/₹1,200; no browser-supplied amount is accepted.
- A paid site stays private until server-side payment confirmation is complete.
- Failed, pending, duplicate, altered, wrong-amount, wrong-owner, and wrong-project payment attempts do not grant publication.
- Successful paid finalization is idempotent and does not consume a trial.
- Reminders appear at 12h, 3h, and 1h remaining exactly once per threshold.
- At expiry, public resolution is denied even if the expiry worker has not run; the dashboard/editor and saved content remain accessible to the owner.
- Legacy and subscription-linked billing records are not overwritten.
- No change to Production, `main`, Testing001 customer data, merchant secrets, or checkout enablement is part of Preview UI work.

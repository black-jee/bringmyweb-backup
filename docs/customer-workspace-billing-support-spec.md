# Customer Workspace, Billing & Support Product Specification

**Status:** Product specification / implementation backlog. No database migration or feature activation is authorized by this document.
**Scope:** Bring My Web customer Site Studio workspace, website actions, billing, profile, settings, and context-aware support.
**Primary goal:** A customer should always understand their website state, publishing access, payment state, available actions, and how to resolve a problem.

## Product principles

1. Explain state in plain language. Never expose only internal statuses such as `provider_unknown`, `pending`, or `legacy_review`.
2. Separate website content ownership from publishing entitlement. Expiry pauses public publishing; it must not delete the saved website or editor content.
3. Never claim payment success based on a browser callback. Display success only after server-side provider verification.
4. Show prices, duration, taxes/fees if applicable, proration credit, amount due, and next expiry before checkout.
5. Never create a second payable order while the provider state of the first is ambiguous.
6. Every billing action must have a receipt, timestamp, clear status, and support route.
7. Support tickets receive only the minimum necessary context. Never attach passwords, access tokens, secret keys, full card/bank details, or raw authentication headers.
8. Keep actions accessible on mobile, keyboard operable, and understandable without technical knowledge.

## 1. Website dashboard / My Websites

Each website card should show:
- Website name and thumbnail.
- Public URL and a clear public/private state.
- Draft / published / publishing paused / expired / action required state.
- Current plan or trial, activation date, expiry date and time, and remaining time.
- Last saved time and last published time.
- Payment status only when relevant to that website.
- Primary actions: **Edit website**, **View live website**, **Publish / Republish**, **Billing details**, **More actions**.

Dashboard filters: All websites, Published, Drafts, Expiring soon, Expired, and Action required. Search by website name. Do not show meaningless filters when there is only one website.

## 2. Website editor

Keep the editing canvas focused. Provide a persistent, understandable top bar:
- Back to My Websites.
- Website name (rename where permitted).
- Save state: Saving / Saved / Save failed with Retry.
- Preview.
- Publish / Republish.
- Undo and Redo where editor history supports them.
- Device preview: Desktop / Tablet / Mobile.
- Help / Report an issue.

Before leaving with unsaved changes, warn and offer Stay / Save and leave / Leave without saving. Never silently discard edits.

Recommended editor navigation:
- **Content:** sections, text, images, buttons, links.
- **Design:** theme, colors, typography, spacing, layout.
- **Pages & navigation:** add, rename, reorder, set homepage, remove with confirmation.
- **Media:** uploaded images/files, usage and replacement.
- **SEO & sharing:** page title, description, social preview, favicon, URL/slug where supported.
- **Forms & enquiries:** form settings, destination/inbox, test submission, spam controls.
- **Site settings:** domain/URL, visibility, favicon, analytics integrations only if supported.
- **Publish checklist:** missing required content, broken links, mobile preview, form destination, legal/contact details where relevant.

Do not expose controls that are not implemented. Mark unavailable integrations as coming later rather than presenting inert buttons.

## 3. Website three-dot menu

Contextual menu for the selected website:
- Edit website.
- Preview website.
- Open live website (only if published).
- Rename website.
- Duplicate website (only if duplication is supported and entitlement rules are explicit).
- Change website thumbnail.
- View publishing status.
- Billing & plan for this website.
- View payment history for this website.
- Report a problem with this website (preselect website context).
- Unpublish / Pause public access (with clear impact and confirmation, only if supported).
- Delete website (danger zone; explain permanence, retention, billing consequences, and require explicit confirmation).

Do not include “transfer to another template/site” as a casual action: an entitlement is bound to one website/template. Any future transfer requires a separate, explicit policy and support process.

## 4. Publish / republish decision screen

Before the customer confirms, show:
- Website being published (name and URL/slug).
- Current publication state.
- Current entitlement and expiry, if any.
- Exactly which plan/trial applies to this website.
- Trial eligibility and one-time/account-wide restrictions.
- One-time plan price and fixed duration: ₹300 / 30 days, ₹700 / 90 days, ₹1,200 / 180 days.
- Renewal policy: manual renewal; no automatic renewal.
- What happens at expiry: public access pauses; saved website remains in the account and can still be edited.
- What is included: unlimited editing and republishing of this same website during its active entitlement; no fee per republish.
- For upgrades: old plan value credit, calculation basis, amount payable, new full duration and start time after successful payment.
- Payment provider and cancellation/recovery explanation.
- Terms/refund/cancellation policy links once legally defined.

Require a final review step before opening Razorpay. Never imply an upgrade succeeded before verified capture and entitlement update.

## 5. Billing & Plans — dedicated page

This should be the single source of truth for customer-facing billing information.

### Overview
Show:
- Website name and URL.
- Current plan: Trial / 1 month / 3 months / 6 months / No active plan.
- Status in plain language: Active, Expires soon, Expired, Payment processing, Payment action required.
- Start date and exact expiry date/time with timezone.
- Days/hours remaining.
- Amount paid, currency, payment date, payment reference/receipt.
- Next action: None / Renew / Upgrade / Retry verification / Contact support.
- Explicit “No automatic renewal” statement for one-time plans.

### Plan actions
- View all plans and compare durations/prices.
- Upgrade plan with proration preview.
- Renew / extend after expiry (same website).
- View quote before payment.
- Resume an existing checkout when safe.
- Check payment status / reconcile with provider.
- Download receipt/invoice when available.
- View full billing history.
- Report a billing/payment problem.

### Billing history
Each row should show date, website, transaction/order reference (safe masked form), plan, amount, payment method/provider label if available, and status:
- Paid / Verified.
- Processing / Verification pending.
- Failed.
- Cancelled by customer (only if provider state confirms terminal unpaid).
- Refund pending / Refunded (only when refund system is actually integrated).

A payment attempt and a granted entitlement are different records. Explain both where useful.

### Proration explanation
For upgrades, show:
- Existing plan and original amount.
- Original entitlement period and remaining time.
- Unused value credit.
- New plan price.
- Final amount due.
- New plan duration and when it starts.
- Statement that the existing plan remains active if upgrade payment fails.
- Statement that the website/template does not change.
Use integer paise server-side; never calculate or trust the amount from the browser.

### Payment issue states
- Payment pending: “We are checking the payment with the payment provider. Do not pay again yet.”
- Payment captured but access not updated: “We received confirmation. Your publishing access is being updated; do not make another payment.”
- Failed/cancelled: explain whether the provider confirms no money was captured.
- Unknown provider state: preserve the order and offer Check status / Resume same checkout / Contact support. Do not label as failed or abandoned based only on closing the checkout window.

## 6. Profile page

Required:
- Name and email, with verified/unverified state.
- Change display name.
- Manage sign-in methods / password through Supabase-supported flows.
- Verify email / resend verification where supported.
- Sign out.
- Active sessions / sign out other sessions only if supported securely.
- Account creation date (optional).
- Account deletion request with clear consequences and re-authentication.
- Help and support contact.

Never show or allow editing of provider secrets, service-role keys, or internal user IDs.

## 7. Settings page

Organize by sections:
- **Account & security:** email, password/sign-in methods, verification, session controls, deletion.
- **Notifications:** billing receipts, payment status, expiry reminders, support replies, product announcements; user controls where available.
- **Website defaults:** editor defaults, preferred preview device, default SEO/social settings where supported.
- **Privacy & data:** privacy policy, data export request, account deletion and retention explanation.
- **Billing preferences:** receipts/contact email and billing details only if invoicing requirements and data model support them.
- **Connected services:** integrations with connection status, permissions and disconnect action, only for integrations actually implemented.
- **Help:** help centre, system status, contact support.

## 8. Context-Aware Support & Billing Resolution System

**Recommendation: Implement.** It reduces repeated questions, improves triage, and gives customers confidence. Build it as a guided issue intake plus a ticket timeline, not merely a free-text form.

### Entry points
- Website three-dot menu: Report a problem (website context preselected).
- Editor toolbar: Report an editor problem (editor/page/section context).
- Billing page: Report a payment or plan problem (billing context).
- Profile/settings: Contact support (account context).
- Payment result screen: Get help with this payment (order context).
- Global Help & Support page: New ticket / My requests.

### Guided categories and subcategories
**Payment & money**
- Money deducted but payment shows pending.
- Payment successful but plan/access not activated.
- Payment failed but money appears deducted.
- Duplicate charge.
- Wrong amount / wrong plan charged.
- Receipt/invoice missing.
- Refund status / refund request.
- Upgrade credit or amount due looks incorrect.
- Existing checkout is stuck / cannot switch plan.

**Publishing & access**
- Website not publishing.
- Republish blocked while plan is active.
- Website became private unexpectedly.
- Plan expired but date/status looks wrong.
- Trial eligibility/activation issue.
- Payment verified but publishing is still unavailable.

**Website editor**
- Editor not opening / stuck loading.
- Changes not saving.
- Images/files missing or upload failing.
- Mobile/desktop layout problem.
- Page, link, form or navigation not working.
- Website content changed or disappeared.

**Account & security**
- Cannot sign in / verification issue.
- Wrong account or website ownership.
- Suspicious activity / account security concern.
- Request account data or deletion help.

**Other**
- Feature request.
- General question.
- Something else.

### Guided intake flow
1. Customer chooses category and issue.
2. Show a short, relevant explanation and the evidence the system can automatically attach.
3. Ask only issue-specific questions. Example for “money deducted but plan not active”: approximate amount, payment date/time, and optional bank reference last four characters if safe; do not request OTP, PIN, CVV, password or full bank details.
4. Offer safe self-checks (refresh payment status, open billing history, retry save) without making a second charge.
5. Customer writes optional description and can attach screenshots.
6. Show a summary and submit.
7. Create ticket and display reference number, expected response target, current status, and timeline.

### Automatically attached context (server-derived, minimum necessary)
- Ticket ID, category, reason code, created timestamp and customer/account ID.
- Website/project ID and website name when selected.
- Current website state: draft/published/paused, last save/publish timestamps.
- Entitlement snapshot: plan, status, start/end timestamps.
- Billing/order ID, provider order/payment IDs in masked form, amount and currency, internal payment state, verification state.
- Relevant error code and correlation/request ID.
- App version, deployment environment (Preview/Production), browser/device class if consented and useful.
- Recent relevant event timeline, bounded to a short period.
- Customer-provided description and attachments.

Do not attach raw payment payloads, card/bank numbers, authentication headers, access tokens, passwords, secrets, full IP address unless a documented security need and retention policy exists, or unrelated website content.

### Ticket states and customer timeline
- Submitted.
- Under review.
- Waiting for customer.
- Waiting for payment provider.
- In progress.
- Resolved.
- Closed.
- Reopened.

Every status change should have a timestamp and plain-language explanation. Customers can reply, add evidence, and reopen within a defined window. Do not mark resolved merely because an automated response was sent.

### Support operations
- Admin queue with filters by issue category, severity, age, status, payment amount, and affected website.
- Priority rules: suspected duplicate charge/security issue highest; money deducted/access not granted high; publishing blocked next; general editor questions standard.
- Internal notes separate from customer-visible replies.
- Assignment, escalation, SLA timers, audit trail and canned responses.
- Link related tickets and detect likely duplicates.
- Payment disputes must expose a safe provider reconciliation view; support staff cannot manually mark an order paid without verified provider evidence.
- Any refund workflow must call a verified provider refund path and record the refund result; do not promise refunds before the provider confirms them.

### Notifications
Send in-app and email notifications for ticket received, agent reply, waiting for customer, resolution, and reopening. Include ticket reference and a secure link; never put sensitive payment data in email.

## 9. Pre-publish readiness checklist

Before first public publishing, require:
- Website title/name and a valid homepage.
- Mobile and desktop preview.
- No required section left blank (where the template requires it).
- Links and buttons checked.
- Contact/enquiry form destination tested if forms are enabled.
- Images loaded and within upload limits.
- SEO title/description and social preview (can be optional with clear guidance).
- Customer confirms they own or have rights to uploaded content.
- Clear billing plan and expiry explanation accepted.
- Payment status verified before paid publication.
- Public URL and post-publish management actions shown after success.

Do not block publishing for optional SEO fields or optional integrations. Distinguish required checks from recommendations.

## 10. Implementation phases

**Phase 1 — Clarity and safe self-service**
- Dashboard status cards.
- Website actions menu.
- Billing overview/history and clear plan/expiry explanation.
- Publish review screen and receipt access.
- Basic support ticket intake and “My requests”.

**Phase 2 — Context-aware resolution**
- Structured categories and conditional questions.
- Server-side context snapshot and event timeline.
- Payment reconciliation actions and ticket linkage.
- Admin triage queue, assignments, SLA and audit log.

**Phase 3 — Account/settings maturity**
- Notification preferences, security/session controls, data export/deletion request.
- Integrations and advanced site settings only as real capabilities are shipped.

**Release gates:** no production schema change, deployment, payment activation, or destructive account action follows from this specification alone. Implement against the existing branch and test with disposable fixtures first. Keep the Production Supabase project isolated and untouched until separately approved.

# BringMyWeb — Customer identity and billing acceptance

Scope: Preview/Testing001 only. No deployment, real charge, production write, tax registration assertion, new paid service, or automatic deletion is authorized by this document.

## Technical checkpoint
- The account identity, private reusable billing profile, purchase snapshot, read-only Test Mode payment receipt and refund acknowledgement, optional discovery feedback, aggregate owner reports and read-only retention classification are implemented.
- 94 cumulative database rollback checks across the implementation, including role-level access checks and both launch templates. These are assertions, not 94 independent customer journeys. No synthetic accounts, plans, profiles, orders or captures persisted.
- Last completed consolidated CI: 48892268417 at 4f72ab66c4be83f4e63784aa19b84e28a2d72bb2. The final batch includes the later account-deletion receipt shortcut and contract test.
- Billing snapshot requirement, refund-policy readiness and refund execution remain false. Do not enable them simply to run the acceptance checklist.
- Earlier existing capture evidence is preserved; no new provider payment has been made in these rehearsals.

## Customer review after separately approved Preview deployment
Use the approved Preview build and Testing001 only. Confirm the exact commit and target. Do not bypass browser security warnings.
1. Sign in; go straight to the workspace without an onboarding questionnaire. Edit account name and reload. Verify that login email is not a second input.
2. In Billing, save a name and state; return to Billing and confirm persistence. Do not enter PAN, Aadhaar, mobile or other unnecessary information. Use synthetic data for acceptance.
3. Open existing payment history. Inspect the original paid amount and status. Download an existing Test Mode receipt, inspect its warning, open printable HTML and optionally print to PDF. Historical billing details must remain explicitly unavailable, not filled from the current profile. Do not make another payment just to inspect a receipt.
4. Inspect checkout for BioStudio and SkillBridge, including free access/republishing if applicable. While the billing gate remains closed the existing flow must not demand billing confirmation. Confirm price, duration and cancellation/recovery are unchanged. No new charge without an explicitly reviewed test scenario.
5. Verify the discovery question on a published test account, including Skip or Submit and reload. Confirm that drafts alone do not prompt and no commission is granted.
6. Check Profile & security: optional receipt shortcut leads to Billing, Help & Feedback when enabled; do not delete a real account for this test.
7. Owner MFA: verify aggregate Customer insights and Billing privacy & retention, with correct Test Mode labels. No disposal or personal-data export action.
8. Record exact failures, viewport, commit and steps without exposing sensitive financial or personal information. Check mobile and desktop.

## Separate mandatory billing activation review
Before activation: approved privacy disclosure, retention schedule and controlled unpaid-record disposal, support and former-customer verification route, exact environment and server/frontend compatibility. Use a separately authorized, bounded Test Mode exercise; do not activate globally merely because synthetic CI passed. Verify both new and saved billing confirmation, failed and replayed reservations, cancellation, recovery, capture receipt and refund evidence. Preserve existing orders and payment gates.

## Owner decisions (no guesses)
- Legal operator name, business address and official monitored support/privacy contact.
- GST registration status and CA-approved treatment, including invoice/credit note and supplier identity requirements. No GSTIN collection or commercial tax invoice generation until confirmed.
- Approved record retention/disposal rules and verified support procedure for retained documents, including former customers.
- Explicit Preview deployment approval, and later separate authorization for mandatory billing and real commercial rollout.

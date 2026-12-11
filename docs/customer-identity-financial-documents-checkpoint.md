# Customer identity and financial documents checkpoint

Testing001 only. No production writes or deployment.
- Customer identity migration 20261211213759; billing snapshot 20261211214636 (required=false); read-only payment evidence 20261211222844; optional feedback 20261211223532; name fallback 20261211223624.
- Database rollback checks: 15 identity, 10 atomic snapshot, 8 payment evidence, 11 feedback, 5 name compatibility, 9 identity retention and account-deletion checks (58 total). No synthetic rows persisted.
- Identity UI consolidated CI 48883042206 green; documents and discovery consolidated CI 48890758107 green at fee4de677463913655cdc379ff8beaf135d1c6bb. Later privacy draft and additional acceptance evidence still require the next batched validation.
- Customer account name: existing platform profile if available; private customer-name override for accounts without one, with auth metadata as a display-only prefill. Never create a role-bearing row.
- Test Mode receipts are printable static HTML, not tax invoices. Gross capture is not current entitlement. Refund acknowledgements reflect verified provider evidence, not bank credit.
- Feedback appears only for a currently published website with a recorded version. A submitted answer or skip is recorded once; owner reports are aggregate and MFA-protected. No cookies, campaign tracking, free text or commission changes. Reports show respondents with a verified capture, not signup conversion or causal attribution.
- Before enabling required billing or issuing commercial documents: validate current database and deployment compatibility, privacy disclosure, document retention and access after account deletion, business legal identity, GST registration/classification, place-of-supply and applicable invoice/credit-note rules. GSTIN collection and tax calculations remain outside this Test Mode release until confirmed.

- Billing release and retention review migration 20261211224706; 11 further rollback checks (69 cumulative). New billing-aware reservations reject calls while the flag is false, exact historical snapshot replay remains available. Retention categories are read-only and conservative. Existing shared account lock was independently confirmed in private.is_active_account_for_write(); no new mutex or payment-path rewrite needed.

- Consolidated CI 48892268417 completed successfully at 4f72ab66c4be83f4e63784aa19b84e28a2d72bb2. Actual SQL role acceptance: 13/13 passed using SET LOCAL ROLE authenticated/anon and transaction-scoped synthetic identities/claims (82 cumulative database checks). Pre-deletion receipt navigation and manual former-customer support procedure were subsequently prepared; source test is pending the next batched CI. No additional CI run triggered for these additions.

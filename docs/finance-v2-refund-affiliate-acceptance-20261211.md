# Testing001 affiliate refund recovery acceptance — 2026-12-11

Source 47fc43802f310a872d16e32cf35d198860592d83. CI [48835824366](https://github.com/black-jee/bringmyweb-backup/actions/runs/48835824366): success.

Identified a missing guard: the historical commission cost revision trigger protected old gross payouts but not consumed net-withdrawal items. The fingerprint-guarded follow-up `supabase/proposals/finance-v2-refund-net-cost-lock-followup.sql` preserves the historical guard and adds the new consumed-item check. Refund reconciliation remains a separate ledger.

## Actual PostgreSQL rollback acceptance
Using the installed Testing001 schema, an existing active test affiliate with approved fictional destination, owner/customer-role claims set only inside the SQL transaction, and synthetic ledger records with fresh random identities (no auth user creation and no provider calls):
- Mature synthetic ₹6,000 purchase at frozen 10% rate: ₹600 test withdrawal requested, approved and simulated recorded.
- Attempted cost revision after recording rejected.
- Synthetic full refund ledger entry and independently invoked commission correction reduced corrected commission to zero; ₹600 recovery due.
- A second mature synthetic ₹13,000 purchase at 10% yielded ₹1,300 eligible commission. A third ₹9,000 purchase only 14 days old was excluded by the 15-day maturity gate.
- Next net withdrawal ₹1,300 − ₹600 = ₹700; requested, approved and simulated recorded; recovery due then zero, gross eligible zero.
- Existing real test records preserved. All fixture rows, simulated claims and temporary release flags rolled back.
- Subsequent independent SQL read: release false, 5 orders, zero refunds, zero net receipts/requests, zero referred acquisitions.

After successful rehearsal, applied only the cost-lock follow-up to Testing001. Migration ledger 20261211172629 / finance_v2_refund_net_cost_lock_testing001. Installed guard fingerprint 12bd8b14c43ded5189d256c3246ac371; net guard present; release still false. No deployment, Production write, real payment, payout or email.

Not proven: actual referred checkout, genuine authenticated browser session/MFA and provider evidence, live payment or bank transfer, pending historical provider orders. All amounts above are synthetic acceptance fixtures, not real customer earnings. Preview and Edge Function deployment approval still required.

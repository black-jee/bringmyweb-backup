# Testing001 owner finance MFA and Edge deployment — 10 December 2026

Target exclusively vctyqqzedytovfsayqae. Production untouched.

## Targeted owner MFA correction
- Proposal: supabase/proposals/commercial-testing001-owner-finance-mfa.sql, commit 9ea9d9b0fe61766a4fe5643a375e1fe38024fe15.
- Migration version 20261210072718, name commercial_test_owner_finance_mfa; installed and independently confirmed in migration history.
- Five legacy owner price/offer RPCs now explicitly require a signed JWT AAL2 claim as well as existing active owner checks. Global owner helper and ordinary customer authentication unchanged.
- Before change, one active owner had one or more verified MFA factors (aggregate only).
- Rollback-only regression using simulated authenticated claims for existing active accounts: five non-owner AAL2 invocations denied, five owner AAL1 invocations denied, two owner AAL2 reads successful. No price or offer was changed. This was database authorization simulation, not a real MFA browser sign-in.
- Independent installed function inspection: five of five explicit MFA checks; zero ACL mismatches.

## Edge package installation
Pinned manifest: supabase/proposals/commercial-testing001-edge-deployment-manifest.json (4afad7b999ecc2340f87ac8b20b2af67b2c42fae). All source files compared to manifest before deployment and downloaded from Testing001 after deployment for exact content equality.

| Function | Installed version | JWT gateway | Exact file matches |
|---|---:|---|---:|
| create-site-test-payment-order | 23 | true | 8/8 |
| reconcile-commercial-test-upgrade-review | 1 | true | 6/6 |
| razorpay-commercial-test-dispute-webhook | 1 | false (raw HMAC inside) | 3/3 |

All three returned ACTIVE. Existing checkout version 22 package captured before replacement in unreferenced Git blob 162814cd51416fb2a8bb3dd90f38abe35066ea0e (source only, not a migration or release). No environment secrets read, created or changed. No provider webhook registered. The closed DB checkout, review and dispute gates were independently verified false after deployment; settlements=0, disputes=0, projects=139 and public access allowed=34.

## Remaining gates
Actual HTTP invocation and signed provider delivery not verified by the deployment metadata/source comparison. Dedicated Test Mode dispute credentials, account identity and webhook configuration require verification before enabling. Owner browser MFA experience requires acceptance. Commercial checkout, refund ingestion, commercial upgrade submission/activation and commission payout still require independent provider and end-to-end validation. Do not enable all gates at once. No Vercel/Production deployment, real capture, refund or payout occurred.

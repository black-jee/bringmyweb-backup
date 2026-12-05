# BringMyWeb launch acceptance matrix

Status is recorded per environment. A source or fixture test never counts as a
customer acceptance result.

| # | Journey | Testing001 Test Mode | Production Live Mode | Evidence required |
| --- | --- | --- | --- | --- |
| 1 | Signup and Google login | Pending QA account | Pending | Browser recording and Auth log |
| 2 | Template selection and website creation | Pending QA account | Pending | Draft and owner isolation check |
| 3 | Website editing and saving | Pending QA account | Pending | Revision save and reload |
| 4 | 24-hour free trial | Pending QA account | Pending | Server entitlement and public URL |
| 5 | ₹300 plan | Pending QA card | Pending Live payment | Verified payment evidence |
| 6 | ₹700 plan | Pending QA card | Pending Live payment | Verified payment evidence |
| 7 | ₹1,200 plan | Pending QA card | Pending Live payment | Verified payment evidence |
| 8 | Active-entitlement republish | Fixture covered | Pending | Expiry unchanged after republish |
| 9 | One-template restriction | Fixture covered | Pending | Rejection for another template/site |
| 10 | Checkout cancellation and recovery | Fixture covered | Pending Live payment | Same-order recovery, no second order |
| 11 | Duplicate-payment prevention | Fixture covered | Pending Live payment | Concurrent order rejection |
| 12 | Upgrade and proration | Fixture covered | Pending Live payment | Server quote and captured upgrade |
| 13 | Webhook failure and recovery | Fixture covered | Pending Live webhook | Evidence replay and fulfillment |
| 14 | Billing history and refund review | Test Mode RPC installed | Pending Live package | Owner-only masked history/review |
| 15 | Subscription expiry and renewal | Fixture covered | Pending | Scheduled expiry and new entitlement |
| 16 | Customer support | Pending QA account | Pending | Customer ticket and owner isolation |
| 17 | Account deletion and privacy | Fixture covered | Pending | Asset cleanup and retained finance history |

## Current gate

Testing001 has the Test Mode payment/history/refund functions. It does not yet
have the Live SQL RPCs or the independently named Live functions. The Live
functions are intentionally locked to the Production project and Razorpay Live
Mode, so Testing001 cannot be used for a positive Live-charge test.

## Read-only Testing001 boundary check

On 5 December 2026, anonymous execution was denied for both Test Mode payment
history and refund-review RPCs; authenticated execution was granted. The
installed `private.site_publishing_orders` constraints contain the fixed plan,
amount, currency, duration, provider-reference and status checks, but no
`payment_mode` constraint. This confirms that the Live package is not
installed in Testing001 and that no Test Mode payment can be mistaken for an
installed Live entitlement lane.

Before the Production Live rows may start, deploy the separately named Live
functions and install the SHA-pinned Live payment package in the approved
Production procedure. Keep all release flags false until the Test Mode rows
are evidenced with a dedicated QA account.

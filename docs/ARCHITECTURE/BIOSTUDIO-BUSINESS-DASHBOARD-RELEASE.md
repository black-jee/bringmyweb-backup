# BioStudio dashboard and template billing isolation — review checkpoint

Product dashboard candidate: 2ebf9c2. Gated enquiry UI: f5ee69a. No hosted release performed.

- Products and WhatsApp settings modify the existing versioned draft through the owner-bound optimistic revision RPC. Publication remains explicit. Removing a photo reference does not delete its storage object.
- BioStudio has its own dashboard CSS and components. The shared workspace dispatches only for the exact package identifier. Browser/device acceptance and full build are still required.
- Enquiries use the existing private inbox. The visible count is a total, not an unread count or real-time notification. Public capture must remain off until approved privacy snapshots, retention, abuse controls and hosted verification exist. A WhatsApp link is not proof of a sent message.
- Pricing is still universal in both SQL and the shared Edge allowlist. A frontend-only change would create mismatched payment amounts. Proposed billing isolation: exact server-resolved package identity, immutable plan revision and integer price/duration/currency snapshots on order and entitlement, independent catalogue/presentation per package, server-side upgrade validation and existing signed verification/refund engine. Current approved prices (300/700/1200 INR) and 24h trial stay unchanged; no new plan amounts are assumed. Test and Live must stay isolated.
- Storage adoption isolated CI run 47939001448 passed, including existing object preservation, quota and concurrent reservation. This is not hosted storage installation.

Before any launch: complete browser save/reopen/republish and project-switch tests, test all four template paths, verify gated public submission, and preserve existing publishing/payment rules. No Production writes or deployment.

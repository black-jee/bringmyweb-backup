# Isolated legal validation checkpoint — 2026-12-09
## Verified release
- Source branch: internal-legal-validation-20261209; automatic Vercel deployment remains disabled for this branch. Only explicitly requested isolated CI and manual Preview deployment were performed.
- Tested and deployed application commit: 9263f04d2d02b895a39e0026e262108ff73c609d.
- CI run https://github.com/black-jee/bringmyweb-backup/actions/runs/48236926191: success. 45/45 focused legal JavaScript/source checks, 3/3 isolated PGlite integration tests, 1662/1662 full frontend tests; release contracts and supplemental bundle compilation passed. The previous four presentation-contract failures were addressed without skipping checks.
- Vercel Preview dpl_8XqusenJZLmhimxUWCeo2yj9hUq5: READY, exact tested SHA, Preview configuration guard and mandatory build succeeded. https://bringmyweb-backup-jghi759tf-black-jee.vercel.app
- HTTP smoke: root, /?legal-preview=1 and /studio/legal-operator return application HTML with status 200. This verifies routing, not browser JavaScript behavior or authenticated acceptance.
- Production deployment previously verified READY at dpl_DYUdGTCrxLUB7tfqZZEZrnhJYHSi. No Production writes, deployment, key changes or promotion performed during legal implementation.
## Hosted Testing001 migration ledger
| Version | Name |
| --- | --- |
| 20261209044349 | site_legal_private_foundation_disabled |
| 20261209044515 | site_legal_visibility_guards_inactive |
| 20261209045102 | site_legal_checkout_guards_inactive |
| 20261209045305 | legacy_site_assets_owner_read_boundary |
| 20261209050932 | site_legal_customer_acceptance_api_inactive |
| 20261209051418 | site_legal_policy_action_guards_inactive |
| 20261209051935 | site_legal_publication_hold_inactive |
| 20261209052740 | site_legal_operator_api_inactive |
Readback confirms all eight versions present. Acceptance and operator release remain disabled; no legal cases or publication holds. Rollback-only hosted fixtures exercised checkout guards, acceptance, synthetic captured-payment fulfillment and no-extra-payment republish, operator MFA/roles, decisions and independent restrictions. Do not treat fixtures as real Razorpay payment or real legal notice processing.
Testing001 site-public-asset v11 deployed using exact compatible source package in supabase/proposals/legal-protection/testing001-public-asset. Final publication/entitlement recheck added; rollback v10 preserved.
## Storage perimeter readback
- Supabase site-studio-assets-private: private, 3 MiB limit. Legacy site-studio-assets: PUBLIC, 5 MiB limit. Legacy owner-select policy and proxy fallback are in place but public bucket URLs still bypass these protections. This is an activation blocker.
- Cloudflare bucket bringmyweb-assets-preview: managed r2.dev public endpoint disabled, no custom domains. Matching Worker bringmyweb-assets-preview has workers.dev and Preview URLs disabled, ASSETS binding to that exact bucket; R2 owner/public reads, upload, cleanup, fence, stored-orphan and active recovery flags all false. Read-only metadata verified; not a proof of all possible custom routes or credentials, and not a functional upload test.
- Do not alter storage metadata via SQL. Owner must turn off Public bucket on legacy site-studio-assets using Testing001 Storage dashboard, retaining objects. Verify direct public object denial, authorized owner access and entitled proxy delivery; allow for cached responses and recheck after cache expiry. Do not claim previous public downloads can be recalled.
## Remaining activation gates (not a feature-expansion backlog)
1. Close legacy direct-public storage exposure, verify actual asset delivery and relevant caches.
2. Authenticated mobile/desktop browser acceptance: normal customer editing, trial, paid checkout/recovery, correct publication labels, direct route authorization and MFA owner console. Test synthetic policies/cases in isolation; do not activate on shared Testing001 without a separately reviewed plan.
3. Approve actual legal operator identity, address and monitored complaint/grievance mailbox; confirm applicable Indian and other jurisdictional obligations with appropriate legal review. Draft policies are NOT effective.
4. Establish restricted evidence archive, tested preservation before destructive cleanup and notice/appeal process. Manifest/hold metadata alone does not preserve evidence bytes. No automatic deletion or blanket retention claim.
5. Review approved policy bundle text/version/hash, public policy pages, activation and rollback procedure, customer communications and policy-change/payment recovery.
6. Separate Production exact schema/asset migration compatibility and release authorization. Do not replay Testing001 fixtures or environment-specific definitions against Production.
Stop feature expansion until these gates are resolved. Documentation-only checkpoint updates do not trigger isolated CI or automatic deploy. This record is not certification of legal compliance or production readiness.

## Evidence archive infrastructure (verified 2026-12-09)
Created separate Standard-class R2 Preview bucket bringmyweb-legal-evidence-preview. Managed public endpoint disabled; zero custom domains; zero bindings to either of the two current Worker scripts. No object expiration configured (default multipart abort rule only); no retention lock. Uploaded only qa/synthetic-20261209.txt (63 bytes, no customer data), downloaded via authenticated API, matched SHA-256 4cd46ce37c7941f4afcc6550654aaae9b87f3e011c9dd8332d5b2413dcb623e5. Synthetic fixture left in place for verification. No production resources, live data, credentials, policies or paid-plan upgrades changed. Account-level API access scope, separate restricted operator credentials, actual preservation before destructive cleanup, case-manifest linkage, retention schedule and appropriate legal authorization remain release gates. APAC/default jurisdiction is not proof of Indian data residency or CERT-In log compliance.

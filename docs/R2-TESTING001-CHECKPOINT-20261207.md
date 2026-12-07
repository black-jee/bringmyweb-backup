## Full application CI green and pinned Testing001 release package — 2026-12-07

- Actual full build run 47750622553 on ef81365ff1e2c111bf27d3a09de38982c71d222d succeeded, including 1455/1455 Site Studio tests, 130/130 R2 Node tests, 39/39 R2 Deno tests, 25/25 account deletion tests, all other prebuild stages and Vite build. Four previously failing frontend assertions passed. Hosted API boundary 6/6 passed. Separate isolated run 47749265204 remains green (218 tests and six PG17 replay stages).
- Read-only Cloudflare settings: ASSETS bound to bringmyweb-assets-preview, R2_UPLOAD_ENABLED=false, zero Worker secrets, public endpoint and preview URLs disabled. No new configuration or activation.
- Reverified exact hashes of both pending Testing001 deletion bundles against CI candidate tree, preserved JWT verification and migration prerequisite; prepared docs/R2-TESTING001-EDGE-RELEASE.md with deployment order, rollback/source verification and safety barriers. No deployment performed; separate deployment authorization required. Real R2 races/retention, credentials, browser acceptance and Preview deployment remain outstanding. Production unchanged.


---

## Verified isolated CI and Testing001 RPC installation — 2026-12-07

- Actual GitHub Actions 47749265204 succeeded on 80842b3138c2ba3ce6b4bc8cf2298e1f52ec67fc. Logs: 11 Worker entrypoint Node tests, 39 Deno Worker/core/adapter tests, 25 Deno account deletion tests, 13 Node adapter/transport tests, 130 Node focused regression tests: **218 total passed, zero failures**, and all six PostgreSQL 17 replay stages succeeded. This is not full application/browser acceptance.
- Testing001 vctyqqzedytovfsayqae PG17.11: checked catalog and entitlement predicate, no R2 reservations, retired keys or deletion jobs before installation. Installed four validated additive proposals (five service-only RPCs) via recorded migration 20261207042854_r2_preview_validated_read_cleanup_session_receipts. Exact source proposal blobs: read c482fad6dcd6eca11a5b9fbffca20a4d434e8744; cleanup be2562503a688b2b1b4e81285c0296f55a6b4b90; session 8174fd6fc58da1a3e5605c32954408e2b1264cbc; receipt d7d8154087fbac14fe27fbd4aed65d51a01f83ed. Applied as a combined migration (outer transaction wrappers removed, ACL assertions appended); ledger confirms version/name. This is Testing001-only, not a Production migration.
- Hosted catalog verified all five RPCs have empty search_path, anon/authenticated execute denied and service_role allowed. Service-role rollback-only negative smoke query confirmed owner authorization false, public document null, missing job null, missing session reservation false, missing receipt null. R2 reservations still zero.
- Deliberately did NOT install permanent-fence proposal or enable any flags: real provider race and permanent retention review remain open. No Worker/Edge/Vercel deployment; no customer data changes, no Production changes, no paid upgrade. Remaining: hosted API boundary, full frontend build/acceptance, real isolated R2 testing, reviewed recovery release, function/Worker integration and Preview release.


---

# R2 Testing001 checkpoint — 2026-12-07

- Installed Testing001 migration: `20261206185204_r2_asset_quota_foundation`.
- R2 RPCs are service-role-only; the reservations table was empty after installation.
- Deployed `bringmyweb-assets-preview` with the private `bringmyweb-assets-preview` R2 binding and `R2_UPLOAD_ENABLED=false`.
- Vercel Preview has `VITE_SITE_R2_UPLOAD_ENABLED=false`; Production was not modified.
- Site Studio regression suite: 1,448 passed, 0 failed.
- No real R2 upload, delivery, cleanup, or credentials have been released.

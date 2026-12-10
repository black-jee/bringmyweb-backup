# Finance V2 — first authenticated Test Mode purchase checkpoint
Date: 10 December 2026. Testing001 only (vctyqqzedytovfsayqae). Production untouched.

## Verified state
- Full build run 48531751490 passed, including provider transport tests and Deno entrypoint check.
- Browser run 48531588091 passed on both viewport sizes; synthetic fixture, not hosted authenticated acceptance.
- Testing001 Edge Function finance-v2-provider version 1 deployed from commit 675719fe95897ff9027c9b4893d658605a1d4d5a; gateway JWT required and endpoint validates user session. No existing function replaced.
- Installed database supports new/trial and Finance V2 renewals. Legacy paid and complimentary conversion remains blocked.
- Both preview-publishing and schema readiness functions return true.
- finance-v2-pilot-price-acceptance.sql passed 18 checks per template (36 total) using simulated provider evidence in BEGIN/ROLLBACK. Owner price change before reservation rejects stale quote; after reservation provider claim retains frozen amount; only designated account can reserve; exact validity and renewal verified.
- Persistent release flags are all closed, no pilot selected. No actual V2 payment has been made. At inspection, catalogue empty, 143 sites and 19 historical test orders. Never infer provider connectivity from fixture results.
- Current hosted Preview: https://bringmyweb-backup-ofsj15jyg-black-jee.vercel.app (commit 3922c18). The newer readiness button and subsequent UI changes are not yet deployed.

## Remaining release sequence
1. Owner creates an enabled test plan in Bhavishya pricing, for the chosen launch template. No default commercial price invented; prefer zero affiliate rate for initial isolated pilot.
2. Identify the owner's explicit test customer email. Use only an active verified non-owner account, a fresh eligible draft, exact project/package identity, accepted policies, no unresolved older order, no prior purchase or complimentary binding. Do not select an arbitrary customer from the database.
3. Verify actual server-side Test Mode credentials, provider GET and the independent edge submission switch (BMW_FINANCE_V2_CHECKOUT_ENABLED). Never request provider key secrets or user auth tokens in chat. The installed authenticated readiness action provides booleans only; the new owner button requires separately authorized Preview deployment. Secret management is not exposed through the current connector.
4. Recheck the current branch CI, database baseline, candidate's eligibility and current release gates. Use the Testing001 connection only. Explicitly approve the limited pilot; hold the selected account advisory lock and the release row lock before updating the singleton. Set enabled/provider_ready/fulfillment_ready/cutover_ready and exact pilot account with a short expiry; keep legacy_new_orders_retired=false. Do not open other accounts. Existing legacy recovery is preserved. No pilot activation until provider readiness is confirmed.
5. Owner signs in as the chosen customer, reviews the latest price, clicks Pay & Publish, uses Razorpay's Test Mode checkout, and confirms the same website has verified publishing and expiry. Test cancelled/uncertain order recovery without creating duplicates.
6. Verify database capture, settlement, publication identity, expiry, receipt history, and zero cross-lane effect. Close new submissions after test; retain authorized recovery for any captured/unsettled order. No real payment or payout. Do not deploy to Production.

## Deliberately deferred
Advanced discounts, personal commission overrides, refunds/disputes and carryover conversions are proposal-stage and need combined installation and independent integration testing. Do not enable those as part of the first-purchase pilot. Global legacy retirement remains a separate decision.

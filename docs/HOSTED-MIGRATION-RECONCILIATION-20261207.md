## Seven remaining historical differences reviewed — 2026-12-07

Read-only follow-up at f3f66f8a8c436791ec0e0f2109418f8de4977418. All seven remaining name/version discrepancies now have a documented provenance disposition; this is not a claim of complete behavioral equivalence or successful customer acceptance.

| Migration | Follow-up evidence |
|---|---|
| 20261124093121_process_razorpay_webhook_events | Ordered non-comment comparison differs only by two btrim additions in identifier length checks. Current Testing001 record RPC retains both trims, validates event ID/payload hash, normalizes stored IDs and rejects conflicting duplicate payloads; processor locks event and billing rows, defers missing subscription and ignores stale/terminal events. Both service-only. Historical subscription path, not the new Live checkout contract. |
| 20261126105145_site_studio_entitlement_expiry_idempotency | Current Testing001 worker is service-only, validates limit 1–2000, locks owner then Test project mutex, rechecks deletion and due conditions under locks and pauses/unpublishes only due sites; paused rows revisited only when inconsistent publication/project state remains. No hosted expiry invocation. |
| 20261128160000_site_test_payment_order_retry_reuse | Ordered bodies equal after removing full-line explanatory comments and blank-line differences. Later atomic Test RPC retains retry identity and reconciliation checks. |
| 20261130050000_preserve_site_payment_history_on_account_deletion | Ordered non-comment bodies equal after removing IF EXISTS from ten constraint drops in the repository. Current Test/Live order owner/project references SET NULL, paid evidence order references RESTRICT, upgrade order attribution SET NULL and upgrade evidence RESTRICT in both environments. Trial claim owner reference CASCADE and project SET NULL. No historical constraint replay or real deletion test. |
| 20261204094238_site_studio_one_time_publishing_orders | Repository body matches exact Production version 20261204094238 by Git blob SHA-1; historical Testing001 body intentionally different. |
| 20261204094255_split_site_publishing_payment_evidence_and_fulfillment | Repository body matches exact Production version 20261204094255 by Git blob SHA-1; historical Testing001 body intentionally different. |
| 20261204103000_test_payment_service_role_first_publication | Current Testing001 trigger function prosrc matches repository function body after removing full-line comments, blank-line differences and one manually checked INSERT column/value layout difference; identical outside that INSERT. Exact owner/project/version checks, immutable identity, trial identity and service-role exact evidence gate present. This compares function body, not all migration side effects. |

Historical reconciliation disposition: 105 exact across the Testing001 ledger, 15 previously explained formatting/comment differences, seven now explained or matched to intended environment/current body, 12 separately classified. All 139 source filenames accounted for. No inference that all 139 should be installed or that all hosted schema objects match. Functional and security regression checks remain distinct release gates.

Production: nine core payment/publication migration bodies (20261204094238 through 20261204094348) match exact stored Git hashes. Scheduler version 20261204094657 differs by transaction wrapper, formatting, leading comments and optional AS in table alias; same job-name/current-database selection, worker marker guard, unschedule and schedule command. Actual cron catalog shows one active site-entitlement-expiry job, every minute. Production expiry worker includes owner/project locking and wall-clock recheck. No job invoked or rescheduled. Catalog audit of 65 Testing001 and 54 Production relevant functions confirms closed Production Live payment RPC permissions remain in effect; public entitlement predicate intentionally callable. Production still has 37 migrations, two active template registrations and zero private R2 tables.

Next launch gate: production-launch-template-parity.sql is already a reviewed proposal; exact missing launch packages are tpl_skillbridge_education_v1 and tpl_biostudio_v1 (version 1.0.0/schema 1). Actual Production read-only checks pass 5/5: both required existing registrations active, no unexpected active registration, no explicitly inactive target, anon write denied, authenticated write denied. Existing DIMW and LeadFlow remain untouched. Proposal must not be executed before explicit Production approval. Prior isolated parity CI 47813839884 recorded green. No data mutations, deployments, migration application, payment, release grants or CI invocation in this follow-up.

---

## Follow-up: all-ledger hash search and targeted historical review — 2026-12-07

Read-only inspection at 12e3e465eec3e477e3587aea13f68bc294f8c010. Live ledger counts reconfirmed: Testing001 148 (latest 20261207121743), Production 37 (latest 20261205190204). Testing001 has 10 active historical catalog registrations and six private R2 tables; Production has two active registrations and zero private R2 tables. These counts are not UI template counts.

Across all 148 hosted single-statement Git blob hashes, 105 of 139 source files match exactly (not necessarily their same-name/version ledger entry). The extra match over the prior selected-record comparison is 20261125130123_harden_site_public_review_rpc_wrappers.sql, whose bytes match the later hosted 20261125130204 record; both repository versions match that later body. This does not prove that the earlier ledger entry has identical bytes.

Of the remaining 22 name/version matches, 15 have differences attributable to outer whitespace, leading SQL comments, or manually reviewed formatting. They are not byte-identical:

- Outer whitespace only (7): 20261119130000_register_imported_website_template_release, 20261124091448_site_studio_billing_trial_foundation, 20261124091631_site_studio_billing_owner_list_rpc, 20261124094756_schedule_site_billing_grace_expiry, 20261124111323_defer_unlinked_razorpay_webhook_events, 20261125192728_restore_password_only_owner_login, 20261126201544_template_on_demand_consultation.
- Identical after removing only leading line comments and outer whitespace (7): 20261119090000_register_bhavishya_residences_template_release, 20261125125535_site_studio_public_customer_reviews, 20261125171000_site_customer_support, 20261126104738_site_studio_entitlement_lifecycle, 20261128201505_site_test_payment_verified_paid_order_repair, 20261130094238_restore_publication_project_lock_protocol, 20261130094824_cover_site_studio_foreign_key_indexes.
- Manually reviewed single INSERT formatting and leading comments (1): 20261120164414_register_vibe_card_template_release; values and conflict update identical.

Remaining seven reviewed for initial differences, not declared equivalent:

| Source migration | Findings / disposition |
|---|---|
| 20261124093121_process_razorpay_webhook_events | Hosted first body trims subscription/payment identifiers during length validation, unlike repository source. Later webhook migration exists; inspect complete current handler before concluding behavioral equivalence. Current process_razorpay_webhook_event(text) is service-only with pinned search_path. |
| 20261126105145_site_studio_entitlement_expiry_idempotency | Repository adds explicit service-only execution ACL and historical warning. Live catalog confirms anon/authenticated cannot execute expire_site_publication_entitlements(timestamptz,integer); service_role can; search_path empty. Current worker logic still requires separate review. |
| 20261128160000_site_test_payment_order_retry_reuse | Line membership comparison shows four extra explanatory repository comment lines and no unique hosted lines. Full ordered executable comparison not yet proven. Current order RPC superseded by atomic package. |
| 20261130050000_preserve_site_payment_history_on_account_deletion | Repository adds IF EXISTS to ten constraint drops plus explanatory comments. Verify current retained evidence FKs and deletion path; do not replay historical constraint drops. |
| 20261204094238_site_studio_one_time_publishing_orders | Production-specific revised module differs from historical Testing001 ledger in constraint names, lifecycle and webhook ledger design. Verify environment-specific current contract; no cross-environment replay. |
| 20261204094255_split_site_publishing_payment_evidence_and_fulfillment | Production-specific revision includes lock-time payment timestamps and evidence locking changes. Compare current functions in both environments; no historical replay. |
| 20261204103000_test_payment_service_role_first_publication | Revised source differs in comments and publication/billing trigger logic; inspect current trigger, paid-source verification and atomic finalizer tests. |

The previously unmatched 20261128201500_site_test_payment_active_account_guard is now verified as superseded: current public.create_site_test_payment_order(uuid,text,uuid) retains the exact active-account-for-write predicate; private helper locks the caller's account and evaluates active status. Current order function also has a fail-closed publication release gate, owner/project/template checks, advisory serialization, checkout state checks and upgrade reconciliation. Anonymous execution denied; authenticated and service_role granted, search_path empty. Historical replacement would remove later safeguards. Do not replay it.

Summary: 105 exact across ledger, 15 explained non-byte-identical, seven further provenance/current-contract checks, 12 separately classified (including the now-confirmed superseded Test guard). Total 139. No migrations installed, no ledger repair, no data mutations, no purge or deployment. Production R2 and template parity still pending. Read-only access to both projects verified using the Testing001 organization connection; the unrelated Primary connection lacks Production permission.

---

## Testing001 migration gaps installed — 2026-12-07

- Isolated PostgreSQL 17 validation CI 47818232473 green. Exact historical SQL for active owner guard and bounded retention cleanup was applied only to Testing001 after validating prerequisites and current schema. New hosted versions 20261207121732 testing001_validated_active_platform_owner_guard and 20261207121743 testing001_validated_form_retention_purge_rpc. Both source bodies match exact Git blob SHA-1 calculated over stored migration SQL. Hosted ledger now 148. No purge invocation, cron setup, customer deletion or data mutation. Form rows and deletion jobs stayed zero. Verified active guard, unchanged owner ACL, service-only purge ACL and pinned empty search_path. R2 preflight still 37/37.
- Read-only SQL-body audit: 40 of 55 exact-version files and 62 of 70 same-name/different-version files are byte-identical to hosted single stored SQL statement. Two additional files exactly match the newly installed versions. Thus 104/139 exact body matches to the selected Testing001 ledger records; 23 version/name matches are not byte-identical and require provenance/supersession review. Remaining 12 filenames classified in docs/HOSTED-MIGRATION-RECONCILIATION-20261207.md. This is a historical ledger comparison, not a current schema equivalence claim.
- Production ledger 37 unchanged. Nine payment/publication migrations exactly match repository blob hashes. 28 other entries do not match a single raw SQL file in migrations/ or production-baseline/ under this comparison (includes rendered baseline and assembled atomic package; not evidence they were unapplied or unsafe). Do not replay them. Production template registrations, R2 package and approved activation still outstanding.

---

# Hosted migration reconciliation — 2026-12-07

Read-only comparison at 445cb2475dc1aaa14a67404fb3780ad333c4affd. Testing001 has 146 recorded migrations, Production 37, repository 139 unique SQL migration filenames. In Testing001, 55 exact version matches, 70 additional name matches at different versions, and 14 unmatched by version or name. Name/version evidence is not proof of identical bodies. 91 hosted versions lack exact repo-version matches (including combined and separately reviewed release packages). Never run blanket migration up or repair the hosted ledger based on filename comparison.

## Disposition of the 14 unmatched repository files

| File | Evidence / disposition |
|---|---|
| 20261127050232_site_publishing_order_history_retention.sql | Source explicitly superseded by the anonymization migration; no historical replay. |
| 20261128201500_site_test_payment_active_account_guard.sql | Current hosted create_site_test_payment_order exists and includes active-account logic. Installed atomic Test package and subsequent repairs take precedence; verify exact current semantics before any replacement. |
| 20261201050000_enforce_active_platform_owner_authorization.sql | Confirmed Testing001 gap: private.is_platform_owner() checks only profiles.platform_role, not private.is_active_account(). The latter helper exists and checks ban, suspension and deletion jobs without recursion. Isolated validation needed before replacement. Production uses separate owner authorization, not this historical helper. |
| 20261201090000_payment_evidence_manual_delete_lifecycle.sql | Legacy eSports screenshot workflow, not Razorpay website payments. Two RPCs absent in Testing001; third exists. Out of customer-only launch scope, no legacy replay. |
| 20261201100000_site_form_submission_retention_purge.sql | Confirmed Testing001 gap: exact purge RPC absent. Production RPC exists, service-only. Validate isolated fixture; never invoke hosted purge or schedule deletion under this approval. |
| 20261203120000_production_owner_bootstrap_aal2.sql | Production logical migration installed as production_owner_bootstrap_aal2; no replay to Testing001. |
| 20261204094303_site_publishing_order_checkout_contract.sql | Exact version installed in Production. |
| 20261204094311_site_publishing_customer_order_recovery.sql | Exact version installed in Production. |
| 20261204094318_block_account_deletion_with_open_site_orders.sql | Exact version installed in Production. |
| 20261204094325_strict_paid_site_publication_gate.sql | Exact version installed in Production. |
| 20261204094333_serialized_public_submission_entitlement.sql | Exact version installed in Production. |
| 20261204094341_serialized_expiry_and_unpublish_writer_protocol.sql | Exact version installed in Production. |
| 20261204094348_anonymize_site_publishing_orders_on_account_deletion.sql | Exact version installed in Production. |
| 20261204094657_schedule_site_publication_expiry.sql | Exact version installed in Production. |

Actual catalog preflight: Testing001 R2 37/37, Production closed payment 60/60, Production deletion 11/11. Testing001 has six R2 private tables and ten historical active catalog registrations (four exposed in current app); Production has zero R2 tables and two launch registrations. Production template parity remains validated proposal, not installed. The 70 name matches still require body provenance reconciliation; no claim that all 139 are applied.

## Current Preview acceptance

CI 47816335967 passed mobile and desktop customer dashboard, billing status/plan details/payment history HTTP reads, trial and frozen price/duration display, profile security controls and closed support release gate. Zero page errors or unauthorized requests. This does not exercise actual checkout, refunds, writing, support submission or publication.

## Next checks

Run the two exact source SQL files in a disposable PG17 fixture with no hosted credentials. Test active, suspended, banned, deletion-pending and ordinary user authorization; retention role boundary, expiry and batch limit. No hosted installation or purge from CI. Production unchanged. Review current dependencies and exact release targets before any hosted migration.

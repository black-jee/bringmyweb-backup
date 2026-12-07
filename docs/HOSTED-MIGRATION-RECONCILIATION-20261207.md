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

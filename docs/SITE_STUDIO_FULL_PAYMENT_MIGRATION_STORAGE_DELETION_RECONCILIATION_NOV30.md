# Full Testing001 payment, migration, Storage/RLS and deletion reconciliation — 30 Nov 2026

## Scope and safety

Target: Supabase Testing001 `vctyqqzedytovfsayqae`; source branch: `fix/launch-critical-safety-20261130`.
This is a source/catalog reconciliation only. No SQL was executed, no migration was applied, no account/data/Storage object was deleted, no Edge Function was deployed, and no CI/build/validation was run. Production was not inspected or changed. PR #2 remains draft/open/unmerged.

## 1. Migration inventory: exact current counts

The earlier request referred to 116 repository migrations. The current working branch now contains **120** SQL migration files because four source-only forward migrations were added during this work after the earlier 116-file snapshot.

- Current repository migration files: **120**
- Testing001 ledger records: **110**
- Exact `(version, name)` pair matches: **48**
- Same logical name but different timestamp: **52**
- Logical names present in both: **98**
- Source-only logical names: **20**
- Testing001-only logical names: **10**
- Duplicate source version prefixes: **0**
- Two logical names each have two source files and two Testing001 ledger records: `process_razorpay_webhook_events` and `harden_site_public_review_rpc_wrappers`. Both source versions are separately represented in the live ledger; do not collapse either pair by name alone.

The reconciliation deliberately distinguishes filename/version identity from schema effects. A same-name timestamp mismatch is not a missing effect and is not permission to replay. The two historical SQL bodies recovered from the ledger and eight former duplicate timestamp bodies remain covered by `SITE_STUDIO_HISTORICAL_MIGRATION_AND_PAYMENT_PARITY_AUDIT_NOV30.md`.

### 1.1 Same logical name, different version prefix

| Logical migration | Repository version | Testing001 applied version |
|---|---:|---:|
| `company001_esports_foundation` | `20261027053304` | `20261104184105` |
| `esports_free_entry_and_fk_indexes` | `20261027053457` | `20261104184108` |
| `registration_endpoint_and_private_evidence` | `20261027054121` | `20261104184111` |
| `deny_client_rate_limit_access` | `20261027054709` | `20261104184115` |
| `owner_application_review_rpc` | `20261027054910` | `20261104184118` |
| `owner_event_publication_review` | `20261027055827` | `20261104184125` |
| `limit_registration_review_updates` | `20261027084200` | `20261104184128` |
| `atomic_registration_payment_review` | `20261027085931` | `20261104184131` |
| `restrict_organizer_application_insert` | `20261027090326` | `20261104184134` |
| `guard_payment_review_transitions` | `20261027091337` | `20261104184137` |
| `consultation_request_inbox` | `20261027093721` | `20261104184143` |
| `restrict_consultation_status_updates` | `20261027093744` | `20261104184146` |
| `tighten_consultation_request_table_grants` | `20261027093958` | `20261104184150` |
| `remove_organizer_application_approval` | `20261027114654` | `20261104184153` |
| `add_registration_custom_fields` | `20261027123127` | `20261104184156` |
| `restore_manual_organizer_approval` | `20261027131918` | `20261104184204` |
| `organizer_access_panel` | `20261027150621` | `20261104184207` |
| `enforce_owner_only_event_publication` | `20261027160251` | `20261104184210` |
| `enforce_owner_only_organizer_status` | `20261027160359` | `20261104184213` |
| `enforce_audited_registration_payment_updates` | `20261027160524` | `20261104184218` |
| `index_organizer_event_access_foreign_keys` | `20261027161230` | `20261104184225` |
| `consolidate_organizer_event_access_policies` | `20261027161935` | `20261104184228` |
| `instant_organizer_workspace` | `20261028045634` | `20261104184231` |
| `organizer_registration_privacy` | `20261030043305` | `20261104184234` |
| `revoke_direct_registration_updates` | `20261030060000` | `20261104184237` |
| `retry_safe_account_deletion` | `20261030090000` | `20261104184244` |
| `revoke_anon_organizer_event_access` | `20261030100000` | `20261104184247` |
| `enforce_suspension_at_rls_boundary` | `20261030110000` | `20261104184251` |
| `company001_pilot_plans_and_quotas` | `20261031085940` | `20261104184254` |
| `company001_finance_ledger` | `20261031090230` | `20261104184257` |
| `company001_storage_quota_controls` | `20261031090452` | `20261104184304` |
| `require_aal2_for_platform_owner` | `20261031100000` | `20261104184307` |
| `owner_password_only_login` | `20261101090000` | `20261104184310` |
| `organizer_owned_draft_deletion` | `20261104120000` | `20261104184313` |
| `secure_self_service_template_draft_provisioning` | `20261104130000` | `20261104184316` |
| `organizer_direct_event_publication` | `20261104140000` | `20261104184319` |
| `harden_private_plan_and_quota_trigger_functions` | `20261104150000` | `20261104184322` |
| `site_studio_active_account_write_guards` | `20261113100000` | `20261113103611` |
| `site_studio_asset_account_deletion_cleanup` | `20261113110000` | `20261113103616` |
| `block_active_account_writes_during_deletion` | `20261113140000` | `20261113103621` |
| `guard_suspended_platform_owner_review_rpcs` | `20261113130000` | `20261114211953` |
| `fix_site_studio_generated_slug_length` | `20261113150000` | `20261114212253` |
| `resume_account_deletion_after_auth_removal` | `20261113160000` | `20261114213023` |
| `register_bhavishya_residences_template_release` | `20261119090000` | `20261119042101` |
| `register_imported_website_template_release` | `20261119130000` | `20261119065451` |
| `preserve_expired_billing_grace_state` | `20261124121500` | `20261124120810` |
| `site_customer_support` | `20261125171000` | `20261125170356` |
| `site_test_payment_lane_multi_owner` | `20261128123000` | `20261128091203` |
| `site_test_payment_order_retry_reuse` | `20261128160000` | `20261128093339` |
| `site_test_payment_verified_publication` | `20261128170000` | `20261128101213` |
| `repair_verified_paid_test_order_publication` | `20261128180000` | `20261128101404` |
| `site_test_payment_paid_order_reconciliation` | `20261128115000` | `20261128120551` |

### 1.2 Source-only logical names

These are not in the Testing001 ledger under the same logical name. Their actual schema effects must be considered separately; do not blindly apply them.

- `add_platform_finance_fk_indexes`
- `site_studio_universal_forms_privacy_acl`
- `site_test_payment_active_account_guard`
- `site_studio_account_deletion_private_assets`
- `site_studio_version_asset_delete_guard`
- `site_test_payment_canonical_finalizer`
- `site_form_submission_account_deletion_write_guard`
- `site_studio_owner_scoped_project_rename`
- `harden_account_deletion_completion_barrier`
- `split_test_payment_webhook_evidence_and_fulfillment`
- `serialize_site_trial_claim_with_account_deletion`
- `preserve_site_payment_history_on_account_deletion`
- `split_site_publishing_payment_evidence_and_fulfillment`
- `site_publication_conflict_constraint`
- `website_problem_reports_backend`
- `restore_publish_active_account_write_guard`
- `restore_publication_project_lock_protocol`
- `payment_evidence_retry_compatibility`
- `account_deletion_operator_recovery`
- `require_storage_cleanup_receipt_for_account_deletion`

### 1.3 Testing001-only logical names

These applied logical names have no current source migration file under the same name. Their effects are live historical state and must not be removed merely to make the ledger look symmetric.

- `isolated_testing_profile_demo`
- `business_starter_enquiries_and_provisioning`
- `harden_business_starter_provisioning_validation`
- `index_business_enquiries_event_owner_fk`
- `correct_business_enquiry_email_validation`
- `isolate_business_enquiry_rate_limits`
- `allow_business_enquiry_email_or_phone`
- `register_dimw_universal_business_template_release`
- `site_studio_unified_forms_privacy_acl`
- `site_public_asset_proxy_budget`

## 2. Actual schema-effect evidence from Testing001

The read-only verbose table inventory confirms the following:

### Confirmed missing source effects

- `private.site_publishing_payment_evidence` is absent.
- The four `private.platform_problem_reports*` tables are absent.
- `private.site_test_payment_orders` does not contain `finalized_version_id` or `finalized_published_at`.
- `private.site_test_payment_webhook_events` does not contain `verification_source`.
- The split evidence/fulfillment RPCs are not present in the live source inventory previously inspected: `record_site_test_payment_webhook_evidence`, `fulfill_site_test_payment_webhook_evidence`, `record_site_publishing_payment_evidence`, and `fulfill_site_publishing_payment_evidence`.
- `public.rename_site_project(uuid,text)` and the problem-report RPC family are absent from the earlier live RPC inventory.

### Confirmed live historical references still present

Testing001 still has foreign keys on:

- `private.site_account_trial_claims.owner_user_id` and `claimed_project_id`;
- `private.site_publishing_orders.owner_user_id` and `project_id`;
- `private.site_test_payment_orders.owner_user_id` and `project_id`;
- `private.site_test_payment_lane_settings.fixture_owner_user_id` and `fixture_project_id`;
- `private.site_billing_agreements.project_id`;
- `public.platform_finance_entries.recorded_by`.

The source-only payment-history migration removes selected owner/project/recorder foreign keys while preserving the webhook-event-to-order RESTRICT reference. This is necessary to retain payment/trial evidence while Auth/project rows cascade away. It is not live yet.

The original `public.site_projects.owner_user_id` FK is `ON DELETE CASCADE`; ordinary project content cascades with the project. The retained order/trial references are the blockers that must be decoupled before this cascade can complete safely.

### Other live security state

- All inspected application tables in exposed `public` and internal `private` schemas returned RLS enabled. The RLS-disabled results were system-managed Auth, Vault, Realtime and migration tables.
- `site_form_submissions` owner-update policy still lacks the active-account write helper (from the prior live policy audit).
- Two authenticated Storage DELETE policies remain on `storage.objects`: legacy `site-studio-assets` and private `site-studio-assets-private`. Source migration `20261129210000_site_studio_version_asset_delete_guard.sql` removes them, but is not in the applied ledger. Keep them until a complete repository/deployed-caller audit proves no supported browser deletion flow depends on them.
- Both Storage upload policies currently check project ownership and `private.is_active_account_for_write()`; no schema-install readiness predicate was found.
- Live `service_role` had direct DML on `public.site_publications`; the source lock-protocol migration revokes direct INSERT/UPDATE/DELETE while retaining SELECT.
- The live Test fixture still has the owner FK; the source payment-history migration adds the project-delete trigger to clear paired fixture pointers.

## 3. Source-only effect disposition

| Source migration | Current live-effect disposition |
|---|---|
| `add_platform_finance_fk_indexes` | Index effects require catalog index parity; not inferred from table columns alone |
| `site_studio_universal_forms_privacy_acl` | Near-name live entry exists as `site_studio_unified_forms_privacy_acl`; resolve body/grant parity, not by replay |
| `site_test_payment_active_account_guard` | Later canonical finalizer replacements supersede this historical body; inspect final function, do not replay blindly |
| `site_studio_account_deletion_private_assets` | Private bucket exists, but live manifest/function version parity is not proven |
| `site_studio_version_asset_delete_guard` | Not effective live: both old browser DELETE policies remain |
| `site_test_payment_canonical_finalizer` | Live finalizer is not proven equivalent to source; source lock/guard contract remains outstanding |
| `site_form_submission_account_deletion_write_guard` | Not effective live: owner UPDATE policy lacks active-account helper |
| `site_studio_owner_scoped_project_rename` | RPC absent live |
| `harden_account_deletion_completion_barrier` | Not effective live: live completion RPC did not independently check Auth absence |
| `split_test_payment_webhook_evidence_and_fulfillment` | Not effective live: evidence column/RPCs absent |
| `serialize_site_trial_claim_with_account_deletion` | Not effective live: live idempotent claim path's lock ordering needs replacement |
| `preserve_site_payment_history_on_account_deletion` | Not effective live: listed RESTRICT FKs remain |
| `split_site_publishing_payment_evidence_and_fulfillment` | Not effective live: evidence table/RPCs absent |
| `site_publication_conflict_constraint` | Conflict target is already observed in the live function; provenance/other function-body parity still needs verification |
| `website_problem_reports_backend` | Not effective live: problem-report tables/RPCs absent |
| `restore_publish_active_account_write_guard` | Active-account guard is present in live publish function; source remains a forward safety replacement |
| `restore_publication_project_lock_protocol` | Not effective live: live publish function lacks project advisory lock protocol |
| `payment_evidence_retry_compatibility` | Not effective live: new evidence RPCs do not exist yet |
| `account_deletion_operator_recovery` | Not effective live: operator discovery RPC absent |
| `require_storage_cleanup_receipt_for_account_deletion` | Not effective live: completion receipt columns/RPC absent |

## 4. Payment RPC contract and caller matrix

The current source branch uses a two-phase model: trusted provider capture evidence is committed independently, then entitlement fulfillment is attempted separately. Intended signatures and callers:

| Purpose | RPC signature | Intended EXECUTE | Caller |
|---|---|---|---|
| Test evidence ingestion | `public.record_site_test_payment_webhook_evidence(text,text,text,integer,text,timestamptz,text,text)` | service_role only | Test webhook, checkout verification, reconciliation |
| Test evidence fulfillment | `public.fulfill_site_test_payment_webhook_evidence(text)` | service_role only | Same three trusted Edge handlers |
| Publishing evidence ingestion | `public.record_site_publishing_payment_evidence(text,text,text,integer,text,timestamptz,text,text)` | service_role only | Publishing webhook, checkout verification, reconciliation |
| Publishing evidence fulfillment | `public.fulfill_site_publishing_payment_evidence(text)` | service_role only | Same three trusted Edge handlers |
| Test entitlement finalizer | `public.complete_site_test_payment_order(text,text,integer,text)` | service_role only | Called inside Test fulfillment RPC |
| Publishing entitlement finalizer | `public.complete_site_publishing_order(text,text,integer,text)` | service_role only | Called inside publishing fulfillment RPC |
| Test order creation | `public.create_site_test_payment_order(uuid,text,uuid)` | authenticated owner | create Test order Edge Function |
| Publishing order creation | `public.create_site_publishing_order(uuid,text,uuid)` | authenticated owner | create publishing order Edge Function |

The source handlers call the split RPCs. Testing001 still runs these deployed versions, which use the legacy combined finalizers:

| Deployed handler | Live version | Required source RPC path |
|---|---:|---|
| `razorpay-test-order-webhook` | 7 | record Test evidence → fulfill Test evidence |
| `verify-site-test-payment` | 12 | record Test evidence → fulfill Test evidence |
| `reconcile-site-test-payment-order` | 10 | record Test evidence → fulfill Test evidence |
| `razorpay-order-webhook` | 10 | record publishing evidence → fulfill publishing evidence |
| `verify-site-publishing-payment` | 14 | record publishing evidence → fulfill publishing evidence |
| `reconcile-site-publishing-order` | 11 | record publishing evidence → fulfill publishing evidence |

The evidence RPCs are SECURITY DEFINER with empty search_path and service_role-only EXECUTE; browser roles are explicitly revoked. The new publishing evidence table now also enables RLS and revokes direct table privileges from PUBLIC/anon/authenticated/service_role. The finalizer checks owner availability/deletion state before entitlement activation. Webhook hash comparison remains strict; API retry hash drift is tolerated only for the same immutable payment/order/amount/currency/time/source identity.

**Deployment order is strict:** validate/reconcile migration history → apply the reviewed SQL bundle to Testing001 with approval → verify function signatures and ACLs → deploy the six matching Edge Functions with approval → verify captured-payment, duplicate, retry and deletion-race behavior. Never deploy the new handlers before their RPCs exist.


### 4.1 Complete order-lifecycle RPC inventory

The source audit of the historical order migrations and current Edge callers also identified the supporting order-state/read RPCs. Their intended ACLs and caller boundaries are:

| RPC signature | Intended EXECUTE | Caller / security boundary |
|---|---|---|
| `public.create_site_test_payment_order(uuid,text,uuid)` | authenticated | Test order Edge Function; owner ID comes from `auth.uid()`, active-account guard and client idempotency key |
| `public.get_site_test_payment_checkout_context(uuid)` | authenticated | Checkout verification; owner-filtered by `auth.uid()` |
| `public.get_my_site_test_payment_reconciliation_context(uuid)` | authenticated | Customer reconciliation; owner-filtered by `auth.uid()` |
| `public.get_site_test_payment_order_reconciliation_context(uuid)` | service_role | Internal Test reconciliation only |
| `public.get_my_site_test_payment_transactions(uuid)` | authenticated | Owner transaction-history read; verifies project ownership |
| `public.claim_site_test_payment_provider_request(uuid)` | service_role | Test order Edge Function; single provider-request claim |
| `public.attach_site_test_payment_provider_order(uuid,text)` | service_role | Test order Edge Function; immutable provider-order attachment/retry |
| `public.mark_site_test_payment_order_provider_unknown(uuid)` | service_role | Test order Edge Function; ambiguous provider response |
| `public.fail_site_test_payment_order(uuid)` | service_role | Test order Edge Function; terminal failure only in allowed states |
| `public.create_site_publishing_order(uuid,text,uuid)` | authenticated | Publishing order Edge Function; owner ID from `auth.uid()`, active-account guard and client idempotency key |
| `public.get_site_publishing_order_checkout_context(uuid)` | authenticated | Checkout verification; owner-filtered by `auth.uid()` |
| `public.get_site_publishing_order_reconciliation_context(uuid)` | service_role | Internal publishing reconciliation only |
| `public.claim_site_publishing_provider_request(uuid)` | service_role | Publishing order Edge Function; single provider-request claim |
| `public.attach_site_publishing_provider_order(uuid,text)` | service_role | Publishing order Edge Function; immutable provider-order attachment/retry |
| `public.mark_site_publishing_order_provider_unknown(uuid)` | service_role | Publishing order Edge Function; ambiguous provider response |
| `public.fail_site_publishing_order(uuid)` | service_role | Publishing order Edge Function; terminal failure only in allowed states |

The old two-argument `public.create_site_publishing_order(uuid,text)` overload is explicitly dropped in the historical migration before the idempotent three-argument function is installed. Do not reintroduce the old overload.

### 4.2 Reconciliation endpoint authorization detail

- Test Mode customer reconciliation supports two distinct paths. A customer bearer is verified with `userClient.auth.getUser(bearer)`, then the owner-scoped `get_my_site_test_payment_reconciliation_context(uuid)` RPC is called under that user JWT. An internal operator path requires both the service-role bearer and a separate constant-time checked `DIMW_TEST_PAYMENT_RECONCILIATION_TOKEN`; only that path calls the service-role-only context RPC.
- Publishing-order reconciliation is intentionally internal-only. It requires the service-role bearer **and** the separate `DIMW_BILLING_RECONCILIATION_TOKEN`, then calls `get_site_publishing_order_reconciliation_context(uuid)`. That RPC is service_role-only and returns minimal provider lookup fields. It is not a customer/browser reconciliation API.
- Provider API calls, provider credentials, provider-order attachment, evidence ingestion and fulfillment stay server-side. Browser roles cannot call provider-state transition RPCs.
- These authorization paths were inspected in source. They are not proof of deployed Edge Function source parity; Testing001 still has older deployed versions.

### 4.3 Legacy combined webhook RPCs

The source still retains the legacy combined wrappers `public.complete_site_test_payment_from_webhook(text,text,text,integer,text,timestamptz,text)` and `public.complete_site_publishing_order_from_webhook(text,text,text,integer,text,timestamptz,text)`, both intended service_role-only. They are not called by the current branch handlers, which now call evidence then fulfillment. The currently deployed Testing001 webhook versions still call the legacy wrappers. Do not drop or revoke these until the six new handlers have been deployed and their live traffic/rollback path is verified; otherwise a SQL-first rollout could break webhook processing.

## 5. Storage and account-deletion call chain

Current source deletion path:

1. Validate a fresh owner/administrator session and explicit confirmation.
2. Prepare the durable deletion job and payment-evidence manifest.
3. Persist Site Studio legacy/public and private bucket object paths.
4. Remove each manifest in batches of 100 through service-role Storage.
5. Delete the Auth identity.
6. Confirm Storage cleanup and then clear the deletion-job barrier.

The source-only recovery path returns only jobs whose Auth identity is already absent; it reuses stored manifests and does not re-delete Auth.

### New source hardening in this branch

- `20261130020000_harden_account_deletion_completion_barrier.sql` requires Auth absence before the deletion job can be removed.
- `20261130130000_account_deletion_operator_recovery.sql` adds service-role-only recovery discovery.
- `20261130140000_require_storage_cleanup_receipt_for_account_deletion.sql` adds a manifest-bound Storage cleanup receipt. Completion now requires (a) Auth identity absent, (b) receipt timestamp present, and (c) receipt digest still matching both persisted manifests.
- `_shared/account-deletion.ts` acknowledges cleanup only after Auth absence, in both normal and operator-recovery flows. If receipt creation or completion fails, the job remains as a retryable barrier.
- The forward receipt migration now also replaces `prepare_site_asset_deletion(uuid)` so it captures both legacy/private bucket objects by `storage.objects.owner_id`/legacy `owner`, in addition to the project-ID path prefix. This closes the orphan-object gap when a project row was deleted before the account-deletion job was prepared; it remains source-only until the migration is reviewed and applied with approval.
- `20261130050000_preserve_site_payment_history_on_account_deletion.sql` is the source decoupling for retained financial/trial rows. It is still unapplied and must be reviewed with real PostgreSQL FK fixtures before any live approval.

The receipt is an auditable assertion from the trusted service-role cleanup caller; it is not an independent cryptographic proof that Supabase Storage removed every object. The trusted caller's sequential remove/error handling remains part of the security boundary.

## 6. Payment/Storage/RLS unresolved validation gates

Not run (by instruction): clean PostgreSQL replay, ACL/RLS tests, Storage API authorization tests, PGlite suite, Deno Edge type checks, multi-session PostgreSQL concurrency tests, build, CI or deployment.

Required before requesting validation approval:
1. Exact function signature/ACL/proconfig inventory for all exposed public RPCs and privileged internal routines.
2. Two-session deadlock tests across checkout retry, webhook, fulfillment, trial claim, publication and account deletion.
3. FK/tombstone retention tests proving paid/pending evidence survives account deletion and trial claims cannot be reclaimed.
4. Storage tests for both buckets, owner prefixes, upload/upsert, public/private read, direct browser delete denial after approved policy retirement, partial batch deletion and retry.
5. RLS negative/positive tests for anon, authenticated owner, different authenticated user, suspended/deletion-pending owner, service_role and postgres.
6. Verify that all six deployed handlers are updated only after the SQL contract is installed.
7. Verify migration replay from an empty PostgreSQL database and actual Testing001 schema effects; no live apply is authorized by this audit.

PR #2 remains open, draft and unmerged. No Testing001/Production schema, Auth, Storage, payment, Edge Function, Vercel or Render state was modified.


## 7. Latest live Edge Function and RLS parity check

A fresh read-only Testing001 inventory on this branch confirms:

- 19 source Edge Function directories and 20 deployed functions.
- Source-only: `submit-website-problem-report`.
- Deployed-only: `submit-business-enquiry` (v15) and `demo-workspace` (v15).
- All 47 inspected application tables in `public` and `private` have RLS enabled. The Storage catalog tables `storage.buckets` and `storage.objects` also have RLS enabled. This is a table-level RLS check, not a substitute for policy-expression/role simulation.

The deployed payment and deletion versions were re-read from Testing001 rather than inferred from earlier notes:

| Edge Function | Testing001 version | Deployed RPC path | Current branch path |
|---|---:|---|---|
| `razorpay-test-order-webhook` | 7 | `complete_site_test_payment_from_webhook` | record Test evidence → fulfill Test evidence |
| `verify-site-test-payment` | 12 | legacy combined finalizer | record Test evidence → fulfill Test evidence |
| `reconcile-site-test-payment-order` | 10 | `complete_site_test_payment_order` | record Test evidence → fulfill Test evidence |
| `razorpay-order-webhook` | 10 | `complete_site_publishing_order_from_webhook` | record publishing evidence → fulfill publishing evidence |
| `verify-site-publishing-payment` | 14 | legacy combined finalizer | record publishing evidence → fulfill publishing evidence |
| `reconcile-site-publishing-order` | 11 | `complete_site_publishing_order` | record publishing evidence → fulfill publishing evidence |
| `delete-account` | 17 | prepare/resume/complete without Storage receipt | prepare/resume → remove manifests → mark receipt → complete |

This is an actual deployed-source mismatch, not merely a version-number difference. In particular, the currently deployed `delete-account` shared helper does not call `mark_account_deletion_storage_cleanup_complete`, so the new manifest-bound receipt contract is not active in Testing001 until a coordinated migration and Edge deployment are explicitly approved.

## 8. Auth deletion and residual access-token lifetime

Supabase documents that deleting an Auth user does not itself immediately invalidate already-issued access-token JWTs; they remain cryptographically valid until their `exp` time. Revoking refresh sessions likewise does not immediately invalidate an already-issued access token. See the current [Supabase user-management guidance](https://supabase.com/docs/guides/auth/managing-user-data), [JavaScript admin sign-out reference](https://supabase.com/docs/reference/javascript/auth-admin-signout), and [session guidance](https://supabase.com/docs/guides/auth/sessions).

The current source deletion path relies on the per-user deletion-job barrier while deletion is pending and on `private.is_active_account()` checking the existence of the Auth row and absence of a deletion job for guarded writes. This prevents guarded writes from continuing, but it is not equivalent to immediate cryptographic revocation of all old access JWTs. Do not claim that a deleted account's already-issued JWT becomes invalid instantly. Sensitive read RPCs and any retained user-addressable data need explicit session-presence/active-account checks if immediate post-deletion access denial is a release requirement. This is a documented residual security gate, not a reason to weaken the deletion barrier or to change Auth configuration without approval.

## 9. Storage policy evidence boundary

The live table inventory proves RLS is enabled on `storage.objects`; it does not enumerate the active policy predicates. The source migration `20261129210000_site_studio_version_asset_delete_guard.sql` drops the two named legacy browser DELETE policies and the local Storage API contract test checks that a browser deletion does not remove a managed object. The earlier read-only Testing001 policy inspection still found those two policies active. Therefore the live DELETE policy gap remains confirmed. A full policy-expression comparison and Storage API role test remain validation gates; no live policy was changed.

## 10. Payment-evidence Storage ownership and orphan boundary

A further source trace followed the public registration upload path through `supabase/functions/register-esports/index.ts` and the cleanup endpoints:

- Registration uploads are performed with the Edge Function's service-role Storage client, under `<organizer_id>/<registration_id>/<uuid>.<ext>`. The Storage object is then linked to `public.payment_evidence.private_object_path` and `organizer_id`.
- The account-deletion preparation RPC correctly snapshots both metadata-linked evidence paths and matching `storage.objects.name` paths for every organizer currently owned by the target user. This catches a failed compensating upload cleanup while the organizer row still exists.
- The current path has no durable owner-to-object ledger independent of the organizer row. If an organizer is deleted by another supported path before its evidence objects are removed, the organizer ID can disappear from the account-deletion lookup while its Storage objects remain. The current service-role upload path does not prove that `storage.objects.owner_id` is the organizer owner, so an owner_id filter must not be added as an assumed fix.
- The registration upload compensation path now inspects the Storage remove result and emits the stable `registration_evidence_orphan_cleanup_pending` operational signal when cleanup fails. This improves detection but does not itself provide durable retry. Account deletion catches that orphan only while its organizer row remains available.

**Disposition: unresolved source-level lifecycle gap.** Do not claim complete payment-evidence orphan recovery. Before launch, introduce a durable private object-ownership manifest keyed to the organizer owner (written atomically with the successful upload/record path and retained until Storage deletion is confirmed), or enforce a deletion lifecycle that cannot remove an organizer while its evidence-object cleanup is pending. Make failed compensating Storage deletion observable and retryable. Then cover the organizer-delete-before-account-delete and evidence-record-insert-failure cases with deterministic tests. No live Storage objects or database rows were changed during this review.

## 11. Trial-claim and payment-history source review

- `private.claim_site_account_trial(uuid)` now calls the owner write/deletion barrier before both its existing-claim fast path and new-claim path. The source no longer returns an old claim before checking whether the account is suspended or deletion-pending.
- The payment-history retention migration removes Auth/project foreign keys only from historical attribution/evidence rows and adds a trigger requiring a real Auth identity for new or changed finance attribution. The Test fixture pair is detached before project deletion while retaining the fixture-enabled flag. This is a deliberate tombstone/history trade-off and remains unvalidated until disposable FK/concurrency tests are approved.
- The Storage receipt remains a service-role assertion, not an independent Storage catalog proof. The receipt and manifest digest prevent accidental completion against a changed manifest, but the trusted cleanup caller remains part of the guarantee.

The race is not limited to organizer deletion that happened earlier: `register-esports` checks the organizer's active-account state, then performs registration insert, Storage upload, and evidence-row insert as separate network/database operations. Account deletion can begin after the active-account check and snapshot its manifests before a late upload occurs. The subsequent evidence-row insert can then fail after the Storage object has already been created; if compensating removal also fails, the deletion manifest may not contain that late object. This makes a durable pending-object ledger (or equivalent serialized upload/deletion protocol) a release blocker, not merely a cleanup-observability improvement.

## 12. Durable payment-evidence upload lifecycle (source implementation)

A forward migration, `20261130150000_durable_payment_evidence_upload_lifecycle.sql`, and the public registration Edge Function now use a private durable upload-intent ledger:

- `private.payment_evidence_upload_jobs` records owner, organizer, registration, exact Storage path, byte count, timestamps, and one of three states: `pending`, `cleanup_pending`, or `recorded`. The table has RLS enabled and all direct role privileges revoked, including service_role; access is only through narrowly scoped service-role-only SECURITY DEFINER RPCs.
- `begin_payment_evidence_upload` runs before Storage I/O. It takes the same per-owner advisory transaction lock used by account deletion, verifies the Auth identity is active/not suspended, rejects an existing deletion job, verifies organizer ownership and registration association, validates the generated path and size, and commits the pending intent.
- `finish_payment_evidence_upload` atomically creates the `payment_evidence` row and marks the intent recorded. A repeated finish after an ambiguous response is idempotent.
- `fail_payment_evidence_upload` transitions a pending intent to `cleanup_pending` only after Storage has reported a successful upload but the evidence-row finalization cannot be confirmed. A Storage upload network error remains `pending` because the remote write outcome may be ambiguous; an operator must first establish that no request remains in flight.
- A BEFORE INSERT trigger on `private.account_deletion_jobs` rejects deletion while any upload remains `pending`. For settled/failed intents, it adds every exact object path to the deletion job's existing `object_paths` manifest. The receipt-gated completion transaction deletes the upload ledger only after the exact Storage manifest receipt and Auth absence have been verified.
- `register-esports` now creates the intent before uploading and finalizes through the RPC instead of inserting `payment_evidence` directly. If Storage returns an ambiguous network error, the intent remains `pending`; if Storage succeeds but evidence-row finalization fails, it moves to `cleanup_pending`. If the failure-state RPC itself fails, the intent remains pending and deliberately blocks account deletion rather than allowing an untracked object race.

**Recovery behavior and limitation:** a process crash can leave an intent in `pending`. The migration exposes a service-role-only resolver that requires explicit `p_confirm_no_request_in_flight = true` and a minimum 30-minute age before moving a stale intent to `cleanup_pending`. The cleanup worker never processes `pending`; age alone never releases the deletion barrier. A token-protected Edge Function, `payment-evidence-cleanup-worker`, now drains only `cleanup_pending` jobs, checks whether the exact private object still exists, removes it when present, and confirms ledger deletion. A concurrent account-deletion cleanup that already removed the object is treated as success after absence is confirmed, making retries idempotent. Failed removals/confirmations update an attempt counter and exponential retry backoff (30 seconds doubling up to one hour). Queue selection excludes owners with an account-deletion job so account deletion retains control of its persisted manifest. A separate service-role-only `list_stale_payment_evidence_upload_intents` RPC exposes pending intents older than 30 minutes for operator investigation; the operator must establish that no request remains in flight before calling `resolve_abandoned_payment_evidence_upload`. The hourly GitHub Actions workflow `.github/workflows/payment-evidence-cleanup.yml` is now included; GitHub scheduled workflows only execute after the workflow is present on the repository's default branch. Before enabling it, configure repository Actions secrets `SUPABASE_URL` (the Testing001 project URL), `SUPABASE_ANON_KEY` (the project's public anon key, used only for the Supabase gateway header), and `PAYMENT_EVIDENCE_CLEANUP_TOKEN` (at least 32 random characters), then deploy the migration and Edge Function in the documented order. The workflow has a two-minute job timeout, a single-flight concurrency group, and no push trigger. Until it reaches the default branch and both secrets are configured, it does not run automatically. Manual dispatch is available for controlled invocation. it requires the `PAYMENT_EVIDENCE_CLEANUP_TOKEN` Edge Function secret (minimum 32 characters) and a trusted scheduler/operator to POST with `x-payment-evidence-cleanup-token`. Do not configure an automatic stale-`pending` resolver: a late Storage write could otherwise complete after cleanup. Account deletion remains the fallback cleanup path for those intents.

**Deployment order:** apply and validate the migration before deploying the updated `register-esports` Edge Function. Until both are deployed, old registration code does not create ledger intents; do not claim live Testing001 coverage from source-only changes.

No migration was applied, no Storage object was modified, and no tests or deployment were run for this change.

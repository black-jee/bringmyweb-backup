# Clean Production database architecture and migration selection

Status: source-analysis proposal; **not executable SQL**. No Production or Testing001 schema changes were made.

Inspected branch: `fix/razorpay-testing001-preview-cors`  
Inspected source commit: `ce6b5b0f0528c94df201a4344960a2aacfd62497`  
Production project: `gttcbcmwibafbvkebhhh` (`bringmyweb-production`, Mumbai, PostgreSQL 17.12)

## 1. Production product boundary

The intended first Production installation is the BringMyWeb Site Studio product surface. It must not inherit every object simply because those objects exist earlier in the historical migration chain.

Production must support, subject to separate release gates:

- account identity and trusted platform-owner authorization;
- Site Studio package releases, projects, drafts, versions and publications;
- public published-site resolution, public enquiries/forms and privacy controls;
- owner-scoped site assets with private Storage delivery;
- subscription/trial/billing state and real Razorpay webhook idempotency;
- one-time publishing orders and durable payment-evidence/fulfillment lifecycle;
- account suspension/deletion safety and auditable recovery;
- customer reviews, support and website problem reports only where the current frontend and deployed functions actually require them.

This list is a target surface, not a declaration that each feature is already ready for Production. Every feature must be mapped to current frontend callers, Edge Functions, SQL objects, grants and policies before inclusion.

## 2. Why the historical chain cannot be replayed as-is

The branch has 125 migration files. The first 35 are an esports/organizer/registration foundation and its incremental hardening. Site Studio's initial schema begins at `20261111014424_site_studio_independent_foundation.sql`.

The Site Studio foundation is not a self-contained clean-install package. Later Site Studio migrations call shared account-state and authorization helpers (including `private.is_active_account()` and `private.is_active_account_for_write()`) that originate outside the Site Studio foundation sequence. The historical foundation also does not, by itself, define a complete trusted Production identity/owner bootstrap contract.

Therefore, simply selecting every filename containing `site_studio` is unsafe. Equally, replaying the entire esports/organizer foundation merely to obtain a small shared helper would install unrelated tables, RPCs, policies, triggers and privilege surfaces.

**Decision:** build a new forward-only Production baseline that explicitly owns the required shared identity/account helpers and Site Studio objects. Reuse reviewed SQL definitions where correct, but normalize dependencies and ACLs in the new baseline. Do not alter or relabel historical migrations as recovered.

## 3. Candidate module map

| Module | Candidate treatment | Conditions |
|---|---|---|
| Identity/profile and account state | Rebuild minimally in baseline | Auth user FK, profile provisioning, trusted owner bootstrap, suspension and deletion barrier; no public owner self-assignment |
| Site Studio core | Include | Packages, projects, drafts, versions, publications, enquiries; replay from clean PostgreSQL 17 |
| Active-account write guards | Include after refactor | Remove dependency on organizer-era schema; ensure consistent advisory-lock order with deletion |
| Public forms/privacy | Include if frontend/Edge Functions require | Public write boundary, abuse controls, privacy snapshots and RLS/ACL tests |
| Private asset delivery | Include | Private bucket, object path ownership, proxy entitlement and signed/private reads; legacy public bucket handled as a separate asset transition |
| Subscription billing | Include behind disabled release gate | Tax treatment must be approved; no automatic live checkout enablement |
| Real Razorpay webhook ledger | Include behind disabled processing/checkout gate | Signature verified at Edge Function boundary, minimal payload storage, idempotency, monotonic event ordering |
| One-time publishing orders | Include after full lifecycle review | Provider request ambiguity, evidence-first webhook, immutable history and recovery must pass replay tests |
| Test payment lane | Exclude from Production baseline | QA-only fixture ledger, fixture owner/project settings, simulated paid entitlement and Test Mode RPCs are not Production payment capability |
| Esports/organizer/registration | Exclude unless a separately approved product requirement exists | Not part of the current Site Studio Production scope; do not install as incidental dependencies |
| Template seed releases | Include only approved production templates | Review license/provenance and remove demo/test-only seeds |
| Reviews/support/problem reports | Conditional | Include only after frontend/API inventory and privacy/retention review |
| Legacy payment-evidence registration upload jobs | Exclude unless organizer product is retained | These are tied to registrations/organizers and their deletion workflow |

## 4. Important shared-helper dependency

The initial Site Studio foundation creates core Site Studio tables but does not independently establish the complete account lifecycle. The later active-account write-guard migration relies on `private.is_active_account()`, and uses an advisory lock that must be coordinated with account deletion.

For a clean baseline, define and test one coherent account lifecycle contract before any Site Studio RPCs:

1. Auth user is the identity source; profile is provisioned transactionally and cannot assign its own privileged role.
2. Active-account predicate fails closed for missing, suspended, banned, or deletion-in-progress accounts.
3. Write predicate acquires the agreed per-user advisory lock before checking active state.
4. Account deletion takes the same lock before recording the deletion job and collecting all owned Storage paths.
5. Every user-facing write RPC and relevant RLS policy applies the same state contract.
6. Trusted owner bootstrap is one-time, auditable, not callable by anon/authenticated self-service, and does not rely on mutable user metadata.

## 5. Billing and payment separation

Do not conflate these distinct mechanisms:

- Real subscription billing: `public.site_billing_accounts` and private `razorpay_webhook_events`.
- Real one-time publishing orders: `private.site_publishing_orders` and the evidence/fulfillment lifecycle.
- QA-only Test Mode: `private.site_test_payment_orders`, its webhook events and fixture settings.

The Test Mode ledger migration explicitly describes itself as QA-only and its order-creation RPC requires a fixture project/owner setting. It must not be allowed to create Production paid entitlements or be presented as a real payment route. Production checkout remains disabled until tax treatment, pricing, provider credentials, webhook verification, refunds/cancellations, reconciliation and support/recovery are approved.

## 6. Known migration hazards to resolve in the candidate package

- Historical migrations redefine the same publication, trial and payment RPCs in stages. The final definitions depend on ordered release-gate migrations; do not copy an intermediate body as canonical.
- The public entitlement and preview publication predicates have changed over time. Consolidate to a single final fail-closed readiness contract and verify every caller.
- Legacy public asset bucket and private preview bucket are distinct. Do not privatize or delete legacy assets until each published site's references are inventoried, copied, checksum-verified and tested through the private delivery path.
- The migration history contains proposal-only reconstructions for two applied Testing001 identities. Those files are not evidence of the exact historical SQL and must never be replayed as if they were recovered originals.
- Testing001 has a different migration history and live catalog drift. It is a source of evidence for review, not a schema template or data source for Production.
- Existing default privileges and explicit grants require a role-by-role catalog audit. RLS alone does not prevent TRUNCATE, trigger creation, unsafe function execution or future-object exposure.
- `private.is_platform_owner_aal2()` is a legacy name; the source explicitly documents that the current owner model is password-only and does not enforce AAL2/MFA. Do not claim otherwise. Either implement real MFA assurance or use accurate function/policy names.
- The active-account owner correction is a forward migration proposal; include its behavior in the clean baseline only after testing it with the new owner/profile model.

## 7. Required clean baseline structure

Proposed sequence (new migration versions; final versions assigned only after dependencies are frozen):

1. `core_identity_and_account_state`
2. `core_private_schema_acl_and_default_privileges`
3. `site_studio_core_tables_and_constraints`
4. `site_studio_owner_and_public_access_policies`
5. `site_studio_write_rpcs_and_triggers`
6. `site_studio_forms_privacy_and_public_submission`
7. `site_studio_private_asset_storage_and_delivery`
8. `site_studio_billing_state_and_read_only_views`
9. `site_studio_real_payment_order_and_webhook_evidence`
10. `site_studio_account_deletion_and_recovery`
11. `site_studio_optional_reviews_support_and_reporting`
12. `production_readiness_contract` (initially pending/false)

Release switches are separate, explicit rollout migrations or controlled configuration, not implicit side effects of schema installation. A fresh Production install must not seed customers, demo payment orders, fixture projects, or test entitlements.

## 8. Test and acceptance contract

Before Production DDL:

- exact ordered migrations replay on disposable PostgreSQL 17 from an empty database;
- replay a second time only if the migration runner's contract supports it; otherwise verify migration-ledger idempotency without rerunning non-idempotent DDL;
- pgTAP/catalog checks assert RLS on every exposed table, least-privilege grants, safe default ACLs, fixed search_path for SECURITY DEFINER functions, and no unintended PUBLIC/anon execution;
- adversarial role tests cover anon, authenticated owner, authenticated non-owner, suspended user, deletion-in-progress user, service_role and trusted owner;
- cross-owner reads/writes and Storage object access are denied;
- public-site reads and public form submissions work only through the intended safe boundary;
- payment webhook duplicates, out-of-order events, mismatched payload hashes, provider timeouts and retry recovery are tested;
- account deletion is serialized against uploads, publication, billing and payment-evidence fulfillment;
- private asset delivery works for Preview and Production without public bucket URLs;
- Edge Function source and database RPC signatures/ACLs match;
- production feature switches remain off until separate smoke-test evidence is recorded.

## 9. Current status and safety

Production is a healthy but empty Supabase project. Its migration ledger, application tables, functions, triggers, policies, Storage buckets and Auth users were independently verified as zero on 2026-12-01. The Supabase system schemas are platform-managed and are not application objects.

No SQL was applied to Production. No Testing001 data was copied. No bucket, Auth provider, secret, webhook, payment, or deployment setting was changed. The Production readiness switch remains false.

## 10. Next implementation step

Turn this architecture into a dependency-checked object inventory. For every included SQL object record: source migration(s), final canonical definition, referenced tables/functions/types, grants, RLS policies, triggers, Edge Function caller, frontend caller, test coverage, and whether the object is Production-enabled or disabled at install.

Only then author the first new baseline migration package and replay it in a disposable PostgreSQL 17 environment. Production remains untouched until that replay and security contract pass.

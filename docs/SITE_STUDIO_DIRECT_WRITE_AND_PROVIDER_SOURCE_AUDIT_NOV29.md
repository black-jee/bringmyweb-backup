# Site Studio direct-write and provider-helper source audit — 29 Nov 2026

## Scope and safety

Read-only source review on branch `fix/razorpay-testing001-preview-cors` at the recorded repository revision. Reviewed the two provider-helper validation proposals, current payment Edge handlers, the Site Studio workspace's direct Supabase operations, and the migrations that define owner RLS and Storage policies.

This is source analysis only. No SQL was applied, no live catalog was queried in this pass, no Storage object/policy was changed, no payment/provider request was made, no Edge Function was deployed, no CI was started, and no Vercel/Render deployment or merge was performed. Testing001 remains the only authorized inspection target; Supabase Primary remains off-limits. Test Mode remains enabled. PR #2 remains draft/open/unmerged.

## Provider helper source provenance

### What the repository contains

The exact helper bodies called by the current Edge code are present in validation artifacts:

- `supabase/validation/site_studio_test_payment_ledger_proposal.sql` defines Test Mode `claim_site_test_payment_provider_request`, `attach_site_test_payment_provider_order`, `mark_site_test_payment_order_provider_unknown`, and `fail_site_test_payment_order`.
- `supabase/validation/site_studio_one_time_orders_proposal.sql` defines legacy publishing `claim_site_publishing_provider_request`, `mark_site_publishing_order_provider_unknown`, `attach_site_publishing_provider_order`, `fail_site_publishing_order`, and `get_site_publishing_order_reconciliation_context`.
- `supabase/tests/site_studio_one_time_orders.test.sql` asserts existence and service-role-only execution for the publishing helpers, but it does not supply their implementation.
- These are validation/proposal files, not tracked migration files. They establish candidate source bodies and intended ACLs, not an applied migration history or proof that Testing001's live body matches either proposal.

The full tracked migration tree contains 106 migration files. The focused recent migration pass did not find the unresolved claim/fail/unknown helper definitions in the 15 most recent Site Studio/payment migrations inspected. This is not a complete body-by-body scan of all 106 migrations, so do not claim global absence from the migration tree yet. Earlier source migrations and any manual/bootstrap history still require exhaustive reconciliation.


### Applied migration-history gap now identified

The Testing001 migration ledger contains these applied migration versions:
- `20261127050231 site_studio_one_time_publishing_orders`
- `20261128064423 site_studio_test_payment_ledger`

The current branch's recursive Git tree contains 106 migration files but no matching source files for either version/name. Fetching those exact expected paths returns 404. The corresponding validation proposal files contain the helper bodies, but they are not substitutes for the missing applied migration bodies. This is the concrete provenance gap: recover the exact original migration bodies (or preserve an explicit reconstructed-source label if recovery is impossible), then reconcile with the live definitions. Do not invent replacement migration SQL or rewrite migration history.

### Provider error semantics at the Edge caller

Both `create-site-test-payment-order` and `create-site-publishing-order` call the fail helper only for provider HTTP 4xx responses, which the handlers classify as definite rejection. HTTP 5xx, thrown network errors, malformed success bodies, invalid provider order metadata, and attach errors are routed to the provider-unknown transition. This reduces the practical risk of the Test Mode fail helper's broad `pending/requesting` predicate, but does not add the missing user/project lock hierarchy to the helper itself. Keep this caller distinction in regression tests.

### Important behavior in the proposal bodies

Test Mode proposal:
- Claim changes only `pending` to `requesting`.
- Attach validates the Razorpay order ID and permits attachment from `requesting` or `provider_unknown` when the provider reference is absent or identical; it treats an already-created matching reference as idempotent.
- Unknown changes only `requesting` to `provider_unknown`.
- Fail changes `pending` or `requesting` to `failed`.
- All four are SECURITY DEFINER with empty search_path and have PUBLIC/anon/authenticated execution revoked, with service_role granted.
- The proposal bodies shown do not contain the canonical user/project advisory-lock and account-deletion serialization protocol. The `fail` helper can mark a `requesting` order failed, which deserves careful comparison with the current Edge catch-path semantics and the live definition; do not treat the proposal as an approved implementation.

Legacy publishing proposal:
- Claim changes `pending` to `requesting` and stamps `provider_request_started_at`.
- Unknown changes `requesting` or `pending` to `provider_unknown`.
- Attach validates provider ID format, sets `created` only from `requesting`/`provider_unknown` when no provider ID exists, and treats a matching `created` or `paid` reference as idempotent.
- Fail changes only a `requesting` row with no provider ID and no paid timestamp to `failed`.
- Internal reconciliation changes stale `requesting` rows (older than two minutes) to `provider_unknown`, then returns only `provider_unknown`/`created` rows and minimal provider metadata.
- These bodies are service-role-only by ACL in the proposal, but the shown bodies do not implement the newer canonical per-user/project lock hierarchy or account-deletion barrier. The reconciliation routine is a write as well as a read; it must be classified as a mutation.
- The proposal contains multiple definitions/variants of the attachment/failure routines at different line positions. Treat the file as a historical proposal artifact, not a single canonical migration. Resolve duplicate bodies and reconcile against Testing001 before relying on a specific version.

### Confirmed current migration source remains distinct

`supabase/migrations/20261128115000_site_test_payment_paid_order_reconciliation.sql` is authoritative tracked migration source for the current Test Mode attachment helper and internal reconciliation context:
- Attachment only changes `requesting`/`provider_unknown` to `created` when provider reference is absent or identical.
- A `paid` row returns true only for an identical existing provider reference; it cannot be downgraded or have its reference replaced.
- Internal reconciliation context is SECURITY DEFINER/STABLE with empty search_path and service_role-only EXECUTE.
- The owner-scoped authenticated read context in `20261129140000_owner_scoped_test_payment_reconciliation.sql` is separate and read-only.

Do not infer that the proposal's other Test Mode helper bodies are the currently installed live versions merely because the attach/context routines have later migration source.

## Frontend and Edge direct-operation inventory

### Browser workspace operations

Inspected `src/site-studio/SiteStudioWorkspace.jsx`, the draft adapter/service, and the form submission module.

Direct browser table operations found:
- Read-only selects on `site_projects`, `site_drafts`, `site_enquiries`, and `site_form_submissions` for owner workspace, draft selection, inbox, and counts.
- Direct `UPDATE site_projects SET name = ...` for owner rename, scoped by project ID and owner ID.
- Direct `UPDATE site_form_submissions SET status = ...` for inbox status, scoped by submission ID and project ID. The authenticated column grant is intentionally status-only; the 23:00 migration adds the account-deletion write barrier to its RLS policy.
- Draft creation and saving use `create_site_draft` / `save_site_draft` RPCs through `supabase-draft-adapter.js`; these are not direct browser DML.
- Publishing/unpublishing use RPCs, not direct table DML.
- The browser uploads images directly to Storage bucket `site-studio-assets` using `storage.from(...).upload(...)`. It then requests a signed URL when private delivery is enabled, otherwise uses the bucket's public URL.
- No direct browser Storage delete call was found in the inspected workspace path.

### Current Edge handlers

The nine payment/asset Edge handlers inspected use RPCs for payment/provider state transitions. No direct `.insert()`, `.update()`, or `.delete()` against Supabase tables was found in those handler sources.

`site-public-asset` uses service-role RPCs for delivery flag, entitlement and request/byte budget reservations; it performs service-role SELECTs on project/publication/version rows and Storage metadata/download reads. It does not directly write database rows or upload/delete Storage objects.

This inventory is limited to the inspected Site Studio workspace and the nine named Edge handlers; it is not a repository-wide search of every component or function.

## Relevant RLS and Storage policy evidence

### Table grants and RPC boundary

`supabase/migrations/20261111015013_site_studio_rpc_write_boundary.sql` revokes direct client DML on the core Site Studio tables and grants SELECT to the authenticated role; owner write workflows are routed through the public RPC wrappers. This migration is the baseline write-boundary contract.

### Owner direct-write policies added later

`supabase/migrations/20261113100000_site_studio_active_account_write_guards.sql` defines `private.is_active_account_for_write()` and owner policies:
- `site_projects`: authenticated owner INSERT and UPDATE with active-account write check.
- `site_drafts`: authenticated owner INSERT and UPDATE with active-account write check.
- `site_versions`: authenticated owner INSERT with active-account write check.
- `site_publications`: authenticated owner INSERT and UPDATE with active-account write check.
- `site_enquiries`: owner SELECT only.
- Storage upload: authenticated owner may INSERT into `site-studio-assets` under their own project folder, with active-account write check.
- The original Storage delete policy was also owner/account-gated, but it is superseded by the later removal described below.

These policies serialize writes against account-deletion preparation, but they are not schema-install readiness checks. Do not treat `is_active_account_for_write()` as a substitute for a separate Site Studio schema readiness predicate.

### Inbox status write

`supabase/migrations/20261129230000_site_form_submission_account_deletion_write_guard.sql` keeps the status-only UPDATE design and requires owner, owning project, and `is_active_account_for_write()` in both USING and WITH CHECK. It does not broaden the column grant.

### Storage delete policy

`supabase/migrations/20261129210000_site_studio_version_asset_delete_guard.sql` is intended to remove the authenticated browser delete policies for both public and private Site Studio assets. However, the read-only Testing001 catalog query on 29 Nov still returned both delete policies. The migration is not reflected in the live catalog and must not be described as already effective there. Account-deletion cleanup uses the privileged persisted cleanup manifest and service role. Do not reintroduce browser delete access as a convenience for editor cleanup.

### Storage upload policy gap to include in readiness design

The owner upload policy is guarded by account-active state and project ownership, but it has no separate schema-install readiness predicate. Because browser uploads are direct Storage API writes, an Edge-only readiness gate cannot close this boundary. The Storage policy (or a carefully designed database-backed policy predicate) must participate in the final readiness invariant while preserving the account-deletion serialization check.


## Read-only Testing001 catalog reconciliation — 29 Nov 2026

Target was re-confirmed as active Testing001 project `vctyqqzedytovfsayqae` through the Testing001 link only. No writes were issued.

### Live provider helper definitions and ACL

The catalog returned all ten inspected functions. Each is owned by `postgres`, SECURITY DEFINER, has `search_path=""`, and its ACL contains only `postgres` and `service_role` EXECUTE:

| Function | Live definition MD5 |
|---|---|
| `claim_site_test_payment_provider_request(uuid)` | `9374665c64adf8a2b1cbbcd9512a61da` |
| `fail_site_test_payment_order(uuid)` | `7521b8be6bcc070dca36772fc67f56c4` |
| `mark_site_test_payment_order_provider_unknown(uuid)` | `af10734ac1690bfc1ec60def29753a58` |
| `attach_site_test_payment_provider_order(uuid,text)` | `25dcdce597c705f85c3fa1cf736d9442` |
| `claim_site_publishing_provider_request(uuid)` | `b332cb3bcfa413b98d51fd9dfc4684e5` |
| `fail_site_publishing_order(uuid)` | `edcc299433245b865477a18c122f1acd` |
| `mark_site_publishing_order_provider_unknown(uuid)` | `ad3c29cfac63b8d6854ac157c1341366` |
| `attach_site_publishing_provider_order(uuid,text)` | `f6417e2869be30f62a41d2f666844e7a` |
| `get_site_publishing_order_reconciliation_context(uuid)` | `229bca017d1bd03a394ed9afb688007a` |
| `get_site_test_payment_order_reconciliation_context(uuid)` | `f0b4480021ebdbeb1cbda8881054ea83` |

The live bodies match the candidate validation-proposal bodies inspected above for the legacy publishing helpers and the Test Mode claim/fail/unknown helpers. The Test Mode attachment and internal reconciliation bodies correspond to the later tracked migration source. This proves the live definitions currently installed, but not their original installation provenance.

The helper routines mutate only their order rows and do not implement the canonical user/project advisory-lock hierarchy visible in the later payment finalizer. The publishing reconciliation-context function is also a mutation: it changes stale `requesting` orders to `provider_unknown` before returning minimal context. Treat it as a service-role write boundary, not a pure read. The Test Mode `fail` helper can transition `requesting` to `failed`; preserve that exact behavior in any future review and test the caller's distinction between definite provider rejection and ambiguous network outcomes.

### Live table/column privileges

The authenticated role's effective privileges returned:

- `site_projects`: SELECT true; INSERT, UPDATE, DELETE false.
- `site_drafts`: INSERT and UPDATE false (draft writes are through RPC).
- `site_form_submissions`: table-level UPDATE false; column UPDATE(status) true; UPDATE(answers_snapshot) false.
- `consultation_requests`: table-level UPDATE false; column UPDATE(status) and UPDATE(confirmed_call_at) true.

**Verified UI defect:** `SiteStudioWorkspace.jsx` implements rename by directly calling `UPDATE public.site_projects SET name=...`. Testing001 grants authenticated no UPDATE privilege on `site_projects`, despite an owner UPDATE RLS policy existing. RLS policy presence cannot replace a missing SQL privilege. The current rename request is therefore blocked by the database privilege boundary. Do not fix by broadly granting table UPDATE; prefer a narrowly scoped owner RPC or reviewed column-level grant plus owner/deletion/readiness checks, with contract tests.

The status-only form inbox update is column-granted as intended. The separate `TemplateRequestsPanel.jsx` admin inbox updates only `consultation_requests.status` or `confirmed_call_at`; its RLS policy is platform-owner-only. Keep that control-plane workflow distinct from customer-owned Site Studio writes.


### Additional live readiness and rename-RPC checks

- A read-only catalog search found no dedicated schema-install readiness function in the public/private schemas. It found only `private.site_preview_publishing_release_ready()` and `private.site_publication_release_ready()`; these are release/entitlement gates, not proof that the full Site Studio schema is installed.
- A read-only search found no existing public/private rename/update-site-project-name RPC. Therefore the current direct rename path has no already-installed safe RPC fallback. Keep the rename feature issue open until a reviewed, owner-scoped and readiness-gated server function is introduced.
- Column-level checks confirm authenticated cannot UPDATE `site_projects.name`, `slug`, `status`, or `updated_at`; the missing privilege is not merely a table-level introspection artifact.

### Live RLS/Storage policy drift

The Testing001 policy query returned:
- `site_form_submissions` UPDATE policy currently checks owner and owning project, but does **not** include `private.is_active_account_for_write()` in USING or WITH CHECK. The source-only `20261129230000_site_form_submission_account_deletion_write_guard.sql` is not reflected in the live policy yet.
- Both authenticated Storage DELETE policies still exist: `site studio owners delete assets for their own sites` on `site-studio-assets`, and `site studio owners delete private assets for their own sites` on `site-studio-assets-private`. The source-only `20261129210000_site_studio_version_asset_delete_guard.sql` has not removed them from Testing001.
- Both public/private Storage INSERT policies exist and require project ownership plus `private.is_active_account_for_write()`. Neither contains a separate schema-install readiness predicate.
- The `site_projects` owner UPDATE policy checks `private.is_active_account_for_write()`, but the authenticated role has no table UPDATE privilege, so the policy alone does not make the UI rename path executable.


A follow-up privilege check confirmed authenticated has SELECT, INSERT, UPDATE, and DELETE privileges on `storage.objects`; both Site Studio DELETE policies and both upload policies are present. Thus the two remaining owner-scoped delete policies are effective policy paths, not inert names. The owner/project predicate and active-account check still apply, but the pending delete-guard migration is needed to stop an authenticated owner from deleting a version-referenced object directly.

The Testing001 migration ledger's latest entry remains `20261128205310 enable_site_public_entitlement_enforcement`. The 29 Nov source-only migrations `20261129210000` and `20261129230000` are not recorded as applied. Do not infer their policy effects from the presence of files in GitHub.





## Complete Site Studio source-tree and Edge-origin pass — 29 Nov 2026

### Full UI source scan

Scanned all 135 tracked JavaScript/TypeScript source files under `src/site-studio/` at the current branch revision for Supabase client use, `.from()`, `.rpc()`, Storage methods, direct DML methods, and Auth operations. No additional direct database DML or browser Storage upload/delete path was found beyond the already documented main workspace, privacy settings, admin consultation inbox, and public RPC call sites.

Additional non-table operations:
- `SiteStudioApp` and `BhavishyaDashboardApp` read the caller's `profiles.platform_role`; no direct profile update was found.
- `BhavishyaDashboardApp` supports Supabase Auth sign-in, local sign-out, Google identity unlink after password login, and invokes the one-time owner initial-setup Edge Function.
- The one-time `bhavishya-owner-initial-setup` Edge function changes the single eligible legacy owner Auth user's email/password only after validating the bearer token, exact legacy email, linked Google identity, and trusted `platform_role='owner'`. It uses service_role and is an Auth mutation, not a Site Studio table mutation. Its deployed allowlist remains only `https://bringmyweb-unified-platform-preview.onrender.com`; the currently verified Vercel/Render domains are different. I did not broaden this sensitive one-time Auth endpoint without a separate decision.
- `TemplateOnDemandRequest.jsx` invokes public Edge function `request-consultation`; this is the public consultation form path, separate from owner workspace DML.

### Verified production-origin mismatch and source-only fix

Read-only deployment metadata confirmed:
- Vercel project `bringmyweb-backup` has verified production domain `https://bringmyweb-backup.vercel.app`.
- Render static service `bringmyweb-backup` is active at `https://bringmyweb-backup.onrender.com`; auto-deploy is disabled and PR previews are off.

The deployed Testing001 `request-consultation` function was version 23 with `verify_jwt=false`. Its public request handler correctly validates origin, bounded body, honeypot, contact data, and keyed IP rate limit (3 per 10-minute window), but its allowlist did not include either currently verified production domain. The Site Studio UI calls this function from `TemplateOnDemandRequest.jsx`, so browser submissions from the actual Vercel/Render domains would fail the origin check.

Source-only correction committed:
- Added both verified production domains to `supabase/functions/request-consultation/index.ts`.
- Added exact-domain assertions to `scripts/check-supabase-edge-contract.mjs`.
- Re-fetched both changed files and verified the two origin strings and assertions are present.
- This is not deployed. Testing001 still serves deployed function version 23 until a separately approved Edge Function deployment. No deployment was attempted.

The CORS allowlist is not authentication; the endpoint remains a public form with the existing server-side validation and rate limiting. The new entries are exact verified origins, not a wildcard.

## Supabase advisor triage — Testing001, 29 Nov 2026

Read-only Supabase security and performance advisors were run on Testing001.

### Security findings

- **17 RLS-enabled/no-policy INFO findings:** 14 private-schema tables (deletion jobs, webhook ledgers, rate-limit/budget tables, billing/order/notification state) and three public demo tables. A follow-up effective-privilege check found anon/authenticated have no SELECT/INSERT/UPDATE/DELETE on any of these tables. The private schema has USAGE for those roles, but the tables themselves are not directly granted. These are not direct-table exposure findings on the evidence checked; keep the private tables behind their intended privileged RPCs.
- **3 anon-executable SECURITY DEFINER warnings:** `get_preview_published_site(text)`, `get_public_site_availability(text)`, and `site_project_has_public_entitlement(uuid)`. The reviewed bodies are read-only: preview returns only a published project/version whose project has preview entitlement; availability returns a small state string after the public-enforcement switch; entitlement returns a boolean after published-project and owner-binding checks. Their public EXECUTE appears intentional for public site rendering/availability. Retain empty search_path and keep their output minimal; do not broadly revoke public access without reviewing frontend behavior.
- **19 authenticated-executable SECURITY DEFINER warnings:** these include owner-scoped `get_my_*` and checkout RPCs, owner/admin RPCs, and legacy organizer/platform review workflows. All 19 names were inventoried against live ACLs and function-body authorization markers. Full bodies were inspected for the sensitive Site Studio admin, checkout, owner-context, and provisioning/review entrypoints. The owner endpoints bind to `auth.uid()`/owner IDs or a trusted platform-owner predicate; checkout contexts return only the caller's own order metadata; admin monitor/reminder functions require the active trusted BHAVISHYA owner; organizer payment review requires the owning approved organizer and excludes platform owners. The AAL2-named helper is intentionally role-only under the password-only model described below. No direct table grants were found for the private tables exposed through these functions. SECURITY DEFINER remains a sensitive API boundary and needs regression tests; the advisor category is not by itself proof of a vulnerability.
- **Important clarification on AAL2:** `20261114204651_enforce_aal2_for_platform_owner_reviews` originally made `private.is_platform_owner_aal2()` require JWT `aal='aal2'`. But later applied migration `20261125192728_restore_password_only_owner_login` deliberately replaced it with `private.is_platform_owner()` and explicitly states that AAL2/MFA is not required under the chosen password-only owner model. The live function matches that later migration. This is not unexplained drift; it is an intentional security trade-off. The helper name is misleading and should not be described as AAL2 enforcement. Do not restore MFA silently; raise it as a separate product/security decision.
- **1 Auth warning:** leaked-password protection is disabled. No Auth setting was changed. This should be reviewed as a separate account-security decision.

### Performance findings

- 12 unindexed foreign keys, including Site Studio trial claims, private reviews/support actor references, Test Mode order/webhook references, and finance/storage settings.
- 32 unused indexes. Unused does not mean safe to drop; some are new/low-traffic or support integrity/rare maintenance paths. Do not drop without workload evidence and dependency review.
- 4 multiple-permissive-policy warnings on SELECT for privacy snapshots, projects, publications, and versions. These are intentional owner/public read-policy combinations in the current design; inspect query plans before any consolidation.

Remediation references:
- RLS/no policy: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy
- Public SECURITY DEFINER: https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
- Authenticated SECURITY DEFINER: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
- Leaked password protection: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
- Unindexed foreign keys: https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys
- Unused indexes: https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index
- Multiple permissive policies: https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies

## Exhaustive repository SQL source scan completed — 29 Nov 2026

The recursive Git tree at the recorded branch revision contains 106 migration SQL files and 26 other SQL files (132 SQL files total). All 106 migration blobs and all 26 non-migration SQL files were scanned for the exact provider helper identifiers. The same two historical migration paths were also checked against the repository's `main` and `fix/pglite-test-dollar-quoting` branch trees.

Results:
- None of the tracked 106 migration files defines Test Mode `claim_site_test_payment_provider_request`, `fail_site_test_payment_order`, or `mark_site_test_payment_order_provider_unknown`.
- The tracked Test Mode `attach_site_test_payment_provider_order` and `get_site_test_payment_order_reconciliation_context` definitions are present in `20261128115000_site_test_payment_paid_order_reconciliation.sql`.
- None of the 106 migration files defines the legacy publishing `claim_site_publishing_provider_request`, `attach_site_publishing_provider_order`, `fail_site_publishing_order`, `mark_site_publishing_order_provider_unknown`, or `get_site_publishing_order_reconciliation_context`.
- The exact missing migration filenames `20261127050231_site_studio_one_time_publishing_orders.sql` and `20261128064423_site_studio_test_payment_ledger.sql` are absent from all three branch trees checked (`main`, `fix/pglite-test-dollar-quoting`, and `fix/razorpay-testing001-preview-cors)).
- The only tracked non-migration SQL files containing the missing helper definitions are the two validation proposals: `supabase/validation/site_studio_one_time_orders_proposal.sql` and `supabase/validation/site_studio_test_payment_ledger_proposal.sql`. The corresponding test file only asserts helper existence/ACL; it is not a function implementation.
- The repository tree contains no tracked `.zip`, `.tar`, `.gz`, or database dump archive from which to recover those exact original migration bodies.

This closes the source-scan question: the helper definitions' original migration source is absent from all tracked SQL and the three inspected branch trees. It does **not** establish that the functions are absent from Testing001 (they are live), nor does it prove that no external backup/archive exists. The next recovery path must be an authoritative external backup or database migration artifact supplied/located separately. Until then, retain the exact missing-applied-source blocker and label any reconstruction explicitly; never create fake historical applied migrations.

## Extended UI and live RPC boundary pass — 29 Nov 2026

### Additional Site Studio mutation/read inventory

A wider pass across the principal Site Studio app, public app, workspace, admin dashboard, privacy settings, template-request inbox, and subscription panel found:

- Public visitor writes use RPCs: `submit_site_enquiry`, `submit_site_review`, and `submit_site_form`. Public published-site reads use `get_published_site` / preview read RPC and public review listing. The write RPCs are granted to anon/authenticated; keep public submission rate/abuse controls and add an explicit readiness decision inside their mutation internals.
- Owner workspace writes use RPCs: `create_site_draft`, `save_site_draft`, `save_site_privacy_config`, `publish_site_version`, `unpublish_site`, and support-ticket RPCs. The privacy-config browser path directly reads `site_privacy_draft_configs` but saves through the RPC.
- Owner direct DML remains: `site_projects.name` rename (currently blocked by missing authenticated UPDATE privilege) and `site_form_submissions.status` update (status-only column grant exists).
- Owner direct Storage write remains upload to the selected public/private asset bucket with `upsert:false`; signed/public URL retrieval is read-only. No browser asset delete operation was found in the inspected main workspace.
- Platform-owner admin panel uses direct SELECT and column-limited UPDATE on `consultation_requests` for status and confirmed call time; its RLS policies require `private.is_platform_owner_aal2()`. It also uses admin RPCs for subscriptions, support, review moderation and internal notes. Treat this as a separate AAL2 control-plane workflow, not customer-owned project DML.
- Site Studio auth/app profile lookups are SELECT-only. The owner dashboard can unlink a Google identity through Supabase Auth when password login is verified; this is an Auth identity action, not a Site Studio table mutation.
- `WebsiteSubscriptionsPanel` and the owner dashboard call admin RPCs for entitlement monitoring/reminders; no direct table DML was found in those panel paths.

### Live owner-write helper behavior

The live definition of `private.is_active_account_for_write()` takes the per-user advisory transaction lock (`hashtextextended(auth.uid()::text,0)`) before calling `private.is_active_account()`. The latter rejects banned/suspended accounts and users with a durable account-deletion job. Draft creation/save, privacy-config save, publish, and unpublish private internals call this helper. This confirms the account-deletion serialization already exists for these owner RPCs; it is not schema readiness.

The public RPC wrappers `create_site_draft`, `save_site_draft`, `save_site_privacy_config`, `publish_site_version`, and `unpublish_site` are SECURITY INVOKER wrappers that delegate to private SECURITY DEFINER internals. Preserve this separation and the strict internal function ACLs; do not convert wrappers into broader public SECURITY DEFINER endpoints.

### Live consultation admin boundary

Testing001 confirms authenticated has SELECT on `consultation_requests`, no table-wide UPDATE, and only column UPDATE on `status` and `confirmed_call_at`. The live UPDATE policy requires `private.is_platform_owner_aal2()` in both USING and WITH CHECK. The UI writes only those two columns. The helper name is historical: applied migration `20261125192728_restore_password_only_owner_login` intentionally removed the JWT AAL2 check, retaining the trusted platform-owner role check. This is a narrow platform-owner-only operation, but it is not MFA/AAL2 protected. It is distinct from the customer-facing account-deletion guard gap on `site_form_submissions`.

### Provider helper lock-order defect, confirmed from live bodies

The live provider helper definitions were retrieved, not merely fingerprinted:
- Test Mode claim/fail/unknown/attach directly update `private.site_test_payment_orders` by order ID.
- Publishing claim/fail/unknown/attach directly update `private.site_publishing_orders` by order ID.
- Publishing reconciliation context also updates stale `requesting` rows to `provider_unknown` before returning the context.
- None first discovers immutable owner/project association, takes the per-user advisory lock, checks the deletion barrier, takes the project lock, and only then locks/revalidates the order. They therefore do not follow the canonical finalizer's user -> project -> order lock order.
- The canonical finalizer migration explicitly documents this order and why order-first locking can deadlock with checkout/finalization. Treat all provider helper mutations (including reconciliation context) as needing a coordinated redesign after exact missing migration source recovery. Do not patch one helper in isolation or replace missing historical migrations with invented SQL.

The exact current live function definitions were inspected read-only in Testing001. The proposal artifacts are still not the missing applied migration source.

## Consolidated mutation boundary matrix

| Path | Operation | Current mechanism | Schema-readiness finding |
|---|---|---|---|
| Create/save draft | Insert/update draft and project timestamps | Authenticated RPCs | RPC-side guard required |
| Publish/unpublish | Version/publication/project state | Authenticated RPC wrappers/private functions | RPC-side guard required |
| Rename project | Direct owner UPDATE | RLS + owner/account-active policy | Policy needs separate readiness guard |
| Inbox status | Direct UPDATE(status) | Column grant + owner/project RLS + deletion barrier | Policy needs separate readiness guard |
| Asset upload | Direct Storage INSERT | Storage RLS + owner/account-active policy | Storage policy needs readiness guard |
| Asset browser delete | Removed | No authenticated delete policy | Keep removed |
| Provider claim/fail/unknown/attach | Service-role RPC state transitions | Service-role-only helper ACLs | DB RPC guard and lock protocol required |
| Payment finalization/webhook | Service-role RPC | Canonical finalizer/webhook ledger | Existing Test Mode/legacy gates are not schema readiness |
| Public asset request/byte budgets | Service-role RPC reservation | Global/project budget locks | DB-side readiness/maintenance classification required |
| Public asset delivery | Edge service-role SELECT + Storage reads | Edge gates and entitlement checks | Read-only path; don't misclassify as direct write |
| Account deletion cleanup | Service-role Storage/object deletion + job lifecycle | Durable deletion manifest and deletion state machine | Must remain available during schema-not-ready recovery |
| Expiry/prune jobs | Bounded system cleanup | Service-role/system RPC | Classify narrowly; do not block safety cleanup indiscriminately |

## Next safe work

1. Complete an exhaustive migration-source scan (all 106 files, not just the recent 15) and search bootstrap/validation artifacts for every provider helper. Identify duplicate/obsolete proposal variants and the actual applied migration or manual-install source.
2. Reconcile each exact provider helper body and ACL with the previously inspected Testing001 catalog. Compare function definition hashes/text, owner, SECURITY DEFINER/search_path, EXECUTE ACL, and table DML grants. Do not query Primary.
3. Trace every browser direct write and every Storage policy in the complete Site Studio UI tree, not just the main workspace file; classify upload, rename, status update, and any hidden mutation path.
4. Design a separate schema-readiness predicate and exact placement in RPCs, direct-write RLS, Storage INSERT policy, and Edge entrypoints. Preserve account-deletion cleanup, webhook safety, and bounded expiry/maintenance exceptions.
5. Add branch-only SQL contract tests for all direct-write and privileged RPC boundaries; then run disposable ordered PostgreSQL replay and two-session concurrency tests before requesting any Testing001 migration approval.
6. No SQL/migration application, Auth/Storage/payment/provider operation, readiness-flag change, deployment, CI run, or merge without the separate explicit approvals already required.


## Exhaustive provider-helper source scan — 29 Nov 2026

The repository tree at branch commit `75782272b92cf3eef7f1bc491090d9081eb57857` contained exactly 106 files under `supabase/migrations/*.sql`. All 106 were fetched and searched by their actual file contents for these exact identifiers:

- `claim_site_test_payment_provider_request(uuid)`
- `fail_site_test_payment_order(uuid)`
- `mark_site_test_payment_order_provider_unknown(uuid)`
- `claim_site_publishing_provider_request(uuid)`
- `attach_site_publishing_provider_order(uuid,text)`
- `fail_site_publishing_order(uuid)`
- `mark_site_publishing_order_provider_unknown(uuid)`
- `get_site_publishing_order_reconciliation_context(uuid)`

**Result: none of these eight definitions appears in any of the 106 tracked migration files.** This is now a complete result for the current branch's migration directory, not merely the earlier focused six-file check. The tracked migrations do contain `attach_site_test_payment_provider_order(uuid,text)` and `get_site_test_payment_order_reconciliation_context(uuid)` in `20261128115000_site_test_payment_paid_order_reconciliation.sql`; these two are not part of the missing-source set.

The repository's validation proposals contain the missing helper bodies:
- Test Mode claim/fail/unknown: `supabase/validation/site_studio_test_payment_ledger_proposal.sql`
- Publishing claim/attach/fail/unknown/reconciliation-context: `supabase/validation/site_studio_one_time_orders_proposal.sql`

The proposals are validation artifacts, not tracked migration history. Live Testing001 definitions were separately retrieved and fingerprinted; they match the proposal bodies inspected. That establishes a useful current body reference, but it does not prove the original applied migration bytes or provenance. The exact applied migration versions are recorded in the previous section. Do not copy the proposal files into `supabase/migrations` under a fabricated historical timestamp or pretend they are recovered original source.

The only current pgTAP test references for the legacy publishing helper set are in `supabase/tests/site_studio_one_time_orders.test.sql`. For those helper names, the test currently asserts function presence and service-role-vs-authenticated EXECUTE ACL; it does not execute the helper transitions, verify their row-state predicates, or exercise lock ordering/concurrent deletion. Add behavioral and two-session concurrency tests after exact source recovery and a reviewed coordinated replacement design.

### Search scope limitation

This scan covers all 106 tracked migration SQL files and the relevant tracked validation proposals and pgTAP tests. It does not prove that no external archive, prior repository commit, developer machine, or backup contains the original applied migration bodies. Search those authoritative sources next. Until recovered, classify the applied migration source as missing/reconstructed, never as exact source.


## Public asset proxy budget contract — live reconciliation, 29 Nov 2026

A source review of `supabase/functions/site-public-asset/index.ts` confirms that the handler **does** call both reservation RPCs. The actual order is:

1. Call `site_public_asset_delivery_is_enabled()`; fail closed unless true.
2. Call `site_project_has_preview_entitlement(projectId)`; return unavailable before consuming shared counters when not entitled.
3. Reserve request budget with `reserve_site_public_asset_request_budget`; map false to 429 and errors/unknown results to 503.
4. Read project/publication/version and verify the requested asset ID is referenced by the published document.
5. Read Storage metadata from the private bucket first, then legacy public bucket fallback. Reject objects over `MAX_ASSET_BYTES` (3 MiB).
6. Reserve `MAX_ASSET_RESERVATION_BYTES` (5 MiB) before download to account conservatively for the legacy bucket's 5 MiB upload ceiling and metadata/download race.
7. Download only after successful reservation; verify byte size has not changed, enforce 3 MiB serving cap and validate content type/signature.

The 3 MiB `site_public_asset_proxy_budget.sql` file's comment that Edge integration is "not implemented" is stale and contradicted by the current handler. Its 3 MiB byte-reservation validation is also incompatible with the current 5 MiB reservation argument. The competing `site_studio_public_asset_abuse_budget.sql` version has the matching 5 MiB reservation cap.

Read-only Testing001 reconciliation confirms the live `reserve_site_public_asset_bytes` body accepts `p_bytes <= 5242880` (5 MiB), with definition MD5 `cd136b5019e15f5dc551f27da5844021`. The live request budget RPC MD5 is `524b230300a11981b5ae8810b320998a`; the live prune RPC MD5 is `824b8b63e8d8300ab1bab5ef312a5165`. All three RPCs are SECURITY DEFINER and effective EXECUTE is true for service_role and false for authenticated. This confirms the live implementation matches the 5 MiB source variant, not the stale 3 MiB variant.

Testing001 bucket state:
- `site-studio-assets`: public=true, 5 MiB upload limit, image MIME allowlist.
- `site-studio-assets-private`: public=false, 3 MiB upload limit, same image MIME allowlist.

The private delivery predicate's live body checks the private bucket is non-public, capped at 3 MiB, and has the expected image MIME allowlist. The legacy public bucket remains public and is a compatibility fallback only. This is an existing live exposure/legacy boundary; do not assume the legacy bucket is private or delete it as a cleanup shortcut.

**Migration-history drift:** these budget functions and counters exist live even though the 29 Nov migration ledger is not recorded as applied. The live body fingerprints are evidence of installed state, not evidence of which exact migration file installed it. Reconcile the migration ledger and source provenance before any new migration application.


### Existing budget test coverage discovered

The repository already contains `tests/site-studio/public-asset-budget-pglite.test.ts`, included by both `test:asset-budget-runtime` and `test:billing-sql-runtime`. It loads the 5 MiB abuse-budget validation proposal and exercises request/project/global ceilings, byte/project/global ceilings, the exact 5 MiB reservation boundary, rejection above 5 MiB, invalid parameters, no partial counter increments, service-role-only EXECUTE, pinned search_path, private table grants/RLS, and bounded 48-hour pruning. `supabase/functions/site-public-asset/index_test.ts` separately tests the handler's budget-result mapping (reserved/limited/unavailable).

This is meaningful existing coverage; no duplicate SQL test was retained. The remaining gap is that the PGlite test loads the validation proposal rather than applying the migration file itself, and it does not exercise the complete Edge -> entitlement -> request reservation -> Storage metadata -> byte reservation -> download sequence or true multi-session concurrency. Add source-parity assertions and separate concurrency tests in the disposable DB workflow. The Deno tests were not executed in this session because the available runtime has Node only and no Deno, PostgreSQL, Supabase CLI, or Docker.


## Vercel build-time gate and asset flag reconciliation — 29 Nov 2026

Read-only Vercel project environment metadata (decrypted values not requested) shows:
- Production `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true`.
- Production `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`.
- Production `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED=true`.
- Preview branch `fix/razorpay-testing001-preview-cors` has `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true` and `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED=true`; no Preview value for the production-schema-ready gate was returned.
- The Production schema-ready variable was created at 2026-11-28 20:12:34 UTC. The latest READY Production deployment was created at 2026-11-28 21:03:26 UTC, commit `7888861539ab884d28a0256d8ffcd1878a4984be`, alias `bringmyweb-backup.vercel.app`. That deployed commit consumes `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY` directly in `SiteStudioApp.jsx` to decide whether to mount the authenticated workspace; when false it renders the explicit "Production Site Studio setup pending" barrier. The same gate code exists in that deployed commit.
- Testing001's migration ledger still ends at `20261128205310`, and the 29 Nov schema/policy migrations remain unapplied in the ledger. Therefore the Production build-time schema-ready value is inconsistent with the verified database installation state. If the active deployment received that Production value at build time, it allows the workspace to mount before the required schema installation is proven. Treat this as a high-priority release-control mismatch; do not claim account data is safely gated based only on the old banner copy.
- The private-asset flag being true means the public asset URL resolver uses the Edge proxy rather than direct `getPublicUrl` URLs in the Production build; this resolves the earlier conditional bypass risk for that build. The Preview branch also has the private-asset flag true. Keep the legacy public bucket fallback explicitly classified as legacy.

No Vercel environment variable was changed, and no deployment was created. Because the current Production deployment is already READY, changing the variable alone would not update the active deployment. Correcting the gate requires setting the Production value to false and then a separately approved new deployment; do not perform either action without the user's explicit approval. Do not set it true again until database readiness is verified.

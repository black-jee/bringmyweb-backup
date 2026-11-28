# Company-001 — Database Security & Integrity Status

**Audit date:** 2026-11-15 (Asia/Kolkata)  
**Environment inspected/changed:** Testing001 only — `vctyqqzedytovfsayqae`  
**Protected environment:** Former Production Supabase `zkzgkovwktljfuuuhivk` was not accessed.  
**Repository:** `bhavishyacodz/Company-001`  
**Working branch:** `work/database-security-integrity-20261115`  
**Branch base:** `main` at `30cab303be04077316e0aec614da2fedab2c1ad3`  
**Implementation checkpoint before documentation:** `60692e6c9ccb80969cbb27fa4f1b7b3f7a49dbe7`  
**Scope:** database/security/readiness only; no UI, deployment, legacy template/editor, or Production changes.

## Executive status

| Area | Status | Evidence / limitation |
|---|---|---|
| Testing001 baseline | Partial complete | PostgreSQL 17.11; 22 public tables; all 22 have RLS enabled; 20 public functions; 50 public policies; 10 public triggers |
| Migration integrity | **Critical drift identified** | 59 remote history entries vs 54 local migration files; 40 same-name migrations have different version prefixes; 42 local versions are absent remotely; 47 remote versions have no exact local file |
| RLS/access audit | Partial complete | All public table RLS flags, policy inventory, key grants and storage policies inspected; application call-path validation remains |
| RPC security | Partial complete | SECURITY DEFINER/search_path/grants inspected; two administrative review RPCs hardened and verified |
| MFA pgTAP | Not executed | pgtap 1.3.3 is available in catalogue but not installed; no extension was enabled |
| Auth configuration | Incomplete | Leaked-password protection remains disabled; available Supabase connector exposes no Auth settings read/write operation |
| Integrity/data quality | Incomplete | Constraints and FK definitions inspected; no broad orphan/duplicate scan completed |
| Storage | Partial complete | Payment evidence bucket is private; Site Studio asset bucket is public; no objects modified |
| Performance | Partial complete | Three FK index findings remain; previously observed target tables are tiny; 21 unused-index notices were not acted on |
| Site Studio database contract | Partial complete | Owner-scoped RPCs, package identity and revision checks inspected; generated-slug defect fixed |
| Automated tests | Partial complete | 21 pgTAP assertions and contract checker are synchronized; full suite and Node test suite not executed in this environment |

## Testing001 baseline

- PostgreSQL version: 17.11.
- Public base tables: 22; all 22 have RLS enabled.
- Public functions: 20 (baseline inventory query).
- Public policies: 50.
- Public non-internal triggers: 10.
- RLS is enabled but not forced on the inspected application tables. This is recorded, not treated as a vulnerability by itself; table owners/service roles can bypass RLS by design.
- Installed extensions confirmed by SQL: `pg_stat_statements` 1.11 and `uuid-ossp` 1.1. The extension catalogue lists pgTAP 1.3.3, but `pg_extension` does not contain `pgtap`.
- No production project was queried.

## Applied Testing001 changes in this phase

### 1. Suspended platform-owner review guard

Source migration: `20261113130000_guard_suspended_platform_owner_review_rpcs.sql`  
Repository branch migration filename aligned to actual Testing001 version:  
`20261114211953_guard_suspended_platform_owner_review_rpcs.sql`

Applied migration history entry: `20261114211953`.

Objects changed:
- `public.review_event_publication(uuid,text,text)`
- `public.review_organizer_application(uuid,text,text,text)`

The two RPCs now require both:
- `private.is_platform_owner_aal2()` (existing AAL2 requirement preserved)
- `private.is_active_account()` (suspended, banned, or pending-deletion accounts denied)

SECURITY DEFINER, empty `search_path`, and existing authenticated/service-role execution grants were preserved. `public.review_registration_payment` was not changed; it remains the separate organizer-owned workflow.

Verification:
- Live function-definition inspection confirms both checks are present in both functions.
- Transaction-scoped test: a suspended platform-owner fixture with an AAL2 JWT calling `review_event_publication` returned SQLSTATE `42501`, message `Owner access required`.
- Transaction-scoped test: the same suspended-owner scenario calling `review_organizer_application` returned SQLSTATE `42501`, message `Owner access required`.
- Follow-up reads confirmed both fixture auth-user/profile rows were absent after rollback.
- This is targeted behavior verification, not a claim that the 21-assertion pgTAP suite passed.

Rollback: restore the prior function definitions captured before this migration. Do not delete the migration-history row. Rollback reopens the suspended-account gap and is not recommended.

### 2. Site Studio generated slug bound

Source migration: `20261113150000_fix_site_studio_generated_slug_length.sql`  
Repository branch migration filename aligned to actual Testing001 version:  
`20261114212253_fix_site_studio_generated_slug_length.sql`

Applied migration history entry: `20261114212253`.

Object changed:
- `private.create_site_draft_internal(text,text,text,integer,jsonb)`

The normalized slug prefix is now capped at 71 characters, reserving one separator plus the eight-character suffix. Active-account checks, owner derivation, package-release validation, document validation and the private SECURITY DEFINER write boundary remain in place. No existing rows were rewritten.

Verification:
- Live function definition confirms the bounded prefix logic.
- SQL calculation using an 80-character input produced an 80-character generated slug.
- No Site Studio UI or legacy template/editor code was changed.
- The repository regression test exists at `tests/site-studio/generated-slug-migration.test.js`, but the Node test was not executed in this session.

Rollback: restore the previous `private.create_site_draft_internal` definition. This reintroduces the long-name slug failure.

## Migration integrity — critical open issue

Current counts after the three applied changes:
- Local migration files on this branch: 54.
- Testing001 migration history entries: 59.
- Same migration names with different local/remote version prefixes: 40.
- Local migration versions absent from remote history: 42.
- Remote migration versions without an exact local filename/version: 47.

The 40 same-name entries are migration-name mappings, not exact version matches. Examples include the local `20261027...` foundation migrations recorded remotely as `202611041841...`, and the three Site Studio active-account/deletion migrations whose local timestamps differ from remote history.

Additional remote history entries without matching local migration files include:
- `isolated_testing_profile_demo`
- `business_starter_enquiries_and_provisioning`
- `harden_business_starter_provisioning_validation`
- `index_business_enquiries_event_owner_fk`
- `correct_business_enquiry_email_validation`
- `isolate_business_enquiry_rate_limits`
- `allow_business_enquiry_email_or_phone`

Local migrations not recorded as applied remotely include:
- `add_platform_finance_fk_indexes` — deliberately deferred; do not apply without new size/query evidence.
- `resume_account_deletion_after_auth_removal` — pending review; not applied.

The two migrations applied in this phase were renamed on this working branch to match their actual Testing001 history versions. No bulk renames, migration repair, history deletion, reset, or schema diff repair was attempted.

**Do not run `supabase db push`, reset, or migration repair blindly.** The exact-version drift means the CLI may report a large number of local pending and remote-only versions. Before any reconciliation, map exact local/remote version IDs and classify every discrepancy against the live schema. Historical migration-source recovery was explicitly closed by the project owner on 13 November; do not resume source recovery or reconstruct missing historical SQL. A same-name match is not proof of identical SQL.

## RLS and table access findings

All 22 public tables inspected have RLS enabled. Key table-level results:

| Table(s) | Observed access boundary | Finding |
|---|---|---|
| `events` | anon reads published rows; authenticated reads published or authorized rows; owner/organizer write policies | **Review required:** anon has column SELECT including internal `review_note`; payment instructions/QR fields are also public. Confirm intended public projection before changing grants |
| `organizers` | anon reads approved rows; authenticated owner/owner-role policies | **Review required:** anon has table-level SELECT, so all columns are exposed for approved rows, including `owner_user_id`, plan and quota metadata |
| `registrations` | authenticated approved organizer/event access only; no anon SELECT | No direct anonymous participant-data access observed |
| `payment_evidence` | authenticated approved organizer owner only; platform owner explicitly excluded by policy | Private read boundary observed; no anon SELECT |
| `organizer_applications` | applicant reads own row; platform-owner AAL2 review/read; authenticated insert policy is applicant-scoped | No anon access; verify application status/auto-activation workflow in later function review |
| `profiles` | self read/update; platform-owner AAL2 read | No anon access observed |
| `audit_logs` | platform-owner AAL2 read/insert | No anon access observed |
| `consultation_requests` | platform-owner AAL2 read/update; no anon table grants | Writes use privileged workflow |
| `business_enquiries` | organizer-owner read/update; no anon table grants | Public submission path is separate |
| `organizer_event_access` | user reads own grant; owner AAL2 controls grants | No anon access |
| `platform_finance_entries` | platform-owner helper for CRUD | **Review required:** policy helper is `private.is_platform_owner()`, not AAL2 |
| `platform_storage_settings` | platform-owner helper for read/update | **Review required:** policy helper is `private.is_platform_owner()`, not AAL2 |
| `registration_rate_limits` | explicit deny policy for anon/authenticated; no client table grants | Intentionally service-only |
| `demo_request_limits`, `demo_sites`, `demo_submissions` | RLS enabled, no policies, no anon/authenticated grants; service_role grants present | Appears intentionally service-only, not an automatic vulnerability |
| `site_package_releases` | anon/authenticated read active packages only | Intended public package catalogue |
| `site_projects` | owner-only authenticated reads/writes; anon published-only policy plus narrow column grants | No anon owner_user_id grant observed |
| `site_drafts` | active owner-only authenticated read/write; no anon grants | Private draft boundary observed |
| `site_versions` | owner reads; anon published-version-only policy and narrow columns | Published snapshot exposure only |
| `site_publications` | owner reads/writes; anon published pointer only and narrow columns | Published pointer exposure only |
| `site_enquiries` | active owner-only authenticated read; public submission via RPC | No anon table SELECT/INSERT grant observed |

Private schema tables:
- `private.account_deletion_jobs`
- `private.business_enquiry_rate_limits`
- `private.site_enquiry_rate_limits`

All three have RLS enabled, no policies and no direct anon/authenticated/service_role table grants. Their access is through tightly scoped SECURITY DEFINER routines owned by postgres. This matches a deny-by-default internal-table design; do not add policies merely to clear the advisor notice.

## Function/RPC security findings

- Security Advisor reports five authenticated-executable SECURITY DEFINER RPCs:
  - `provision_business_starter_draft`
  - `provision_organizer_template_draft`
  - `review_event_publication`
  - `review_organizer_application`
  - `review_registration_payment`
- The two platform-owner review RPCs now check AAL2 and active-account state. Their authenticated execution is intentional and must not be revoked solely to clear the linter.
- `review_registration_payment` remains a separate organizer-owned workflow; its body excludes platform owners and checks approved organizer ownership. It was intentionally not changed.
- Business-starter provisioning functions have account/role/input checks in their live bodies; full call-path review remains open.
- Inspected private SECURITY DEFINER routines use empty `search_path`; selected public service-role functions use explicit trusted schemas. Continue auditing each function body and grant separately.
- Platform finance and storage-settings RLS policies currently use `private.is_platform_owner()` without AAL2. Whether these sensitive actions should require AAL2 is an explicit policy decision and was not changed in this phase.

## Storage findings

Buckets observed:
- `payment-evidence`: private; 3 MiB limit; JPEG/PNG/WebP.
- `site-studio-assets`: public; 5 MiB limit; JPEG/PNG/WebP/AVIF.

Storage object policies:
- Payment evidence SELECT is restricted to authenticated active approved organizer owners and excludes platform owners.
- Site Studio asset upload/delete policies require an active account and a path whose first segment is a site project owned by the caller.
- The Site Studio bucket is public. Public-bucket reads are not equivalent to a private RLS-gated read path; anyone with a public object URL may retrieve an object. Confirm that draft/unpublished assets are intentionally public before storing sensitive content there.
- No storage object, bucket visibility, or policy was changed.

## Security Advisor and performance findings

Security:
- Six RLS-enabled tables without policies: the three private operational tables and three demo/service-only tables described above. Current table grants indicate no anon/authenticated access; review their internal function call paths rather than adding policies.
- Five authenticated-executable SECURITY DEFINER warnings described above. These require body/grant review, not blanket revocation.
- Leaked-password protection is disabled. The Supabase connector exposes no Auth configuration setting read/write operation. No Auth setting was changed; enablement requires a separate supported dashboard action and user approval after impact review.

Performance:
- Three missing FK indexes remain:
  - `platform_finance_entries(organizer_id)`
  - `platform_finance_entries(recorded_by)`
  - `platform_storage_settings(updated_by)`
- Previously observed row/size audit found `platform_finance_entries` empty and approximately 32 KB, and `platform_storage_settings` one row and approximately 24 KB. They remain deferred.
- Performance Advisor also lists 21 unused indexes. Usage statistics are not sufficient evidence to drop them; no index was removed.
- No slow-query plan or broad workload benchmark was available in this pass.

## MFA verification

- Applied migration `20261114204651_enforce_aal2_for_platform_owner_reviews` remains present in Testing001 history.
- Live helper `private.is_platform_owner_aal2()` checks platform-owner role plus JWT `aal='aal2'`.
- `supabase/tests/owner_mfa.test.sql` contains 21 assertions.
- `scripts/check-supabase-edge-contract.mjs` checks for exactly 21 assertions and expected suspended-owner/AAL2 coverage.
- Static count and contract synchronization were inspected.
- pgTAP 1.3.3 is available in the extension catalogue but is not installed. No persistent extension was enabled.
- The complete 21-assertion suite was not executed. A previous notebook run was not completed. Do not claim all 21 passed.
- The two suspended-owner RPC tests described above were independently exercised in rollback-scoped SQL transactions and returned the expected denial.

## Site Studio database compatibility

The live database and current branch source were inspected for the isolated Site Studio system.

Verified from live schema/function definitions:
- Package release identity is represented by package ID, package version and schema version.
- Draft creation checks an active package release.
- Draft owner is derived from `auth.uid()`.
- Save RPC uses owner ID, expected revision and exact package identity in the conditional update; it increments revision atomically and returns SQLSTATE `40001` with `site_draft_revision_conflict` on stale/mismatched owned draft state.
- Save/publish/unpublish internal routines reject inactive accounts.
- Publish locks the owned draft row, checks expected revision, snapshots its document/package identity into `site_versions`, and advances the publication pointer in the same transaction.
- Public Site Studio reads are published-only and use narrow anon column grants; direct anon draft access is not granted.
- Browser adapter `src/site-studio/drafts/supabase-draft-adapter.js` uses the load/save RPCs, checks row identity and revision shape, and does not retry stale writes.
- Legacy template/editor tables are not referenced by the Site Studio foundation migration's foreign keys.

Open:
- The older `docs/ARCHITECTURE/SITE-STUDIO-DRAFT-ADAPTER-CONTRACT.md` contains obsolete pre-implementation statements saying the database RPCs are proposed/unimplemented. Reconcile that document with the actual current independent architecture docs.
- Full live two-account owner-isolation and publish workflow integration tests were not executed in this pass.
- Public Site Studio asset bucket visibility requires product/security confirmation as above.

## Tests and execution status

| Test/check | Status |
|---|---|
| 21-assertion owner MFA pgTAP suite | Authored; not executed |
| MFA contract checker assertion count | Source-inspected; synchronized at 21; Node script not executed |
| Suspended owner → event review RPC | Executed transactionally; expected 42501 denial; rollback verified |
| Suspended owner → organizer application review RPC | Executed transactionally; expected 42501 denial; rollback verified |
| Site Studio generated slug DB logic | Live definition inspected; 80-character maximum calculation verified |
| Site Studio generated-slug Node regression | Authored; not executed |
| Site Studio draft adapter Node tests | Authored; not executed |
| Full `npm run test:release`, `npm run test:site-studio`, `npm run build` | Not executed; no repository checkout/runtime test runner available through connected GitHub/Supabase tools |
| Production database tests | Not run |

## Files and repository state

- Working branch created from `main`: `work/database-security-integrity-20261115`.
- Two migration files on this branch were renamed to match the actual Testing001 migration versions:
  - `20261114211953_guard_suspended_platform_owner_review_rpcs.sql`
  - `20261114212253_fix_site_studio_generated_slug_length.sql`
- No changes to `main`, no PR, no deployment, no GitHub Actions/CircleCI.
- GitHub connector does not expose an actual local working-tree status; do not claim a clean local working tree.
- Mandatory root docs `MANAGER-HANDOVER.md`, `MANAGER-SYSTEM.md`, `PROJECT-RULEBOOK.md`, `DOCUMENTATION-MAP.md`, and `REPOSITORY-MAP.md` were not present at the requested root paths. `DOCUMENTATION.md` and `docs/PROJECT-CONTINUITY/START-HERE.md` exist.

## Next phase — recommended order

1. **Migration history reconciliation (read-only first):** map exact local/remote versions, recover missing applied SQL files where possible, compare each SQL body to live objects, and design a no-reset repair. Do not run `db push`, reset, or repair blindly.
2. **Public data exposure review:** trace legacy public read call paths; decide whether `events.review_note` and broad approved-organizer column grants are required. Do not change grants until compatibility is established.
3. **Sensitive admin MFA policy review:** decide whether finance and storage-settings actions should use AAL2; any MFA behavior change requires explicit approval.
4. **Storage lifecycle review:** determine whether draft/unpublished Site Studio assets may be publicly retrievable from the public bucket.
5. **Auth configuration:** obtain a supported Auth settings path and review impact before enabling leaked-password protection.
6. **Complete test verification:** execute pgTAP in a supported rollback-safe test runner without persistent extension changes; run the existing Node suites/build in a proper branch checkout.
7. Reassess FK indexes only when table size/query evidence justifies them.

**Production protection:** no operation in this phase accessed or modified former Production Supabase `zkzgkovwktljfuuuhivk`.


### Current public Site Studio call-path confirmation

The current `src/site-studio/SiteStudioPublicApp.jsx` uses the anonymous-only `public-client.js` and calls `get_published_site` and `submit_site_enquiry`; it resolves Site Studio asset URLs from the public `site-studio-assets` bucket. It does not directly query legacy `events` or `organizers` tables. This confirms the broad anonymous `events`/`organizers` grants are not needed by the current Site Studio public entrypoint, but it does not prove that no external/legacy consumer depends on them. Keep grant changes deferred until the complete external and Edge Function call-path inventory is reviewed.


## Phase 3 — Retry-safe account-deletion recovery RPC

**Applied to Testing001:** `20261114213023_resume_account_deletion_after_auth_removal`.

Source migration: `supabase/migrations/20261114213023_resume_account_deletion_after_auth_removal.sql` (aligned from the pre-existing pending local migration `20261113160000_resume_account_deletion_after_auth_removal.sql`).

Problem: `supabase/functions/_shared/account-deletion.ts` calls `public.resume_account_deletion_storage(uuid)` when the normal preparation RPC fails after Auth deletion. Before this migration, the RPC was absent from Testing001, so the retry path could not recover the persisted payment-evidence and Site Studio asset manifests.

Implementation: additive SECURITY DEFINER RPC with empty search_path; checks service-role JWT, non-null target, confirms Auth identity is already absent, reads the durable `private.account_deletion_jobs` record, and returns both persisted path arrays. EXECUTE is revoked from PUBLIC, anon and authenticated; only service_role is granted execution. No table, data, Auth identity, Storage object, bucket, or existing function was changed.

Verification:
- Migration history records version `20261114213023`.
- Live function definition confirms SECURITY DEFINER and `search_path=''`.
- Privilege checks: anon=false, authenticated=false, service_role=true.
- Transaction-scoped functional test inserted a temporary deletion-job manifest, set service-role JWT claims, called the RPC and received both exact path arrays; transaction rolled back and a follow-up query confirmed zero fixture jobs remain.
- The Edge Function source calls this exact RPC and validates both arrays before deleting Storage objects.
- Full Deno Edge Function test suite was not run.

Rollback: revoke EXECUTE from service_role to disable the RPC while preserving the function definition and migration history; restore the grant to re-enable. A full drop is intentionally not part of rollback because dropping functions requires separate explicit review.

The only genuinely pending local migration is now `20261113120000_add_platform_finance_fk_indexes.sql`, still deferred based on tiny table sizes and no new query evidence.


## Public data-access path review — 15 November 2026

Current `main` application entrypoint inspection:
- `src/main.jsx` routes public `/site/<slug>` requests to `SiteStudioPublicApp.jsx`; the non-public route loads the Site Studio application. The current root entrypoint does not load the legacy events/organizer public website.
- `SiteStudioPublicApp.jsx` uses the dedicated anonymous-only `public-client.js` (no persisted authenticated session) and calls only `get_published_site` and `submit_site_enquiry` for its database workflow. Published asset URLs are read from the public `site-studio-assets` bucket.
- Live SQL confirms these two public Site Studio RPCs are SECURITY INVOKER functions with anon EXECUTE. Their table access is column-scoped; anon does not have table-level SELECT on Site Studio tables.
- Current Edge Functions that reference `events` or `organizers` use the service-role admin client: `register-esports`, `delete-payment-evidence`, and `manage-user-accounts`. These server-side service-role calls do not require anonymous table SELECT.
- Live privilege query confirms anon table SELECT is true for `public.events` and `public.organizers`, but false for `registrations`, `payment_evidence`, and all inspected Site Studio tables.
- Anon SELECT on `events.review_note` and broad approved-organizer column visibility remain potential unnecessary exposures for the current first-party public client. No grant or RLS change was made: third-party/older clients and externally embedded flows were not fully inventoried, and narrowing grants is a security-sensitive compatibility change requiring separate approval.

Next action: complete a repository-wide and external-consumer inventory, then present a specific proposed column-grant reduction for approval. Do not expose payment evidence or participant records.


## Public Site Studio RPC security review — 15 November 2026

- `public.get_published_site(text)`: SECURITY INVOKER, anonymous/authenticated EXECUTE, fixed search_path `public, pg_temp`; returns only project ID/name, published document and publication timestamp, joins the published pointer/version and filters `project.status='published'`. It does not return draft rows or owner identity.
- `public.submit_site_enquiry(text,text,text,text,text)`: SECURITY INVOKER wrapper, anonymous/authenticated EXECUTE, fixed search_path `public, pg_temp`; delegates to the private SECURITY DEFINER implementation.
- `private.submit_site_enquiry_internal(...)`: SECURITY DEFINER, owner postgres, empty search_path. Validates slug/name/message/contact fields; requires an existing published project; rate limits at 20 submissions per project per minute; inserts only a Site Studio enquiry and returns its UUID. Anonymous EXECUTE is needed by the public wrapper's invoker execution path; do not revoke it without redesigning and testing the wrapper.
- `private.is_active_account()` and `private.is_active_account_for_write()`: SECURITY DEFINER, owner postgres, empty search_path; no anon EXECUTE; authenticated EXECUTE only. The write helper serializes writes against account-deletion preparation using a transaction advisory lock.
- `public.resume_account_deletion_storage(uuid)`: SECURITY DEFINER, owner postgres, empty search_path; service_role EXECUTE only.

No change was made to these RPCs. Their inspected authorization, data projection and validation behavior appears consistent with the current Site Studio public flow. A full behavioral test of the enquiry submission rate-limit and published/draft isolation remains outstanding.


## Database function authorization and relationship integrity review — 15 November 2026

### SECURITY DEFINER RPC review
Inspected live Testing001 definitions, owners, search_path and EXECUTE grants for the five advisor-flagged public RPCs:

- `provision_business_starter_draft(text,text,jsonb)`: authenticated/service_role EXECUTE; anon denied; SECURITY DEFINER owned by postgres; empty search_path. Body requires auth.uid, active account, non-platform-owner, organizer profile, validates display name/request ID/JSON allowlist and size, locks organizer and draft rows, rejects suspended/unapproved workspace, uses deterministic request slug and writes an audit row only for newly created records.
- `provision_organizer_template_draft(text,text,text,jsonb)`: same grants/owner/search_path. Additionally restricts self-service template key to `esports-001`, validates INR, payload shape/size, and applies the same active-account, platform-owner exclusion and organizer workspace checks.
- `review_event_publication(uuid,text,text)`: authenticated/service_role EXECUTE; anon denied; SECURITY DEFINER, postgres owner, empty search_path. Enforces active platform owner with AAL2, valid decision, pending-review state, row lock and audit log.
- `review_organizer_application(uuid,text,text,text)`: same boundary; enforces active platform owner with AAL2, pending state, slug validation and audit log.
- `review_registration_payment(uuid,text,text)`: authenticated/service_role EXECUTE; anon denied; SECURITY DEFINER, postgres owner, empty search_path. Explicitly excludes platform owner, and `private.is_organizer_owner` calls `private.is_active_account` before checking ownership. It also requires approved organizer, prevents downgrade of approved payment, requires evidence before approval, updates evidence and registration atomically, and audits the action.

Assessment: the advisor warnings are expected for these five authenticated-callable SECURITY DEFINER RPCs; their inspected function bodies enforce their distinct authorization boundaries. Do not blanket-revoke authenticated EXECUTE. No grants or function definitions changed. Provisioning app call-site inventory via GitHub code search was inconclusive (no indexed matches); the live functions are reviewed but complete caller inventory remains open.

### Read-only relationship integrity checks
The following live Testing001 anti-join checks returned zero violations:
- registrations without an event: 0
- events without an organizer: 0
- payment evidence without a registration: 0
- Site Studio drafts without a project: 0
- Site Studio publications without a project: 0

These checks are point-in-time counts, not proof of all possible integrity invariants or all historical status transitions. No data was modified.

### Account-deletion test execution status
`supabase/functions/_shared/account-deletion.test.ts` contains 12 Deno unit tests, including the newly added resume-after-Auth-removal path, malformed manifest fail-closed behavior, both bucket failure paths, retry behavior, and 100-object batching. These are mocked Edge Function tests, not live database integration tests. Repository `package.json` has no Deno test script and no `deno.json` test configuration was found in the inspected tree. The tests have not been executed in this environment; do not report them as passing.

The 21-assertion `supabase/tests/owner_mfa.test.sql` remains unexecuted. It begins a transaction and requests `CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions`; pgTAP is not installed in Testing001. Enabling the extension is a persistent database capability change requiring separate review/approval. No extension was enabled and no test fixture was inserted by this audit.

Next: build a non-destructive, approved execution path for Deno unit tests and the pgTAP suite; complete the application call-site inventory; continue RLS/storage authorization review. No Production Supabase access.


## Storage security audit — Testing001, 15 November 2026

### Bucket configuration
Exactly two Storage buckets were returned by the live Testing001 inventory:

- `payment-evidence`: private; 3 MiB maximum; MIME allowlist JPEG, PNG, WEBP.
- `site-studio-assets`: public; 5 MiB maximum; MIME allowlist JPEG, PNG, WEBP, AVIF.

Both `storage.objects` and `storage.buckets` have RLS enabled. RLS is not FORCE-enabled; this is normal for Supabase-managed Storage tables and must not be changed directly. Supabase documentation says the Storage schema is read-only and object operations must use the Storage API, not direct SQL writes.

### Effective object-policy inventory

- `payment-evidence` has one explicit object policy: authenticated SELECT only. It requires an active account, excludes platform-owner accounts, and requires an exact matching `payment_evidence.private_object_path` joined to an approved organizer owned by `auth.uid()`. The bucket itself is private, so downloads still require an authorized JWT or short-lived signed URL.
- `site-studio-assets` has authenticated INSERT and DELETE policies only. Both scope the first path segment to a Site Studio project UUID owned by `auth.uid()`; INSERT additionally requires `private.is_active_account_for_write()`, while DELETE requires `private.is_active_account()`. There is no UPDATE policy.
- Public retrieval from `site-studio-assets` is intentional because the bucket is public; public bucket downloads bypass object SELECT RLS, but writes/deletes remain policy-controlled. Public does not mean public upload or delete.
- The Storage tables show broad anon/authenticated table-level CRUD grants, but RLS remains enabled and no anon object policies exist. Do not blanket-revoke Supabase-managed Storage grants without compatibility analysis.

### Application call-path verification
- Public Site Studio app uses `getPublicUrl` for published assets.
- Site Studio upload code uses `storage.from('site-studio-assets').upload(..., { upsert: false })`; this matches INSERT-only policy and does not require UPDATE/SELECT for replacement.
- Registration Edge Function uploads payment screenshots using its server-side service-role client, with object paths `{organizer_uuid}/{registration_uuid}/{random_uuid}.{jpg|png|webp}`, MIME signature detection, 3 MB application cap, and compensating cleanup if the evidence row insert fails. Service-role access bypasses Storage RLS and remains server-side.
- Payment evidence view/delete Edge Functions verify the signed-in user, active-account status, exclude platform owner, verify approved organizer ownership, and respectively create a 60-second signed URL or remove the object through the server-side admin client.
- Account-deletion cleanup enumerates payment-evidence paths from both relational evidence rows and Storage object prefixes under owned organizer UUIDs; it enumerates Site Studio assets by joining the project UUID prefix to owned projects. Storage removals use the Storage API in batches of 100; the durable deletion job is retained on failure for retry.

### Live Testing001 inventory and integrity snapshot
- Buckets: 2; payment evidence objects: 0; Site Studio asset objects: 0.
- Payment evidence rows: 0; rows missing a corresponding object: 0; evidence objects without a matching row: 0.
- Site Studio projects: 19; assets without a matching project: 0; malformed project-prefixed asset paths: 0.
- These are point-in-time results on an empty-object Testing001 Storage inventory. They do not validate real object download/upload behavior, and cannot prove production Storage state.

### Risk / follow-up
No Storage policy or bucket configuration was changed. The inspected policy design is internally consistent with the current application upload/download/delete call paths. However, Testing001 contains no Storage objects, so an authenticated cross-owner negative test and an end-to-end Storage API smoke test could not be demonstrated with existing fixtures. Do not insert synthetic user files or change policies merely to create test data without an isolated fixture plan. Next: inspect all Storage callers and account-deletion retry tests, then propose a reversible, isolated test plan; preserve private payment evidence and the intentional public Site Studio asset bucket.

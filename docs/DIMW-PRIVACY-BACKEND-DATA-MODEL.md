# DIMW Privacy Backend — Data Model & Secure Submission Architecture

**Status:** Architecture proposal plus verified frontend callback checkpoint; not a migration  
**Date:** 24 November 2026  
**Target:** Existing Site Studio public-site architecture and Universal Form Library  
**Environment boundary:** Testing001 only after review. No Production changes.

## 1. Verified current backend state

Read-only inspection of Testing001 project `vctyqqzedytovfsayqae` confirmed:

- Site Studio already has `site_projects`, `site_drafts`, `site_versions`, and `site_publications`.
- `site_projects` stores the owner and published slug.
- `site_publications` resolves the currently published `version_id`.
- `site_versions` stores the immutable published document.
- `site_enquiries` currently stores only `sender_name`, `sender_email`, `sender_phone`, and `message`, alongside project/version/owner IDs and timestamp.
- `public.submit_site_enquiry(slug, name, email, phone, message)` resolves the published project/version on the server, validates the legacy payload, applies per-project rate limiting, and inserts into `site_enquiries`.
- The internal submission function is in the private schema; the public wrapper is SECURITY INVOKER. The existing owner read policy on `site_enquiries` restricts rows to the active authenticated owner.
- Existing rate limiting uses `private.site_enquiry_rate_limits`.
- No dedicated structured universal-form submission table, privacy configuration/version table, consent evidence table, retention rule, privacy request queue, or vendor register was found in the inspected Site Studio schema.
- `public.publish_site_version(uuid,bigint)` creates the immutable `site_versions.document` from the draft document and points `site_publications.version_id` to it. It has no privacy-configuration argument or privacy publish gate.
- `public.get_published_site(text)` returns the published project/document/publication timestamp. There is no joined privacy snapshot in its result.
- The six distinct Universal Form definitions are stored in the application catalogue; their fields are data-driven and can be edited from an approved field pool. The published document stores each form's configured section data, but no server-owned privacy snapshot currently accompanies it.

This is why the existing legacy callback cannot safely store all six universal forms: `site_enquiries` is a legacy contact-enquiry shape, not a structured form response contract.

## 2. Design principles

1. Additive only: do not repurpose or break `site_enquiries` or its public RPC.
2. Preserve existing legacy enquiry form behaviour.
3. Server-authoritative: never trust visitor-supplied owner IDs, project IDs, retention values, purposes, published version IDs, or form schemas.
4. Resolve all identifiers from the published slug and immutable published version.
5. Store answer snapshots with stable field IDs, field types, labels, and values. Never flatten unrelated answers into `message`.
6. Public visitors receive submit-only capability. They never receive table read access.
7. Owners receive only their own site's inbox records.
8. All exposed-schema tables have RLS and explicit grants; public submission goes through a narrow RPC/endpoint.
9. Keep consent evidence, policy versions, and retention metadata minimal and immutable where possible.
10. A successful UI response is returned only after durable database commit.
11. Do not enable public submissions until the full security and privacy acceptance suite passes.

## 3. Proposed additive data model

Names below are proposed logical names; exact SQL types, indexes, FK actions, grants, RLS and RPC signatures must be reviewed before creating a migration.

### A. `site_privacy_config_versions`

One immutable, versioned privacy configuration snapshot per published site version.

Fields:
- `id` UUID primary key.
- `project_id`, `site_version_id`, `owner_user_id`.
- `config_version` integer.
- `notice_snapshot` JSONB (verified controller/business identity, itemised data categories, purposes, recipients, rights route, retention description, languages).
- `policy_snapshot` JSONB or reference to versioned policy content.
- `config_hash` for integrity/version matching.
- `owner_approved_at`, `published_at`, `created_at`.

Rules:
- Unique constraint for project + site version and version number.
- Snapshot is immutable after publication.
- No invented legal identity or contact details.
- Draft settings may be edited by the owner, but the published snapshot is frozen.
- A submission must reference the exact snapshot active for the published version.

### B. `site_form_submissions`

One parent row per successful universal-form submission.

Fields:
- `id` UUID primary key.
- `project_id`, `site_version_id`, `owner_user_id`.
- `privacy_config_version_id`.
- `form_id`, `form_version`, `form_title_snapshot`.
- `answers_snapshot` JSONB array of allowlisted answer objects: stable field ID, field type, label snapshot, normalized value and safe display value.
- `summary_snapshot` JSONB containing only approved inbox summary fields (for example sender name/email/phone); not a replacement for the full answers.
- `status` constrained to unread/read/archived.
- `idempotency_key` generated per submission, unique within a project.
- `submitted_at`.
- `retention_rule_version_id` and server-calculated `expires_at`.
- `deleted_at`/deletion metadata only if a reviewed soft-delete workflow is required; otherwise prefer hard deletion plus a minimal non-content audit event.

Rules:
- Parent row links to the exact published project, version, owner, form definition and privacy snapshot.
- JSONB must be validated server-side against the exact form definition stored in the published version.
- Reject unknown fields, duplicate field IDs, invalid types/options, oversize payloads, missing required values, stale form versions, stale privacy snapshots and invalid consent.
- No direct `anon` SELECT/INSERT/UPDATE/DELETE grants.
- Authenticated owner SELECT is restricted by active account + `auth.uid() = owner_user_id`.
- Status changes and deletion should use narrow owner-authorised operations with audit events; no owner ID reassignment.

### C. `site_submission_consents`

One row per purpose-specific consent decision attached to a submission when consent is the applicable ground.

Fields:
- `id`, `submission_id`, `project_id`, `owner_user_id`.
- `purpose_id`, `purpose_version`, `notice_version_id`.
- `decision` (granted/withdrawn) and `affirmative_action`.
- `captured_at`, `withdrawn_at`.
- Minimal source metadata required for proof; do not store full IP/device fingerprints by default.

Rules:
- Enquiry processing and optional marketing are separate purposes.
- Marketing is off by default and never required to submit an enquiry.
- Do not create consent rows for a processing ground that is not consent; store the approved ground and notice snapshot instead.
- Withdrawal must be possible through a visitor-accessible, verified workflow and recorded without deleting evidence needed to demonstrate the withdrawal itself.

### D. `site_retention_rule_versions`

Versioned owner-selected retention rules for each purpose.

Fields:
- `id`, `project_id`, `owner_user_id`, `purpose_id`, `rule_version`.
- `anchor_type` (submission, closure, last_interaction, or another explicitly supported event).
- `retention_interval` or approved rule expression from a closed set.
- `legal_basis_note`/owner rationale.
- `effective_at`, `superseded_at`, `created_at`.

Rules:
- No global fixed 180-day or one-year enquiry-retention rule.
- The server computes each submission's expiry from the active published rule.
- A new rule does not silently rewrite the expiry of existing records unless the owner explicitly performs a reviewed policy change and the legal effect is understood.
- Security logs have a separate class and schedule; the DPDP Rules' one-year security-log requirement must not be applied indiscriminately to enquiry content.

### E. `site_privacy_requests`

Owner-routed privacy rights and grievance work queue.

Fields:
- `id`, `project_id`, `owner_user_id`, `request_type`.
- Minimal requester contact / verification state.
- `status`, `received_at`, `acknowledged_at`, `target_at` (policy/service target, not falsely labelled statutory), `completed_at`.
- `resolution_code`, `exception_reason`, `audit metadata`.

Rules:
- Public create action is a narrow rate-limited endpoint; no public read access.
- Verify identity proportionately; do not require identity-document uploads by default.
- Route requests to the responsible customer or DIMW team based on processing purpose.
- Do not hard-code a legal response deadline until current law and commencement are reviewed.

### F. `site_privacy_audit_events`

Minimal append-only events for policy approval, consent withdrawal, export, access-sensitive admin actions, legal hold, deletion, and privacy request resolution. Avoid storing full answer bodies or unnecessary identifiers in audit metadata.

### G. Platform vendor register

A platform-controlled register (not owner-editable) of actual processors/subprocessors and processing purposes. Site privacy configuration references only vendors that actually receive that site's data. Do not claim a vendor, location, certification or data residency without evidence.

## 4. Public submission flow

1. Visitor opens a published site.
2. Public renderer receives the published document plus its active privacy notice/config snapshot.
3. The form renderer derives the exact fields and purposes from the published version.
4. Visitor reads the form-specific notice and chooses any separate optional consent.
5. Browser sends only: published slug, form ID/version, answers, purpose-specific consent decisions, notice/config version reference, and idempotency key.
6. Server resolves slug → project → active publication → immutable site version → form definition → privacy config snapshot. It ignores/rejects client-supplied owner/project/retention claims.
7. Server validates that the form is enabled in that exact version, all field IDs/types/options match, notice version is current, required fields and contact rules pass, and consent evidence is valid for the selected ground.
8. Server applies payload limits, rate limits, anti-abuse checks and idempotency.
9. Server calculates retention expiry from the active purpose rule.
10. Server inserts the submission and consent evidence transactionally.
11. Server returns a non-sensitive receipt/reference only after commit. No answer data is returned to the public client.
12. On any failure, no success message is shown and the visitor's entered values remain available for retry.

## 5. Owner inbox flow

- Authenticated owner loads submissions through an owner-authorised query/RPC.
- Every read/export/update/delete checks current ownership and active-account status server-side.
- Tenant isolation is tested with two distinct owner accounts.
- Inbox summary fields are derived from approved form mappings; full answer snapshots remain accessible only to the owning site.
- Mark read/archive is an operational state, not deletion.
- Owner-initiated deletion is audited and invokes the retention/deletion policy.
- Platform support has no default content access. Any exceptional access is narrowly scoped and audited.

## 6. Privacy publish gate

A form-enabled site cannot publish until the exact publication version has:
- verified business/controller identity and a working contact/grievance route;
- explicit purpose mapping for every active field;
- required/optional choices and data minimisation review;
- reviewed processing ground per purpose;
- retention rule and trigger;
- processor/recipient disclosure;
- generated notice and policy snapshot;
- rights/withdrawal route;
- audience declaration and child/high-risk screening;
- owner approval timestamp.

If a published site changes a form field, purpose, recipient, processing ground, or retention setting, its privacy snapshot must be regenerated and re-approved before the new version can be published. Existing published version continues using its own snapshot until replaced/unpublished.

## 7. Security review requirements

- Keep internal write logic in the non-exposed `private` schema where appropriate.
- If a narrowly scoped SECURITY DEFINER internal function is genuinely required for anonymous submissions, use an empty/strict search_path, fully qualify objects, validate every input, resolve ownership only from trusted rows, and expose only a minimal SECURITY INVOKER wrapper with explicit EXECUTE grants.
- Revoke default PUBLIC/anon/authenticated grants from tables and internal functions as appropriate. Grant only the minimum required.
- Do not rely on RLS alone: table grants and function EXECUTE grants are separate access layers.
- Supabase changed new-table Data API exposure defaults: as of 30 October 2026, new public-schema tables are not automatically exposed by default. Still explicitly review grants and RLS; do not rely on default settings.
- Never expose service_role/secret keys in browser code.
- Run Supabase Security and Performance Advisors after any Testing001 DDL, then verify actual behavior with role-based SQL/API tests.
- Review SECURITY DEFINER function exposure for both anon and authenticated; default EXECUTE grants must be explicitly controlled.

## 8. Current known gap and implementation order

### Verified frontend checkpoint — 24 November 2026

The public adapter callback is now present in source:
- `SiteStudioPublicApp.jsx` calls `publicSupabase.rpc("submit_site_form", { p_slug, p_submission })`.
- Both active packages (DIMW Universal Business and LeadFlow Digital Agency) pass `onSubmitUnifiedForm` and `document?.privacyConfig` to the shared form renderer.
- The renderer remains fail-closed: it enables live submission only when it receives both a callback and a valid approved privacy notice. Preview submission remains simulated.
- The legacy `submit_site_enquiry` endpoint and `site_enquiries` table are unchanged.

### Actual blocker

The callback is only plumbing, not a working backend. Read-only Testing001 inspection confirms that `public.submit_site_form(json/text)` does not exist, and no privacy configuration is persisted or returned with the active publication. The current `publish_site_version` function snapshots the draft document only; it does not create a privacy snapshot or enforce a privacy gate. Therefore:
- Universal Forms on published sites remain disabled because their privacy config is absent.
- If a valid config were somehow supplied, the RPC call would still fail until the database function exists.
- No success state may be shown until a committed structured submission is returned.
- Legacy `enquiry_form` continues using its existing endpoint.
- Never flatten unrelated form answers into the legacy `message` field.

### Required implementation sequence

1. Add owner-editable privacy settings storage and narrow owner-only save/read operations.
2. Build an immutable privacy snapshot linked to each published `site_versions.id`; extend the publication transaction so form-enabled versions cannot publish without a valid reviewed configuration. Preserve the existing document/package schema contract.
3. Add the structured submissions table, minimal consent evidence, per-project rate limiting and idempotency.
4. Implement `submit_site_form` so it resolves slug → active publication → immutable version → configured form → privacy snapshot on the server; validates field IDs/types/options, required values, notice version and consent; calculates retention server-side; commits transactionally; and returns only a receipt.
5. Add owner-only Unified Responses Inbox queries and read/archive actions with tenant isolation.
6. Run Supabase advisors and adversarial role tests (anonymous submit-only, no anonymous reads, cross-owner denial, stale version/notice, malformed/oversized values, rate-limit and duplicate idempotency).
7. Only after those checks, enable public submission and verify the full visitor-to-inbox journey on Preview/Testing001.
8. Keep Production and `main` untouched until separate explicit approval and legal/security sign-off.

## 9. Read-only verification references

- Testing project: Testing001 (`vctyqqzedytovfsayqae`).
- Existing site tables: `site_projects`, `site_publications`, `site_versions`, `site_enquiries`.
- Existing legacy RPC: `public.submit_site_enquiry(text,text,text,text,text)`.
- Existing rate limit: `private.site_enquiry_rate_limits`.
- Existing public form persistence supports only name/email/phone/message.
- Inspection was read-only. No SQL writes or migrations were executed.


## 10. Source-only backend implementation checkpoint — 24 November 2026

A migration draft now exists at `supabase/migrations/20261124060000_site_studio_unified_forms_privacy.sql`. It is **not applied** to any database.

The draft currently defines:
- Owner-scoped editable configuration per project + form ID/version, saved through `save_site_privacy_config`.
- A pre-insert publication trigger that validates every published Universal Form section against the saved config; an after-insert trigger creates immutable snapshots linked to the exact `site_versions.id`.
- A public published-site read response that includes only privacy snapshots for the active publication version, keyed by `formId@formVersion`.
- A structured submission table with server-derived answer labels/display values and inbox summaries, consent choices, publication/privacy snapshot references, rate limiting and idempotency.
- A narrow `submit_site_form` public RPC. It resolves the slug and active version server-side, validates the form and field values against the immutable document, checks the privacy notice version and purpose choices, and writes only after validation.
- Owner-only inbox SELECT and status-only UPDATE grants/policies. Anonymous users receive no submission-table read access.

Frontend wiring now passes the snapshot map to the shared renderer and resolves a privacy config by exact `formId@formVersion`. Missing config remains fail-closed. Tests were added for exact version matching and backward compatibility with a single config object.

### Explicit incomplete items / review blockers

- Migration is still a draft; SQL has not been executed or tested by PostgreSQL.
- Owner privacy onboarding/settings UI is not yet implemented. The save RPC is a backend contract, not a user-facing workflow.
- Unified Responses Inbox UI and owner read/archive actions are not yet implemented.
- No scheduled retention deletion job, visitor rights/grievance request queue, consent withdrawal workflow, or legacy enquiry privacy notice has been delivered.
- Non-submission retention anchors are marked pending; no expiry is set until a supported close/interaction workflow exists.
- The current draft needs SQL syntax review, Testing001 application, Supabase Security/Performance Advisor review, and adversarial tests for cross-owner access, anonymous submit-only access, stale version/config, duplicate keys, malformed values, rate limits and transaction rollback.
- No legal-compliance guarantee is made. The product data contract does not determine the customer's lawful processing basis.

Do not enable live public Universal Form submission until the full end-to-end visitor → committed response → owner inbox journey passes. Production and `main` remain untouched.


## 24 November 2026 — Testing001 backend and owner workflows checkpoint

**Supersedes the earlier source-only migration status above.**

- Applied the additive Universal Forms privacy/submission migration to Testing001 only. Supabase migration history confirms versions `20261124055917` (`site_studio_unified_forms_privacy`) and `20261124055946` (`site_studio_unified_forms_privacy_indexes`). Repository migration filenames now match those applied versions.
- Added owner Privacy & Forms setup in Site Studio Preview. Owners can enter their verified business/contact details, privacy policy and rights route, recipients, purpose, processing ground, retention, adult-only audience and review confirmation. It saves through the owner-authorised `save_site_privacy_config` RPC. The UI does not determine legal grounds or claim legal compliance.
- Added the structured Universal Form Responses section to the existing owner inbox. It loads owner-scoped structured answers, supports search/status filtering, and allows status-only mark-read/archive/restore actions. Legacy enquiries remain in their original table and are shown separately; no legacy endpoint/table changes.
- Public renderer now receives the active published privacy snapshot map and resolves the exact `formId@formVersion`. Publishing is blocked by a database trigger when any Universal Form lacks a valid saved owner-approved config. A published version receives an immutable snapshot.
- Testing001 verification: valid privacy config passed; invalid field mapping rejected; publish gate rejected a form without approval; temporary transaction test exercised snapshot creation, structured submission commit, server-derived inbox summary, duplicate idempotency retry, and missing-consent rejection. The test transaction rolled back; zero test configs, snapshots or submissions remain.
- Access checks: anon can execute only the public submit RPC; anon cannot save privacy config or read submissions. Authenticated role can read inbox rows and update `status`, but cannot update answer contents. Supabase advisor review found no remaining unindexed foreign keys for the new tables. Reported SECURITY DEFINER warnings concern existing unrelated public functions; the new public wrappers are SECURITY INVOKER.
- Latest verified Render Preview build on commit `244725ae83aaab9c1342eb0ae171177df0d73d28`: 845 tests passed, 0 failed; Vite build succeeded. Subsequent small source/migration-filename changes still require the latest deploy check.
- Important remaining gaps: no browser-based visitor-to-inbox acceptance test yet; existing published sites need owner setup and republish to receive snapshots; legacy enquiry forms still need privacy notices; retention deletion automation, visitor rights/grievance queue, consent withdrawal and deletion workflow are not implemented. Non-submission retention anchors are recorded as pending and do not get an automatic expiry.
- Testing001 only was changed. Production Supabase was not touched. `main` was restored and verified at its prior head `249d69cbd0975f62a030a976336810ec927ff7ee`; all ongoing code remains on the work branch.


## Final ACL hardening update — 24 November 2026

- Applied Testing001 migration `20261124061010_site_studio_universal_forms_privacy_acl` and aligned its repository filename with Supabase migration history.
- Revoked direct `service_role` table access to the new privacy draft, published privacy snapshot, structured submissions and private rate-limit tables. Internal owner-save/public-submit SECURITY DEFINER functions remain the only write boundary; public RPC wrappers remain SECURITY INVOKER.
- Rechecked effective privileges: `service_role` cannot directly read submissions or update/delete snapshots; `anon` cannot read submissions; authenticated owners can update only submission `status`, not answer contents.
- Re-ran Supabase advisors. No unindexed foreign keys remain on the new tables. The remaining three unindexed-FK findings and five exposed SECURITY DEFINER warnings are on unrelated pre-existing Company-001 objects; the new public RPC wrappers are not among those warnings. The private rate-limit table intentionally has no direct RLS policy and no role grants.
- `main` remains at `249d69cbd0975f62a030a976336810ec927ff7ee`; Production Supabase remains untouched.


## Privacy completion work — existing-site republish checkpoint — 24 November 2026

- Added an explicit **Republish with saved privacy notice** action to Privacy & Forms for owners opening an already-published site. The action is available only after the selected form's privacy configuration has been saved and is unchanged in the current form session.
- Existing-site open, preview and route-restore flows now retain the site's publication status so the republish action is available when returning to Privacy & Forms.
- Republish invokes the existing revision-aware `publish_site_version` RPC. The database publish gate still validates every active Universal Form and the after-insert trigger creates immutable privacy snapshots for the new version; missing configurations remain fail-closed.
- Publish-gate errors are now surfaced in the Privacy & Forms screen instead of being hidden in the workspace-level error state.
- Source commits: `84faad3a23ba7b721da3e7e86574df45029b0335`, `60939821d0cea15bbd1fb64904bc4e1130a9f0a8`, and `eb253880ff3ca5c0740caa23c43d0dba00083619`.
- **Verification pending:** Render deployment for these changes is queued/building. No owner account was used to republish a real customer site, and no browser visitor-to-inbox acceptance test has been performed. This UI change is not yet marked accepted.
- Still outstanding: automated retention expiry/deletion; operational rights/grievance request queue and consent-withdrawal recording; legacy enquiry privacy notices/snapshots; end-to-end browser acceptance. Testing001 only remains the permitted backend target; Production and `main` are not to be changed.

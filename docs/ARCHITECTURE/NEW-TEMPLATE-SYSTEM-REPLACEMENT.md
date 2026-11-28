# Company-001 — New Template System Replacement Architecture

**Decision date:** 10 November 2026  
**Repository:** `bhavishyacodz/Company-001`  
**Planning branch:** `architecture/template-system-replacement`  
**Status:** Architecture and dependency boundary; implementation not yet started.

## 1. Governing decision

Replace the entire legacy template-related system inside Company-001 with a newly designed system. The new system must have **zero runtime, source-code, styling, state, route, renderer, editor, dashboard, preview or publishing dependency on the legacy template system**.

This decision supersedes older documentation that describes continuing, extending, or integrating the existing template library/editor/renderer/publishing flow.

The legacy system may remain temporarily in the repository, isolated and unused by the new system, while the replacement is built and verified. It must not be used as a fallback. Retire legacy files only after dependency checks, data-preservation checks, successful replacement verification, and explicit user approval.

## 2. What is retained

The following are core platform capabilities, not the legacy template system, and must be preserved:

- Supabase authentication, user sessions and account identity.
- Organizer accounts, ownership, approval and access controls.
- Participant registrations and their existing event relationships.
- Payment records, payment evidence and audited payment-review operations.
- Platform-owner controls, audit logs and security protections.
- Existing RLS, storage authorization, edge-function authorization and privacy guarantees.
- Existing production records and published customer data.

Do not delete or rewrite these records or security policies as part of template replacement. No production database, RLS, storage, Auth, Edge Function or deployment changes are authorized by this architecture document.

## 3. Strict dependency boundary

The new template engine must not import, call, extend, embed, or fall back to any legacy template implementation.

Prohibited legacy dependencies include, but are not limited to:

- `OrganizerWorkspace.jsx` legacy editor/template branches.
- `EVENT_TEMPLATES` and legacy template-key selection logic.
- `WinterLevelOnePreview.jsx`.
- `ArcticWinterOrganizerDashboard.jsx`.
- Legacy `workspace-live-preview` renderer and its CSS.
- Legacy template gallery/catalogue and template-specific state.
- Legacy template publishing and draft-provisioning flow, including direct reuse of `provision_organizer_template_draft`.
- Broad legacy styling layers such as `workspace.css`, `company-brand-colors.css`, and legacy template selectors in `styles.css`.

The list is a starting inventory, not permission to assume all other code is safe. Each dependency must be classified before extraction.

The new template engine must not import Supabase directly or own platform credentials. It receives validated platform capabilities through an explicit adapter/port contract. Platform services remain responsible for authentication, ownership, persistence, registrations, payments, permissions and audit.

## 4. Current source-code boundary discovered on main

### Mixed files requiring separation

- `src/main.jsx` currently combines auth/session routing, public registration routes, template gallery/selection and template draft provisioning. Keep the auth and public registration responsibilities; replace template-specific routes and provisioning.
- `src/OrganizerWorkspace.jsx` currently combines My Sites/editor/template logic with organizer, registration and payment operations. Extract protected platform operations before replacing the legacy workspace UI.
- `src/styles.css` contains both base/platform rules and legacy template gallery styles. Split by ownership; do not import it into the new template application.
- `src/workspace.css` contains legacy workspace/editor/preview styles. Do not import it into the new system.
- `src/company-brand-colors.css` contains broad platform/workspace selectors. Do not import it into the new system.

### Core files and operations identified

- `src/OwnerPanel.jsx`, `src/OwnerEventReview.jsx`, `src/OwnerAuditLog.jsx`, and `src/OrganizerAccessPanel.jsx` contain platform-owner, approval, audit and organizer-access responsibilities. Preserve their security semantics.
- Core tables referenced by current code include `profiles`, `organizers`, `organizer_applications`, `events`, `registrations`, `audit_logs`, `organizer_event_access`, and `consultation_requests`.
- Existing protected operations include `review_registration_payment`, `review_organizer_application`, `review_event_publication`, and the `view-payment-evidence` / `manage-user-accounts` Edge Functions.
- `provision_organizer_template_draft` is coupled to the legacy template creation flow. Do not carry it into the new system as its template-provisioning API. Design a new adapter/service contract while preserving organizer ownership and approval requirements.

The source inventory is not a complete schema or security audit. Verify exact migration, function and policy behavior before any data-model change.

## 5. Target repository structure

This is the proposed destination structure. Move existing files only after their dependencies have been mapped and protected responsibilities extracted.

```text
src/
  app/
    App.jsx
    routes/
    composition/
  platform/
    auth/
    accounts/
    organizers/
    registrations/
    payments/
    permissions/
    publication/
    audit/
    services/
  template-system/
    catalog/
    contracts/
    packages/
    schemas/
    renderer/
    editor/
    dashboards/
    preview/
    publishing/
    versioning/
    assets/
    styles/
  platform-adapters/
    template-platform/
  public-runtime/
  shared/
  legacy-quarantine/       # temporary only; not imported by new code
supabase/
  migrations/
  functions/
  tests/
docs/
  ARCHITECTURE/
  PROJECT-CONTINUITY/
scripts/
tests/
  unit/
  contracts/
  integration/
  e2e/
```

The `template-system` layer is platform-agnostic. It defines template contracts, packages, rendering, editing and dashboard modules. It does not import `platform`, Supabase or legacy code.

The `platform-adapters/template-platform` layer is the only boundary allowed to connect the new system to approved platform capabilities. It implements explicit interfaces supplied by the app composition root.

The `legacy-quarantine` folder is a later destination, not an immediate bulk move. The current application must keep working while core responsibilities are extracted.

## 6. Data and integration principle

Existing `events` and `registrations` records are protected platform data. Their existence does not require the new renderer or editor to reuse legacy template fields, components or workflows.

A proposed future design is to keep the existing event/registration identity as the platform relationship where registration is required, while storing new site content and immutable published versions under a new, independently designed site/package model. The exact schema, foreign keys, migration and compatibility mapping are **not approved or implemented**.

The new renderer must consume a validated, versioned template package plus validated content data. It must not infer a template from legacy `template_key` values or old `branding` JSON. The adapter may translate approved platform records into the new contract without exposing legacy implementation details to the engine.

All schema work must first be reviewed and tested against Testing001. Production remains untouched.

## 7. New-system product modules

1. Template catalogue: categories, themes, search and discovery.
2. Package contract: versioned manifest, schema, assets and capability declarations.
3. Renderer: safe, deterministic rendering of validated content.
4. Editor: one shared editing engine with simple mode by default and optional design/advanced controls.
5. Dashboard engine: template-configured organizer modules; only relevant modules are shown.
6. Preview: isolated read-only rendering across mobile, tablet and desktop.
7. Publishing: validated release, immutable versions, rollback and publication state.
8. Asset pipeline: validated uploads and safe media references.
9. Platform adapter: narrow, audited access to organizer identity, registration and payment capabilities.

Product principle: **Simple by default. Powerful when needed.** The user supplies reference links or designs; each reference is reviewed and converted into an original, validated template package.

## 8. Existing fresh prototype work

- PR #281, **Fresh isolated Template Studio and renderer**, is an unmerged draft prototype. Its studio and renderer use separate entry documents and dedicated CSS; it has no direct Supabase import in those two components. It is incomplete and must not be described as a complete template platform.
- PR #281 currently changes `index.html` to load the studio, so it must not be merged directly into the current app entry point. Keep it as an isolated prototype or adapt it through a separate entry/build after review.
- Its iframe currently uses `sandbox="allow-scripts allow-same-origin"`; this is not a strong boundary for untrusted content. The final renderer must not execute arbitrary template scripts and must use an appropriately isolated origin/message contract if untrusted content is rendered.
- Its isolation script is primarily source-invariant checking; it does not replace browser, mobile, accessibility or end-to-end testing.
- PR #282, **integrate Studio North into Company-001**, imports Studio North into the legacy `OrganizerWorkspace` and `main.jsx` flows. That integration conflicts with this decision and must not be used as the replacement architecture.

No PR has been merged by this planning work.

## 9. Implementation phases and gates

### Phase 0 — Freeze and map
- Keep this branch separate from `main`.
- Finish a complete import graph, route map, data-operation map, CSS ownership map and migration inventory.
- Mark each file as protected core, legacy template, shared infrastructure or unrelated feature.
- Record existing build/test/deployment constraints and the Testing001-only preview configuration.

### Phase 1 — Extract protected platform capabilities
- Separate auth/session, organizer ownership, registrations, payments, evidence access, owner approval and audit operations into stable platform services.
- Preserve authorization checks and existing data relationships.
- Add tests proving that two organizers cannot access one another's records or payment evidence.
- Do not replace the old UI until the extracted services pass their tests.

### Phase 2 — Establish the clean template-system boundary
- Add a new app entry/route that does not import legacy application components or CSS.
- Define template package schemas and capability contracts.
- Add automated import-boundary checks that fail if new-system files import legacy modules, legacy styles or Supabase.
- Keep the new system runnable independently in its isolated preview environment.

### Phase 3 — Build the new template system
- Implement catalogue, package validation, renderer, editor, dashboard modules, preview, assets and versioned publishing.
- Use the user's supplied reference designs to build original packages.
- Add unit, contract, accessibility, responsive browser and editor/renderer synchronization tests.

### Phase 4 — Integrate through platform adapters
- Connect organizer identity, site ownership, registration and payment capabilities only through approved interfaces.
- Design any new schema against Testing001 first.
- Preserve existing registration and payment records; no destructive migration.
- Verify privacy and RLS behavior with multiple test organizers.

### Phase 5 — Cutover and legacy retirement
- Compare old and new user-visible journeys without allowing the new system to depend on the old implementation.
- Verify draft persistence, preview, publishing, public rendering, registrations, payment review and mobile behavior.
- Prepare a reversible cutover plan and data mapping.
- Retire legacy code only after all checks pass and the user explicitly approves.

## 10. Non-negotiable safety rules

- Never deploy this work to the Production Worker.
- Never connect preview to Production Supabase.
- Testing preview must use Testing001 only.
- Do not run a build or test against `main` while its Supabase client is hardcoded to Production.
- No production migrations, RLS, Auth, Storage, Edge Function or data changes without separate explicit approval.
- Do not delete registrations, payments, payment evidence, organizer accounts or event records.
- Do not merge PR #281 or #282 as-is.
- Do not claim a deployment or browser QA result without verifying it.

## 11. Current status

- Read-only source inspection and architecture boundary completed for the files listed above.
- Planning branch created from `main`.
- No application source code changed.
- No PR merged or closed.
- No production or Testing001 database changed.
- No Worker deployed.
- Next task: complete the remaining dependency and test inventory, then implement Phase 1 on this isolated branch.


## 12. Backend and data-protection dependency audit (10 November 2026)

The following backend files and migrations were inspected on main. This extends the earlier component-level inventory; it is still not a complete audit of every policy, function, storage bucket or runtime route.

### 12.1 Protected Edge Functions

- `supabase/functions/register-esports/index.ts`: public registration intake. It validates event publication and approved organizer state, checks account/rate-limit conditions, creates registration records, validates uploaded image types and stores evidence under organizer/registration-scoped object paths. This is a retained platform capability. The new template system must submit to a documented registration contract; it must not reproduce privileged service-role behavior in browser code.
- `supabase/functions/view-payment-evidence/index.ts`: verifies bearer session with Supabase Auth, checks active account, rejects platform-owner access, verifies that the caller owns an approved organizer, then issues a 60-second signed URL for a private object. Retain this authorization behavior; the new dashboard must call the authorized service, not access the bucket directly.
- `supabase/functions/manage-user-accounts/index.ts`: owner-only account administration. Retain as platform-owner capability; do not route it through template modules.
- `supabase/functions/delete-account/index.ts` and `supabase/functions/_shared/account-deletion.ts`: account deletion with fresh-authentication requirement and shared deletion logic. This is a core account lifecycle operation, not template logic.
- `supabase/functions/request-consultation/index.ts`: public consultation intake, separate from template rendering. Retain if the company contact journey remains in scope.

### 12.2 Database protections that must remain intact

- `20261030043305_organizer_registration_privacy.sql`: organizer-scoped SELECT access to registrations and payment evidence; storage-object access tied to the owning approved organizer; audited `review_registration_payment` function.
- `20261027091337_guard_payment_review_transitions.sql` and `20261027160524_enforce_audited_registration_payment_updates.sql`: payment/registration status transitions are guarded; review must use the audited RPC; approvals require evidence; approved payment cannot be downgraded through an ordinary review action; audit records are written.
- `20261104140000_organizer_direct_event_publication.sql`: publication transition is guarded by authenticated organizer ownership and approved organizer status; publication audit entry is written.
- `supabase/tests/registration_privacy.test.sql`: 92 pgTAP assertions covering synthetic multi-organizer, owner, registration, evidence and storage privacy cases (the test suite itself describes a local isolated database fixture).
- `supabase/tests/owner_mfa.test.sql`: owner-role authorization test coverage.

These tests and policies form part of the platform boundary. A replacement dashboard is not allowed to weaken them or bypass them.

### 12.3 Template-specific backend dependency to replace

Migration `20261104130000_secure_self_service_template_draft_provisioning.sql` defines the existing `provision_organizer_template_draft` flow. It creates or retrieves organizer/event draft records and uses legacy event/template fields. This is specifically part of the old template provisioning architecture. The new system must not call it or treat its legacy event fields as its package contract.

The replacement needs a newly reviewed server-side site/draft persistence contract. Before schema work, define how the new site identity maps to the retained organizer and registration identity without deleting, rewriting or orphaning existing participant/payment data. No migration is authorized by this document.

### 12.4 Important data-model constraint

The registration intake currently persists registrations and payment evidence against existing event/organizer identities. Therefore a new public-site publishing model must explicitly preserve the relationship required by registration intake, or provide a reviewed compatibility adapter. It is not sufficient to create a visually independent renderer and ignore the platform event identity.

This is an architecture dependency, not permission to reuse the old template renderer or editor. Keep the renderer data-only and isolated; the platform adapter resolves approved public site/event identifiers and invokes the retained registration capability.

## 13. Remaining audit tasks before Phase 1 implementation

1. Trace the full `register-esports` validation and storage failure/cleanup behavior, including whether rollback deletes are limited to newly created records.
2. Inspect complete migration definitions and grants for organizer application review, event publication review, account suspension, organizer access, rate limits, quotas and storage policies.
3. Inventory all routes, history/popstate handling and every component import from `main.jsx`.
4. Build the complete transitive CSS import graph and classify selectors by platform, owner, public site, editor and legacy template.
5. Inspect all test scripts and CI workflows, and record which can run without Production Supabase credentials.
6. Review PR #281 in full as an isolated prototype and confirm exact branch/base/entry-point behavior; do not merge it.
7. Create a file-by-file keep / extract / replace / quarantine / later-retire matrix before moving any code.

No backend, migration, RLS, storage, data, app source, hosting or deployment changes are authorized by this audit.


## 14. Additional protected backend contracts verified from source

Further migration inspection confirmed these responsibilities:

- `review_organizer_application` is a SECURITY DEFINER RPC that checks platform-owner authorization, locks the pending application row, creates an organizer when approved, updates the application decision and writes an audit record. This remains an owner/platform service.
- `review_event_publication` is a SECURITY DEFINER RPC that checks platform-owner authorization, locks the event row, permits review only from the expected pending state, changes publication state and writes an audit record. Preserve this authorization flow unless a separately reviewed future publication design replaces it.
- `private.is_active_account()`, `private.is_organizer_owner()`, `private.can_access_event()` and `private.can_edit_event()` are backend authorization helpers. The latter two include owner/delegated access logic and approved organizer status. Do not reproduce these rules only in frontend code.
- Organizer status and ownership transfer are guarded by database triggers; they are not editable profile fields.
- Registration rate limiting is server-side through `consume_registration_rate_limit`, with direct execution revoked from anon/authenticated and granted to service_role.
- Private payment evidence access is enforced at both the database/storage policy layer and by the Edge Function that returns a short-lived signed URL.
- Organizer event-access grants and editor/viewer levels are core access-control data. A new dashboard must respect these existing capabilities rather than inventing a parallel client-side permission system.

### 14.1 Important nuance: publication authority

The migration history contains earlier owner-only publication review and later organizer-owned direct publication protections. The effective behavior must be determined from the full ordered migration replay and the current deployed database, not by selecting one migration in isolation. The replacement must call the approved current publication service and must not assume that a UI button or a historical migration defines current authority.

### 14.2 Registration cleanup behavior

The public registration Edge Function creates a registration and may remove that newly created registration if subsequent evidence upload/metadata insertion fails. This is a narrowly scoped compensation path inside a failed new submission. It is not permission for the template system to delete existing registrations or payment evidence. Any replacement registration adapter must preserve the established failure semantics and verify that cleanup cannot affect pre-existing customer data.

## 15. Phase 1 implementation gate — still read-only

The source review now covers the main application/workspace/owner components, the identified Edge Functions, several high-impact security migrations and the privacy pgTAP suite. The following work is still required before any source extraction:

- Complete route/import graph and all transitive CSS ownership.
- Confirm the final effective migration behavior by reading the full ordered migration sequence, especially publication, organizer delegation, suspension and registration privacy.
- Trace the complete Edge Function validation and failure paths.
- Identify all tests and CI commands that can run without the Production Supabase client currently present on main.
- Produce a final file-level disposition matrix with exact callers and test owners.

This document does not authorize code moves, schema changes, policy changes, deployments or legacy deletion.


## 16. Application entry, route and test dependency findings

### 16.1 Actual current entry point

- Root `index.html` loads `/src/main.jsx`. This is the production app entry in the inspected main snapshot.
- `src/main.jsx` imports `OwnerPanel.jsx`, `OrganizerWorkspace.jsx`, `CompanyHome.jsx`, `WinterLevelOnePreview.jsx`, the shared Supabase client, and broad global CSS layers.
- `OrganizerWorkspace.jsx` imports `ArcticWinterOrganizerDashboard.jsx` and the shared Supabase client.
- `OwnerPanel.jsx` imports `OwnerEventReview.jsx`, `OwnerAuditLog.jsx`, `OrganizerAccessPanel.jsx` and the shared Supabase client.
- `CompanyHome.jsx` also imports the shared Supabase client. It contains public company/consultation content and should be separated from template-specific marketing or onboarding if those concerns are later added.
- The route selection in `main.jsx` currently uses pathname checks rather than a dedicated route module. The full branch conditions and navigation behavior still need a complete line-level map before extraction.

### 16.2 Legacy-specific test coupling

- `scripts/check-level-one-preview.mjs` imports `WinterLevelOnePreview.jsx` and `ArcticWinterOrganizerDashboard.jsx`. It is a legacy-template invariant check, not a general new-system test.
- `scripts/check-auth-routing.mjs` reads source/CSS and contains assumptions about existing owner/workspace components and style layers. It must be split into core-auth contract tests and legacy UI assertions before legacy retirement.
- `scripts/check-release-invariants.mjs` is a large source-level release invariant checker. It must be reviewed for legacy selectors, environment assumptions and protected platform invariants; do not simply remove it.
- `scripts/check-tactile-ui.mjs` checks source-level styling/product assumptions and should be classified as core shell, legacy workspace or obsolete design checks.
- Current package scripts expose `npm run build` and `npm run test:release`. The release script chains the four checks above. A successful source checker is not equivalent to browser-based functional, security or responsive testing.

### 16.3 CSS baseline warning

The current `src/styles.css` begins with a dark global root/body palette (near-black background, pale text, purple/cyan accents). This is part of the observed current main snapshot and conflicts with the user's chosen light C001 Playful Studio direction if it is applied to the replacement studio. The new studio must own its own namespaced reset, typography, tokens and component styles. Do not try to solve this by layering more broad global overrides on top of the existing stylesheet.

### 16.4 Import graph completion status

The direct import edges from the primary entry and major workspace/owner components are now recorded above. A complete transitive import graph for every source file and every dynamic import is not yet complete. The previous attempt to enumerate every source file exceeded the GitHub tool-call budget; no result from that attempt is treated as evidence. Finish the graph in smaller batches before moving files.

## 17. File disposition matrix — current known decisions

| File / group | Disposition | Conditions |
|---|---|---|
| `src/main.jsx` | Extract / replace | Preserve auth, public registration and owner route semantics; remove old template routing only after adapters and tests exist. |
| `src/OrganizerWorkspace.jsx` | Replace and extract | Do not import into new system. Extract protected registration/payment operations and owner-scoped data contracts first. |
| `src/OwnerPanel.jsx` | Retain initially | May later be refactored; preserve owner authorization, MFA and audited actions. |
| `src/OwnerEventReview.jsx` | Retain initially | Keep current server-side review RPC contract until an approved replacement exists. |
| `src/OwnerAuditLog.jsx` | Retain initially | Preserve audit access restrictions. |
| `src/OrganizerAccessPanel.jsx` | Retain initially | Preserve delegated access/viewer/editor semantics. |
| `src/CompanyHome.jsx` | Retain / separate | Keep company contact and consultation capabilities separate from new template onboarding. |
| `src/WinterLevelOnePreview.jsx` | Quarantine / later retire | Its checker must be retired/replaced with legacy UI, only after replacement verification. |
| `src/ArcticWinterOrganizerDashboard.jsx` | Quarantine / later retire | Do not import into new dashboard engine. |
| `src/arctic-winter-level-one.css` | Quarantine / later retire | No new-system CSS import. |
| `src/arctic-winter-organizer-dashboard.css` | Quarantine / later retire | No new-system CSS import. |
| `src/workspace.css` | Quarantine / later split | Contains legacy workspace/editor selectors; no new-system import. |
| `src/company-brand-colors.css` | Split / replace | Broad platform selectors; perform selector ownership analysis before extraction. |
| `src/styles.css` | Split | Keep only approved app-shell reset/base rules; replace legacy dark global palette in new studio with isolated tokens. |
| `src/experience-redesign.css`, `src/complete-visual-replacement.css`, `src/header-auth-polish.css`, `src/tactile-design-system.css` | Audit individually | Do not assume these are core-safe or template-only based on filename. Trace imports and selector reach. |
| `src/services/supabase/client.js` | Retain as core client, isolate config | New renderer must never import it. Main currently has production hard-coded values; preview isolation must be fixed and independently verified before any preview build that could access the database. |
| `scripts/check-level-one-preview.mjs` | Replace / retire with legacy preview | Retain no-longer-relevant tests only as historical checks; add new-system contract/browser tests. |
| `scripts/check-auth-routing.mjs` | Split | Preserve core auth/routing invariants; remove legacy UI coupling only when equivalent tests exist. |
| `scripts/check-release-invariants.mjs` | Audit / split | Preserve all core security invariants; do not delete wholesale. |
| `scripts/check-tactile-ui.mjs` | Reclassify | Keep only tests that match the approved new design system. |

This matrix is preliminary. It is not a file-move instruction and does not authorize implementation or deletion.


## 18. Detailed current user journey and data coupling

The route-level inspection confirms that the current template flow is not isolated inside one component:

1. The home page offers a Templates view rendered by `TemplateGallery`, which is defined in `main.jsx`.
2. Selecting a template calls `handleUseTemplate`, stores a pending selection in browser local storage under `company001:pending-template-selection`, and routes the user toward account setup/login when needed.
3. After authentication, `main.jsx` recognizes the pending `esports-001` selection and invokes `provision_organizer_template_draft`.
4. That RPC creates or retrieves the organizer/event draft and returns organizer/event identity.
5. `OrganizerWorkspace` loads organizer, event and registration records directly from Supabase.
6. Its editor writes template identity into `events.template_key`, and stores customer-specific design values in the event `branding` JSON.
7. The public route is currently a two-segment pathname (organizer slug + event slug). `main.jsx` loads the event and renders the public event page/registration form.
8. Publishing currently attempts to update the event status from the organizer workspace, while database triggers/RPCs and current migration state determine whether that transition is authorized.

This demonstrates why the new template system cannot simply replace a component while leaving the existing data model implicit. The new public-site identity must resolve to the protected event/organizer identity used by the registration service, without exposing legacy template fields or renderer behavior to the new template engine.

### 18.1 Current data model coupling to remove from the new engine

The old editor currently writes:
- `events.template_key`
- event content columns such as title, slug, category, description, rules, dates and payment instructions
- `events.branding` JSON for colors, fonts, images, layout positions, page sections and registration field definitions

The new renderer/editor must not treat this legacy field collection as its template package contract. A compatibility adapter may translate a new published site version into the minimum platform registration projection, but the engine itself should only receive the new versioned declarative package and validated content.

### 18.2 Current route/navigation limitation

The inspected `main.jsx` uses local React state for internal views and pathname checks for public event routes. The workspace tab is passed from parent state, but the inspected route handling did not establish a complete browser-history stack for internal navigation. The replacement app shell should define explicit navigation/history behavior and test Android back-button behavior, rather than carrying over the current implicit state transitions.

### 18.3 Important publishing verification requirement

The organizer workspace currently attempts a direct `events.status = published` update. Earlier migration history includes owner-review and organizer-direct-publication rules. Therefore do not infer the effective policy from this UI code. Before implementing the new publishing adapter, replay the ordered migrations and inspect the live Testing001 policy/function state with read-only queries. No database change is authorized.

## 19. Updated Phase 1 checklist

- [x] Identify primary app entry and direct imports from `main.jsx`.
- [x] Identify direct legacy dependencies in `OrganizerWorkspace.jsx`.
- [x] Identify owner panel child components and protected service responsibilities.
- [x] Identify the legacy template-selection → pending localStorage → provisioning RPC → organizer workspace flow.
- [x] Identify the existing public organizer/event slug route and its relationship to event identity.
- [x] Identify legacy event template fields and branding JSON currently written by the editor.
- [ ] Complete transitive source import graph, including lazy/dynamic imports and all CSS imports.
- [ ] Complete CSS selector ownership and cascade map across every stylesheet.
- [ ] Complete ordered migration replay analysis and effective publication-policy verification.
- [ ] Inspect complete Edge Function request validation and failure compensation paths.
- [ ] Inventory all browser-level tests and all CI/deployment environment assumptions.
- [ ] Produce final reviewed file-by-file migration sequence and rollback plan.

The checked boxes mean only that these specific source-level relationships were observed. They do not indicate that a migration, test, or runtime behavior has been implemented or verified.


## 20. CSS cascade audit — first-pass measurements

A selector-level scan of the seven principal stylesheets on main produced these approximate rule counts (the scanner counts selector blocks and may count grouped selectors as one block):

| Stylesheet | Selector blocks | Observed ownership |
|---|---:|---|
| styles.css | 954 | Global reset, public homepage/event UI, legacy template gallery and workspace/demo elements |
| workspace.css | 1,366 | Predominantly legacy organizer workspace/editor, form, preview and dashboard |
| company-brand-colors.css | 1,394 | Broad authenticated-platform text, control, card and theme overrides |
| experience-redesign.css | 250 | Legacy workspace/editor and owner dashboard redesign |
| complete-visual-replacement.css | 331 | Broad platform, account, owner, public template and workspace overrides; includes root/global rules |
| tactile-design-system.css | 488 | Public experience plus authenticated surfaces; includes root/global and broad app-scoped rules |
| header-auth-polish.css | 45 | Header/account-brand styling |

This is a static first pass, not a complete CSS parser or proof of which selectors win at runtime. It confirms that simply excluding `workspace.css` is insufficient: the entry point imports several broad style layers that also target workspace and template surfaces.

### CSS extraction rules

1. New template studio and renderer must import none of the seven legacy/global stylesheets above.
2. The new studio owns its reset, font stack, tokens and components under a dedicated root namespace.
3. The public website renderer owns a separate root namespace and may only emit validated token values and component styles.
4. Platform owner/account/core shell styles must be audited and preserved separately from template visuals.
5. No blanket copying of `company-brand-colors.css`, `complete-visual-replacement.css` or `tactile-design-system.css` into the new app. Extract only reviewed token values and specific reusable patterns.
6. The dark global palette currently in `styles.css` is not the visual foundation for the new studio.

### CSS audit still open

- Trace stylesheet import order and runtime entry loading, including styles imported from components.
- Build a selector ownership list for public home, live event page, auth/account, owner panel, organizer workspace, old editor, old preview and template gallery.
- Identify duplicate/conflicting declarations and specificity layers.
- Add a new-system test that fails if any legacy/global stylesheet is imported by studio or renderer entry points.


## 21. Publication migration sequence — conflict resolved from source

The ordered migration files were inspected to resolve the earlier uncertainty:

1. `20261027055827_owner_event_publication_review.sql` defines an owner review RPC and a publication guard.
2. `20261027160251_enforce_owner_only_event_publication.sql` adds an owner-only publication-transition trigger.
3. `20261104140000_organizer_direct_event_publication.sql` later replaces the publication authorization function with a SECURITY DEFINER implementation that permits either the platform owner or the authenticated owning organizer, provided the organizer workspace is approved. It writes an organizer-publication audit record and sets `published_at`.
4. The same later migration removes the older `guard_event_publication` trigger and replaces the delegated event update guard so an owning organizer's status transition can reach the dedicated publication authorization trigger.

**Source-level conclusion:** the latest migration in the inspected main tree intentionally changes the earlier owner-only rule to allow an approved owning organizer to publish their own event. The owner-review RPC remains available for platform administration. This is now clearer from migration order; the effective live Testing001/Production state still requires a read-only database verification before designing or deploying any replacement publication adapter.

The new publishing service must preserve:
- Authenticated ownership of the organizer and event.
- Approved organizer status.
- Platform-owner administrative path.
- Audit logging for organizer publication.
- Existing event identity required by public registration.
- No bypass through client-side status changes or template renderer code.

No migration or database query was run against either Supabase environment by this documentation update.


## 22. Direct source import graph — expanded

The current `main` snapshot has 20 tracked JS/JSX/CSS files under `src/`. The direct static import edges are:

```text
index.html
└── src/main.jsx
    ├── OwnerPanel.jsx
    │   ├── OwnerEventReview.jsx
    │   ├── OwnerAuditLog.jsx
    │   └── OrganizerAccessPanel.jsx
    ├── OrganizerWorkspace.jsx
    │   └── ArcticWinterOrganizerDashboard.jsx
    │       └── arctic-winter-organizer-dashboard.css
    ├── CompanyHome.jsx
    ├── WinterLevelOnePreview.jsx
    │   └── arctic-winter-level-one.css
    ├── services/supabase/client.js
    ├── tactile-design-system.css
    ├── complete-visual-replacement.css
    ├── company-brand-colors.css
    └── header-auth-polish.css
```

Third-party imports omitted from this graph include React, React DOM and lucide-react. No dynamic `import()` calls were found in these direct entry/component import lists during this pass. This is a static source scan, not a production bundle graph.

### 22.1 Stylesheet reachability distinction

- Directly loaded by `main.jsx`: `tactile-design-system.css`, `complete-visual-replacement.css`, `company-brand-colors.css`, `header-auth-polish.css`.
- Loaded through legacy template components: `arctic-winter-level-one.css`, `arctic-winter-organizer-dashboard.css`.
- Present in repository but not found as a direct static import in the inspected component graph: `styles.css`, `workspace.css`, `experience-redesign.css`, `organizer-access.css`.
- `styles.css` imports the Barlow Condensed Google Fonts stylesheet. Its runtime use must not be assumed merely because the file exists.
- The release/auth source-check scripts read some CSS files directly, which is test-time coupling, not browser runtime loading.

This distinction matters: deleting an apparently unused stylesheet can still break source-level tests or other build/runtime references not captured by this static graph. Verify all references before retirement.

## 23. Release and security test coupling

Current `npm run test:release` chains four Node source-check scripts. It is not a browser automation suite.

| Checker | Current responsibility | Replacement treatment |
|---|---|---|
| `check-release-invariants.mjs` | Large cross-cutting release, backend, workspace, template and preview invariants | Split into protected-core invariants and new-system invariants; preserve every security check. |
| `check-auth-routing.mjs` | Auth lifecycle/routing, stylesheet order, owner/workspace route assumptions, account deletion and privacy source assertions | Preserve auth, MFA, privacy and account lifecycle tests; replace old UI and CSS assumptions with new shell contract tests. |
| `check-tactile-ui.mjs` | Public home design and existing template gallery navigation | Keep only approved company-home requirements; rewrite template-navigation assertions for new catalogue. |
| `check-level-one-preview.mjs` | Explicit legacy BGMI/Free Fire Level 1 preview and Arctic dashboard behavior | Quarantine with legacy system; replace with new package/renderer/editor/publication contract tests before legacy retirement. |

The SQL suite `supabase/tests/registration_privacy.test.sql` contains 92 pgTAP assertions with synthetic fixture identities. It covers registration privacy, organizer boundaries, payment review, provisioning, draft deletion, quota/finance controls and policy/function privileges. It is explicitly designed for an isolated local database; it is not evidence that Testing001 or Production was queried during this audit.

The SQL suite `supabase/tests/owner_mfa.test.sql` contains four pgTAP assertions for the current platform-owner helper and owner publication-review path. It currently treats both AAL1 and AAL2 owner JWTs as authorized; do not describe it as proof of AAL2 enforcement. Preserve it as part of the protected owner/auth service contract.

## 24. Migration inventory — grouped by protected capability

The current main tree contains 36 ordered SQL migration files. The filename-level grouping is:

- Foundation, event/registration tables and indexes: `20261027053304`, `20261027053457`.
- Public registration endpoint, private evidence storage and rate limiting: `20261027054121`, `20261027054709`.
- Owner application and event review: `20261027054910`, `20261027055827`.
- Registration/payment transition hardening: `20261027084200`, `20261027085931`, `20261027091337`, `20261027160524`, `20261030060000`.
- Organizer applications, status, access and delegated event access: `20261027090326`, `20261027093721`, `20261027093744`, `20261027093958`, `20261027114654`, `20261027131918`, `20261027150621`, `20261027160359`, `20261027161230`, `20261027161935`.
- Registration custom fields and privacy: `20261027123127`, `20261030043305`.
- Consultation inbox: `20261027093721`, `20261027093744`, `20261027093958`.
- Account deletion, anonymous-access restrictions and suspension: `20261030090000`, `20261030100000`, `20261030110000`.
- Pilot plans, quotas and finance ledger: `20261031085940`, `20261031090230`, `20261031090452`, `20261104150000`.
- Platform-owner MFA/login: `20261031100000`, `20261101090000`.
- Draft lifecycle/provisioning and organizer publication: `20261104120000`, `20261104130000`, `20261104140000`.

This is a filename-level inventory, not a complete SQL semantic review. Some migrations touch multiple capabilities, and later migrations replace earlier policies/functions. The new system must not create a parallel auth, organizer, registration, payment, finance or quota model. A complete table-by-table and function-by-function migration replay remains a Phase 1 gate.

## 25. Important boundary discovered

The existing `OrganizerWorkspace.jsx` is the only direct path from the authenticated app shell into the legacy template-specific organizer dashboard. It also owns registration/payment presentation and data operations. Therefore the new system must not import it, but a replacement must be introduced only after protected organizer/event/registration/payment service contracts have been extracted and independently tested. The existing UI cannot be deleted first, and the core data services cannot be reimplemented casually inside the new renderer.


## 26. Live Testing001 read-only verification — 2026-11-10

The Testing001 project `vctyqqzedytovfsayqae` was queried using read-only catalog and policy queries. No data or schema was changed.

### 26.1 Applied migration history

Testing001 reports 44 applied migration versions. In addition to the original Company-001 foundation and security migrations, its applied history includes six Business Starter migrations from 2026-11-08 through 2026-11-10:

- `business_starter_enquiries_and_provisioning`
- `harden_business_starter_provisioning_validation`
- `index_business_enquiries_event_owner_fk`
- `correct_business_enquiry_email_validation`
- `isolate_business_enquiry_rate_limits`
- `allow_business_enquiry_email_or_phone`

The live migration ledger must be reconciled against the exact current repository migration filenames and checksums before any future migration deployment. Do not assume Testing001 is exactly represented by an older repository snapshot or by a branch's migration directory.

### 26.2 Effective event publication controls observed

The live database has these non-internal event triggers:

- `enforce_event_publication_owner` → `private.enforce_event_publication_owner()`
- `guard_delegated_event_update` → `private.guard_delegated_event_update()`

The active publication function requires either the platform owner or the authenticated owning organizer. For an organizer, it locks/reads the matching organizer row, requires status `approved`, records `event_published_by_organizer` in `audit_logs`, and sets `published_at`.

The delegated-update guard prevents a delegated editor from changing event status and prevents event ownership transfer except through the platform-owner path. The RLS policy separately allows a delegated editor with `editor` access to edit permitted event fields.

The older function `private.guard_event_publication()` still exists in the database catalog but is not attached to an active event trigger in the observed trigger list. It is therefore not the active publication gate in this live snapshot. Do not confuse a remaining function definition with an active trigger.

### 26.3 Live grants and service boundaries

Read-only privilege checks observed:

- `private.can_access_event(uuid)` and `private.can_edit_event(uuid)` are executable by authenticated users and not anon.
- `public.provision_organizer_template_draft(...)` is executable by authenticated users, but it is the legacy esports-template provisioning API and must not be called by the new system.
- `public.review_event_publication(...)` and `public.review_registration_payment(...)` are executable by authenticated users, with authorization enforced inside their SECURITY DEFINER bodies.
- The old `private.guard_event_publication()` function is not directly executable by anon, authenticated or service_role; it is a trigger function definition.

### 26.4 Live RLS observations

The observed Testing001 policies confirm:
- Anonymous event reads are limited to published events.
- Authenticated event reads include published events, AAL2 platform owners and users with authorized event access.
- Event update requires AAL2 platform-owner access or `private.can_edit_event`, with an approved-organizer check in the resulting row.
- Registration reads require an active account, event access and the owning approved organizer; platform owners are explicitly excluded.
- Payment-evidence metadata reads require an active account and owning approved organizer; platform owners are explicitly excluded.
- Storage object reads for the `payment-evidence` bucket require the same active owning-organizer boundary; public access is not granted by the observed policy.

These are catalog/policy observations only. They do not prove end-to-end browser behavior, Edge Function correctness or absence of every possible privilege path.

### 26.5 New architecture implications

1. New publishing must preserve the active trigger's organizer-owner/platform-owner authorization, approved status check, audit record and published timestamp.
2. Delegated editors may edit allowed content but must not be allowed to publish or change status unless a separately reviewed authorization contract explicitly changes that rule.
3. Payment review/evidence access must remain on the protected platform service path; do not widen it to template code or renderer.
4. The new site draft workflow must not call `provision_organizer_template_draft`.
5. The existence of old template fields and old provisioning functions in Testing001 is a compatibility fact, not an invitation to make the new renderer depend on them.
6. Before implementation, compare the live migration ledger to repository migration versions and inspect the six Business Starter migration definitions in order. Keep all these queries read-only.

### 26.6 Verification boundary

This read-only check was run against Testing001 only. Production Supabase `zkzgkovwktljfuuuhivk` was not queried. No SQL writes, migrations, policy changes, Edge Function deploys, source edits, PR changes or Worker deploys were performed by the verification itself.


## 27. Historical migration-ledger drift — status superseded by user direction

> **Historical note only (10 November 2026):** the source-recovery requirement and its status as a blocker to designing a new migration are superseded by section 33 and the user's explicit direction. Do not continue recovering or reconstructing the missing historical migration. If the approved replacement requires schema changes, author a new forward-only migration with a new unique timestamp. The observed ledger drift remains a reason not to run an indiscriminate `supabase db push` from current `main`; it does not prevent designing a separately reviewed additive migration.

A direct comparison of the Testing001 migration ledger (44 entries) with the current GitHub `main` tree (37 migration files) found **seven applied Testing001 migrations whose migration filenames are absent from the current main migration directory**:

- `isolated_testing_profile_demo`
- `business_starter_enquiries_and_provisioning`
- `harden_business_starter_provisioning_validation`
- `index_business_enquiry_event_owner_fk`
- `correct_business_enquiry_email_validation`
- `isolate_business_enquiry_rate_limits`
- `allow_business_enquiry_email_or_phone`

The live database also contains the `business_enquiries` table and its event/organizer relationship. The corresponding migration source files were not present in the 37-file `main` migration listing at the time of this check.

**This is a deployment blocker, not a reason to drop or recreate anything.** Do not run `supabase db push`, reset, repair migration history, or deploy a migration batch from current `main` to Testing001 until the missing migration source and intended branch history are reconciled. Do not synthesize replacement migrations from the live schema. First locate the original migration source/commit, inspect exact SQL and dependencies, compare checksums/content, then agree on a non-destructive reconciliation plan.

This drift is separate from the template-system replacement and must be resolved before using Testing001 as a reliable migration rehearsal environment.

No database or repository migration files were changed by this comparison.


## 28. Historical source-recovery investigation — closed

> **Superseded:** the following records what was found during the earlier historical investigation only. The user has explicitly closed this recovery task. Do not resume it, do not fabricate the missing SQL, and do not make recovery a prerequisite for the new system. New schema work must use a new forward-only migration after design approval.

The missing migration-source investigation found historical branch copies:

- `feature/testing-profile-isolated-demo-20261104` contains `20261104160000_isolated_testing_profile_demo.sql`.
- `feat/business-starter-isolated-app-20261110`, `fix/business-starter-workspace-isolation-20261109`, `manager/business-starter-phase-review-20261110`, `manager04/business-starter-end-to-end-20261108`, and `preview/business-starter-isolated-build-20261109` contain the first five Business Starter migration files:
  - `20261108155706_business_starter_enquiries_and_provisioning.sql`
  - `20261108155723_harden_business_starter_provisioning_validation.sql`
  - `20261108155744_index_business_enquiries_event_owner_fk.sql`
  - `20261108160442_correct_business_enquiry_email_validation.sql`
  - `20261108160558_isolate_business_enquiry_rate_limits.sql`

The final applied Testing001 migration `allow_business_enquiry_email_or_phone` (version `20261110084143`) was not present in those candidate branch migration directories or current `main`. Its original source/commit remains unresolved. Do not reconstruct it from the live function/table state.

This narrows the source-recovery gap but does not clear the deployment blocker. Before any migration operation, recover the sixth Business Starter migration's original source, compare all recovered migration files with the Testing001 ledger and determine the intended canonical branch. The historical branch copies are evidence for locating source, not authorization to merge those branches wholesale.


## 29. Fresh Business Starter release and Edge Function read-back — 2026-11-10

A fresh read-only GitHub/Supabase check clarifies the current Business Starter status. Keep this separate from the full template-system replacement architecture.

### 29.1 Preview application integration

- PR #271, `Add isolated Business Starter application and Preview build`, is **closed and merged** into `preview/clean-production-mirror-20261105` at merge commit `4c056a43d5b3ece850a43b9725b98f1478d91fd4`.
- Its changed-file list includes a dedicated `business-starter-app.html`, `src/BusinessStarterApp.jsx`, dedicated CSS/Vite config, package script and source-isolation checker.
- This is a separate Business Starter app artifact. It does not mean the full template-system replacement described in this document is complete or integrated.
- PR #271's own description records that the build and CircleCI checks passed, but authenticated Testing001 browser/device end-to-end testing and independent Preview Worker version read-back remained outstanding.
- No Production `main`, Production Worker or Production Supabase change is implied by this Preview-branch merge.

### 29.2 Live Testing001 Edge Function read-back

A fresh read-only Supabase function inventory confirms `submit-business-enquiry` is currently ACTIVE at version 4, with `verify_jwt=false`. The deployed source was retrieved and inspected. It:
- restricts browser CORS responses to the Preview Worker origin and listed localhost origins;
- limits request body size and validates the submitted contact details;
- uses a dedicated `RATE_LIMIT_PEPPER` for HMAC hashing of client IP identifiers;
- calls `consume_business_enquiry_rate_limit` before event lookup;
- accepts only published `business-starter` events belonging to approved organizers whose accounts are active;
- inserts only into `business_enquiries`, not `registrations` or payment-evidence tables.

The source returns 503 when the rate-limit pepper is missing/invalid or the rate-limit RPC fails. A successful function inventory/source read-back does **not** prove that the secret is configured or that a real browser POST, CORS preflight, rate-limit threshold, insertion, and owner-only inbox work end-to-end. Those remain explicit QA checks. Do not expose or copy secret values into documentation.

### 29.3 Historical migration source reconciliation status — no longer an active task

> **Superseded by the user's 10 November direction:** retain the following only as a record of the old ledger mismatch. Do not recover the source. Any future schema change for the replacement must be delivered in a new migration with a new timestamp; do not rewrite or reuse the missing historical version.

The current repository `main` tree has 37 migration files. Testing001 has 44 applied migration records. Six of the seven migration names absent from current `main` have original source files located on historical branches (one Testing Profile migration and five Business Starter migrations). The five Business Starter migration files are present in PR #257's changed-file list. The Testing Profile migration is present on `feature/testing-profile-isolated-demo-20261104`.

The remaining unresolved source is the sixth Business Starter migration:
`20261110084143_allow_business_enquiry_email_or_phone`.

It is not in PR #257's changed-file list, PR #271's changed-file list, or the inspected historical Business Starter branch migration directories. Its exact SQL and original authoring commit remain unlocated. This migration was applied in Testing001 according to the live migration ledger. **Do not reconstruct it from the resulting database schema/function behavior.**

Before any future migration deployment or migration-history repair:
1. locate the original source/commit or authoritative deployment artifact for `20261110084143`;
2. compare its exact SQL with the applied Testing001 effect;
3. reconcile the full migration ledger with the chosen canonical source branch;
4. inspect all dependencies and rollback implications;
5. obtain explicit approval before any database operation.

No migration was applied, repaired or changed during this audit.


## 30. PR #271 source-boundary review against the replacement architecture

A direct source read of the merged Preview branch's `src/BusinessStarterApp.jsx` and `src/BusinessStarterPublicSite.jsx` confirms the following:

- The standalone app does not import `OrganizerWorkspace`, `ArcticWinterOrganizerDashboard`, or `WinterLevelOnePreview`; its direct imports are React, icons, `BusinessStarterPublicSite`, the shared Supabase client, and its own stylesheet.
- It uses the dedicated `provision_business_starter_draft` RPC, not the old esports-only `provision_organizer_template_draft` RPC.
- Its data path still uses `events.template_key = 'business-starter'` and stores editable content in `events.branding.businessStarter`, with other event columns such as `title`, `description` and `rules`.
- It directly queries `profiles`, `organizers`, `events`, and `business_enquiries` through the shared Supabase client.

This is a useful isolated Business Starter application boundary, but it is **not** the new declarative template package architecture. In particular, its current `template_key` / `branding.businessStarter` event data model remains a Business Starter-specific compatibility format, not an approved general-purpose template package contract. Do not promote this implementation as the replacement engine or expand it into the new renderer/editor architecture without a separate adapter and data-contract review.

The shared Supabase client is an existing protected platform integration; the new generic renderer must not import it. A dedicated app may call reviewed platform services, but data access should ultimately move behind narrow typed service contracts rather than allowing future template components to issue arbitrary database queries.

This source review was read-only. No app source or database was modified.


## 31. Business enquiry contract review — one confirmed UI/backend mismatch

Read-only inspection of the five recovered Business Starter migration files and live Testing001 catalog confirms:

- `business_enquiries.phone` and `business_enquiries.email` are both NOT NULL with empty-string defaults.
- Phone accepts an empty string or a bounded phone value; email accepts an empty string or a bounded email-like value.
- The table has a restrictive composite FK to `events(id, organizer_id)`.
- Authenticated users receive SELECT access and column-level UPDATE only for `status`; owner RLS policies restrict both reads and status updates to the owning organizer.
- `service_role` has the insert path used by the public Edge Function; anon/authenticated do not receive direct INSERT privilege.
- The private rate-limit table has a composite primary key `(ip_hash, window_start)`, RLS enabled and no client-facing policies. The rate-limit RPC is executable by service_role only.

**Confirmed mismatch:** the deployed `submit-business-enquiry` Edge Function accepts either phone or email (it rejects only when both are empty), and the live database schema supports either field. However, `BusinessStarterPublicSite.jsx` currently marks the phone input as HTML `required` while email is labelled optional. Therefore the public browser form cannot submit an email-only enquiry even though the backend/database contract now allows it. This likely defeats the purpose of the applied `allow_business_enquiry_email_or_phone` migration for browser users.

This is a source-level finding, not a live POST test. No source change was made. Before release, update the public form validation so at least one contact method is required (phone OR email), keep server-side validation authoritative, and add browser tests for phone-only, email-only, both, and neither. This can be corrected in the isolated Business Starter app without changing protected registration/payment services or the database.

The exact sixth migration source remains missing; the live constraints are evidence of its effect, not a substitute for its original SQL.


## 32. CSS cascade audit — confirmed legacy dark canvas source

**Audit source:** read-only inspection of `main` at commit `a72d5a630b65ba71035c3dbfd77e9c4be5116b1e` on 10 November 2026. No CSS or application source was changed.

### Confirmed stylesheet import/dependency map

- `src/main.jsx` imports `styles.css`, `experience-redesign.css`, `tactile-design-system.css`, `complete-visual-replacement.css`, `company-brand-colors.css`, and `header-auth-polish.css`.
- `src/OrganizerWorkspace.jsx` additionally imports `workspace.css` and `experience-redesign.css`, and imports the legacy `ArcticWinterOrganizerDashboard.jsx` component.
- `src/OwnerPanel.jsx` also imports `experience-redesign.css`.
- The old template/preview stylesheet `arctic-winter-level-one.css` is imported by `WinterLevelOnePreview.jsx`.
- `src/styles.css` defines a global dark root palette (`#090b12`, `#11141e`, etc.) and applies it to `body`. `tactile-design-system.css` and `complete-visual-replacement.css` each also define global `:root` tokens. These competing global token layers are a cross-application coupling risk even where later app-scoped rules override them.

### Direct cause of the dark editor preview

The current event editor's preview element is explicitly rendered as `workspace-live-preview` inside `OrganizerWorkspace.jsx`. The dark appearance is not merely a background overlay:

1. `workspace.css` defines the preview container as `background:#0b0d14`, its hero as a dark gradient, and its inner facts/details/form surfaces as dark surfaces.
2. `experience-redesign.css` applies a second dark gradient to `.workspace-live-preview`, dark card styling, and additional dark hero/form/rules styling in `.workspace-website-canvas-mode`.
3. `workspace.css` later includes a specific dark event-artwork block around lines 1467–1485, with `!important` dark backgrounds for the preview and hero.
4. `company-brand-colors.css` contains a light preview treatment for the non-visual builder (`.workspace-builder:not(.workspace-website-canvas-mode)`) around lines 3718 onward, but explicitly says in its visual-editor section that “the event artwork below them is not recolored.” That section lightens the editor controls while preserving the dark preview artwork.
5. The broad platform text-contrast selectors in `company-brand-colors.css` explicitly exclude `.workspace-live-preview` and its descendants. This is intentional isolation of event artwork, but it also means those platform-wide readability corrections cannot fix dark preview descendants.

**Conclusion:** the dark canvas is primarily a legacy design decision encoded directly in the preview/editor styles, not a single accidental overlay or a missing generic text-colour declaration. Repeated tweaks to the outer platform palette will not reliably fix it. The replacement must own a fresh preview renderer and a dedicated, scoped stylesheet; it must not import or reuse `workspace.css`, `experience-redesign.css`, `company-brand-colors.css`, or Arctic legacy styles as its design foundation.

### Additional cascade risk

- `company-brand-colors.css` is 5,690 lines and includes multiple successive platform-wide contrast passes and 225 selector occurrences containing `.workspace-website-canvas-mode` in the inspected version. It mixes global platform text correction, editor controls, non-visual builder preview styling, and visual-editor styling in one file.
- `workspace.css` is 2,625 lines and mixes the organiser workspace, legacy editor, preview artwork, mobile layout, and other workspace modules.
- `experience-redesign.css` is 390 lines and contains dark workspace, dashboard, owner-console, and editor-canvas styling, including high-specificity declarations with `!important`.
- Static selector-to-JSX matching found a number of CSS classes not directly present as literal class names in JSX. These may be generated dynamically, legacy, or content-dependent; they are **not** classified as dead CSS without runtime and dynamic-class tracing.

### Safe disposition

Do not patch the legacy dark preview as a shortcut to the new-system replacement. Keep existing production and Testing001 behaviour unchanged while architecture work continues. The new renderer should define its own light/dark-independent design tokens and explicit template-owned artwork rules, with editor chrome and customer website artwork separated as distinct layers. Runtime screenshots and browser computed-style traces are still required before claiming any live visual issue is fixed.

## 33. Migration-source recovery decision superseded by user direction

On 10 November 2026 the user explicitly directed that recovery of the missing historical migration is not required; if a schema change is needed, create a new migration.

This supersedes earlier instructions in sections 27–31 and older continuity notes that made recovery of the original sixth migration a prerequisite. The missing historical source must not be fabricated or reverse-engineered. If the replacement requires a database change:

- First inspect the current Testing001 schema, constraints, indexes, functions, grants, RLS and migration ledger read-only.
- Design a new, forward-only migration with a new unique timestamp and a clear purpose; do not reuse the missing historical version/name or rewrite migration history.
- Include preservation and security tests for registrations, payment records/evidence, organizer ownership, publication controls and RLS as applicable.
- Prepare a tested rollback/recovery plan. Never assume destructive rollback is safe for live data.
- Do not apply the migration to Testing001 or Production without the user's explicit approval. Production remains protected and untouched.

No migration was created or applied during this audit.


## 34. Protected platform service contract inventory

**Audit source:** read-only source inspection of `main` at `a72d5a630b65ba71035c3dbfd77e9c4be5116b1e`. This is an inventory of current UI/backend touchpoints, not a proposal to retain the old UI. No source or database changes were made.

| Current source | Current data/service touchpoints | Replacement boundary |
|---|---|---|
| `src/main.jsx` | Supabase Auth session/sign-up/sign-in/OAuth/update/sign-out; `profiles` role/profile reads and writes; `organizers`; `organizer_applications`; `delete-account` Edge Function; legacy `provision_organizer_template_draft` RPC | Keep identity, profile, organizer ownership and application status in protected platform services. Account deletion stays in the existing secure lifecycle path. The legacy template provisioning RPC is prohibited for the new system; create a separately reviewed site-draft provisioning contract if needed. |
| `src/OrganizerWorkspace.jsx` | Reads `organizers`, `events`, `registrations` and nested payment-evidence metadata; creates/updates `events`; direct publication status update; direct permanent draft deletion; `review_registration_payment` RPC; `view-payment-evidence` Edge Function | New site service may persist site content against a stable platform event identity, but must not own participant/payment data. Publication must rely on the current server-enforced owner/approved-organizer checks and audit behaviour. Payment review and evidence access remain server-controlled. Default removal is archive, not hard delete. |
| `src/OwnerPanel.jsx` | Reads `profiles`, `organizer_applications`, `organizers`, `events`, `consultation_requests`; `review_organizer_application` RPC; `manage-user-accounts` Edge Function; consultation status updates | Preserve owner authorization, MFA/AAL2 requirements where applicable, audited application decisions, account lifecycle and consultation handling. Do not recreate owner authority in template packages. |
| `src/OwnerEventReview.jsx` | `review_event_publication` RPC | Keep publication review in the protected owner governance service; no template component may approve itself. |
| `src/OrganizerAccessPanel.jsx` | Reads `organizers`, `events`, `organizer_event_access`; updates organizer status; grants/revokes delegated event access; writes `audit_logs` | Preserve delegated access, suspension boundaries and audit records. The new editor may consume a scoped capability result but must not define its own access rules. |
| `src/OwnerAuditLog.jsx` | Owner audit history | Keep audit history in the protected platform layer and preserve its access policy. |
| `src/CompanyHome.jsx` | Public landing/contact journey; no direct Supabase table/RPC call found in the inspected source | Keep public company/contact journey separate from the template runtime. |

### Required proposed service boundaries

These are logical interfaces to design and test; they are not claims that these services already exist as modules:

1. **Identity and session service** — current user/session, role resolution, account lifecycle and authentication state.
2. **Organizer and access service** — organizer identity, approval/suspension, ownership and delegated event permissions.
3. **Site persistence/publication service** — create/read/update/archive site content while preserving the stable event/organizer identity and invoking only approved publication operations.
4. **Registration service** — public submission and organizer-scoped response retrieval through the existing secure backend contract.
5. **Payment service** — audited payment-state decisions and short-lived private evidence access through existing RPC/Edge Function paths.
6. **Owner governance service** — organizer application decisions, event publication review, account administration and owner audit.
7. **Audit service** — record security-relevant ownership, access, publication and moderation actions without silently swallowing audit failures.

The new template package, renderer, editor and dashboard modules must call a narrow typed platform adapter. They must not import the Supabase client, carry user credentials, write protected tables directly, or implement authorization locally. The adapter must validate inputs and preserve server-side RLS, triggers, RPC authorization and Edge Function checks.

### Event identity and deletion safety

The current `main` workspace contains a direct `events.delete()` path for drafts. Testing001's observed restrictive event-to-registration and registration-to-payment-evidence foreign keys mean a site/event cannot safely be treated as an isolated template document. The new system must preserve event identity and all related registration/payment records. Archive/unpublish should be the normal lifecycle action. Hard deletion must not be exposed as a normal template/dashboard operation; any exceptional purge requires a separate explicit approval, verified absence/retention handling for dependent records, backup/recovery planning and a reviewed server-side process.

### Important implementation constraint

The current UI directly updates `events.status` to `published`; Testing001 has active database triggers and RLS enforcing organizer approval/ownership and publication auditing. Do not bypass or weaken these controls. The new service contract must be tested against the effective deployed Testing001 policy/trigger behaviour, not inferred only from historical migrations. Payment and evidence controls must similarly remain server-authoritative.

No protected service was extracted or changed during this read-only inventory. The next design step is to specify request/response types, authorization expectations, error semantics and contract tests for each boundary before implementation begins.


## 35. Current-main file disposition matrix

**Inventory source:** complete recursive Git tree of `main` at `a72d5a630b65ba71035c3dbfd77e9c4be5116b1e`, plus import inspection of all 20 files under `src/`. This matrix is a planning disposition, not an instruction to delete files now.

| File | Current responsibility / coupling | Planned disposition |
|---|---|---|
| `src/main.jsx` | Main app shell, routing, auth/session resolution, profile/organizer onboarding, legacy template draft provisioning, public event route | Retain as platform entry initially; extract auth/routing/onboarding contracts. Remove old template-selection and legacy provisioning flow only when replacement routes are ready. Do not delete the file. |
| `src/OrganizerWorkspace.jsx` | Mixed organizer dashboard, My Sites, legacy template selection, event form/editor/preview, registrations, payment review/evidence | Split protected registration/payment/site-service responsibilities from template UI. Replace all template-related workspace/dashboard/editor/preview/draft state. Do not delete the whole file until protected modules are extracted and verified. |
| `src/CompanyHome.jsx` | Public company landing/contact experience; no direct Supabase table/RPC call found | Retain as separate company-home experience; do not make it part of the template runtime. |
| `src/OwnerPanel.jsx` | Protected platform-owner console, applications, organizer status, consultation requests, account controls | Retain core governance; extract service calls and replace/re-scope styling independently of the new template engine. |
| `src/OwnerEventReview.jsx` | Owner publication-review interface | Retain protected governance UI/service boundary; do not let template packages make review decisions. |
| `src/OwnerAuditLog.jsx` | Owner audit history | Retain protected audit capability and policy. |
| `src/OrganizerAccessPanel.jsx` | Organizer suspension and delegated event access management | Retain protected access capability; separate it from template dashboard modules. |
| `src/ArcticWinterOrganizerDashboard.jsx` | Template-specific Arctic operations dashboard imported by legacy OrganizerWorkspace | Legacy template UI; isolate and remove its imports from the replacement. Retire only after no runtime/source dependency remains and verification/user approval is complete. |
| `src/WinterLevelOnePreview.jsx` | Legacy Arctic/Winter template preview | Legacy renderer/preview; do not reuse. Retire only after replacement parity and dependency verification. |
| `src/arctic-winter-level-one.css` | Legacy template artwork, preview and page styling | Legacy template CSS; do not import into new renderer. |
| `src/arctic-winter-organizer-dashboard.css` | Template-specific dashboard styling | Legacy template CSS; do not import into new dashboard modules. |
| `src/workspace.css` | 2,625-line mixed workspace/editor/preview CSS | Split or replace. Do not use as new studio foundation; preserve only explicitly reviewed protected-core styles during transition. |
| `src/experience-redesign.css` | Dark workspace, owner console and editor-canvas styling | Replace with separately scoped core-platform and new-studio styles; no reuse of its legacy canvas treatment. |
| `src/company-brand-colors.css` | 5,690-line mixed platform, editor, preview and contrast override cascade | Replace/split into scoped design tokens and component styles after dependency map. Do not add another appended override pass. |
| `src/styles.css` | Global dark root/body defaults, base resets and broad legacy public-event styling | Reduce to a minimal neutral reset; move public-event rendering styles into an isolated renderer-owned stylesheet. |
| `src/tactile-design-system.css` | Global root tokens plus public homepage and platform tactile styles | Preserve public homepage appearance only through a scoped home stylesheet; move shared tokens out of global `:root`. Do not use as the template package design system. |
| `src/complete-visual-replacement.css` | Global root tokens/resets and broad platform visual rules | Replace with explicit scoped platform styles; remove competing global token ownership after dependent views are migrated. |
| `src/header-auth-polish.css` | Account/header presentation | Move into a scoped account/platform stylesheet and verify retained auth routes. |
| `src/organizer-access.css` | Small organizer access-panel stylesheet | Retain or restyle alongside the protected access module; never couple it to template packages. |
| `src/services/supabase/client.js` | Shared Supabase client and public configuration | Retain as protected platform infrastructure. New renderer/editor/template package must not import it; only the typed platform adapter may use approved client operations. |
| `index.html`, `vite.config.js`, `package.json` | Main application entry and shared build configuration | Keep one approved Company-001 application entry. Do not replace root `index.html` with a prototype entry as PR #281 currently proposes. Add isolated build targets only if they preserve the main platform entry and do not create deployment/environment ambiguity. |

### Removal gate

No legacy file is deleted merely because it is marked “legacy” in this matrix. Before any retirement, prove by import graph, route graph, runtime checks and build checks that the new system has zero dependency on it; prove protected platform capabilities still work; verify registration/payment data preservation; and obtain explicit user approval. The matrix must be updated when actual extraction changes the responsibility of a file.


## 36. Testing001 site-content and versioning data-model assessment

**Source:** read-only live schema inventory of Testing001 project `vctyqqzedytovfsayqae`, public and private schemas, 10 November 2026. No SQL writes, migrations or data changes were performed.

### Existing durable event and participant relationship

- `public.events` is the durable organizer-owned event/site record. It currently has event-specific columns such as `template_key`, title, slug, category, description, rules, pricing, schedule, payment instructions, public QR URL, `branding jsonb`, status and publication timestamps.
- Event status currently permits `draft`, `pending_review`, `published`, `closed` and `archived`.
- `public.registrations` references `events.id` and also enforces the event/organizer composite relationship. This preserves organizer ownership consistency.
- `public.payment_evidence` references registrations and organizers. The evidence record is therefore downstream of the durable event identity.
- These relationships make event identity a protected platform concern. A new renderer may replace the presentation/content system but must not create a parallel event identity that disconnects existing registrations or payment evidence.
- The isolated Testing Profile tables `demo_sites` and `demo_submissions` are explicitly synthetic/demo-only and separate from real organizer events. They are not the production site model and must not be repurposed for real organizer data.

### Current versioning gap

The inspected `public` and `private` table inventory contains no dedicated generic template package registry, site document version table, immutable published snapshot table, or rollback history table. The current `events.branding` JSONB field can carry structured presentation data, but by itself it does not provide a durable, auditable sequence of immutable published versions. The existing event columns are also esports/event-oriented rather than a complete generic website content contract.

### Implication for new migration design

A dedicated version-history migration is **likely required** if the approved product must support immutable published snapshots, draft revisions, and rollback while preserving the existing `events.id` identity. This is not yet a finalized schema decision. Before writing a migration, settle:

1. The canonical declarative site-document schema and its versioned template-package/manifest reference.
2. Whether a version record stores the complete validated site document or a normalized representation, and how schema migrations between document versions work.
3. How each event/site points to its current draft and currently published snapshot without breaking existing event/registration relationships.
4. How publication authorization and audit integrate with the active Testing001 event publication triggers/RLS and existing owner review RPC.
5. Retention, quota, concurrency, optimistic locking, recovery and rollback behaviour.
6. How old published events remain readable during a staged transition, including the adapter for existing public registration submission.

The likely shape is a new event-linked immutable version table plus explicit draft/published version references or an equivalent reviewed design. Do not prematurely choose column names, add a second site identity, or store participant/payment data inside a site document. The version record must not become an alternate registration or payment data store.

Per the user's 10 November direction, do not recover or reconstruct the missing historical migration. If the finalized design requires schema changes, write a **new forward-only migration with a new unique timestamp**. Test it against the actual Testing001 schema/ledger, include data-preservation and RLS/publication tests, and prepare a recovery plan. Applying it to Testing001 still requires explicit user approval; Production remains untouched.

No migration has been authored or applied. This section records an assessment and an open design requirement, not an implementation commitment.


## 37. Proposed platform adapter contract and acceptance gates

The following is a proposed boundary for implementation planning. These names are conceptual and do not represent existing deployed functions or approved SQL object names.

### Renderer-facing contract

The renderer receives a validated, serializable model only:

- Template package identifier and immutable package version.
- Validated site document/schema version.
- Explicit public-safe site content and asset references.
- A finite set of declared capabilities/sections supported by the package.
- Display mode (editor preview or public published snapshot).

The renderer does **not** receive Supabase clients, access tokens, service-role credentials, database rows containing participant/payment information, privileged owner state, arbitrary executable template scripts, or direct database functions. Editor interactions emit typed content-change events to the editor controller; they do not persist directly.

### Proposed adapter operations

| Contract | Minimum operations | Required server-side guarantees |
|---|---|---|
| Identity | `getCurrentSession`, `getCurrentProfile`, `subscribeToSession` | Supabase Auth remains source of truth; platform role is read from protected profile state; owner-only controls require current owner authorization/MFA rules. |
| Organizer access | `getOrganizerContext`, `getAccessibleSites`, `getSiteAccess` | Active account, organizer approval/suspension, ownership and delegated viewer/editor level enforced server-side/RLS. |
| Site lifecycle | `createDraft`, `getDraft`, `saveDraft`, `archiveSite`, `restoreSite` | Stable event/organizer identity; validated schema; ownership checks; optimistic concurrency; no default hard-delete. |
| Version/publish | `createVersion`, `getVersion`, `publishVersion`, `rollbackToVersion` | Immutable version records; approved organizer/owner publication rules; active publication triggers/RLS; audit record; rollback creates a new forward version rather than mutating historical snapshots. |
| Public site | `getPublishedSiteBySlug` | Return only the currently published, public-safe snapshot; never expose drafts, participant rows, evidence metadata, secrets or internal owner data. |
| Registration | `submitRegistration`, `listOrganizerResponses` | Public submission goes through validated server-side endpoint/rate limits; responses are visible only to authorized organizer access. Preserve existing event and organizer foreign keys. |
| Payments | `listPaymentRecords`, `reviewPayment`, `openPaymentEvidence` | Use existing audited `review_registration_payment` RPC and private `view-payment-evidence` Edge Function or reviewed successors; no direct client writes to payment state or public evidence URLs. |
| Governance/audit | `reviewOrganizerApplication`, `reviewPublication`, `manageAccount`, `listAuditHistory` | Existing owner-only RPC/Edge Function authorization and audit semantics remain authoritative. |

All adapter methods must return typed success/error results and distinguish authorization failure, validation failure, stale revision, unavailable service and audit failure. A successful UI message must not be shown until the server confirms the operation.

### Acceptance test matrix before any legacy retirement

1. **Identity:** signed-out, organizer, suspended organizer and platform-owner sessions resolve correctly; owner routes remain protected and MFA/AAL2 requirements are preserved.
2. **Access:** owner, organizer owner, delegated editor and delegated viewer each receive only their permitted capabilities; suspended organizer access is denied even if an old grant remains stored.
3. **Draft lifecycle:** create/save/reload/recovery works; stale concurrent edits are detected; archive/restore preserves event ID and dependent records; no hard-delete is exposed.
4. **Versioning:** saved draft changes do not mutate the published snapshot; each publish produces an immutable version and audit event; rollback creates a new version and preserves historical versions.
5. **Publication:** only an approved organizer owner or authorized platform owner can publish through the effective server controls; delegated editor cannot publish or transfer ownership; public reads expose only published content.
6. **Registration:** published site forms submit through the secure endpoint; drafts/archived sites reject public registration; validation and rate limits remain active; registrations retain the same event/organizer relationship.
7. **Payment:** organizer-scoped response list remains private; payment decisions use audited server RPC; evidence is private and only returned through short-lived signed URLs to authorized organizers.
8. **Governance/audit:** owner application review, event review, account administration, delegated access and audit history remain functional and authorization-tested.
9. **Renderer isolation:** no Supabase imports or credentials in renderer bundles; package schema rejects unknown/unsafe constructs; user content is safely rendered; preview/public route boundaries are tested.
10. **Responsive and accessibility:** phone/tablet/desktop preview parity, keyboard access, focus visibility, reduced-motion and readable contrast are tested on actual browser builds.

### Implementation sequencing

Do not begin with visual components. First freeze the typed adapter contracts and security tests; then implement the versioned document/persistence model; then renderer and editor; then dashboard modules and onboarding; then public rendering/registration compatibility; finally migrate routes and remove legacy dependencies only after the full acceptance matrix passes. The first migration, if needed, must be authored only after the document/version schema is settled and must be applied to Testing001 only with explicit approval.


## 38. Public registration must validate the published form version

**Source:** live read-only retrieval of Testing001 Edge Function `register-esports`, active version 7, `verify_jwt=false`, on 10 November 2026. No function deployment or source change was made.

### Effective registration contract observed

The active function:

- Accepts public POST requests with bounded request-body parsing, a honeypot, strict organizer/event slug validation, and a server-side IP rate-limit RPC.
- Resolves the event by both organizer slug and event slug, and only accepts `events.status = 'published'` with an approved organizer and an active organizer-owner account.
- Reads event category, fee, registration-close timestamp and `events.branding.registrationFields`.
- Validates configured custom fields server-side: field IDs, labels, allowed types, required values, email/number/date formats and configured select options.
- Inserts the registration with the stable `event.id` and `organizer_id`, plus validated custom answers. For paid events, it requires an image upload and follows the private payment-evidence flow.

This confirms the public registration backend is not driven solely by the rendered HTML. The server currently treats `events.branding.registrationFields` as the authoritative custom-field configuration.

### Required new-system behaviour

The new editor must define a typed registration schema as part of the site document, but the public registration server must validate against the **currently published** schema only. A draft edit must never change the fields accepted by the live registration endpoint before publication.

The long-term versioned model must connect the stable `events.id` to an immutable published site version and let the public page and registration Edge Function resolve the same published snapshot. Core event values still used by the registration backend (category, entry fee, registration close time, event/organizer identity and publication state) remain protected platform fields; the template renderer cannot redefine their authorization or validation.

### Compatibility choices to settle before migration

Two possible transition patterns need design review:

1. **Published compatibility projection:** keep `events.branding.registrationFields` as a published-only projection updated atomically by the approved publish service, while immutable versions retain the source document. Draft saves must write elsewhere and never update the live projection.
2. **Version-aware backend:** update the public page and `register-esports` to resolve the event's explicit published-version reference and read the registration schema from that immutable version. This avoids duplicated authoritative state but requires coordinated Edge Function/public renderer changes and a compatibility path for existing events.

Do not choose or implement either pattern until the version schema, publication transaction and legacy-event fallback are specified. The backend must reject unpublished/draft/archived events, keep rate limiting, organizer approval and active-account checks, and preserve the existing registration/event/organizer foreign-key relationships. Payment evidence remains private and separate from site content.

### Required tests

- Public page and Edge Function resolve the same published version ID.
- Editing draft form fields does not change live form rendering or server validation.
- Publishing switches the public page and server validation together, atomically.
- Rollback creates/selects a new published version and both public page and endpoint use it.
- Required, optional, email, number, date and select fields are validated server-side against the published schema.
- Existing published events without a version record remain safely supported during transition or are migrated through an explicitly reviewed backfill.
- Draft, pending-review, closed and archived events cannot accept public submissions.
- Rate limits, approved-organizer checks, active-account checks, private evidence storage and stable event identity remain enforced.

This finding strengthens the migration requirement: immutable published site versions are needed to keep public rendering and registration validation consistent. If the finalized design requires a schema change, create a new forward-only migration with a new timestamp as directed by the user; do not reconstruct the missing historical migration. No migration or function deployment has been made.


## 39. Public event renderer shares the legacy branding contract

**Source:** read-only inspection of current `main.jsx` at `a72d5a630b65ba71035c3dbfd77e9c4be5116b1e` plus active Testing001 `register-esports` version 7.

The current public event route in `main.jsx`:

- Fetches the published event from the public REST endpoint using event slug, organizer slug, `status=published` and `organizers.status=approved`.
- Reads the event's core event columns and `branding` JSON object.
- Uses branding properties such as primary colour, font, hero background, overlay, title typography/position and page sections to render the current event website.
- Builds custom registration controls from `eventData.branding.registrationFields`.
- Sends the submitted form to the `register-esports` Edge Function.

This creates a two-consumer contract: the browser public renderer and server registration endpoint both consume the legacy `events.branding` representation. Updating only the editor or only the Edge Function would leave a split contract.

### Replacement requirement

The new public renderer and registration endpoint must resolve the same published site version and the same validated registration schema. The migration plan must include all three surfaces together:

1. New editor saves a private draft document/version.
2. The approved publish transaction selects one immutable published version.
3. The public renderer reads that version for website layout, content, assets and form presentation.
4. The registration Edge Function validates submissions against the registration schema in that exact published version.

Existing events without a version reference need a deliberate compatibility fallback to their current `events.branding` representation until they are migrated or republished. Do not make the legacy renderer a fallback for newly created sites; compatibility should be a narrowly scoped data adapter, not a runtime dependency on the old template engine.

No public renderer, Edge Function, database or deployment changes were made during this review.


## 40. Recommended versioned site-document model — design baseline, not SQL approval

**Evidence source:** live read-only Testing001 schema, constraint, RLS, grant and trigger inspection on 10 November 2026. No DDL or data changes were executed.

### Relevant live facts

- `events` has a stable UUID identity and composite unique key `(id, organizer_id)`; `registrations` references both the event ID and matching event/organizer pair. `payment_evidence` references registrations and organizers. All relevant delete paths are restrictive.
- `events.status` supports `draft`, `pending_review`, `published`, `closed`, and `archived`.
- `events.branding` is non-null JSONB. The active public renderer and registration Edge Function both consume it; the Edge Function currently validates `branding.registrationFields`.
- Existing event publication trigger `enforce_event_publication_owner` enforces owner/approved-organizer checks and writes a generic audit entry only when status changes into `published`. It sets `published_at` on that transition. It does not create a new version or audit each subsequent content publication while status remains `published`.
- Current `events` RLS grants public read of rows whose status is `published`; authenticated updates are governed by `private.can_edit_event` and platform-owner AAL2 checks. The table has authenticated DELETE privilege plus a restrictive draft-only RLS policy; the replacement should not rely on that path.

### Recommended separation

Use the existing `events.id` as the one durable site/event identity. Add two distinct records with different security and lifecycle semantics:

**A. `site_drafts` — one mutable private working document per new-system event**

Proposed fields:

- `event_id uuid primary key` and `organizer_id uuid not null`, with composite FK to `events(id, organizer_id)` and `ON DELETE RESTRICT`.
- `template_package_id text not null`, `template_package_version text not null`, and `document_schema_version integer not null`.
- `document jsonb not null`, constrained to a JSON object, with a documented maximum serialized size.
- `revision bigint not null default 1`, `created_at`, `updated_at`, and actor UUID metadata.
- A single draft row is updated with optimistic concurrency: save requires the expected revision and increments it. Stale editor tabs receive a conflict instead of overwriting newer work.

Drafts are never available to `anon`. Authenticated access is restricted to active owners and delegated editors with `private.can_edit_event(event_id)`; delegated viewers cannot save. Writes should use a narrow validated save RPC or an equally strict policy/trigger contract, not broad arbitrary JSON writes from template components.

**B. `site_versions` — immutable public-safe snapshots created by publish**

Proposed fields:

- `id uuid primary key`, `event_id uuid not null`, `organizer_id uuid not null`, with composite FK to `events(id, organizer_id)` and `ON DELETE RESTRICT`.
- `version_number bigint not null`, unique per event; unique composite key `(id, event_id, organizer_id)` for a same-event pointer FK.
- The same package/schema version metadata as the draft.
- `document jsonb not null` containing only public website content/layout/assets and the validated registration schema. Never include participant records, payment evidence, owner notes, secrets, auth/session data or internal moderation metadata.
- `published_at`, `published_by` and immutable creation metadata.

Published rows are append-only. Authenticated clients receive no direct INSERT/UPDATE/DELETE grant. A controlled publishing RPC creates them. A database guard should reject mutation/deletion of historical versions through normal API roles; corrections and rollback create another version rather than rewriting history. Public reads may expose only the currently referenced version of an event whose status is `published`. Since the snapshot itself is public-safe, a public SELECT policy can be narrowly scoped to that current pointer. Draft data remains in the separate private table.

### Event pointer and explicit legacy marker

Add a nullable `events.current_published_version_id` pointer with a composite FK to `site_versions(id, event_id, organizer_id)`. This prevents a site from pointing at a version belonging to another event or organizer. Add an explicit site content model marker (proposed values `legacy_event_v1` and `studio_document_v1`) so compatibility behaviour is deliberate:

- Existing events remain `legacy_event_v1`; while they have no version pointer, the existing legacy public data adapter may read their current event fields/branding.
- New-system events are marked `studio_document_v1`; a published studio event must have a non-null current-version pointer. Its public renderer reads the immutable version, never the legacy template renderer.
- Do not convert all existing events in a bulk backfill without a reviewed mapping and test. Existing registrations and event IDs remain unchanged.

The FK is created in a staged order: create `site_versions` referencing the existing event composite key, then add the event pointer and its composite FK. This avoids a table-creation cycle. The exact SQL, names and constraint timing must be generated only after the contract is approved.

### Atomic publication transaction

A single server-authorized RPC should:

1. Authenticate the caller and check active account state.
2. Lock the event row and its draft row; verify organizer ownership, approved status and allowed event lifecycle. Delegated editors may save drafts but may not publish. Platform-owner actions must preserve the exact currently tested helper semantics; the existing owner_mfa test authorizes AAL1 as well as AAL2.
3. Compare the caller's expected draft revision; reject stale content.
4. Validate the complete document, package/version reference, public asset references and registration schema against the server-side package/schema allowlist and size limits.
5. Allocate the next event version number while holding the event lock and insert one immutable `site_versions` snapshot.
6. Atomically update `events.current_published_version_id` and the event's protected operational fields/status as appropriate.
7. During the compatibility period, project only the published registration schema into `events.branding.registrationFields` because the current `register-esports` endpoint still reads it. Draft saves must never update this projection. The eventual version-aware Edge Function can remove the duplicate projection after existing-event fallback is settled.
8. Write an explicit `site_version_published` audit record for every publication, including republishing while status was already `published`. The existing trigger's generic first-transition audit may also fire; decide whether to retain both distinct records or revise the trigger in the migration to avoid confusing duplicates.
9. Return the confirmed version ID, version number and new published pointer only after the transaction commits.

If any step fails, the transaction rolls back as a unit: no partial pointer switch, no half-written registration schema and no un-audited publish. The public page and server-side registration validator therefore cannot observe different published versions.

### Rollback semantics

Rollback is a new publication, not mutation of an old version: read the selected historical public snapshot, validate it against the currently supported package/schema rules, create a new version number containing that content, then atomically point the event at the new version and write a rollback audit record. Preserve the prior snapshots permanently under the normal application lifecycle. If an old package/schema can no longer render, block rollback until a reviewed document migration/compatibility adapter exists.

### Access model and public exposure

- `site_drafts`: no `anon` privilege or policy. Authenticated read/save only for active event owner/editor capabilities. No viewer write.
- `site_versions`: no client writes. Authenticated owner/delegated viewers may read according to event access; `anon` may read only the current version pointer of a published studio event. Public snapshot fields must be intentionally safe for public exposure.
- `events`: preserve current owner, delegated access, AAL2, publication and RLS rules. The new RPC must not weaken them or expose registrations/evidence through site documents.
- New tables in the exposed `public` schema must have RLS enabled and least-privilege table grants. Consider placing private draft storage in a non-exposed schema if all access is through reviewed RPCs; if a table is in `public`, RLS is mandatory.
- Keep site media in a separate asset namespace/bucket from private payment evidence. Never reuse payment-evidence storage policies for public website assets.

### Migration staging — proposed, not yet authored

1. **Additive schema:** create the content-model marker, private draft table, immutable version table, same-event pointer FK, indexes, RLS, grants and append-only protections. No existing event, registration or payment row is deleted or re-keyed.
2. **Compatibility path:** introduce a new version-aware publish RPC and, in a coordinated release, a registration validator that reads the published snapshot. Until the Edge Function is switched, maintain the published-only `branding.registrationFields` projection atomically.
3. **Read path:** ship the new public renderer and editor behind a separate route for `studio_document_v1`; keep legacy-event rendering only for explicitly marked existing events during migration.
4. **Backfill (optional):** only after representative fixtures and mapping tests, create an initial draft/version for selected existing events. Do not mass-convert events by default.
5. **Retirement:** after all event, registration, payment, owner and mobile acceptance tests pass, remove legacy runtime dependencies only with explicit user approval.

### Remaining design decisions before SQL is written

- Final JSON document schema, section/component allowlist, registration field schema and versioning policy.
- Whether package registry metadata lives entirely in immutable repository manifests or also has a database catalogue.
- Whether public version documents are directly readable through RLS or served through a narrow public Edge Function. Direct RLS is simpler only if every stored snapshot field is intentionally public-safe.
- Exact core event fields that remain in `events` (slug, title, category, fee, registration close, schedule, status) versus presentation-only document fields.
- Asset ownership/path format, quotas, MIME/size validation and public caching strategy.
- Retention, concurrency, schema-upgrade, audit duplication and rollback compatibility policies.

**Decision status:** this is the recommended design baseline for review. It is not a finalized migration specification, not implemented, and not permission to apply DDL. A new forward-only migration may be created once the contract is approved; the missing historical migration will not be reconstructed. Testing001 and Production remain unchanged.


## 41. Registration-field schema compatibility details from active Edge Function

**Source:** read-only source retrieval of Testing001 `register-esports` Edge Function v7 on 10 November 2026. No function change or invocation was made.

The current endpoint consumes at most the first eight `branding.registrationFields` entries. For each field it currently:

- Requires an ID matching `^[a-z0-9_-]{1,40}$` and a non-empty label, trimmed and limited to 80 characters. Invalid ID/empty label entries are skipped by the current endpoint rather than rejecting the whole schema.
- Supports `text`, `email`, `number`, `tel`, `date`, `textarea` and `select`. Unknown types currently fall back to `text`.
- Treats only boolean `required: true` as required.
- Cleans each submitted value to at most 500 characters.
- Validates email values with the existing endpoint email validator, number values with finite-number validation, and dates as real `YYYY-MM-DD` dates.
- For `select`, accepts up to 20 non-empty string options, each trimmed and limited to 80 characters; at least two options are required, and submitted values must match one of them.
- Stores validated answers as a JSON object in `registrations.custom_fields`.

### New document-schema requirements

The new package schema and registration editor must enforce these limits before save/publish and must reject malformed schemas rather than silently dropping fields or silently converting unknown types. The server validator should be stricter than the current compatibility behaviour:

- Maximum eight custom fields until a coordinated backend upgrade changes that limit.
- Unique IDs matching the current allowed pattern; labels 1–80 characters after trim.
- Exact allowlist of the seven supported field types; reject unknown types.
- Required must be a boolean.
- Select options must contain 2–20 unique, non-empty strings, each at most 80 characters.
- Submitted values remain bounded to 500 characters and type-validated server-side.
- Field IDs must be stable across versions where possible, because existing registration answers are stored as `custom_fields[field_id]`; renaming an ID is a data-compatibility change for organizer response views/exports.

Do not increase field counts, introduce new field types, or change the `custom_fields` storage shape in the generic template editor alone. Such changes require a coordinated Edge Function, UI, data and tests rollout. Historical registrations must remain interpretable according to the schema version that was published when the registration was submitted; the site-version reference or an immutable registration-schema snapshot/reference should therefore be considered for future response rendering/export. Do not rewrite existing registration records during this work.


## 42. Preserve the form schema used by each registration

Section 41 identified a historical interpretation gap: `registrations.custom_fields` stores submitted values keyed by field ID, but the current row does not record which published form schema defined those IDs/labels/options. If a site owner later renames a field or changes a select option, old responses can become ambiguous in the organizer dashboard or exports.

### Recommended additive relationship

Add nullable `registrations.site_version_id uuid` with a composite FK to `site_versions(id, event_id, organizer_id)`. The field remains nullable for existing legacy registrations and for any intentionally supported legacy fallback. New-system registration submissions must set it to the exact immutable version ID that the public page rendered and the server validated.

The registration endpoint must resolve and lock/read the event's current published version once per submission, validate the request against that snapshot's registration schema, and insert both:

- Existing stable `event_id` and `organizer_id` values, unchanged.
- `site_version_id` referencing the exact published form version.

The response/dashboard adapter can then render historical answer labels and choices using the version referenced by each registration, rather than the site's current form. The version record must be retained while registrations reference it; the composite FK uses restrictive deletion. Existing participant rows and payment-evidence references remain unchanged.

This creates a safe version lineage:

`events.id` → current published `site_versions.id` → new `registrations.site_version_id` → existing payment evidence by `registration_id`.

For legacy registrations with NULL `site_version_id`, keep the existing legacy interpretation path. Do not guess a historical version or bulk-assign current site content to old responses.

### Required tests

- A registration captures the exact current published version ID used for server validation.
- A publication that happens concurrently with a submission cannot cause validation against version A and persistence of version B. The endpoint must bind validation and insert to one resolved version ID; transaction/locking strategy must be designed to provide this guarantee.
- After a later publish changes labels/options/field IDs, historical responses still render using the original version schema.
- Rollback creates a new published version ID; subsequent registrations reference that new ID, while earlier registrations keep their original references.
- Existing legacy registrations remain NULL and readable through the compatibility path.
- Payment evidence remains linked to the same registration ID and is not copied into site versions.

This addition is part of the proposed migration design and must be included in the migration plan before SQL is authored. It is not yet implemented or approved for application.


## 43. Prevent publish/registration races with a version-pinned insert

The current `register-esports` Edge Function uses separate REST calls to read the event, validate the submitted form, insert a registration, upload optional payment evidence and insert its metadata. With a mutable `events.branding.registrationFields` source, this is already a multi-step workflow. Once publishing switches to immutable version pointers, a request must not validate against one version and then attach its response to another.

### Recommended coordinated flow for studio events

1. Edge Function resolves the currently published `site_versions` snapshot and validates all submitted fields against that snapshot's registration schema.
2. Edge Function calls a narrowly granted database operation such as `create_registration_for_published_site`, passing the expected `event_id`, `organizer_id`, `site_version_id` and validated participant/form values.
3. In one database transaction, the operation locks the event row, verifies it is still published and active, verifies organizer approval/account state, confirms `current_published_version_id = expected site_version_id`, and inserts the registration with that exact `site_version_id`.
4. If the pointer changed between the Edge Function read and insert, the operation returns a retryable version-conflict result. The Edge Function re-reads the new published snapshot and revalidates the submitted fields; it must not silently attach old-schema answers to the new version.
5. The existing private payment-evidence upload/metadata process continues only after the registration is created, preserving the existing private bucket, file validation and compensation behaviour. It must never store evidence in the public site document/version tables.

The database operation must be callable only by the trusted Edge Function/service role, validate all identifiers and value bounds again, and never trust a client-supplied `site_version_id` directly. The public browser must not receive a service credential or call this privileged operation itself.

### Legacy path

Existing `legacy_event_v1` events may continue through the current endpoint path during transition, with `registrations.site_version_id = NULL`. Do not change the legacy endpoint path in isolation. A single deployed endpoint version must safely route by explicit content-model marker and preserve the existing rate limit, published-event, approved-organizer, active-account and payment-evidence protections.

### Required concurrency and failure tests

- Publication switches version after the Edge Function reads version A but before registration insert: insert must reject/retry, never store A answers against B.
- Two publication operations contend: event lock serializes version numbering and pointer changes.
- Event is archived/closed/suspended after the Edge Function initial read: trusted insert operation rejects.
- Registration insert succeeds but evidence upload fails: existing narrowly scoped compensation deletes only the just-created unreferenced registration; no prior registration/evidence is affected.
- Evidence metadata insert fails after upload: remove only the just-uploaded object and just-created registration according to the existing compensation path.
- All successful studio registrations persist the exact immutable version ID; old registrations remain NULL.

This is a design requirement for the future coordinated Edge Function/database migration. No RPC, Edge Function or database changes have been made.


## 44. Testing001 data-population snapshot for rollout planning

**Source:** aggregate-only read-only queries against Testing001 on 10 November 2026. No participant or account details were selected.

At the time of the query, Testing001 contained:

- 12 event records total: 5 drafts and 7 archived; zero published, pending-review or closed events.
- All 12 records were still marked with legacy template keys: 8 `esports-001` and 4 `business-starter` (5 esports archived, 1 esports draft; 2 Business Starter archived, 4 Business Starter drafts).
- 6 of the 8 esports event records had a `branding.registrationFields` key; no Business Starter event record had that key.
- 2 registration records total; both had `payment_status = 'not_required'`. This is an aggregate snapshot only and does not change the requirement to preserve every registration/payment/evidence relationship.

### Rollout implication

Testing001 currently has no published event that requires a live public-site cutover at the moment of this snapshot. This may make it a useful environment for a carefully staged first studio publish after the new migration, renderer, endpoint and security tests are approved. It does **not** justify bulk converting or deleting existing draft/archived records, and it does not describe Production data. Before a real rollout, repeat the aggregate query and review current event/registration counts; the values are point-in-time and may change.

All 12 existing events should remain explicitly legacy until individually selected for migration through a tested, reversible process. The two existing registrations remain attached to their original event IDs; do not backfill their `site_version_id` by guessing.


## 45. Migration-level constraints, RPC trust boundaries and audit contract

**Source:** read-only Testing001 inspection of table columns, identity metadata, indexes, grants, event triggers and helper function signatures on 10 November 2026. No DDL or data writes were executed.

### Confirmed platform primitives

- `events(id, organizer_id)` already has a unique index `events_id_organizer_id_key`; use this existing key for composite foreign keys. Do not add a duplicate unique index.
- `events(organizer_id, slug)` is unique; preserve existing slug semantics and do not create a second public identity.
- Existing helpers are `private.is_active_account()`, `private.is_organizer_owner(uuid)`, `private.can_access_event(uuid)` and `private.can_edit_event(uuid)`. They are SECURITY DEFINER and use an empty search path. New SECURITY DEFINER routines must use the same empty-search-path hardening and fully schema-qualify all objects/functions.
- The `events` table has BEFORE INSERT/UPDATE triggers `private.enforce_event_publication_owner()` and `private.guard_delegated_event_update()`. The first checks owner/approved-organizer rules on a transition into published and sets `published_at`; the second prevents non-owner delegated users from changing event status and prevents non-platform-owner organizer transfer.
- `audit_logs.id` is a generated identity column. Inserts should omit it. Audit fields are `actor_user_id`, `organizer_id`, `action`, `target_type`, `target_id`, `metadata`, `created_at`.
- Existing authenticated users have table INSERT and SELECT grants on `audit_logs`, while service_role has broad table privileges. This is not a reason to give the new client direct audit-write access; new audit records must be written inside controlled server-side RPCs and existing RLS must remain intact.

### Table and key contract

The migration specification should define the following logical constraints (final SQL names to be selected once checked against the migration branch):

**`public.site_drafts`**

- Primary key `event_id`; `organizer_id NOT NULL`; composite FK `(event_id, organizer_id) REFERENCES public.events(id, organizer_id) ON DELETE RESTRICT`.
- `document jsonb NOT NULL` with `jsonb_typeof(document) = 'object'` and a conservative serialized-size bound enforced in both RPC and DB.
- `revision bigint NOT NULL CHECK (revision > 0)`.
- Required package ID/version and document schema version; timestamps and actor metadata.
- One draft row per event. Archiving the event does not delete the draft or its history. Normal application has no draft-delete endpoint.

**`public.site_versions`**

- UUID primary key; event/organizer IDs not null; composite event FK with RESTRICT.
- Positive version number and unique `(event_id, version_number)`.
- Unique `(id, event_id, organizer_id)` to support same-event pointer and registration FKs.
- Immutable JSON document, package/schema versions, publish actor/time, and a constrained publication reason (initial publish, update, rollback).
- Reject UPDATE/DELETE from API roles; expose INSERT only through the controlled publishing routine. Service-role bypass must be treated as privileged infrastructure, not normal client capability.

**`events`**

- Nullable `current_published_version_id` plus a constrained content-model marker. Existing rows default to the legacy marker; only explicit new-system provisioning sets the studio marker.
- Composite pointer FK `(current_published_version_id, id, organizer_id) REFERENCES public.site_versions(id, event_id, organizer_id) ON DELETE RESTRICT`. The nullable pointer permits legacy events; the composite FK rejects cross-event and cross-organizer pointers.
- Check invariant: a published studio-document event must have a non-null current pointer. The invariant must be added as NOT VALID, checked against existing rows, then validated after defaults/marker are set; existing legacy published events remain valid.

**`registrations`**

- Nullable `site_version_id` for legacy rows; add composite FK `(site_version_id, event_id, organizer_id) REFERENCES public.site_versions(id, event_id, organizer_id) ON DELETE RESTRICT`.
- Existing registration event/organizer identity remains unchanged. New studio submissions must set the version ID. No guessed backfill.

### Access and privilege contract

- Enable RLS on both new tables. Revoke broad INSERT/UPDATE/DELETE from `anon` and `authenticated`.
- Draft SELECT: authenticated active event owners and permitted delegated event viewers/editors, through existing `private.can_access_event(event_id)`; draft writes only through save RPC after `private.can_edit_event(event_id)` and active-account validation. Do not treat viewer access as edit access.
- Version SELECT: public/anon may read only the current snapshot for a published studio event; authenticated event-access users may read that event's historical versions. Client roles receive no direct writes.
- Publishing RPC executes in the caller's authenticated context so `auth.uid()` and existing event triggers see the real actor. It must not be invoked through a browser service-role key. Owner-only status transitions remain owner-only; delegated editor cannot publish or unpublish.
- Registration insert RPC is a separate service-role-only trusted backend boundary. It rechecks the active account, organizer approval, event status and expected version pointer in the database transaction. Revoke EXECUTE from PUBLIC, anon and authenticated; grant only to service_role. The Edge Function must not pass through untrusted claims as proof of authorization.
- All SECURITY DEFINER functions set `search_path = ''`, qualify every object and function, validate nulls/ranges/JSON shape, and have explicit EXECUTE grants. Avoid dynamic SQL.

### Audit contract and existing trigger interaction

- Every successful site publish, republish and rollback writes an explicit audit row with actions such as `site_version_published` / `site_version_rolled_back`, target type `site_version` or `event`, target ID and metadata containing version number, version ID, prior pointer, new pointer and reason. Never include participant PII, submitted answers, payment evidence paths, secrets or full document JSON in audit metadata.
- Use `auth.uid()` as actor for authenticated owner publication. If platform-owner publishing is supported, preserve the existing platform-owner helper semantics and actor attribution. The existing owner_mfa test currently authorizes AAL1 and AAL2; do not claim that this helper enforces AAL2.
- Existing event trigger already logs `event_published_by_organizer` when an organizer transitions an event into published. The new version audit is a distinct record and should be retained; avoid adding a second generic event-published record in the RPC for the same first transition. For republish/rollback while status remains published, the explicit version audit is mandatory because the existing trigger does not fire its audit branch.
- Since audit insertion is part of the publication transaction, audit failure must abort publication and leave the old pointer live.

### Atomic save/publish RPC contracts

**Save draft** — authenticated caller supplies event ID, expected revision, package ID/version, schema version and document. Lock draft/event in consistent order; verify event is not archived/closed where editing is disallowed; verify active account and `can_edit_event`; validate package/schema/document size; compare revision; insert revision 1 for first save or update with revision + 1. Return the new revision. Stale revision returns a stable conflict code and does not overwrite.

**Publish** — authenticated owner/platform-owner supplies event ID, expected draft revision and optional rollback source version. Lock event first, then draft, in this same order for every operation. Recheck lifecycle, organizer status and ownership using existing helper semantics; reject delegated editor. Do not introduce a new AAL2 requirement in this migration. Validate complete package/document and assets; allocate next version number under event lock; insert immutable snapshot; atomically set the current pointer and update only approved platform publication fields. During compatibility phase, update `branding.registrationFields` from the snapshot in this same transaction. Write explicit version audit. Return committed version ID/number/pointer. Any error rolls back all steps.

**Create registration for published studio site** — service-role-only routine receives expected version ID and validated bounded values. Lock event row; verify active organizer/account, approved status, published state, registration close/availability rules and exact current pointer; verify supplied version belongs to event/organizer; insert registration with `site_version_id`. Pointer mismatch returns a retryable conflict without insertion. Edge Function re-reads and revalidates before retry. Payment-evidence upload occurs after registration insert and remains in its current private workflow.

### Lock ordering and deadlock avoidance

All save/publish/archive operations that lock both records must use a documented lock order: event row first, then draft row, then any version rows. Registration insert locks event and reads the immutable version; it must not lock a draft. Rollback reads the historical version after event lock and inserts a new version. Avoid any code path that locks draft then event. Add concurrent transaction tests for simultaneous save, publish, rollback, archive and registration submission.

### Migration deployment safety

- Add tables/columns/FKs/indexes/RLS/grants as additive changes; do not rewrite event or registration rows beyond setting a safe legacy marker default.
- Add FK constraints as NOT VALID where supported, then validate after verifying existing rows; no existing registration can legitimately reference a site version before the new feature is live.
- Create supporting indexes for `site_versions(event_id, version_number DESC)`, `registrations(site_version_id)` and draft organizer lookup only where query plans justify them. The primary/unique keys already index event/version access; do not duplicate indexes.
- Avoid broad table rewrites, cascading deletes, destructive status conversion or changes to existing FKs.
- Run SQL security tests with anon, authenticated owner, delegated editor, delegated viewer, unapproved organizer, suspended account, platform owner using both AAL1 and AAL2 JWTs (both currently expected to pass the existing helper), and service_role.
- A migration is not ready until rollback/recovery procedure, exact SQL test fixture, migration ledger handling and coordinated Edge Function release are reviewed. Do not use `db push` from the drifted main migration directory.

**Status:** migration-level specification expanded from live schema evidence. No migration file, SQL DDL, RPC or Edge Function has been created or applied. Testing001 and Production remain unchanged.


## 46. Migration and release acceptance test matrix

The migration is not ready for application until every applicable test below passes in a disposable isolated database fixture and then in Testing001 after a separately approved rollout. Tests must assert both the expected result and that protected data remains unchanged.

### A. Schema and referential integrity

| Test | Expected result |
|---|---|
| Create draft for a valid event/organizer pair | Succeeds; one draft row only |
| Create second draft for same event | Conflicts on event primary key; no duplicate |
| Draft references another organizer's event ID | Composite FK rejects |
| Version references another organizer's event ID | Composite FK rejects |
| Event pointer references a version belonging to another event | Composite FK rejects |
| Registration version reference belongs to another event or organizer | Composite FK rejects |
| Delete event with draft/version/registration references | RESTRICT prevents accidental deletion |
| Delete or update historical version through anon/authenticated API | Denied |
| Existing events without a version pointer | Remain valid as legacy rows |
| Existing registrations with NULL version ID | Remain valid and unchanged |
| Studio event marked published without pointer | Check constraint rejects |

### B. Authentication, authorization and RLS

Run with distinct JWT identities and database roles; do not simulate all users as service_role.

| Actor / action | Expected result |
|---|---|
| anon reads current published studio snapshot | Allowed, public-safe fields only |
| anon reads draft or non-current historical snapshot | Denied |
| anon writes draft/version | Denied |
| Unauthenticated caller saves draft/publishes | Denied |
| Active organizer owner saves draft | Allowed |
| Active delegated editor saves draft | Allowed if existing access grant is editor |
| Delegated viewer saves draft | Denied |
| Delegated editor publishes/unpublishes | Denied; only owner/platform governance may publish |
| Different organizer owner reads or edits event | Denied |
| Suspended/inactive account saves/publishes/registers | Denied |
| Unapproved organizer publishes or accepts registrations | Denied |
| Platform owner with AAL1 invokes the existing platform-owner helper | Allowed under the current owner_mfa.test.sql contract; do not change in this migration |
| Platform owner with AAL2 invokes the existing platform-owner helper | Allowed and audited |
| Authenticated client directly inserts/updates/deletes site_versions | Denied |
| Client directly invokes service-role registration RPC | Denied by EXECUTE grant |
| Service-role RPC receives invalid event/version/oversized payload | Rejects after server-side validation |

### C. Draft save and immutable history

- First save creates revision 1; subsequent correct save increments exactly once.
- Stale expected revision returns a stable conflict and leaves document/revision untouched.
- Two concurrent saves with the same expected revision cannot both win.
- Invalid JSON type, unsupported schema version, unknown package, invalid component/field, oversized document and invalid asset references are rejected.
- Draft save while an event is published leaves current version pointer, public snapshot, public page and registration schema unchanged.
- Direct UPDATE/DELETE of a historical version fails for all API roles; rollback inserts a new row.
- Archiving an event prevents new submissions and preserves event, draft, version, registrations and payment evidence references.

### D. Publication, audit and rollback atomicity

- First publish creates version 1, switches pointer, updates approved publication fields, projects registration schema during compatibility phase, and writes version audit in one transaction.
- Republish while status remains published creates version 2 and an explicit version audit even though the legacy transition trigger does not run its first-transition audit branch.
- Rollback from version 1 after version 2 creates version 3 with version-1 content; versions 1 and 2 remain unchanged.
- Any injected failure after snapshot insert but before pointer switch rolls back snapshot and audit.
- Any audit insert failure rolls back snapshot/pointer/publication change.
- Any published registration-schema projection failure rolls back the entire publication.
- Two simultaneous publishes serialize version numbers and pointer changes; no duplicate version numbers.
- Owner/delegated permission changes or organizer suspension before publish are rechecked at transaction time.

### E. Registration and payment privacy

- Edge Function resolves one immutable published snapshot and validates against its schema.
- Pointer changes before the trusted insert cause a retryable conflict; no registration is inserted until revalidation against the new version.
- Every successful studio registration records the exact snapshot ID; existing legacy registrations remain NULL.
- Historical response UI/export uses the referenced version's labels/options after later edits or rollback.
- Unsupported field type, duplicate field ID, invalid ID/label, malformed select options, excessive field count, oversized value and invalid type-specific value are rejected server-side.
- Existing registration rate limiting, event published/registration-close checks, organizer approval, active-account checks and stable event/organizer IDs remain enforced.
- Payment evidence remains private, organizer-scoped and linked to the same registration. No site document or audit metadata contains evidence object paths or participant values.
- Existing evidence-upload failure compensation can affect only the registration/object created by that request; pre-existing registrations/evidence remain unchanged.

### F. Migration execution and recovery gates

1. Reconfirm Testing001 project ref and current migration ledger; do not infer the target from a branch name.
2. Capture aggregate pre-migration counts for events by status/content model, registrations, payment evidence and audit logs. Do not export participant PII for this baseline.
3. Apply the additive migration only to a disposable clone/isolated fixture first; run schema, RLS and concurrency tests.
4. Validate that no existing event/registration rows were deleted, re-keyed or bulk converted; compare protected table counts and representative FK integrity.
5. Deploy coordinated Edge Function and frontend only after migration verification; no public studio publishing until end-to-end version consistency tests pass.
6. Test one explicitly selected Testing001 draft and a non-sensitive test registration. Do not repurpose real participant data as a fixture.
7. Keep legacy events on their explicit legacy adapter; no automatic fallback from a studio event to legacy renderer.
8. Recovery must be forward-fix oriented. Never drop new version tables or delete snapshots to roll back a failed release. If a new renderer/endpoint must be disabled, route studio events to a safe unavailable/maintenance response rather than exposing draft content or silently invoking the legacy renderer. Database schema remains additive; restore pointer only through a reviewed audited operation.
9. Production remains out of scope. A separate explicit approval and independent Production audit are required before any Production migration/deployment.

**Gate status:** test matrix specified; tests not yet authored or executed. No migration or code has been applied.


## 47. Security correction: keep the live-version pointer out of events

**Reason:** a further read-only inspection of current Testing001 grants and RLS on 10 November 2026 showed that `authenticated` has table-level UPDATE on `public.events`, with a broad row policy permitting owners and delegated editors to update permitted event rows. A new `events.current_published_version_id` column would inherit that table-level privilege unless the entire existing UPDATE grant were redesigned. A column added to this table must not become a second, client-writable publishing API.

### Revised publication-state table

Do **not** add `current_published_version_id` to `events`. Add a separate `public.site_publications` table:

- `event_id uuid PRIMARY KEY` and `organizer_id uuid NOT NULL`.
- `version_id uuid NOT NULL`.
- `published_at timestamptz NOT NULL`, `published_by uuid NOT NULL`, and optional bounded publication metadata.
- Composite FK `(event_id, organizer_id) REFERENCES public.events(id, organizer_id) ON DELETE RESTRICT`.
- Composite FK `(version_id, event_id, organizer_id) REFERENCES public.site_versions(id, event_id, organizer_id) ON DELETE RESTRICT`.
- No direct INSERT/UPDATE/DELETE grants for anon or authenticated. RLS enabled. Authenticated owners/delegated viewers may read publication metadata according to `private.can_access_event(event_id)`; anon may read only when the associated event is currently published.
- Only the private publication routine, reached through a narrowly granted public RPC wrapper, may insert/update this pointer row. No client API policy grants write access.

The table's two composite FKs enforce that the publication pointer and immutable snapshot belong to the same event and organizer. Its event primary key guarantees exactly one current published version per event. Legacy events have no row and continue on their explicit legacy adapter. A studio event must have a publication row before it can be publicly served as published; enforce this invariant in the publishing transaction and public-read query. Do not add a check constraint to `events` that assumes every legacy published event has a studio publication row.

### Revised access and RPC boundary

- Draft saving must be RPC-only: revoke direct `INSERT`, `UPDATE` and `DELETE` table privileges on `site_drafts` from `anon` and `authenticated`, and do not create client DML policies. Implement `public.save_site_draft(...)` as a narrowly scoped SECURITY DEFINER RPC with `search_path = ''`, fully qualified references, explicit `auth.uid()`/active-account/`private.can_edit_event(event_id)` checks, complete document/package/schema/asset validation and optimistic revision enforcement. This avoids allowing direct table DML to bypass RPC validation. A delegated editor may save only if the existing access level permits editing.
- Publishing remains owner/platform-owner only. The public RPC wrapper is SECURITY INVOKER and calls a private-schema SECURITY DEFINER routine. The private routine sets `search_path = ''`, schema-qualifies every reference, explicitly checks `auth.uid()`, owner identity, active account, organizer approval and the existing platform-owner helper semantics; no new AAL2 gate is introduced, and writes both immutable version and `site_publications` pointer in one transaction. Revoke default PUBLIC execution; grant the wrapper only to authenticated. Keep the private schema unexposed and do not grant clients direct execution of the private routine.
- The private routine writes the version audit in the same transaction. Its failure aborts the pointer switch. Existing event trigger continues to handle the first status transition audit; explicit version audit covers republish/rollback.
- The registration insert routine can be SECURITY INVOKER, exposed through a public RPC but executable only by service_role. Service_role already has trusted backend privileges; the routine still validates event state, organizer approval/account status, expected `site_publications.version_id`, same-event/same-organizer FKs and all input bounds. The Edge Function authenticates the participant/session and performs the existing rate-limit checks before invoking it.
- Public renderer resolves the current immutable version through `site_publications` joined to `events` where status is published. It must never query a draft or historical version for public rendering.

### Test updates required

- Authenticated owner, delegated editor and platform owner cannot directly insert/update/delete `site_publications`.
- Authenticated client cannot directly insert/update/delete `site_versions`.
- Publishing wrapper is executable by authenticated only; anon and PUBLIC are denied. Private routine is not exposed through PostgREST and not executable by anon/authenticated directly.
- Owner can publish through the wrapper; delegated editor can save draft but cannot call successful publication; wrong owner cannot publish another organizer's event.
- Anon can select only the current version for a published studio event; cannot select draft or historical versions. When event is archived/closed, public snapshot is no longer readable.
- Cross-event/cross-organizer publication pointer fails both composite FKs.
- Existing legacy published event with no `site_publications` row remains valid and follows only the explicit legacy route.

### Superseded proposal

Section 45's earlier suggestion to add `events.current_published_version_id` is superseded by this section. The registration FK to immutable `site_versions` remains valid. Update all subsequent migration/test plans to use `site_publications` as the authoritative current-version pointer. No SQL or database change has been made.


## 48. First automated migration contract suite and exact API names

A first post-migration pgTAP schema/privilege contract suite has been added at `supabase/tests/site_versioning_contract.test.sql` on the architecture branch. It contains 33 assertions and is intentionally marked for a disposable local Supabase database only, after the complete canonical migration chain and new site-versioning migration are present. It does not create application fixtures or write user data. It has **not** been run because the new tables/functions do not exist yet and no local Supabase stack is available in this workflow. Do not run it against Testing001 or Production as a substitute for isolated testing.

### Exact API names and signatures proposed for implementation

- `public.save_site_draft(uuid, bigint, text, text, integer, jsonb)` — SECURITY DEFINER with `search_path = ''`; authenticated EXECUTE only. Parameters: event ID, expected revision (0 for first save), package ID, package version, schema version and document. Explicitly checks `auth.uid()`, active account and `private.can_edit_event`; validates the full payload and rejects stale revision without overwriting. Client roles have no direct draft-table DML grants.
- `public.publish_site_version(uuid, bigint, text, uuid)` — SECURITY INVOKER wrapper, authenticated only. Parameters: event ID, expected draft revision, reason and optional source version ID for rollback. Calls the private publication routine.
- `private.publish_site_version_internal(...)` — SECURITY DEFINER, private schema only, not exposed through PostgREST and not executable by anon/authenticated directly. Empty search path; explicit actor/owner/active-account/approved-organizer checks using the existing platform-owner helper semantics, without adding a new AAL2 gate. Inserts immutable version, upserts `site_publications`, writes version audit atomically.
- `public.create_registration_for_published_site(...)` — SECURITY INVOKER; EXECUTE granted only to service_role. It locks/rechecks event and `site_publications`, validates expected current version and bounded registration data, and inserts the registration with `site_version_id`.

The save and publish wrapper signatures are asserted by the initial contract test. The registration function is asserted by name and service-role-only EXECUTE grants; its exact argument list must be frozen with the Edge Function request/response contract before authoring SQL. These names are the proposed implementation contract, not evidence that functions currently exist.

### Current contract suite coverage

The 33 pgTAP assertions check: required tables and nullable legacy registration reference; RLS; no direct client DML; composite FKs; unique keys; API signatures/grants/security; no anon direct SELECT on pointer/version tables; and the filtered SECURITY DEFINER current-version read RPC.

### Remaining test layers

The schema suite is only the first layer. Separate pgTAP behavior tests still need synthetic users/events and JWT role switching to test: owner vs delegated editor/viewer; inactive/unapproved organizer; draft optimistic concurrency; atomic publish/audit rollback; pointer race during registration; public current-version visibility vs historical/draft denial; legacy published event with no publication row; rollback version lineage; and preservation of existing registration/payment-evidence references. Those tests must be authored before the migration is considered ready.


## 49. Explicit legacy-vs-studio routing without a client-writable marker

Do not add a `content_model` marker to `events`: current authenticated table-level UPDATE grants would create the same privilege problem as the proposed publication pointer. Use the existence of a protected `site_drafts` row as the durable studio-system marker.

### Provisioning invariant

- Every newly created studio event and every event intentionally migrated to the studio system must receive its `site_drafts` row atomically with provisioning/migration.
- The draft row is permanent for the event lifecycle. No anon/authenticated DELETE grant or delete policy. Event deletion is already constrained by the composite RESTRICT relationships; no normal hard-delete route is introduced.
- Existing legacy events have no `site_drafts` row and remain on the explicit legacy adapter until individually migrated.

### Publication invariant

- Update the existing event publication trigger so a transition into `published` checks whether a `site_drafts` row exists for that event. If it exists, require a matching `site_publications` row with a valid same-event/same-organizer version; otherwise reject the status transition. This permits the private publication routine to insert the immutable version and pointer first, then set event status in the same transaction.
- Legacy events without a `site_drafts` row retain their existing publication path and are not forced to create a studio snapshot.
- The private publication routine never deletes the publication row. Republish/rollback updates it atomically to another immutable version.

### Runtime routing contract

- Public event route loads the event's published status and organizer approval as today, then checks for a `site_publications` row. If present, render only the referenced immutable studio version. If absent, use the legacy renderer only when the event has no `site_drafts` marker.
- If a studio marker exists but the publication pointer is unexpectedly missing or inconsistent, fail closed with a safe unavailable response; never fall back to legacy renderer.
- Registration Edge Function checks for the studio marker. For studio events it must resolve and validate against `site_publications` + `site_versions` and use the version-pinned insert RPC. Only events with no studio marker may use the existing legacy `events.branding.registrationFields` path during transition.
- Draft saves never change the public route or published registration schema.

### Additional acceptance tests

- New studio provisioning creates exactly one `site_drafts` marker row and initial draft in the same transaction as event creation.
- Legacy event with no marker remains on legacy renderer/registration path.
- Studio event with marker and publication pointer renders the studio snapshot.
- Studio event with marker but missing pointer fails closed and never invokes legacy renderer/registration validation.
- Direct authenticated deletion of a studio marker is denied.
- Transition of a studio event to published without a publication pointer is rejected; legacy event without marker can still use its current supported publication path.
- Archive/close preserves marker, draft, versions, publication pointer, registrations and payment evidence.

This avoids a client-writable content-model column and prevents silent fallback to the legacy renderer. No trigger, route or Edge Function has been changed.


## 2026-11-10 — Contract-suite static review

- Recovered the existing 30-assertion `supabase/tests/site_versioning_contract.test.sql` from the architecture branch; no fixture or test work was recreated.
- Static review found one `pg_policies.roles` containment assertion comparing `name[]` to an uncast `text[]`. Corrected the anon-role array to `::name[]` in commit `d9593246381662fcf450d7cb4fc3f0233357dd8f`.
- Verified the suite contains 30 pgTAP assertions and remains a post-migration contract suite only. It has not been executed; no local Supabase stack is available in this workflow.
- The next test layer is a synthetic multi-actor behavior fixture. Before authoring it, freeze the final `site_drafts`, `site_versions`, `site_publications` column contract and registration RPC signature so tests do not encode guesses.
- No migration, database write, Testing001 change, Production access or deployment was performed.

- Follow-up static cleanup: aligned the pgTAP section-range comments with the actual 30-assertion numbering; commit `44a28f874c045c4d3555ed3e9328a2132f69aa8f`. This is a readability-only correction; assertion logic is unchanged.


## 2026-11-10 — Behavior-test fixture design and security gates

- Added `docs/ARCHITECTURE/SITE-VERSIONING-BEHAVIOR-TEST-PLAN.md` with a synthetic multi-actor fixture matrix, protected-data baselines, RLS/RPC/version/rollback/registration test groups and a separate two-connection concurrency requirement.
- Pre-implementation review identified two design conflicts: (1) existing `supabase/tests/owner_mfa.test.sql` asserts `private.is_platform_owner_aal2()` authorizes an `aal1` platform-owner session, conflicting with a proposed AAL2-denial requirement; (2) the initial contract suite grants authenticated direct INSERT/UPDATE on `site_drafts` while the design says draft writes must be RPC-only, which risks bypassing save-RPC validation under SECURITY INVOKER/RLS. Both require explicit resolution before behavior tests encode expectations.
- The current schema contract suite also checks public policy names but not actual row visibility. The behavior suite must verify anon/current-version visibility and denial of drafts, historical versions, and ineligible events.
- No migration, RPC, Edge Function, database write, Testing001 change or Production change was made.


### Draft-write trust-boundary correction (2026-11-10)

The earlier SECURITY INVOKER + authenticated direct table INSERT/UPDATE proposal is superseded. Those grants would allow clients to bypass RPC-only package/schema validation and optimistic revision checks if the RLS write policy only checked event edit access. The chosen safer boundary is a SECURITY DEFINER `public.save_site_draft` RPC with an empty search path, fully qualified objects, explicit actor/account/event authorization and full server-side validation; anon/authenticated receive no direct DML grants or write policies on `site_drafts`. The RPC must be narrowly scoped and have explicit EXECUTE grants. The behavior-test plan and contract suite must assert this boundary.

- Updated `supabase/tests/site_versioning_contract.test.sql` so authenticated clients have SELECT-only draft table grants, no direct DML, and the save RPC is asserted SECURITY DEFINER with an empty search path. The suite remains 30 assertions; it is not yet executable until the migration exists.


## 2026-11-10 — Branch verification after behavior-test security review

- `supabase/tests/site_versioning_contract.test.sql` still declares `plan(30)` and contains exactly 30 pgTAP assertions after the RPC-only draft-write update. Static source checks confirm the test asserts authenticated SELECT-only draft table access, no anon/authenticated draft DML grants, and SECURITY DEFINER plus empty `search_path` for `public.save_site_draft`.
- Compared `architecture/template-system-replacement` with `main`: the changed-file list contains only `DOCUMENTATION.md`, the new architecture/test-plan docs, `START-HERE.md`, and the SQL contract test. No application source files or migration files are changed by this work. The branches are divergent in history; do not merge or rebase as part of this task.
- The SQL suite was not executed because the required new tables/functions and migration do not exist yet. No Testing001/Production database or deployment action was performed.


### Database contract freeze (2026-11-10)

Added `docs/ARCHITECTURE/SITE-VERSIONING-DATABASE-CONTRACT.md` as the proposed exact column/FK/index/RLS/RPC contract for `site_drafts`, `site_versions`, `site_publications` and nullable `registrations.site_version_id`. It also freezes the proposed save, publish and version-pinned registration RPC signatures and records the remaining public-read interface, SQLSTATE and migration-trigger gates. This is a specification only; no migration or database operation was made.


## 2026-11-10 — Frozen database contract and 33-assertion schema suite

- Added `docs/ARCHITECTURE/SITE-VERSIONING-DATABASE-CONTRACT.md` with exact proposed columns, constraints, RPC signatures, public read interface, stable conflict codes, trigger guard and lock order.
- Extended `supabase/tests/site_versioning_contract.test.sql` from 30 to 33 assertions. Static count matches `plan(33)`. The new assertions require `public.get_current_site_version(uuid)` to exist as SECURITY DEFINER with empty search_path and anon/authenticated EXECUTE; the policy assertion now explicitly denies anon direct SELECT policies on site_publications/site_versions. Registration RPC signature is checked exactly.
- The suite is still not executable until the migration exists and has not been run. No migration, database change, Testing001 operation or Production operation occurred.


## 2026-11-10 — Declarative document and package-release contract

- Added `docs/ARCHITECTURE/SITE-DOCUMENT-AND-PACKAGE-CONTRACT.md`. Site documents are declarative JSON only; no arbitrary HTML/JS/CSS, dynamic imports, Supabase access or payment-evidence references. Registration fields preserve the current eight-field/seven-type compatibility ceiling.
- Chose source-controlled immutable package manifests plus a trusted database allowlist, `public.site_package_releases`. The registry is immutable and client-unwritable; draft/version rows reference the exact package/version/schema tuple with restrictive FKs.
- Updated `supabase/tests/site_versioning_contract.test.sql` to `plan(36)`; static assertion count is 36. New checks cover package registry existence, no client writes, and exact package/schema FKs. Section numbering comments were aligned. Not executed; migration does not exist.
- No source code, migration, database or deployment changes.


## 2026-11-10 — Canonical registration schema and account helper reconciliation

Read the actual main-branch migration sources, not guessed filenames. Confirmed registration columns/types from `20261027053304_company001_esports_foundation.sql`, `custom_fields jsonb` from `20261027123127_add_registration_custom_fields.sql`, and the service-role-only `public.is_account_active_for_user(uuid)` helper from `20261030110000_enforce_suspension_at_rls_boundary.sql`. The trusted registration RPC must call that service-role helper for organizer-owner account status; `private.is_active_account()` is auth.uid()-based and not interchangeable. The frozen database contract now records the canonical columns/status constraints and derived payment status. Also confirmed `20261101090000_owner_password_only_login.sql` deliberately removed the prior AAL2 requirement while retaining the legacy helper name; the new feature preserves current role-only semantics.


## 2026-11-10 — Final contract-test hardening

- The 36-assertion schema contract now checks both absence of anon SELECT table privileges and absence of anon SELECT policies on `site_publications` and `site_versions`; public access is only through `get_current_site_version(uuid)`.
- Rechecked the source count: `plan(36)` matches 36 pgTAP assertions. Static review only; no PostgreSQL execution was possible/attempted because the new schema is not present.


## 2026-11-10 — Isolated site asset storage contract

Added `docs/ARCHITECTURE/SITE-ASSET-STORAGE-CONTRACT.md`. Verified from canonical main migrations that payment-evidence is private and uses screenshot-specific quotas; the new system must not reuse or change those. The proposed new `site-assets` bucket is also private, with 2 MiB per object and JPEG/PNG/WebP only. Public image delivery is through a dedicated Edge Function that checks the current published version references the asset ID. Added site_assets/site_asset_usage metadata and quota contract, service-role-only reservation/finalization/deletion RPCs, synthetic fixture cases and concurrent quota tests. Proposed free limits (25 MiB per organizer, 2 MiB/object, 20 assets), delegated-editor upload rights and retention duration remain owner decisions; no migration or bucket has been created.

The schema contract suite is now `plan(42)` with 42 statically counted assertions. Added checks for site asset tables, RLS, client access denial, private bucket MIME/size configuration and event/organizer ownership FK. This remains static-only and has not been executed. Production and Testing001 remain untouched.


## 2026-11-10 — Asset contract test hardening and package-selection gate

- Extended the schema contract suite to `plan(44)` with 44 statically counted assertions. Asset checks cover RLS on both asset tables, no direct client metadata access, private bucket MIME/size configuration, no public/anon/authenticated Storage object policy for `site-assets`, service_role-only asset lifecycle RPC grants, and event/organizer composite ownership.
- Strengthened the RPC grant assertion so all four lifecycle RPCs must deny anon/authenticated execution. Static-only; the migration and functions do not yet exist, so the suite has not been run.
- The first package/component inventory remains an explicit product gate. It must come from a fresh product brief or approved design reference, not inferred from the legacy esports or Business Starter implementations.
- No migration, bucket, Edge Function, Testing001 operation or Production operation was created or performed.


## 2026-11-10 — Asset RPC actor-binding correction

Hardened the proposed asset lifecycle API: reservation, finalization, release and deletion RPCs now take an explicit actor UUID that only the JWT-verifying Edge Function may supply. Each SECURITY DEFINER RPC revalidates active-account and event/organizer permission. The scheduled cleanup uses a separate system-only expiry routine. Updated the database contract and static SQL signatures accordingly. The schema suite remains 44 assertions; no migration or runtime implementation exists yet.


## 2026-11-10 — Concurrency and RPC contract hardening

- Added `SITE-VERSIONING-CONCURRENCY-TEST-HARNESS.md` with explicit two-connection race cases for simultaneous saves, competing publishes, registration versus republish in both lock orderings, and concurrent asset quota reservations. This is a design specification only; no runner has been implemented or executed.
- Added stable SQLSTATE + exact application error-code mappings for stale draft/publish revisions, registration version mismatch, quota exceeded, reservation unavailable, asset in-use, authorization and document validation.
- Froze the cross-table asset lock order as event → organizer usage row → asset metadata rows ordered by UUID. Storage object operations remain outside SQL transactions and use guarded lifecycle transitions.
- Expanded the post-migration schema contract suite from 44 to 45 assertions. New assertion checks all four asset lifecycle RPCs are SECURITY DEFINER, use empty search_path and revoke PUBLIC EXECUTE. Static count verified: plan(45) matches 45 assertions. Not run; migration/functions do not exist.
- Corrected duplicate wording and aligned the asset-delivery Edge Function name across the package and asset contracts.
- No migration, application runtime, bucket, Edge Function, Testing001 or Production operation was created or performed.


## 2026-11-10 — First template selected: Serene Studio

- Product owner supplied and approved the Serene Studio design and technical brief as the first new package: tpl_serene_studio_v1, package version 1.0.0, semantic document schema 1.0.0.
- Added TPL-SERENE-STUDIO-SPEC-RECONCILIATION.md to map its nine sections and visual/editor requirements to the canonical declarative package/document contracts.
- Normalized schema version 1.0.0 to database integer schema_version 1 for the first release; the canonical package manifest's documentSchemaVersion is integer 1.
- The product-level JSON example and manifest are not stored verbatim. Package tooling must translate them into the canonical site/sections/registration/metadata envelope and canonical package manifest envelope.
- The website enquiry form is lead capture, not event registration. It must not write to registrations or use payment-evidence storage. A separate privacy-minimized enquiry schema, rate-limited public submission function, owner-only reads and retention policy must be designed before backend implementation.
- Identified and documented image-alt, CTA target, social URL, repeater ID, required hero asset, demo testimonial and empty optional-section validation discrepancies.
- Serene Studio package implementation is now the next package-specific phase. Shared engine work remains independent. No source implementation, migration, bucket, Edge Function, Testing001 operation or Production operation was performed in this checkpoint.


## 2026-11-10 — Enquiry capture separated from registration

- Added SITE-ENQUIRY-CAPTURE-CONTRACT.md for Serene Studio's visitor enquiry form. It defines a dedicated public POST-only submission boundary, immutable-version validation, owner-only read access, rate limiting, data minimization and retention/deletion requirements.
- Enquiries must never use public.registrations, registrations.custom_fields or payment-evidence storage. They are not event registrations.
- Retention duration, delegated access, export and privacy notice behavior remain product decisions. No database object, migration, RPC, Edge Function, rate-limit store or deployment was created.


## 2026-11-10 — Initial isolated validation foundation

- Added a new isolated src/site-studio/schema module with bounded JSON-schema definition/value validation and canonical document/package validation.
- Added tests/site-studio/validation.test.js and npm script test:site-studio using Node's built-in test runner; test cases cover unsupported schema keywords, bounds, unknown keys, manifest editor paths, required sections, markup and opaque asset IDs.
- This is a prototype only. Tests have not been executed, no renderer/editor/package release is complete, and no production readiness is claimed.
- No legacy module imports, database migrations, buckets, Edge Functions, Testing001 or Production changes were made.


## 2026-11-10 — Validator hardening checkpoint

- Hardened the isolated document validator: malformed array inputs are handled without assuming iterable shapes; editor descriptors must point to declared schema properties; section required flags are explicit; singleton sections are enforced; nested values are scanned for unsafe markup and invalid/raw asset references; cyclic object graphs are rejected.
- Added test coverage for required package sections, nested asset URL rejection, invalid editor paths and duplicate singleton sections.
- Tests remain unexecuted. This remains a prototype; no runtime or production-readiness claim.


## 2026-11-10 — Serene Studio theme foundation

- Added src/site-studio/packages/serene-studio/theme.js with package identity and frozen palette/type/radius/layout tokens.
- Added src/site-studio/packages/serene-studio/theme.css scoped under .serene-studio, including focus-visible and reduced-motion defaults.
- Added tests/site-studio/serene-theme.test.js for package identity and token values.
- This is not the finished template: no sections, manifest release, renderer or editor are complete. Tests have not been executed.


## 2026-11-10 — Serene Studio first visual renderer checkpoint

Added the nine-section Serene Studio manifest and default document, React renderer, package-scoped CSS and standalone /serene-studio-preview.html entry. The renderer currently uses CSS art placeholders rather than real images. Mobile navigation includes a drawer, Escape handling, focus containment and focus restoration. Preview enquiry fields are intentionally disabled with a not-yet-connected notice; no existing registration/payment service is called.

Publish validation now blocks empty visible services, gallery and testimonials collections; optional empty sections can be hidden. Added wrangler.preview.toml targeting only company-001-preview-test while leaving root wrangler.toml targeting company-001 unchanged. Added test:site-studio, build:preview and deploy:preview scripts. Cloudflare settings have not been changed and no deployment has run. Node tests and browser/viewport checks remain unexecuted. Owner editor, real assets/asset resolver, secure enquiry service, full layout controls and other advanced section editing remain outstanding.


## 2026-11-10 — Local editor prototype and preview isolation fix

Added /serene-studio-editor.html, a local-state editor prototype for brand, hero, about, services, optional-section visibility and contact details with live rendering and basic validation. It does not save drafts or call a backend. The complete editor specification is not yet implemented.

Corrected a serious preview safety issue: the branch's shared Supabase client had Production values hardcoded. It now requires VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and has no fallback, preserving existing exported constants/auth options. Added preview isolation tests. Updated deploy:preview to invoke pinned Wrangler 4 with wrangler.preview.toml. Tests remain unexecuted; Cloudflare build variables/settings not verified and no deployment run.


## 2026-11-10 — Editor and accessibility refinements

Expanded the local editor prototype with bounded service repeater add/remove controls (1–12). The renderer now uses separate header/main/footer landmarks and the stable sec_hero anchor. Added malformed-section publish-validation regression coverage. These changes remain untested in a runtime; no browser, responsive or accessibility audit has been run.


## 2026-11-10 — Serene Studio renderer review

Improved the renderer's first pass with About highlights, business hours, gallery placeholder cards, visible keyboard focus, reduced-motion support and a 44px mobile header CTA target. Added renderer contract tests. These are partial presentation improvements only; asset resolver, actual images, full editor controls, functional enquiry backend, persisted drafts and responsive/accessibility runtime QA remain incomplete. No tests/build/deployment have been run.


## 2026-11-11 — Editor prototype expansion

Expanded the Serene Studio local editor with hero CTA/eyebrow, service labels, gallery metadata placeholders, testimonial content and footer text. Renderer now shows testimonial roles and dynamic footer brand. Added editor contract tests. No persistence, real image upload/asset resolution, publish, or enquiry submission is implemented. Runtime test/build remains unverified.


## 2026-11-11 — Renderer/manifest compatibility correction

Static cross-file review found that the renderer already supported About highlights, contact business hours and service `priceOrMeta`, while the strict Serene Studio manifest rejected those fields as unknown. The package schema now explicitly allows these fields, provides an empty default for optional highlights/business hours, and exposes editor descriptors for the new properties. Added a package validation regression test covering all three renderer-supported data shapes. This is a source/test change only: tests and build have not been executed, no preview deployment occurred, and Production/Testing001 remain untouched.


## 2026-11-11 — Serene Studio editor repeater controls

Extended the local-only editor with removal controls for gallery placeholders and testimonials, plus add/edit/remove controls for business-hours entries. Business hours are capped at seven entries to match a weekly schedule; existing service and collection limits remain unchanged. Added source-contract tests for these controls. Actual gallery uploads, asset resolution, draft persistence, publishing and enquiry submission remain unimplemented. Tests/build/browser QA have not been run; no preview deployment, Testing001 operation or Production change occurred.


## 2026-11-11 — About highlights and actionable validation

Extended the local Serene Studio editor with add/edit/remove controls for About highlights. The UI and manifest now both cap highlights at three, matching the renderer's visible output. Editor validation feedback now lists each issue's document path and message with a polite live-region announcement instead of showing only a count. Added source-contract tests for highlight controls and actionable validation feedback. These remain source-level changes: no build/test/browser execution has been performed; image upload, asset resolution, persistence, publishing and enquiry submission remain outstanding. No deployment, Testing001 operation or Production change occurred.


## 2026-11-11 — Default editor-state crash fix and persistence boundary review

A cross-file review found the editor dereferenced `about.props.highlights` and `contact_info.props.businessHours` as arrays, but the sample default document omitted both; the About eyebrow field was also absent despite the editor binding it. Initialized `eyebrow: ""`, `highlights: []` and `businessHours: []` in the canonical sample document and added a regression test requiring these defaults. This prevents the local editor from failing while rendering those repeaters and avoids an undefined controlled field.

Persistence boundary review: the current editor only owns in-memory React state and explicitly labels edits as unsaved. The site-versioning/database and asset documents are specifications, not implemented services; no site-studio persistence adapter, draft API client, migration, RPC, bucket or Edge Function is present in this implementation. Therefore no save/load behavior has been added or simulated. The intended future boundary remains a package-validated draft service backed by the approved RPC contract, with no direct client table writes. Before connecting it, implement a pure editor document normalization/validation boundary and a typed service interface; backend implementation still requires a separate approval gate. No database or deployment action occurred.


## 2026-11-11 — Isolated draft-service boundary

Added `src/site-studio/drafts/draft-service.js` as a package-aware boundary for future draft persistence. `prepareDraftDocument` rejects non-JSON values and validates the canonical document against the selected package manifest, then returns a detached JSON snapshot. `createDraftService` requires an explicitly injected adapter, validates draft IDs/revisions and documents on both load and save, and never performs network, storage, database or authentication work itself. The adapter contract is documented in the module; the server must enforce authentication, authorization, validation and optimistic concurrency. Exported the boundary from the isolated site-studio entry point and added `tests/site-studio/draft-service.test.js` for valid/invalid documents, detached snapshots, circular/non-JSON values and adapter behavior.

This is an interface plus pure validation wrapper only. No concrete adapter, save/load UI, Supabase client call, RPC, migration, bucket or Edge Function was created. No old-system dependency was introduced. Tests/build remain unexecuted; no preview deployment, Testing001 operation or Production change occurred.


## 2026-11-11 — Draft adapter package identity and revision contract

Hardened the isolated draft service so every adapter save receives the selected manifest's exact `packageId`, `packageVersion` and `documentSchemaVersion`; load/save responses must echo that exact package identity. Existing drafts must return a positive revision, and successful saves must return exactly `expectedRevision + 1`. The client now exposes `isDraftRevisionConflict(error)` for the frozen SQLSTATE `40001` / `site_draft_revision_conflict` outcome; it does not retry or swallow adapter errors. Added tests for package mismatch, revision jumps and stable conflict detection, and exported the helper.

Added `docs/ARCHITECTURE/SITE-STUDIO-DRAFT-ADAPTER-CONTRACT.md` to map `draftId` to the event UUID and define the adapter/RPC boundary. The concrete adapter must map to the reviewed six-argument `save_site_draft` RPC and rely on server-side atomic revision comparison. This is still only a client-side interface and contract: no Supabase adapter, RPC, migration, RLS change, save/load UI, deployment or database operation was created. Runtime tests/build remain unexecuted. Legacy template code, Testing001 and Production remain untouched.


## 22. Hosting decision supersession — Vercel Preview (2026-11-11)

The product owner has explicitly selected Vercel as the hosting target for the new template-system preview. This decision supersedes the earlier historical hosting notes in sections 16–17 that specified Cloudflare Workers Builds/Wrangler for preview. Those sections document the earlier plan and are not the current deployment instruction.

- Use the existing Vercel project `company-001`, already linked to `bhavishyacodz/Company-001`.
- Deploy `architecture/template-system-replacement` as a Vercel Preview deployment only. Never assign the production domain or target the production environment from this branch.
- The standalone preview is `/serene-studio-preview.html`; the local editor prototype is `/serene-studio-editor.html`.
- Vercel's Preview environment must not receive Production Supabase values. The standalone preview renderer is static and does not need Supabase credentials. If authenticated platform integration is added later, use branch-specific Testing001 variables only after confirming the intended scope.
- Git-backed Vercel Preview deployment is the deployment path; Wrangler is not used for this template preview. Do not alter project-wide Vercel build settings solely for this preview without a separate review.
- A successful Vite build and HTTP 200 for the standalone HTML route establish static deployment only. They do not establish browser visual QA, editor persistence, asset upload, enquiry submission, publishing, or full product readiness.
- Production Vercel remains on `main`; the existing Cloudflare production Worker and both Supabase projects remain untouched.

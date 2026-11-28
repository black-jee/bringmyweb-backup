# DIMW Universal Form Library — Gemini Blueprint Review 2

**Review date:** 24 November 2026  
**Repository branch:** `work/dimw-universal-business-template-20261123`  
**Source:** `docs/GEMINI-FORM-LIBRARY-RAW-RESPONSES.md`, Gemini response 2  
**Review type:** Architecture and integration validation only  
**Implementation status:** No application code, database, Supabase, production, or deployment changes.

## Decision

Gemini's second response is a useful, substantially improved technical blueprint. Its main direction is accepted as the basis for DIMW's design:

- One shared, versioned, data-only form catalogue.
- One application-owned renderer and headless form engine.
- Layouts independent from form definitions.
- Template theme/capability adapters.
- Host-owned submission adapter.
- Explicit compatibility filtering.
- Form instances stored as references in the existing Site Studio document.
- Easy Editing and Stack Mode use the same instance data while existing legacy enquiry sections remain supported.

**It is not an implementation-ready specification yet.** The contract and integration boundaries need tightening against actual code.

## Verified repository facts

1. Both active template manifests store theme tokens as structured JSON under `themeTokens` (color, font, radius, layout). This is not yet the proposed `--dimw-form-*` CSS bridge. A bridge can be added, but it must be derived from real package tokens and scoped to each form section.
2. Current section insertion is not a generic marketplace. `StackModeDirectWorkspace.jsx` calls `listAddableNativeSections(manifest, document)`; the native library only permits registered optional singleton section types not already present. The factory builds from manifest-owned `defaultProps`.
3. The public renderer uses an explicit package-ID loader map in `SiteStudioPublicApp.jsx`. No universal form section renderer is currently registered in that public path.
4. The public callback currently calls `submit_site_enquiry` with RPC arguments `p_sender_name`, `p_sender_email`, `p_sender_phone`, and `p_message`. Its renderer-facing payload uses keys `sender_name`, `sender_email`, `sender_phone`, and `message`.

## Critical corrections to Gemini's blueprint

### 1. Legacy submission field mapping is not aligned to the current callback

Gemini's example maps fields to `name`, `email`, `phone`, and `message`. The existing public renderer callback expects `sender_name`, `sender_email`, `sender_phone`, and `message`. The host adapter must explicitly translate into the exact existing callback contract. It must not call the RPC directly from the shared renderer or assume the example keys are accepted.

Also, only four values can reach the current enquiry endpoint. Any extra answers can at most be intentionally composed into the message string under a reviewed length/format policy; that is not equivalent to structured response storage. Do not label a form fully supported merely because its fields can be concatenated into a message.

### 2. Do not promise 25 fully functional forms through the legacy enquiry endpoint

The proposed roadmap says roughly 25 forms can all be mapped to the legacy endpoint. That overstates what the verified backend supports. V1 should be a small set of genuinely useful contact/inquiry forms whose information can be represented honestly by the existing contract. Other forms must remain preview-only, unavailable, or deferred until an approved structured-submission backend exists.

Feedback/rating, event registration, booking, applications, orders, healthcare/legal intake and multi-entity forms should not be represented as fully supported just by flattening answers into a message.

### 3. Make one canonical contract; Gemini has two inconsistent versions

Response 1 and response 2 use different property names and shapes (for example `id/version` vs `formId/formVersion/schemaVersion`, `layoutConfig` vs `layout`, `previewConfig` vs `preview`, and `featureMetadata` vs `capabilities`). Do not mix them. DIMW should define one canonical, runtime-validated contract aligned to package/document conventions. Keep the stored document instance small and reference the immutable form ID + version.

### 4. Repeatable form instances need a deliberate document rule

The existing native section library enforces optional singleton insertion and blocks another section of a type already present. A universal library should likely allow multiple form instances, each with a unique section ID, but that is a new rule. It must be explicitly implemented and validated; do not route it through the current singleton helper unchanged.

### 5. Public rendering requires a real shared renderer registration

A package manifest capability declaration alone does not make published sites render. The public runtime currently resolves package IDs to package renderers. The new section must be understood by the appropriate application-owned renderer path, including public unauthenticated rendering, without breaking either existing template renderer or old published `enquiry_form` sections.

### 6. Compatibility must include the full runtime, not just template metadata

Use deterministic checks for:
- form schema version supported by the installed registry/renderer;
- supported field primitives and conditional operators;
- selected layout support;
- template theme adapter and container constraints;
- submission adapter mode and actual backend capability;
- document schema and public renderer availability;
- entitlement only when a real server-verifiable entitlement path exists.

A manifest flag alone cannot prove a backend or renderer exists.

### 7. Security and premium enforcement are future host responsibilities

Gemini correctly says client-side tier flags are not enforcement. However, the suggested server-side save/publish entitlement checks require an actual server-authoritative validation path. Do not invent `saveSiteDocument`, `publishSite`, a new endpoint, or a 403 gate. Initially, tier may be catalogue metadata and UI labelling only until the actual entitlement architecture is inspected and approved.

### 8. Field scope must be explicit

Recommended V1 renderer primitives: text, email, tel, textarea, select, radio, checkbox. Add number/date only after the exact validation and serialization behaviour is tested. Rating can follow once a dedicated accessible renderer and payload mapping are proven. Defer multi-select, file upload, password/account creation, signatures, and sensitive-data collection. File upload remains blocked until upload/storage policy and server-side verification exist.

### 9. Accessibility claims are acceptance targets, not guarantees

Do not claim WCAG 2.2 AA compliance from schema metadata or a checklist. Require keyboard/focus tests, screen-reader review where possible, automated audits, and real mobile interaction checks. Multi-step focus management and conditional required-field behaviour need tests.

## Recommended DIMW V1 scope

- Build the contract and compatibility evaluator first, with no backend changes.
- Prove one simple contact form and one inquiry form against the existing callback.
- Add one feedback/rating example only as preview-only until a truthful submission mapping is approved.
- Start with three layout families only after renderer and content-preservation tests.
- Verify the same supported forms in DIMW Universal Business and LeadFlow Digital Agency.
- Keep the existing `enquiry_form` schemas/renderers unchanged.
- Keep form input values out of localStorage by default.
- Do not add file upload, authentication, payments, CRM, webhooks, or generic response storage in this phase.

## Next engineering sequence

1. Inspect exact package schema validation, section renderer dispatch, editor descriptor format, document mutation/undo lifecycle, and current public callback contract.
2. Write a DIMW-owned Form Contract v1 and runtime schema validator.
3. Define a lightweight repeatable `universal_form` section instance contract that fits the existing document model.
4. Add compatibility evaluation and unit tests before UI.
5. Build a minimal shared renderer and the verified legacy callback adapter.
6. Register public rendering and test published routes without changing existing legacy sections.
7. Add Stack Mode Browse integration using the existing document mutation/undo flow.
8. Add an Easy Editing adapter only after its exact descriptor contract is verified; do not change current Easy Editing behaviour.
9. Run full test/build and Preview-only QA before considering any release.

## Change boundary

This is a review and planning document only. No code, schema, database, RLS, Storage, Auth, production, or deployment changes were made. No GitHub Actions or CircleCI were used. Production Supabase and customer data remain untouched.

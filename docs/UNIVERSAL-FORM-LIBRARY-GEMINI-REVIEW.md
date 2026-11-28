# DIMW Universal Form Library — Gemini Proposal Review

**Review date:** 24 November 2026  
**Repository:** `bhavishyacodz/bringmyweb`  
**Branch reviewed:** `work/dimw-universal-business-template-20261123`  
**Review type:** Architecture and compatibility review only  
**Implementation status:** No application code, database, Supabase, or deployment changes made.

## Executive decision

Gemini's research is a useful product catalogue and a good starting point for a reusable form system. It is **not ready to copy into DIMW as an implementation**.

The right direction is a **shared, versioned Form Library** that supplies data-only form definitions and approved layout variants to a common renderer. Each compatible template should provide a small adapter for its theme and supported capabilities. Form submission must remain behind a host-provided, server-validated adapter.

The library can be shared by current and future templates, but compatibility must be explicitly declared and tested. "Universal" must not mean every form works in every template automatically.

## Repository facts checked

### 1. Template package contract

Current packages are registered through `src/site-studio/packages/registry.js` and provide a manifest/schema, default document, and application-owned React renderer. The current DIMW Universal Business and LeadFlow packages have package IDs and versions, JSON section definitions, `propsSchema`, `defaultProps`, editor controls, and native renderer components.

The Universal Business schema has an `enquiry_form` section with a closed `propsSchema` (`additionalProperties: false`). It stores a limited set of labels, placeholders, visibility/required toggles, and a `formStyle` value. LeadFlow has the same basic form contract plus its own layout variants.

**Implication:** Gemini's standalone `FormBlueprint` is not a native Site Studio section definition. It needs an adapter into the existing document/manifest/renderer contracts.

### 2. Existing Stack Mode Add Section flow

The current native section library:
- Reads optional section definitions from the selected template manifest.
- Uses a hard-coded catalogue of supported native section types.
- Offers only sections that are optional, absent from the current document, and eligible under the current singleton rules.
- Creates a section from the manifest's schema-owned `defaultProps`.
- Inserts it into the document before the footer.

The current catalogue contains common website sections (Hero, About, Services, Products, Pricing, Gallery, Portfolio, Testimonials, FAQs). It is not yet a global cross-template component marketplace.

**Implication:** A reusable form library should feed the Add Section/Browse experience through a new registered form capability. It should not bypass the existing safe section-creation and document-validation flow.

### 3. Existing form submission boundary

The public Site Studio renderer receives an `onSubmitEnquiry` callback. The public page currently routes that callback to the `submit_site_enquiry` RPC with only sender name, email, phone, and message.

The current Universal Business and LeadFlow enquiry renderers use this callback and display success only after it resolves.

**Implication:** Gemini's arbitrary field payloads, file uploads, and structured form records cannot be assumed to work with the existing submission endpoint. A future form submission adapter and an explicitly reviewed backend contract are required. Do not invent a new RPC or change database/Supabase in this phase.

## Gemini proposal assessment

### Keep / reuse

- The initial category catalogue and 50-form inventory as product research.
- The eight structural layout ideas as candidate layout families, subject to design and accessibility review.
- Declarative, serializable field definitions instead of arbitrary HTML or executable user-supplied code.
- Separation between form presentation and submission handling.
- Stable IDs, versioning, preview data, metadata, validation rules, and tests.
- Template-level design tokens/adapters so the same form can inherit different template visual styles.

### Change before implementation

1. **Do not make a second template system.** Form definitions belong in a shared library; instances belong in the existing Site Studio document model.
2. **Do not copy the proposed `FormBlueprint` unchanged.** Define a minimal versioned contract aligned with the package schema, document validation, editor controls, renderer allow-list, and draft lifecycle.
3. **Separate a form definition from a form instance.** A document instance should reference a registered form ID/version and selected layout, with only permitted overrides. Avoid duplicating a large blueprint into every page document.
4. **Declare compatibility explicitly.** Check template support for the generic form section, layout renderer, field types, editor controls, theme tokens, and submission capabilities.
5. **Preserve old drafts.** Keep the current `enquiry_form` type readable and renderable. Introduce a compatible new section contract without silently rewriting existing documents.
6. **Treat Free/Premium as catalogue metadata only at first.** Entitlement enforcement must not rely solely on a hidden or disabled client-side button.
7. **Keep submission transport external to the visual library.** The library must never write directly to Supabase or assume an endpoint.
8. **Defer file upload fields** until a separately approved upload adapter, file restrictions, storage policy, and server-side checks exist.
9. **Do not implement account/password registration as a generic form.** Account creation and credentials belong to the platform's dedicated authentication flow.
10. **Defer sensitive health, legal, financial, and identity-document forms.** They need dedicated privacy, access-control, retention, and compliance review before collection.

## Problems found in Gemini's example code

The example is a useful prototype sketch, not a complete implementation:

- The field type list advertises `select`, but the generic fallback renders an `<input type="select">`, which is not a valid select control.
- The `checkbox` field is not rendered with a controlled `checked` state; it falls through the generic input branch.
- `multi_select`, `rating_scale`, and several advertised field types do not have complete dedicated renderers.
- File fields produce browser `File` objects, but the sample submission callback does not provide an upload/storage contract.
- Client-side validation is not a security boundary. All values must be validated again by the receiving server.
- A honeypot can be one low-cost signal, but it is not a complete spam/rate-limiting strategy.
- Regex validation needs bounded, reviewed patterns; arbitrary user-authored regex can cause performance problems.
- The sample's accessibility and multi-step behaviour still need real keyboard, focus-management, and assistive-technology tests. A stated WCAG target is not proof of compliance.

## Recommended DIMW architecture

### A. Shared Form Catalogue

A central registry stores approved, versioned, data-only definitions:
- Form ID and version
- Category, title, description, tags
- Field schema and safe conditional rules
- Supported layout IDs
- Feature/capability requirements
- Free/Premium catalogue label
- Preview fixture
- Status (draft, reviewed, active, retired)

### B. Universal Form Section

Add a new reusable form section capability to the existing package/document system. The section instance should reference the form catalogue entry and a selected layout. It should have a stable instance ID and be validated against the selected template's section schema.

The exact section type and compatibility contract should be finalized only after the first vertical slice is tested. Keep legacy `enquiry_form` support intact.

### C. Shared Renderer + Template Adapter

A single application-owned renderer handles approved field primitives, validation display, progress, and submission states. Template adapters provide approved design tokens, spacing, typography, and any template-specific layout integration.

A template is eligible only if its manifest declares the needed capabilities and its renderer path supports the universal form section. Unsupported forms/layouts should be hidden or marked incompatible, not inserted optimistically.

### D. Submission Adapter

The renderer receives a host callback. The host callback decides whether a form can be submitted and maps validated values to an approved backend contract. The UI must show success only after the host callback confirms success.

File upload, email delivery, CRM/webhook integrations, and structured response storage are separate capabilities and are not included by merely defining a form blueprint.

### E. Stack Mode Browse experience

The future Browse action should open the shared catalogue, filter by category and compatibility, show Free/Premium metadata, and preview a form/layout before insertion. Applying a form should preserve existing page content and use the same safe document mutation and undo/save lifecycle as other Stack Mode operations.

Easy Editing should remain unchanged unless separately approved.

## Recommended first implementation slice

Do not start with all 50 form types. Validate the architecture with:

1. Contact form — simple text/email/phone/message fields.
2. Inquiry form — select + text fields and safe conditional visibility.
3. Feedback form — rating + optional follow-up.

Start with a small, fully tested field set: text, email, tel, textarea, select, radio, checkbox, and rating only after dedicated renderers/tests exist. Start with three materially different layouts, not all eight at once.

Validate the same three forms in both active template packages:
- DIMW Universal Business
- LeadFlow Digital Agency

Test the full loop: Browse → compatibility filter → preview → insert → edit → save → reopen → publish → submit through the approved callback → verify the confirmed response path. No Production or Supabase change is implied by this plan.

## Open decisions before coding

- Should a page allow multiple form instances, and what are the duplicate/section limits?
- Which exact field primitives are in v1?
- Which template theme tokens may the shared renderer consume?
- What is the approved response-storage contract for non-enquiry fields?
- Is file upload excluded from v1? (Recommended: yes.)
- How will Free/Premium entitlements be verified?
- Which existing active templates must pass the initial compatibility suite?

## Safety and change boundary

This review does not authorize implementation, database migrations, RLS changes, Storage/Auth changes, production changes, or deployment. Production Supabase and customer data remain untouched. No GitHub Actions or CircleCI were used.

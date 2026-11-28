# DIMW Universal Form Contract v1 — Phase 1 Architecture

**Status:** Proposed contract for review; not yet implemented  
**Date:** 24 November 2026  
**Scope:** Architecture and data contract only. No runtime code or database changes.

## 1. Architectural decision

The Universal Form Library is a shared, application-owned catalogue. Templates do not own copies of form definitions or field renderers. A saved website document stores a small reference to an immutable catalogue item version plus per-instance editable values.

The first release is intentionally narrow:
- One shared renderer and safe field registry.
- Contact and general inquiry forms only.
- Text, email, tel, textarea, select, radio and checkbox fields.
- One existing host submission adapter to the currently supported enquiry callback.
- No file upload, authentication, payment, CRM, webhook, generic structured response storage or sensitive-data workflows.

## 2. Existing Site Studio constraints verified

- A template package is validated by `validateTemplatePackage`, which calls `validatePackageManifest` and `validateSiteDocument`.
- Every package manifest has its own `sections` list; each section has `type`, `propsSchema`, `defaultProps`, `editor`, and a `required` flag. The current document validator rejects unknown section object keys and validates `props` against the registered package section schema.
- The document validator permits repeated section types only when that manifest definition explicitly sets `singleton: false`. Section IDs must be unique and match the existing safe ID pattern.
- Existing native Add Section intentionally supports optional singleton sections only, and its catalogue is hardcoded. It is not suitable as-is for repeatable library form instances.
- Easy Editing descriptors are generated from package schema/editor metadata by `createUniversalSimpleEditingManifest`. Its controls are limited to the currently supported editor controls; it does not automatically provide a complete dynamic form-builder editor.
- The public app loads a package-specific renderer using an explicit package ID loader map. The shared form renderer must be imported by the active package renderers and used in their section dispatch; merely adding catalogue metadata is insufficient.
- Existing published package renderers must continue to handle legacy `enquiry_form` sections unchanged.
- Existing public submit callback accepts `sender_name`, `sender_email`, `sender_phone`, and `message`, then maps these to the existing RPC parameters `p_sender_name`, `p_sender_email`, `p_sender_phone`, and `p_message`.

## 3. Canonical catalogue item contract

Use a single canonical vocabulary. Do not mix earlier Gemini variants.

```js
{
  contract: "dimw.form",
  contractVersion: 1,
  formId: "contact.basic",
  formVersion: 1,
  categoryId: "contact",
  title: "Contact form",
  description: "A simple way for visitors to contact the business.",
  tier: "free",                 // catalogue label only in V1
  lifecycle: "active",          // draft | active | retired
  submission: {
    adapter: "legacy-enquiry-v1",
    mode: "mapped-enquiry"       // mapped-enquiry | preview-only
  },
  fields: [
    {
      id: "full_name",
      type: "text",
      label: "Your name",
      required: true,
      placeholder: "Enter your name",
      constraints: { minLength: 2, maxLength: 80 },
      mapping: "sender_name"
    },
    {
      id: "email",
      type: "email",
      label: "Email address",
      required: false,
      constraints: { maxLength: 254 },
      mapping: "sender_email"
    },
    {
      id: "phone",
      type: "tel",
      label: "Phone number",
      required: false,
      constraints: { maxLength: 24 },
      mapping: "sender_phone"
    },
    {
      id: "message",
      type: "textarea",
      label: "How can we help?",
      required: true,
      constraints: { minLength: 5, maxLength: 3000 },
      mapping: "message"
    }
  ],
  layouts: [
    { layoutId: "form.card", layoutVersion: 1, tier: "free" },
    { layoutId: "form.minimal", layoutVersion: 1, tier: "free" }
  ],
  requirements: {
    fieldTypes: ["text", "email", "tel", "textarea"],
    submissionAdapters: ["legacy-enquiry-v1"],
    themeAdapter: "dimw-form-theme-v1"
  },
  preview: {
    fixtureId: "contact.basic.preview.v1"
  }
}
```

This is a catalogue item example, not a currently registered runtime object.

### Contract rules

- `formId` is stable and globally unique; `formVersion` is an integer and immutable once published.
- `contractVersion` governs the catalogue object shape; it is distinct from `formVersion`.
- `fields[].id` is unique within the form and matches `^[a-z][a-z0-9_]{0,39}$`.
- V1 field types are allowlisted. Unknown field types make an item incompatible; never silently render a generic input.
- Labels and descriptions are plain text. No HTML, arbitrary component names, event handlers, executable expressions, or arbitrary CSS.
- Constraints are type-specific and bounded. Regex patterns and custom validation code are not accepted in V1.
- Conditional rules are deferred from V1. The initial engine should not accept arbitrary expression strings.
- `mapping` is restricted to the four known legacy adapter keys. Any field without a supported mapping makes the item preview-only or incompatible for live submission.
- Layout references point to separately versioned, application-owned layout definitions. Catalogue content cannot supply JSX or CSS.
- Tier metadata is descriptive in V1; it is not an entitlement or security decision.

## 4. Saved document instance contract

The template manifest registers a shared section type `universal_form` with `singleton: false`. Each active template must declare the same closed property schema and safe defaults for that section. This is required by the current per-package document validator.

The document stores an instance reference, not a full copy of the catalogue blueprint:

```js
{
  id: "sec_universal_form_a1b2c3d4",
  type: "universal_form",
  enabled: true,
  props: {
    formId: "contact.basic",
    formVersion: 1,
    layoutId: "form.card",
    layoutVersion: 1,
    titleOverride: "",
    descriptionOverride: "",
    submitLabelOverride: ""
  }
}
```

Rules:
- The section ID is unique per instance and uses the existing safe ID format.
- Multiple `universal_form` sections are allowed because the manifest definition explicitly sets `singleton: false`.
- Catalogue fields are immutable; content changes are saved as approved per-instance overrides in a later editor contract, not by mutating the catalogue definition.
- V1 does not allow arbitrary field addition/removal from the page editor. The form type and version determine its fields.
- If a referenced form or layout version is missing, public rendering must fail safely for that section and never reinterpret it as another form.
- Old `enquiry_form` sections remain valid and render through their existing package implementation.

## 5. Submission adapter v1

The shared renderer receives a host callback; it never imports Supabase or invokes an RPC.

```ts
type LegacyEnquiryPayload = {
  sender_name: string;
  sender_email?: string;
  sender_phone?: string;
  message: string;
};

type SubmitEnquiry = (payload: LegacyEnquiryPayload) => Promise<void>;
```

The adapter maps form field IDs to these exact keys. It validates the supported mapping and serializes only these fields. The host callback remains responsible for the existing RPC call.

- Contact/inquiry forms can be live only if every required answer has an honest mapping to this payload.
- Additional structured answers are not supported as independent stored fields.
- Do not silently concatenate unrelated form fields into `message`.
- Any form requiring structured answers, uploads, booking state, registration records, payment, or multiple records remains preview-only/deferred until a separately approved backend contract exists.
- Client validation improves UX only; it is not a security boundary. The existing server endpoint remains the authoritative backend.
- No claims of spam/rate-limit protection are made until the backend implementation is inspected and verified.

## 6. V1 field matrix

| Field type | V1 renderer | Legacy payload mapping | Decision |
|---|---|---|---|
| text | Yes | sender_name or message | Include |
| email | Yes | sender_email | Include |
| tel | Yes | sender_phone | Include |
| textarea | Yes | message | Include |
| select | UI only | No general mapping | Preview-only unless a future reviewed adapter can represent it |
| radio | UI only | No general mapping | Preview-only |
| checkbox | UI only | No general mapping | Preview-only |
| number | No | None | Defer |
| date | No | None | Defer |
| rating | No | None | Defer |
| multi-select | No | None | Defer |
| file | No | None | Defer; no upload contract established |
| password/account | No | Auth-owned | Exclude |

A form can include select/radio/checkbox fields for preview, but must not be marked live-submittable unless the backend contract can preserve their meaning.

## 7. Layout contract

A layout is application-owned and identified by `layoutId` + `layoutVersion`. It consumes normalized form data and a scoped theme-token object. It does not own field logic, validation, or submission.

V1 should prove only two or three layouts:
- `form.card`: title/description above a contained field card.
- `form.minimal`: compact single-column form.
- Optional third `form.split` only after responsive and content-preservation tests.

The theme adapter maps existing manifest `themeTokens.color`, `font`, and `radius` values to CSS custom properties scoped to the form root. Do not hardcode a new palette per template and do not allow catalogue-provided arbitrary CSS.

## 8. Compatibility evaluation

A form instance is eligible for insertion/live rendering only when all required checks pass:

1. Catalogue contract version is supported.
2. Exact `formId` and `formVersion` exist and are active.
3. All field types are registered and supported.
4. Exact layout ID/version exists.
5. Template manifest registers `universal_form` with the matching closed props schema and `singleton: false`.
6. Package renderer actually imports and dispatches the shared renderer.
7. Theme adapter can resolve required tokens.
8. For live submission, the selected adapter is available and every field maps to its supported payload.
9. Public runtime has the package renderer registered.
10. Document schema version is supported.

Return structured results: `compatible`, `previewOnly`, or `incompatible`, plus stable issue codes. Do not infer capabilities from marketing metadata or a boolean flag alone.

## 9. Editing and Stack Mode boundary

- Stack Mode Browse is a new catalogue insertion experience; it must not mutate the document until the user confirms Insert.
- Insertion creates a new section ID, inserts before the footer using the existing safe document mutation path, and adds one history entry.
- Cancel/preview changes no document state and creates no history entry.
- Duplicate form instances are allowed; the existing singleton-only `listAddableNativeSections` helper must not be reused unchanged.
- Easy Editing remains unchanged in V1. The new section may initially show a safe “form settings” editing adapter only after its descriptor contract is implemented and tested. Do not make generic fields editable through unsafe arbitrary paths.
- Save, undo, redo, reopen, and publish must preserve the instance reference and layout choice.

## 10. Required acceptance tests before V1 release

- Contract validator rejects unknown root keys, unknown field types, duplicate field IDs, unsafe lengths, executable content and unknown layout versions.
- Both active templates accept the same `universal_form` section schema and permit two instances with unique IDs.
- Duplicate IDs are rejected.
- Preview and cancel do not mutate document/history.
- Insert creates exactly one history step and places the section before footer.
- Undo/redo and save/reopen preserve both instances independently.
- Both package renderers render the same form definition and layout selection.
- Existing legacy `enquiry_form` still renders and submits unchanged.
- Live contact/inquiry payload uses exact `sender_name`, `sender_email`, `sender_phone`, `message` keys.
- Preview-only form cannot invoke the live submission callback.
- Public renderer loader map resolves both active package IDs.
- Mobile keyboard, labels, required states, error announcement and focus order are tested.
- Full existing test suite and production build pass before Preview deployment.

## 11. Explicit non-goals

No production changes, database migrations, Supabase changes, RLS, Storage, Auth, file uploads, new RPC, generic form response tables, payment, CRM, webhook, premium entitlement enforcement, or production deployment are included in Phase 1.

## 12. Next phase

After this contract is reviewed, implement only the pure contract validator, catalogue registry and compatibility evaluator with unit tests. Do not yet add Stack Mode UI, database functionality or new submission infrastructure.

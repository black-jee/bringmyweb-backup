# Temporary Decision Sheet — Universal Form Library

> Decisions transcribed from the user's complete specification on 24 November 2026. This file records the approved product direction and implementation scope.

## 1. Responses destination

Choose one:

- [x] **Unified Responses Inbox** — all form submissions appear in one inbox, with form-type filters.
- [ ] **Separate inboxes** — each form type has its own response area.

Your choice: Unified Responses Inbox

Notes: One owner-only inbox with form-type filters, unread/read/archive states, and immutable answer snapshots.

## 2. Form customization

Choose one:

- [ ] **Simple customization** — edit labels, placeholders, options, and required/optional settings; no adding/removing/rearranging fields initially.
- [x] **Advanced customization** — users can add, remove, and rearrange fields.

Your choice: Advanced customization

Notes: Use a closed, per-form approved field pool. Owners may add, remove, reorder, rename labels/placeholders, edit options, and toggle required state. Stable field IDs; locked core fields and conditional contact requirements remain enforced.

## 3. Appointment and booking behaviour

Choose one:

- [x] **Request only** — visitor submits a request; website owner reviews and confirms manually. No automatic availability check or booking confirmation.
- [ ] **Automatic booking** — check availability and confirm bookings automatically. This requires a separate booking/availability workflow and must not be implied by a basic form.

Your choice: Request only

Notes: Appointment requests are not bookings. Owners manually review and confirm; no availability checks or instant confirmation.

## 4. Additional requirements

- Six distinct, fully functional forms: Contact, Customer Feedback, Quote Request, Appointment Request, Product Inquiry, Service Request.
- Unified structured responses with stable field IDs and label/value snapshots; do not flatten unrelated answers into the legacy message field.
- All six forms must have distinct, accurate visual thumbnails and use the real shared renderer in preview and on published pages.
- Preserve legacy enquiry forms and existing Easy Editing behavior; Stack Mode advanced form controls must be additive and isolated.
- Data-only definitions; strict field/type/option validation; no arbitrary HTML, JS, custom regex, file uploads, payments, or sensitive-data collection in v1.
- Use the existing published-site resolution and rate-limit protections; server resolves owner/site/version from the published slug and never trusts visitor-supplied owner IDs.
- Preview/test backend only. New database changes, if needed, must be delivered as reviewed migrations and applied only to Testing001 after validation; never Production.




## Scope reminder

- Option A: every form shown in the initial library must be genuinely functional.
- Initial proposed forms: Contact, Customer Feedback, Quote Request, Appointment Request, Product Inquiry, and Service Request.
- No preview-only or nonfunctional forms in the initial gallery.
- Keep Easy Editing unchanged.
- Preview/test environment only. Do not change production, production Supabase, or merge into `main`.
- The user has explicitly directed implementation to proceed according to the pasted specification.



Here is the complete, implementation-ready specification package for the Bring My Web (DIMW) Universal Form Library, organized strictly according to your required directory structure (universal-form-library/).
Architectural Inspection & Baseline Assumptions
Before presenting the artifacts, here is how these definitions map onto your existing Stack Mode architecture (form-contract.js, form-catalogue.js, form-submission.js, form-compatibility.js, form-template-capabilities.js, UniversalFormSection.jsx, form-insertion.js, and StackModeDirectWorkspace.jsx):
 * Non-Destructive Replacement (form-insertion.js): Each form definition is a self-contained JSON payload designed to replace the active section's formConfig node in Stack Mode state without mutating surrounding layout blocks or legacy enquiry bindings.
 * Approved Field Pool Enforcement (form-template-capabilities.js): Every form separates fields (the default active set rendered on insertion) from approvedFieldPool (the strict whitelist of fields a site owner can toggle on/off in Easy Editing). Arbitrary fields, HTML, and executable scripts are structurally impossible under this schema.
 * Versioned Adapter (form-submission.js): Submissions pass through a unified envelope (dimw.unified.v1) that binds formId, formVersion, and fieldId keys to normalized values, keeping legacy enquiry endpoints intact while routing structured responses to the Unified Responses Inbox.
 * Honest Capability Boundary: Because live repository inspection was not executed in this environment, any field type beyond basic HTML inputs (text, email, tel, textarea, select, number, date, rating) is explicitly audited in implementation/missing-capabilities.md so your engineering team knows exact renderer and backend validation requirements before deployment.
universal-form-library/
├── README.md
├── form-contract.json
├── field-registry.json
├── forms/
│   ├── contact-form.json
│   ├── customer-feedback.json
│   ├── quote-request.json
│   ├── appointment-request.json
│   ├── product-inquiry.json
│   └── service-request.json
├── gallery/
│   └── gallery-specification.md
├── editing/
│   └── simple-editing-specification.md
├── validation/
│   └── validation-specification.md
├── inbox/
│   └── responses-inbox-specification.md
├── compatibility/
│   └── compatibility-matrix.md
├── testing/
│   └── acceptance-tests.md
└── implementation/
    └── missing-capabilities.md

universal-form-library/README.md
# Bring My Web (DIMW) — Universal Form Library

## Overview
This specification package defines six production-ready, beginner-friendly website forms designed for seamless integration into **Bring My Web's Stack Mode** website builder.

The library preserves existing Stack Mode architecture (`UniversalFormSection.jsx`, `form-contract.js`, `form-catalogue.js`, `form-insertion.js`, and Easy Editing) while introducing a versioned, data-only contract capable of powering a single **Unified Responses Inbox**.

## Included Forms
1. **Contact Form** (`contact-form`) — General visitor inquiries with independently toggleable email and phone channels.
2. **Customer Feedback Form** (`customer-feedback`) — Structured satisfaction scoring with an accessible 1–5 rating control.
3. **Quote Request Form** (`quote-request`) — Project scoping and budget estimation requests.
4. **Appointment Request Form** (`appointment-request`) — Preferred date/time request intake (explicitly non-booking; business confirms manually).
5. **Product Inquiry Form** (`product-inquiry`) — Pre-sale product questions with optional quantity specification.
6. **Service Request Form** (`service-request`) — Categorized service/assistance intake with optional urgency indicator (no SLA promises).

## Visual Identity
- **Surfaces:** Warm cream (`#FAF8F5`) outer canvas with crisp white (`#FFFFFF`) elevated form cards.
- **Accents:** Soft lavender (`#EDE9FE` / `#8B5CF6`) and periwinkle (`#6366F1` / `#EEF2FF`) focus rings, active states, and primary CTA buttons.
- **Typography & Geometry:** Rounded cards (`16px`), rounded inputs (`10px`), high-contrast slate ink (`#1E1B2E`), generous vertical rhythm (`20px` field gaps), mobile-first single-column stacking with deliberate 2-column pairings on desktop (`>= 640px`).

## Integration Boundaries
- **No Arbitrary Code:** Forms are 100% declarative JSON. No HTML strings, regex injection, or JS callbacks are permitted.
- **Strict Replacement Semantics:** Selecting a form from the gallery replaces the active section's form configuration in `form-insertion.js` without altering page hierarchy.
- **Legacy Compatibility:** Existing legacy enquiry forms continue operating via `form-compatibility.js` fallback mapping until owners opt into a Universal Form.

universal-form-library/form-contract.json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "DIMW Universal Form Contract",
  "contractVersion": "1.0.0",
  "description": "Data-only contract governing form definitions, Easy Editing bounds, validation rules, and versioned submission adapters in Stack Mode.",
  "type": "object",
  "required": [
    "contractVersion",
    "formId",
    "formVersion",
    "title",
    "description",
    "category",
    "fields",
    "approvedFieldPool",
    "editingPolicy",
    "submitButtonLabel",
    "submissionAdapter",
    "successMessage"
  ],
  "additionalProperties": false,
  "properties": {
    "contractVersion": {
      "type": "string",
      "const": "1.0.0"
    },
    "formId": {
      "type": "string",
      "pattern": "^[a-z0-9-]+$",
      "description": "Immutable machine identifier used across catalogue, insertion, and inbox indexing."
    },
    "formVersion": {
      "type": "string",
      "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+$",
      "description": "Semantic version of the form schema. Stored alongside every submission to interpret historical payloads accurately."
    },
    "title": {
      "type": "string",
      "minLength": 2,
      "maxLength": 80
    },
    "description": {
      "type": "string",
      "minLength": 0,
      "maxLength": 300
    },
    "category": {
      "type": "string",
      "enum": ["general", "feedback", "sales", "scheduling", "support"]
    },
    "disclosureNotice": {
      "type": ["string", "null"],
      "maxLength": 240,
      "description": "Optional non-editable or lightly editable operational notice (e.g., clarifying that appointments require manual confirmation)."
    },
    "visualTheme": {
      "type": "object",
      "required": ["surface", "cardSurface", "accentPrimary", "accentSoft", "borderRadius"],
      "properties": {
        "surface": { "type": "string", "const": "#FAF8F5" },
        "cardSurface": { "type": "string", "const": "#FFFFFF" },
        "accentPrimary": { "type": "string", "const": "#6366F1" },
        "accentSoft": { "type": "string", "const": "#EDE9FE" },
        "borderRadius": { "type": "string", "const": "16px" }
      }
    },
    "fields": {
      "type": "array",
      "minItems": 1,
      "maxItems": 12,
      "description": "Ordered list of currently active fields rendered on the page.",
      "items": { "$ref": "#/definitions/formField" }
    },
    "approvedFieldPool": {
      "type": "array",
      "minItems": 1,
      "maxItems": 15,
      "description": "Complete whitelist of fields allowed for this formId in Easy Editing. Owners can only add/remove fields present in this array.",
      "items": { "$ref": "#/definitions/formField" }
    },
    "editingPolicy": {
      "type": "object",
      "required": [
        "allowTitleEdit",
        "allowDescriptionEdit",
        "allowSubmitLabelEdit",
        "allowFieldReorder",
        "allowAddFromPool",
        "allowRemoveFields",
        "minimumActiveFields",
        "lockedFieldIds"
      ],
      "properties": {
        "allowTitleEdit": { "type": "boolean" },
        "allowDescriptionEdit": { "type": "boolean" },
        "allowSubmitLabelEdit": { "type": "boolean" },
        "allowFieldReorder": { "type": "boolean" },
        "allowAddFromPool": { "type": "boolean" },
        "allowRemoveFields": { "type": "boolean" },
        "minimumActiveFields": { "type": "integer", "minimum": 1 },
        "lockedFieldIds": {
          "type": "array",
          "items": { "type": "string" },
          "description": "Field IDs that cannot be removed because the form loses its core purpose without them."
        },
        "conditionalContactRequirement": {
          "type": ["object", "null"],
          "description": "Optional rule requiring at least one contact method (e.g., email OR phone) to remain active/filled.",
          "properties": {
            "atLeastOneOf": {
              "type": "array",
              "items": { "type": "string" }
            },
            "errorMessage": { "type": "string" }
          }
        }
      }
    },
    "submitButtonLabel": {
      "type": "string",
      "minLength": 2,
      "maxLength": 40
    },
    "submissionAdapter": {
      "type": "object",
      "required": ["adapterId", "adapterVersion", "inboxRouting", "legacyFallbackMode"],
      "properties": {
        "adapterId": { "type": "string", "const": "dimw.unified.submission" },
        "adapterVersion": { "type": "string", "const": "1.0.0" },
        "inboxRouting": {
          "type": "object",
          "required": ["primarySubjectFieldId", "senderNameFieldId", "senderEmailFieldId", "senderPhoneFieldId"],
          "properties": {
            "primarySubjectFieldId": { "type": ["string", "null"] },
            "senderNameFieldId": { "type": ["string", "null"] },
            "senderEmailFieldId": { "type": ["string", "null"] },
            "senderPhoneFieldId": { "type": ["string", "null"] }
          }
        },
        "legacyFallbackMode": {
          "type": "string",
          "enum": ["dual_write_compatible", "structured_only"]
        }
      }
    },
    "successMessage": {
      "type": "object",
      "required": ["headline", "body"],
      "properties": {
        "headline": { "type": "string", "maxLength": 100 },
        "body": { "type": "string", "maxLength": 300 }
      }
    }
  },
  "definitions": {
    "formField": {
      "type": "object",
      "required": [
        "fieldId",
        "type",
        "label",
        "required",
        "validation",
        "display",
        "editing"
      ],
      "additionalProperties": false,
      "properties": {
        "fieldId": {
          "type": "string",
          "pattern": "^[a-z][a-z0-9_]{1,40}$",
          "description": "Stable snake_case identifier. Never changes when label is edited."
        },
        "type": {
          "type": "string",
          "enum": ["text", "email", "phone", "textarea", "select", "radio", "checkbox", "number", "date", "rating"]
        },
        "label": { "type": "string", "minLength": 1, "maxLength": 80 },
        "placeholder": { "type": ["string", "null"], "maxLength": 120 },
        "helperText": { "type": ["string", "null"], "maxLength": 160 },
        "required": { "type": "boolean" },
        "options": {
          "type": "array",
          "items": {
            "type": "object",
            "required": ["value", "label"],
            "properties": {
              "value": { "type": "string", "pattern": "^[a-z0-9_-]+$" },
              "label": { "type": "string", "minLength": 1, "maxLength": 80 }
            }
          }
        },
        "validation": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "minLength": { "type": "integer", "minimum": 0 },
            "maxLength": { "type": "integer", "minimum": 1 },
            "min": { "type": "number" },
            "max": { "type": "number" },
            "step": { "type": "number" },
            "format": { "type": "string", "enum": ["email", "e164_or_local_phone", "iso_date", "integer"] },
            "allowPastDates": { "type": "boolean" },
            "maxFutureDays": { "type": "integer", "minimum": 1 }
          }
        },
        "display": {
          "type": "object",
          "required": ["width", "order"],
          "properties": {
            "width": { "type": "string", "enum": ["full", "half"] },
            "order": { "type": "integer", "minimum": 1 },
            "rows": { "type": "integer", "minimum": 2, "maximum": 10 },
            "ratingScale": { "type": "integer", "enum": [5] },
            "ratingLabels": {
              "type": "object",
              "properties": {
                "low": { "type": "string" },
                "high": { "type": "string" }
              }
            },
            "autocomplete": { "type": ["string", "null"] }
          }
        },
        "editing": {
          "type": "object",
          "required": ["canEditLabel", "canEditPlaceholder", "canToggleRequired", "canRemove", "canEditOptions"],
          "properties": {
            "canEditLabel": { "type": "boolean" },
            "canEditPlaceholder": { "type": "boolean" },
            "canToggleRequired": { "type": "boolean" },
            "canRemove": { "type": "boolean" },
            "canEditOptions": { "type": "boolean" }
          }
        }
      }
    }
  }
}

universal-form-library/field-registry.json
{
  "registryVersion": "1.0.0",
  "description": "Controlled field registry for Bring My Web Universal Form Library. Defines allowed types, storage primitives, renderer status, and sanitization rules.",
  "fieldTypes": {
    "text": {
      "label": "Single-Line Text",
      "primitiveType": "string",
      "supportsPlaceholder": true,
      "supportsOptions": false,
      "defaultValidation": { "minLength": 1, "maxLength": 120 },
      "sanitization": ["trim", "strip_control_chars", "escape_html_on_render"],
      "displayConfig": { "allowedWidths": ["full", "half"], "defaultWidth": "full" },
      "implementationStatus": "supported_core"
    },
    "email": {
      "label": "Email Address",
      "primitiveType": "string",
      "supportsPlaceholder": true,
      "supportsOptions": false,
      "defaultValidation": { "format": "email", "maxLength": 254 },
      "sanitization": ["trim", "lowercase", "strip_control_chars"],
      "displayConfig": { "allowedWidths": ["full", "half"], "defaultWidth": "half", "inputMode": "email" },
      "implementationStatus": "supported_core"
    },
    "phone": {
      "label": "Phone Number",
      "primitiveType": "string",
      "supportsPlaceholder": true,
      "supportsOptions": false,
      "defaultValidation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "sanitization": ["trim", "allow_digits_plus_spaces_parens_hyphens"],
      "displayConfig": { "allowedWidths": ["full", "half"], "defaultWidth": "half", "inputMode": "tel" },
      "implementationStatus": "supported_core"
    },
    "textarea": {
      "label": "Multi-Line Text",
      "primitiveType": "string",
      "supportsPlaceholder": true,
      "supportsOptions": false,
      "defaultValidation": { "minLength": 5, "maxLength": 2000 },
      "sanitization": ["trim", "normalize_newlines", "escape_html_on_render"],
      "displayConfig": { "allowedWidths": ["full"], "defaultWidth": "full", "defaultRows": 4 },
      "implementationStatus": "supported_core"
    },
    "select": {
      "label": "Dropdown Select",
      "primitiveType": "string",
      "supportsPlaceholder": true,
      "supportsOptions": true,
      "defaultValidation": { "mustMatchOptionValue": true },
      "sanitization": ["trim", "exact_option_whitelist"],
      "displayConfig": { "allowedWidths": ["full", "half"], "defaultWidth": "full" },
      "implementationStatus": "supported_core"
    },
    "radio": {
      "label": "Single-Choice Radio Group",
      "primitiveType": "string",
      "supportsPlaceholder": false,
      "supportsOptions": true,
      "defaultValidation": { "mustMatchOptionValue": true },
      "sanitization": ["trim", "exact_option_whitelist"],
      "displayConfig": { "allowedWidths": ["full"], "defaultWidth": "full", "layout": "pill_or_stacked" },
      "implementationStatus": "requires_renderer_verification"
    },
    "checkbox": {
      "label": "Boolean Consent / Toggle Checkbox",
      "primitiveType": "boolean",
      "supportsPlaceholder": false,
      "supportsOptions": false,
      "defaultValidation": {},
      "sanitization": ["coerce_strict_boolean"],
      "displayConfig": { "allowedWidths": ["full"], "defaultWidth": "full" },
      "implementationStatus": "requires_renderer_verification"
    },
    "number": {
      "label": "Numeric Input",
      "primitiveType": "number",
      "supportsPlaceholder": true,
      "supportsOptions": false,
      "defaultValidation": { "format": "integer", "min": 1, "max": 100000 },
      "sanitization": ["parse_finite_number"],
      "displayConfig": { "allowedWidths": ["full", "half"], "defaultWidth": "half", "inputMode": "numeric" },
      "implementationStatus": "requires_renderer_verification"
    },
    "date": {
      "label": "Date Picker",
      "primitiveType": "string",
      "supportsPlaceholder": false,
      "supportsOptions": false,
      "defaultValidation": { "format": "iso_date", "allowPastDates": false, "maxFutureDays": 365 },
      "sanitization": ["trim", "validate_iso_yyyy_mm_dd"],
      "displayConfig": { "allowedWidths": ["full", "half"], "defaultWidth": "half" },
      "implementationStatus": "requires_renderer_verification"
    },
    "rating": {
      "label": "5-Star Satisfaction Rating",
      "primitiveType": "integer",
      "supportsPlaceholder": false,
      "supportsOptions": false,
      "defaultValidation": { "format": "integer", "min": 1, "max": 5 },
      "sanitization": ["coerce_integer_1_to_5"],
      "displayConfig": { "allowedWidths": ["full"], "defaultWidth": "full", "scale": 5, "interactiveControl": "accessible_star_radiogroup" },
      "implementationStatus": "requires_renderer_and_inbox_component"
    }
  }
}

universal-form-library/forms/contact-form.json
{
  "contractVersion": "1.0.0",
  "formId": "contact-form",
  "formVersion": "1.0.0",
  "title": "Get in Touch",
  "description": "Have a question or want to work together? Send us a message and we will get back to you soon.",
  "category": "general",
  "disclosureNotice": null,
  "visualTheme": {
    "surface": "#FAF8F5",
    "cardSurface": "#FFFFFF",
    "accentPrimary": "#6366F1",
    "accentSoft": "#EDE9FE",
    "borderRadius": "16px"
  },
  "fields": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Aarav Sharma",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@example.com",
      "helperText": null,
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "+91 98765 43210",
      "helperText": "Optional — helpful if you prefer a quick call.",
      "required": false,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "subject",
      "type": "text",
      "label": "Subject",
      "placeholder": "What is this regarding?",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 2, "maxLength": 140 },
      "display": { "width": "full", "order": 4, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "message",
      "type": "textarea",
      "label": "Message",
      "placeholder": "Write your message here...",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 5, "maxLength": 2000 },
      "display": { "width": "full", "order": 5, "rows": 4, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    }
  ],
  "approvedFieldPool": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Aarav Sharma",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@example.com",
      "helperText": null,
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "+91 98765 43210",
      "helperText": "Optional — helpful if you prefer a quick call.",
      "required": false,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    },
    {
      "fieldId": "subject",
      "type": "text",
      "label": "Subject",
      "placeholder": "What is this regarding?",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 2, "maxLength": 140 },
      "display": { "width": "full", "order": 4, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    },
    {
      "fieldId": "message",
      "type": "textarea",
      "label": "Message",
      "placeholder": "Write your message here...",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 5, "maxLength": 2000 },
      "display": { "width": "full", "order": 5, "rows": 4, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "company_name",
      "type": "text",
      "label": "Company / Organization",
      "placeholder": "Your business name (optional)",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 1, "maxLength": 120 },
      "display": { "width": "full", "order": 6, "autocomplete": "organization" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    }
  ],
  "editingPolicy": {
    "allowTitleEdit": true,
    "allowDescriptionEdit": true,
    "allowSubmitLabelEdit": true,
    "allowFieldReorder": true,
    "allowAddFromPool": true,
    "allowRemoveFields": true,
    "minimumActiveFields": 3,
    "lockedFieldIds": ["full_name", "message"],
    "conditionalContactRequirement": {
      "atLeastOneOf": ["email", "phone"],
      "errorMessage": "Keep at least Email Address or Phone Number enabled so visitors can be reached."
    }
  },
  "submitButtonLabel": "Send Message",
  "submissionAdapter": {
    "adapterId": "dimw.unified.submission",
    "adapterVersion": "1.0.0",
    "inboxRouting": {
      "primarySubjectFieldId": "subject",
      "senderNameFieldId": "full_name",
      "senderEmailFieldId": "email",
      "senderPhoneFieldId": "phone"
    },
    "legacyFallbackMode": "dual_write_compatible"
  },
  "successMessage": {
    "headline": "Message received",
    "body": "Thank you for reaching out. We have received your message and will reply soon."
  }
}

universal-form-library/forms/customer-feedback.json
{
  "contractVersion": "1.0.0",
  "formId": "customer-feedback",
  "formVersion": "1.0.0",
  "title": "Share Your Feedback",
  "description": "Your experience helps us improve. Tell us how we did in less than a minute.",
  "category": "feedback",
  "disclosureNotice": null,
  "visualTheme": {
    "surface": "#FAF8F5",
    "cardSurface": "#FFFFFF",
    "accentPrimary": "#6366F1",
    "accentSoft": "#EDE9FE",
    "borderRadius": "16px"
  },
  "fields": [
    {
      "fieldId": "overall_rating",
      "type": "rating",
      "label": "Overall Rating",
      "placeholder": null,
      "helperText": "Select from 1 (Poor) to 5 (Excellent)",
      "required": true,
      "validation": { "format": "integer", "min": 1, "max": 5 },
      "display": {
        "width": "full",
        "order": 1,
        "ratingScale": 5,
        "ratingLabels": { "low": "Needs improvement", "high": "Loved it" },
        "autocomplete": null
      },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": false,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "feedback_category",
      "type": "select",
      "label": "What is your feedback about?",
      "placeholder": "Choose a category",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "product_quality", "label": "Product Quality" },
        { "value": "customer_service", "label": "Customer Service" },
        { "value": "website_experience", "label": "Website Experience" },
        { "value": "pricing_value", "label": "Pricing & Value" },
        { "value": "suggestion", "label": "Feature or Improvement Suggestion" },
        { "value": "other", "label": "Other" }
      ],
      "validation": {},
      "display": { "width": "full", "order": 2, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": true
      }
    },
    {
      "fieldId": "comments",
      "type": "textarea",
      "label": "Your Comments",
      "placeholder": "What worked well, or what could we do better?",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 5, "maxLength": 2000 },
      "display": { "width": "full", "order": 3, "rows": 4, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "customer_name",
      "type": "text",
      "label": "Your Name (Optional)",
      "placeholder": "Leave blank to submit anonymously",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 1, "maxLength": 100 },
      "display": { "width": "half", "order": 4, "autocomplete": "name" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address (Optional)",
      "placeholder": "you@example.com",
      "helperText": "Only needed if you would like us to follow up.",
      "required": false,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 5, "autocomplete": "email" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    }
  ],
  "approvedFieldPool": [
    {
      "fieldId": "overall_rating",
      "type": "rating",
      "label": "Overall Rating",
      "placeholder": null,
      "helperText": "Select from 1 (Poor) to 5 (Excellent)",
      "required": true,
      "validation": { "format": "integer", "min": 1, "max": 5 },
      "display": { "width": "full", "order": 1, "ratingScale": 5, "ratingLabels": { "low": "Needs improvement", "high": "Loved it" }, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": false, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "feedback_category",
      "type": "select",
      "label": "What is your feedback about?",
      "placeholder": "Choose a category",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "product_quality", "label": "Product Quality" },
        { "value": "customer_service", "label": "Customer Service" },
        { "value": "website_experience", "label": "Website Experience" },
        { "value": "pricing_value", "label": "Pricing & Value" },
        { "value": "suggestion", "label": "Feature or Improvement Suggestion" },
        { "value": "other", "label": "Other" }
      ],
      "validation": {},
      "display": { "width": "full", "order": 2, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": true }
    },
    {
      "fieldId": "comments",
      "type": "textarea",
      "label": "Your Comments",
      "placeholder": "What worked well, or what could we do better?",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 5, "maxLength": 2000 },
      "display": { "width": "full", "order": 3, "rows": 4, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "customer_name",
      "type": "text",
      "label": "Your Name (Optional)",
      "placeholder": "Leave blank to submit anonymously",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 1, "maxLength": 100 },
      "display": { "width": "half", "order": 4, "autocomplete": "name" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address (Optional)",
      "placeholder": "you@example.com",
      "helperText": "Only needed if you would like us to follow up.",
      "required": false,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 5, "autocomplete": "email" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    }
  ],
  "editingPolicy": {
    "allowTitleEdit": true,
    "allowDescriptionEdit": true,
    "allowSubmitLabelEdit": true,
    "allowFieldReorder": true,
    "allowAddFromPool": true,
    "allowRemoveFields": true,
    "minimumActiveFields": 2,
    "lockedFieldIds": ["overall_rating", "comments"],
    "conditionalContactRequirement": null
  },
  "submitButtonLabel": "Submit Feedback",
  "submissionAdapter": {
    "adapterId": "dimw.unified.submission",
    "adapterVersion": "1.0.0",
    "inboxRouting": {
      "primarySubjectFieldId": "feedback_category",
      "senderNameFieldId": "customer_name",
      "senderEmailFieldId": "email",
      "senderPhoneFieldId": null
    },
    "legacyFallbackMode": "structured_only"
  },
  "successMessage": {
    "headline": "Thank you for your feedback",
    "body": "We appreciate you taking the time to share your thoughts with us."
  }
}

universal-form-library/forms/quote-request.json
{
  "contractVersion": "1.0.0",
  "formId": "quote-request",
  "formVersion": "1.0.0",
  "title": "Request a Quote",
  "description": "Tell us a little about what you need and we will prepare a tailored price estimate.",
  "category": "sales",
  "disclosureNotice": "Estimates are tailored to your scope and are non-binding until confirmed.",
  "visualTheme": {
    "surface": "#FAF8F5",
    "cardSurface": "#FFFFFF",
    "accentPrimary": "#6366F1",
    "accentSoft": "#EDE9FE",
    "borderRadius": "16px"
  },
  "fields": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Priya Nair",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@company.com",
      "helperText": "Where we should send your estimate.",
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "+91 98765 43210",
      "helperText": null,
      "required": true,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "service_required",
      "type": "select",
      "label": "Service Required",
      "placeholder": "Select a service",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "consultation", "label": "Consultation & Planning" },
        { "value": "standard_package", "label": "Standard Service Package" },
        { "value": "custom_project", "label": "Custom Project / Build" },
        { "value": "ongoing_maintenance", "label": "Ongoing Support & Maintenance" },
        { "value": "other", "label": "Other (Specify Below)" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 4, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": false,
        "canEditOptions": true
      }
    },
    {
      "fieldId": "estimated_budget",
      "type": "select",
      "label": "Estimated Budget (Optional)",
      "placeholder": "Select a budget range",
      "helperText": "Helps us recommend the right scope.",
      "required": false,
      "options": [
        { "value": "undecided", "label": "Not sure yet / Need guidance" },
        { "value": "tier_1", "label": "Starter / Small Scope" },
        { "value": "tier_2", "label": "Standard / Mid-Size Scope" },
        { "value": "tier_3", "label": "Comprehensive / Large Scope" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 5, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": true
      }
    },
    {
      "fieldId": "project_description",
      "type": "textarea",
      "label": "Project Description",
      "placeholder": "Describe your goals, key deliverables, location, or preferred timeline...",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 10, "maxLength": 2500 },
      "display": { "width": "full", "order": 6, "rows": 5, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    }
  ],
  "approvedFieldPool": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Priya Nair",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@company.com",
      "helperText": "Where we should send your estimate.",
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "+91 98765 43210",
      "helperText": null,
      "required": true,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    },
    {
      "fieldId": "service_required",
      "type": "select",
      "label": "Service Required",
      "placeholder": "Select a service",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "consultation", "label": "Consultation & Planning" },
        { "value": "standard_package", "label": "Standard Service Package" },
        { "value": "custom_project", "label": "Custom Project / Build" },
        { "value": "ongoing_maintenance", "label": "Ongoing Support & Maintenance" },
        { "value": "other", "label": "Other (Specify Below)" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 4, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": false, "canEditOptions": true }
    },
    {
      "fieldId": "estimated_budget",
      "type": "select",
      "label": "Estimated Budget (Optional)",
      "placeholder": "Select a budget range",
      "helperText": "Helps us recommend the right scope.",
      "required": false,
      "options": [
        { "value": "undecided", "label": "Not sure yet / Need guidance" },
        { "value": "tier_1", "label": "Starter / Small Scope" },
        { "value": "tier_2", "label": "Standard / Mid-Size Scope" },
        { "value": "tier_3", "label": "Comprehensive / Large Scope" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 5, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": true }
    },
    {
      "fieldId": "project_description",
      "type": "textarea",
      "label": "Project Description",
      "placeholder": "Describe your goals, key deliverables, location, or preferred timeline...",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 10, "maxLength": 2500 },
      "display": { "width": "full", "order": 6, "rows": 5, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "company_name",
      "type": "text",
      "label": "Company Name (Optional)",
      "placeholder": "Business or organization name",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 1, "maxLength": 120 },
      "display": { "width": "full", "order": 7, "autocomplete": "organization" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    }
  ],
  "editingPolicy": {
    "allowTitleEdit": true,
    "allowDescriptionEdit": true,
    "allowSubmitLabelEdit": true,
    "allowFieldReorder": true,
    "allowAddFromPool": true,
    "allowRemoveFields": true,
    "minimumActiveFields": 4,
    "lockedFieldIds": ["full_name", "email", "service_required", "project_description"],
    "conditionalContactRequirement": null
  },
  "submitButtonLabel": "Request Estimate",
  "submissionAdapter": {
    "adapterId": "dimw.unified.submission",
    "adapterVersion": "1.0.0",
    "inboxRouting": {
      "primarySubjectFieldId": "service_required",
      "senderNameFieldId": "full_name",
      "senderEmailFieldId": "email",
      "senderPhoneFieldId": "phone"
    },
    "legacyFallbackMode": "dual_write_compatible"
  },
  "successMessage": {
    "headline": "Quote request sent",
    "body": "Thank you! We have received your project details and will prepare your estimate shortly."
  }
}

universal-form-library/forms/appointment-request.json
{
  "contractVersion": "1.0.0",
  "formId": "appointment-request",
  "formVersion": "1.0.0",
  "title": "Request an Appointment",
  "description": "Choose your preferred date and time window below. Our team will contact you to confirm your appointment.",
  "category": "scheduling",
  "disclosureNotice": "This is a booking request, not an instant confirmation. We will reach out by phone or email to confirm availability.",
  "visualTheme": {
    "surface": "#FAF8F5",
    "cardSurface": "#FFFFFF",
    "accentPrimary": "#6366F1",
    "accentSoft": "#EDE9FE",
    "borderRadius": "16px"
  },
  "fields": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Rohan Mehta",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@example.com",
      "helperText": null,
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "+91 98765 43210",
      "helperText": "Used to confirm your appointment time.",
      "required": true,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "service_required",
      "type": "select",
      "label": "Service Required",
      "placeholder": "Select appointment type",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "initial_consultation", "label": "Initial Consultation" },
        { "value": "standard_session", "label": "Standard Appointment" },
        { "value": "follow_up", "label": "Follow-Up Visit" },
        { "value": "on_site_visit", "label": "On-Site / In-Person Visit" },
        { "value": "other", "label": "Other" }
      ],
      "validation": {},
      "display": { "width": "full", "order": 4, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": false,
        "canEditOptions": true
      }
    },
    {
      "fieldId": "preferred_date",
      "type": "date",
      "label": "Preferred Date",
      "placeholder": null,
      "helperText": "Subject to availability.",
      "required": true,
      "validation": { "format": "iso_date", "allowPastDates": false, "maxFutureDays": 180 },
      "display": { "width": "half", "order": 5, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": false,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "preferred_time",
      "type": "select",
      "label": "Preferred Time Window",
      "placeholder": "Select time of day",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "morning_9_12", "label": "Morning (9:00 AM – 12:00 PM)" },
        { "value": "afternoon_12_3", "label": "Early Afternoon (12:00 PM – 3:00 PM)" },
        { "value": "late_afternoon_3_6", "label": "Late Afternoon (3:00 PM – 6:00 PM)" },
        { "value": "evening_after_6", "label": "Evening (After 6:00 PM)" },
        { "value": "flexible", "label": "Flexible / Any Time" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 6, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": false,
        "canEditOptions": true
      }
    },
    {
      "fieldId": "additional_message",
      "type": "textarea",
      "label": "Additional Notes (Optional)",
      "placeholder": "Share any preferences, alternate dates, or helpful details...",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 0, "maxLength": 1500 },
      "display": { "width": "full", "order": 7, "rows": 3, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    }
  ],
  "approvedFieldPool": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Rohan Mehta",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@example.com",
      "helperText": null,
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "+91 98765 43210",
      "helperText": "Used to confirm your appointment time.",
      "required": true,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "service_required",
      "type": "select",
      "label": "Service Required",
      "placeholder": "Select appointment type",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "initial_consultation", "label": "Initial Consultation" },
        { "value": "standard_session", "label": "Standard Appointment" },
        { "value": "follow_up", "label": "Follow-Up Visit" },
        { "value": "on_site_visit", "label": "On-Site / In-Person Visit" },
        { "value": "other", "label": "Other" }
      ],
      "validation": {},
      "display": { "width": "full", "order": 4, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": false, "canEditOptions": true }
    },
    {
      "fieldId": "preferred_date",
      "type": "date",
      "label": "Preferred Date",
      "placeholder": null,
      "helperText": "Subject to availability.",
      "required": true,
      "validation": { "format": "iso_date", "allowPastDates": false, "maxFutureDays": 180 },
      "display": { "width": "half", "order": 5, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": false, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "preferred_time",
      "type": "select",
      "label": "Preferred Time Window",
      "placeholder": "Select time of day",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "morning_9_12", "label": "Morning (9:00 AM – 12:00 PM)" },
        { "value": "afternoon_12_3", "label": "Early Afternoon (12:00 PM – 3:00 PM)" },
        { "value": "late_afternoon_3_6", "label": "Late Afternoon (3:00 PM – 6:00 PM)" },
        { "value": "evening_after_6", "label": "Evening (After 6:00 PM)" },
        { "value": "flexible", "label": "Flexible / Any Time" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 6, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": false, "canEditOptions": true }
    },
    {
      "fieldId": "additional_message",
      "type": "textarea",
      "label": "Additional Notes (Optional)",
      "placeholder": "Share any preferences, alternate dates, or helpful details...",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 0, "maxLength": 1500 },
      "display": { "width": "full", "order": 7, "rows": 3, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    }
  ],
  "editingPolicy": {
    "allowTitleEdit": true,
    "allowDescriptionEdit": true,
    "allowSubmitLabelEdit": true,
    "allowFieldReorder": true,
    "allowAddFromPool": true,
    "allowRemoveFields": true,
    "minimumActiveFields": 5,
    "lockedFieldIds": ["full_name", "email", "phone", "service_required", "preferred_date"],
    "conditionalContactRequirement": null
  },
  "submitButtonLabel": "Request Appointment",
  "submissionAdapter": {
    "adapterId": "dimw.unified.submission",
    "adapterVersion": "1.0.0",
    "inboxRouting": {
      "primarySubjectFieldId": "service_required",
      "senderNameFieldId": "full_name",
      "senderEmailFieldId": "email",
      "senderPhoneFieldId": "phone"
    },
    "legacyFallbackMode": "dual_write_compatible"
  },
  "successMessage": {
    "headline": "Appointment request received",
    "body": "Your preferred date and time have been logged. We will contact you shortly to confirm your appointment."
  }
}

universal-form-library/forms/product-inquiry.json
{
  "contractVersion": "1.0.0",
  "formId": "product-inquiry",
  "formVersion": "1.0.0",
  "title": "Ask About a Product",
  "description": "Need details on specifications, availability, or bulk orders? Send us your product question.",
  "category": "sales",
  "disclosureNotice": null,
  "visualTheme": {
    "surface": "#FAF8F5",
    "cardSurface": "#FFFFFF",
    "accentPrimary": "#6366F1",
    "accentSoft": "#EDE9FE",
    "borderRadius": "16px"
  },
  "fields": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Ananya Verma",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@example.com",
      "helperText": null,
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number (Optional)",
      "placeholder": "+91 98765 43210",
      "helperText": null,
      "required": false,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "product_name",
      "type": "text",
      "label": "Product Name or Interest",
      "placeholder": "e.g. Handcrafted Oak Desk — Medium",
      "helperText": "Enter the item name, SKU, or product category.",
      "required": true,
      "validation": { "minLength": 2, "maxLength": 140 },
      "display": { "width": "half", "order": 4, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "quantity",
      "type": "number",
      "label": "Estimated Quantity (Optional)",
      "placeholder": "e.g. 1",
      "helperText": null,
      "required": false,
      "validation": { "format": "integer", "min": 1, "max": 100000 },
      "display": { "width": "half", "order": 5, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "question_message",
      "type": "textarea",
      "label": "Your Question",
      "placeholder": "Ask about dimensions, materials, customization, shipping, or stock...",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 5, "maxLength": 2000 },
      "display": { "width": "full", "order": 6, "rows": 4, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    }
  ],
  "approvedFieldPool": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Ananya Verma",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@example.com",
      "helperText": null,
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number (Optional)",
      "placeholder": "+91 98765 43210",
      "helperText": null,
      "required": false,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    },
    {
      "fieldId": "product_name",
      "type": "text",
      "label": "Product Name or Interest",
      "placeholder": "e.g. Handcrafted Oak Desk — Medium",
      "helperText": "Enter the item name, SKU, or product category.",
      "required": true,
      "validation": { "minLength": 2, "maxLength": 140 },
      "display": { "width": "half", "order": 4, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "quantity",
      "type": "number",
      "label": "Estimated Quantity (Optional)",
      "placeholder": "e.g. 1",
      "helperText": null,
      "required": false,
      "validation": { "format": "integer", "min": 1, "max": 100000 },
      "display": { "width": "half", "order": 5, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    },
    {
      "fieldId": "question_message",
      "type": "textarea",
      "label": "Your Question",
      "placeholder": "Ask about dimensions, materials, customization, shipping, or stock...",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 5, "maxLength": 2000 },
      "display": { "width": "full", "order": 6, "rows": 4, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    }
  ],
  "editingPolicy": {
    "allowTitleEdit": true,
    "allowDescriptionEdit": true,
    "allowSubmitLabelEdit": true,
    "allowFieldReorder": true,
    "allowAddFromPool": true,
    "allowRemoveFields": true,
    "minimumActiveFields": 4,
    "lockedFieldIds": ["full_name", "email", "product_name", "question_message"],
    "conditionalContactRequirement": null
  },
  "submitButtonLabel": "Send Product Inquiry",
  "submissionAdapter": {
    "adapterId": "dimw.unified.submission",
    "adapterVersion": "1.0.0",
    "inboxRouting": {
      "primarySubjectFieldId": "product_name",
      "senderNameFieldId": "full_name",
      "senderEmailFieldId": "email",
      "senderPhoneFieldId": "phone"
    },
    "legacyFallbackMode": "dual_write_compatible"
  },
  "successMessage": {
    "headline": "Product inquiry sent",
    "body": "Thank you for asking! We will review your product question and get back to you shortly."
  }
}

universal-form-library/forms/service-request.json
{
  "contractVersion": "1.0.0",
  "formId": "service-request",
  "formVersion": "1.0.0",
  "title": "Request a Service",
  "description": "Tell us what assistance you need and we will review your request and follow up.",
  "category": "support",
  "disclosureNotice": "All requests are reviewed in order of receipt. Submitting this form logs your request for team follow-up.",
  "visualTheme": {
    "surface": "#FAF8F5",
    "cardSurface": "#FFFFFF",
    "accentPrimary": "#6366F1",
    "accentSoft": "#EDE9FE",
    "borderRadius": "16px"
  },
  "fields": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Vikram Kulkarni",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@example.com",
      "helperText": null,
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "+91 98765 43210",
      "helperText": "Helpful if we need quick clarification.",
      "required": true,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": false
      }
    },
    {
      "fieldId": "service_category",
      "type": "select",
      "label": "Service Category",
      "placeholder": "Choose a service category",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "installation_setup", "label": "Installation & Setup" },
        { "value": "repair_troubleshooting", "label": "Repair & Troubleshooting" },
        { "value": "routine_maintenance", "label": "Routine Maintenance" },
        { "value": "account_billing", "label": "Account or Billing Assistance" },
        { "value": "general_assistance", "label": "General Service Assistance" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 4, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": false,
        "canEditOptions": true
      }
    },
    {
      "fieldId": "urgency",
      "type": "select",
      "label": "Urgency (Optional)",
      "placeholder": "Select urgency level",
      "helperText": "Helps us prioritize — does not guarantee a specific response window.",
      "required": false,
      "options": [
        { "value": "low", "label": "Low — Flexible timing" },
        { "value": "normal", "label": "Normal — Standard request" },
        { "value": "high", "label": "High — Time-sensitive issue" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 5, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": true,
        "canRemove": true,
        "canEditOptions": true
      }
    },
    {
      "fieldId": "requirement_description",
      "type": "textarea",
      "label": "Description of Requirement",
      "placeholder": "Explain what you need help with, including any relevant location, model, or context...",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 10, "maxLength": 2500 },
      "display": { "width": "full", "order": 6, "rows": 5, "autocomplete": null },
      "editing": {
        "canEditLabel": true,
        "canEditPlaceholder": true,
        "canToggleRequired": false,
        "canRemove": false,
        "canEditOptions": false
      }
    }
  ],
  "approvedFieldPool": [
    {
      "fieldId": "full_name",
      "type": "text",
      "label": "Full Name",
      "placeholder": "e.g. Vikram Kulkarni",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 2, "maxLength": 100 },
      "display": { "width": "full", "order": 1, "autocomplete": "name" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "email",
      "type": "email",
      "label": "Email Address",
      "placeholder": "you@example.com",
      "helperText": null,
      "required": true,
      "validation": { "format": "email", "maxLength": 254 },
      "display": { "width": "half", "order": 2, "autocomplete": "email" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "phone",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "+91 98765 43210",
      "helperText": "Helpful if we need quick clarification.",
      "required": true,
      "validation": { "format": "e164_or_local_phone", "minLength": 7, "maxLength": 22 },
      "display": { "width": "half", "order": 3, "autocomplete": "tel" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    },
    {
      "fieldId": "service_category",
      "type": "select",
      "label": "Service Category",
      "placeholder": "Choose a service category",
      "helperText": null,
      "required": true,
      "options": [
        { "value": "installation_setup", "label": "Installation & Setup" },
        { "value": "repair_troubleshooting", "label": "Repair & Troubleshooting" },
        { "value": "routine_maintenance", "label": "Routine Maintenance" },
        { "value": "account_billing", "label": "Account or Billing Assistance" },
        { "value": "general_assistance", "label": "General Service Assistance" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 4, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": false, "canEditOptions": true }
    },
    {
      "fieldId": "urgency",
      "type": "select",
      "label": "Urgency (Optional)",
      "placeholder": "Select urgency level",
      "helperText": "Helps us prioritize — does not guarantee a specific response window.",
      "required": false,
      "options": [
        { "value": "low", "label": "Low — Flexible timing" },
        { "value": "normal", "label": "Normal — Standard request" },
        { "value": "high", "label": "High — Time-sensitive issue" }
      ],
      "validation": {},
      "display": { "width": "half", "order": 5, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": true }
    },
    {
      "fieldId": "requirement_description",
      "type": "textarea",
      "label": "Description of Requirement",
      "placeholder": "Explain what you need help with, including any relevant location, model, or context...",
      "helperText": null,
      "required": true,
      "validation": { "minLength": 10, "maxLength": 2500 },
      "display": { "width": "full", "order": 6, "rows": 5, "autocomplete": null },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": false, "canRemove": false, "canEditOptions": false }
    },
    {
      "fieldId": "service_address",
      "type": "text",
      "label": "Service Location / City (Optional)",
      "placeholder": "Neighborhood, city, or postal code",
      "helperText": null,
      "required": false,
      "validation": { "minLength": 2, "maxLength": 140 },
      "display": { "width": "full", "order": 7, "autocomplete": "street-address" },
      "editing": { "canEditLabel": true, "canEditPlaceholder": true, "canToggleRequired": true, "canRemove": true, "canEditOptions": false }
    }
  ],
  "editingPolicy": {
    "allowTitleEdit": true,
    "allowDescriptionEdit": true,
    "allowSubmitLabelEdit": true,
    "allowFieldReorder": true,
    "allowAddFromPool": true,
    "allowRemoveFields": true,
    "minimumActiveFields": 4,
    "lockedFieldIds": ["full_name", "email", "service_category", "requirement_description"],
    "conditionalContactRequirement": null
  },
  "submitButtonLabel": "Submit Service Request",
  "submissionAdapter": {
    "adapterId": "dimw.unified.submission",
    "adapterVersion": "1.0.0",
    "inboxRouting": {
      "primarySubjectFieldId": "service_category",
      "senderNameFieldId": "full_name",
      "senderEmailFieldId": "email",
      "senderPhoneFieldId": "phone"
    },
    "legacyFallbackMode": "dual_write_compatible"
  },
  "successMessage": {
    "headline": "Service request logged",
    "body": "We have received your service details. Our team will review your request and follow up soon."
  }
}

universal-form-library/gallery/gallery-specification.md
# Gallery & Full-Screen Preview Specification

## 1. Visual Design Tokens (Shared Across Gallery, Preview & Live Canvas)
- **Outer Section Surface:** `#FAF8F5` (Warm Cream)
- **Form Card Surface:** `#FFFFFF` (Pure White) with `1px solid #E8E4F0` border and `0 8px 24px rgba(30, 27, 46, 0.05)` elevation shadow
- **Primary Accent (CTA & Focus Ring):** `#6366F1` (Periwinkle) with `#4F46E5` hover state and `3px solid #EDE9FE` soft lavender focus halo
- **Secondary Accent / Badges:** `#EDE9FE` fill with `#5B21B6` text
- **Primary Text:** `#1E1B2E` | **Secondary / Helper Text:** `#645E7A` | **Input Border:** `#DCD7E8`
- **Corner Radius:** `16px` card container, `10px` input controls, `9999px` category pills

---

## 2. Gallery Card & Thumbnail Specifications
Each gallery tile renders a **structural miniature wireframe** generated directly from the form JSON's `fields` array (not a generic stock graphic), paired with the form's title, 1-line purpose summary, and field count pill.

| Form ID | Gallery Card Title | Structural Miniature Thumbnail Layout | Visual Differentiator |
| :--- | :--- | :--- | :--- |
| `contact-form` | **Contact Form** | Full-width Name bar → Split 50/50 Email + Phone bars → Full-width Subject bar → Tall Message box → Periwinkle CTA | Clean 5-row conversational balance; balanced dual-channel contact row |
| `customer-feedback` | **Customer Feedback** | **5 lavender-outlined star icons** at top → Dropdown pill → Tall Comments box → Split 50/50 Optional Name + Email → Periwinkle CTA | Immediately recognizable 5-star rating bar leading the card |
| `quote-request` | **Quote Request** | Full-width Name → Split Email + Phone → Split **Service Select + Budget Select** (with chevron badges) → Tall Project Scope box → Periwinkle CTA | Paired dual-dropdown row signaling scoping & budget selection |
| `appointment-request` | **Appointment Request** | Soft lavender notice banner → Full-width Name → Split Email + Phone → Service Select → Split **Date Picker (calendar icon) + Time Window Select** → Compact Notes → Periwinkle CTA | Distinct Date + Time Window row + top confirmation notice pill |
| `product-inquiry` | **Product Inquiry** | Full-width Name → Split Email + Phone → Split **Product Name text + Numeric Quantity stepper box** → Tall Question box → Periwinkle CTA | Asymmetric Product Name + compact Quantity input row |
| `service-request` | **Service Request** | Soft neutral notice bar → Full-width Name → Split Email + Phone → Split **Service Category Select + Urgency Badge Select** → Tall Requirement box → Periwinkle CTA | Paired Category + Urgency priority selector row |

---

## 3. Navigation & Full-Screen Preview Contract
Preserves existing `form-catalogue.js` and `form-insertion.js` interaction flow without modification:

1. **Choose Form (Gallery Grid):**
   - Displays a responsive 2-column (tablet) / 3-column (desktop) grid of the six cards over a `#FAF8F5` surface.
   - Clicking any card opens the Full-Screen Preview modal/route for that `formId`.
2. **Full-Screen Form Preview:**
   - **Top Bar:**
     - Left: `← Back` button (returns directly to **Choose Form** grid without mutating canvas state).
     - Center: Form Title + `v1.0.0` badge + "Interactive Preview" tag.
     - Right: Primary periwinkle button `Select Form`.
   - **Stage:**
     - Renders the **actual `UniversalFormSection` component** bound to the selected form JSON in `previewMode={true}`.
     - Visitors/owners can focus inputs, open dropdowns, pick dates, click stars, and test inline validation states in real time.
     - Submitting inside preview triggers an in-preview simulated `successMessage` banner with a `"Reset Preview"` link (never writes to production inbox).
   - **Mobile / Desktop Toggle (Optional if already in header):** Allows checking mobile single-column collapse (`375px`) vs. desktop 2-column grid (`680px` max card width).
3. **Selection & Replacement (`form-insertion.js`):**
   - Clicking `Select Form` executes complete replacement of the active section's `formConfig` with a deep clone of the selected form JSON.
   - Modal closes and returns user to Stack Mode workspace with the newly inserted form active and ready for Easy Editing.

universal-form-library/editing/simple-editing-specification.md
# Simple Editing (Easy Editing) Specification

## 1. Core Principles
Website owners customize forms directly inside Stack Mode's Easy Editing sidebar without writing code, formulas, or regex.
- **Closed Pool Guarantee:** Owners can toggle fields on/off **only** from the selected form's `approvedFieldPool`. Cross-form field injection (e.g., adding `preferred_date` to `contact-form`) is blocked at both UI and state reducer levels.
- **Stable ID Preservation:** Editing a field's `label` or `placeholder` updates display strings only; `fieldId` remains immutable so historical inbox submissions never break.

---

## 2. Global Editable Controls (All 6 Forms)
- **Form Header:** Edit `title` (max 80 chars) and `description` (max 300 chars).
- **Submit CTA:** Edit `submitButtonLabel` (max 40 chars).
- **Success State:** Edit `successMessage.headline` and `successMessage.body`.
- **Field Reordering:** Drag-and-drop or Up/Down buttons to update `display.order`.

---

## 3. Per-Form Editing Matrix

| Form ID | Locked Fields (Cannot Remove) | Toggleable / Removable Fields | Additional Approved Pool Fields (Off by Default) | Dropdown Options Editable? |
| :--- | :--- | :--- | :--- | :--- |
| **`contact-form`** | `full_name`, `message` | `email`, `phone`, `subject` *(Guardrail: at least one of `email` or `phone` must stay active)* | `company_name` | N/A |
| **`customer-feedback`** | `overall_rating`, `comments` | `feedback_category`, `customer_name`, `email` | None (all 5 active by default) | Yes (`feedback_category`) |
| **`quote-request`** | `full_name`, `email`, `service_required`, `project_description` | `phone`, `estimated_budget` | `company_name` | Yes (`service_required`, `estimated_budget`) |
| **`appointment-request`** | `full_name`, `email`, `phone`, `service_required`, `preferred_date` | `preferred_time`, `additional_message` | None (all 7 active by default) | Yes (`service_required`, `preferred_time`) |
| **`product-inquiry`** | `full_name`, `email`, `product_name`, `question_message` | `phone`, `quantity` | None (all 6 active by default) | N/A |
| **`service-request`** | `full_name`, `email`, `service_category`, `requirement_description` | `phone`, `urgency` | `service_address` | Yes (`service_category`, `urgency`) |

---

## 4. Option Editing Rules (For `select` Fields)
When `editing.canEditOptions === true`:
- Owner can rename option `label` strings, reorder options, add new options (up to 15 max), or remove options (minimum 2 remaining).
- New options added by owners auto-generate deterministic slug `value` keys (`opt_<8_char_hash>`), preventing collisions and keeping values safe.
- Owners cannot inject HTML tags into option labels.

## 5. Disclosure Notice Guardrails
- On **`appointment-request`** and **`service-request`**, `disclosureNotice` renders as a calm informational note above the submit button. Owners may clarify wording if allowed by template capabilities, or keep the default non-binding notice intact.

universal-form-library/validation/validation-specification.md
# Validation & Security Specification

## 1. Dual-Layer Enforcement Architecture
Every submission undergoes two independent validation passes:
1. **Browser-Side Validation (UX Layer):** Runs on blur and on submit inside `UniversalFormSection.jsx`. Displays accessible inline field errors (`aria-invalid="true"`, `aria-describedby`) in `#B91C1C` text on `#FEF2F2` subtle tint without clearing user input.
2. **Server-Side Authoritative Validation (Security Layer):** Runs in the submission handler (`form-submission.js` / backend endpoint) using the stored `formId` + `formVersion` schema. Client validation is never trusted as a security boundary.

---

## 2. Field-Level Validation Rules

| Field Type | Browser Rules | Server Authoritative Rules | Rejection / Error Behavior |
| :--- | :--- | :--- | :--- |
| **`text`** | `required` check; `minLength` / `maxLength` trim-aware | Strip ASCII control chars (`\x00-\x1F` except `\n\t`); enforce `minLength`..`maxLength`; reject non-strings | `"Please enter at least {minLength} characters."` |
| **`email`** | HTML5 `type="email"` + RFC-5322 pragmatic pattern; `maxLength <= 254` | Trim + lowercase; validate single `@`, valid domain label, no whitespace/newlines | `"Please enter a valid email address."` |
| **`phone`** | `inputMode="tel"`; allow `+`, digits, spaces, `-`, `(`, `)`; 7–22 chars | Strip formatting to count digits; require 7 to 15 actual digits (ITU-T E.164 bounds) | `"Please enter a valid phone number (7–15 digits)."` |
| **`textarea`** | `required` check; `minLength` / `maxLength` character counter near limit | Normalize `\r\n` to `\n`; enforce byte/char ceiling (`<= 2500`); plain-text storage only | `"Please provide a bit more detail ({minLength}+ characters)."` |
| **`select` / `radio`** | Must select a non-empty option if `required` | Value **must strictly match** an active `options[].value` in the form's published schema | Reject unknown option with HTTP `400` (`INVALID_OPTION`) |
| **`number`** | `type="number"`, `step="1"`, `min`, `max` | Parse as finite integer (`Number.isInteger`); enforce `min <= n <= max` | `"Please enter a whole number between {min} and {max}."` |
| **`date`** | Native `<input type="date">` with `min={today}` when `allowPastDates: false` | Validate strict `YYYY-MM-DD` calendar date; if `allowPastDates: false`, reject dates `< serverUTCDate - 1 day` (timezone grace buffer) | `"Please choose a valid upcoming date."` |
| **`rating`** | Interactive 1–5 star radiogroup; keyboard arrow-key accessible | Coerce to integer; enforce `1 <= val <= 5` | `"Please select a rating from 1 to 5 stars."` |

---

## 3. Payload & Security Controls
- **Unknown Field Rejection:** Server checks every submitted key against the published `fields[].fieldId` list for that site section. Any extraneous key causes the request to fail with `400 UNKNOWN_FIELD` (or is stripped and logged per strict mode) — visitors cannot inject hidden metadata fields.
- **No Visitor-Controlled Owner/Site IDs:** `siteId` and `ownerId` are resolved server-side from the published site domain/slug mapping, never trusted from client payload fields.
- **XSS & Injection Safety:** All stored values are persisted as raw UTF-8 strings/numbers/booleans and escaped automatically by React JSX text nodes inside the Unified Responses Inbox (`dangerouslySetInnerHTML` is strictly forbidden).
- **Rate Limiting & Bot Hygiene:** Submission endpoint supports honeypot field filtering and IP-based burst throttling without exposing other visitors' data (write-only public endpoint; `SELECT` queries strictly gated by authenticated `ownerId` RLS policies).

universal-form-library/inbox/responses-inbox-specification.md
# Unified Responses Inbox Specification

## 1. Purpose & Scope
Provide website owners with a clean, single-screen inbox to read and triage submissions across **all six Universal Forms** (plus legacy enquiries) without CRM bloat.

---

## 2. Normalized Submission Envelope (`dimw.unified.submission` v1.0.0)
When a visitor submits any of the six forms, the submission adapter produces a deterministic JSON payload:

```json
{
  "adapterId": "dimw.unified.submission",
  "adapterVersion": "1.0.0",
  "submissionId": "sub_01JDF892KLMN",
  "siteId": "site_resolved_server_side",
  "formId": "appointment-request",
  "formVersion": "1.0.0",
  "formTitleSnapshot": "Request an Appointment",
  "submittedAt": "2026-11-24T09:15:00Z",
  "status": "unread",
  "summary": {
    "senderName": "Rohan Mehta",
    "senderEmail": "rohan@example.com",
    "senderPhone": "+91 98765 43210",
    "subjectLine": "Initial Consultation"
  },
  "answers": [
    {
      "fieldId": "full_name",
      "fieldType": "text",
      "labelSnapshot": "Full Name",
      "value": "Rohan Mehta",
      "displayValue": "Rohan Mehta"
    },
    {
      "fieldId": "preferred_date",
      "fieldType": "date",
      "labelSnapshot": "Preferred Date",
      "value": "2026-12-02",
      "displayValue": "2 Dec 2026"
    },
    {
      "fieldId": "preferred_time",
      "fieldType": "select",
      "labelSnapshot": "Preferred Time Window",
      "value": "morning_9_12",
      "displayValue": "Morning (9:00 AM – 12:00 PM)"
    }
  ]
}

3. Why Dual-Snapshot Answers Matter
Each answer stores both:
 * fieldId + value: Machine-stable identifiers so filtering or future schema upgrades always know what field a value belongs to.
 * labelSnapshot + displayValue: Human-readable text captured at submission time. If an owner later renames "Preferred Time Window" to "Best Time to Call" or deletes an option, historical responses remain 100% intelligible.
4. Inbox User Interface Requirements
 * Unified Feed & Filter Bar:
   * Top filter pills: All | Unread | Archived + dropdown filter by Form Type (Contact, Feedback, Quote, Appointment, Product Inquiry, Service Request).
 * Response List Row:
   * Unread indicator dot (#6366F1 periwinkle)
   * Sender Name (falls back to "Anonymous Visitor" when customer_name is omitted on Feedback Form)
   * Form Source Badge (e.g., Quote Request, Feedback ★ 5)
   * Subject / Snippet preview + relative timestamp
 * Response Detail Drawer / Pane:
   * Opening a response automatically transitions status from unread → read.
   * Renders clean label-value pairs from answers[] in form order.
   * Special formatting for rating (★★★★☆ (4/5)), date (localized readable date), and email/phone (mailto: / tel: quick action links).
   * Primary Actions: Mark as Unread / Mark as Read toggle and Archive button.
   * Explicit Non-Goals: No deal stages, lead scoring, automated drip sequences, or multi-agent assignment pipelines.

---

### `universal-form-library/compatibility/compatibility-matrix.md`

```markdown
# Compatibility Matrix — Existing Stack Mode Architecture

| Existing Module / Subsystem | Expected Interface | How Universal Form Library Integrates | Risk / Constraint |
| :--- | :--- | :--- | :--- |
| **`form-contract.js`** | Exports schema constants, version validators, and normalization helpers | Registers `contractVersion: "1.0.0"` and validates incoming form configs against `form-contract.json` rules | Must preserve existing export signatures used by older templates |
| **`form-catalogue.js`** | Provides list of selectable forms and metadata for Choose Form gallery | Exports the 6 form definitions (`contact-form` through `service-request`) with category tags and thumbnail descriptors | Order of forms in catalogue should place `contact-form` first as the familiar default |
| **`form-template-capabilities.js`** | Defines what each template/form allows in Easy Editing | Reads `approvedFieldPool` and `editingPolicy` from each form JSON to populate the field toggle drawer | Must enforce `lockedFieldIds` and `conditionalContactRequirement` |
| **`form-insertion.js`** | Handles inserting or replacing a form inside an active Stack Mode section | Replaces `section.formConfig` atomically with a deep clone of the selected form JSON | Must strip transient preview state before persisting to site draft |
| **`UniversalFormSection.jsx`** | Renders the live form on canvas, in Full-Screen Preview, and on published sites | Iterates over `formConfig.fields` sorted by `display.order`, rendering controlled inputs with cream/white/lavender tokens | Requires support for `rating`, `date`, `number`, `radio`, and `checkbox` field renderers (see `missing-capabilities.md`) |
| **`form-submission.js`** | Handles client submit lifecycle, payload formatting, and API dispatch | Uses `submissionAdapter` (`dimw.unified.submission` v1.0.0) to wrap answers with `formId` and `formVersion` | Must maintain `dual_write_compatible` mapping for legacy enquiry notifications |
| **`form-compatibility.js`** | Bridges legacy single-enquiry forms with newer structured definitions | Detects legacy `formConfig` objects lacking `contractVersion` and upgrades them lazily in memory without breaking published sites | Never force-overwrite existing published user forms without explicit user selection |
| **`StackModeDirectWorkspace.jsx`** | Host workspace managing section selection, Easy Editing panel, and gallery modal | Opens Choose Form gallery, hosts Full-Screen Preview (`Back` / `Select`), and refreshes Easy Editing controls upon insertion | Keep modal z-index and mobile drawer navigation unchanged |

universal-form-library/implementation/missing-capabilities.md
# Missing Renderer & Backend Capabilities Audit

To make all six forms 100% functional end-to-end (beyond static JSON definitions), engineering must verify and implement the following capabilities where not yet present in the branch:

## 1. Frontend Renderer (`UniversalFormSection.jsx`)
- **[P0] Interactive `rating` Field Component:**
  - *Needed for:* `customer-feedback` (`overall_rating`).
  - *Requirement:* Accessible 1–5 star selector (`role="radiogroup"`, keyboard arrow support, hover preview, clear focus ring in `#6366F1`, low/high labels). Currently not a standard HTML `<input>` primitive.
- **[P0] `date` Input Wrapper & Min-Date Guard:**
  - *Needed for:* `appointment-request` (`preferred_date`).
  - *Requirement:* Styled `<input type="date">` that sets `min` dynamically to visitor's local `YYYY-MM-DD` when `allowPastDates === false`, plus graceful mobile Safari/Chrome rendering.
- **[P1] `number` Input Constraint Handling:**
  - *Needed for:* `product-inquiry` (`quantity`).
  - *Requirement:* Numeric input (`inputMode="numeric"`) preventing `e`/`+`/`-` float characters when `validation.format === "integer"`.
- **[P1] `disclosureNotice` Banner Slot:**
  - *Needed for:* `appointment-request`, `quote-request`, `service-request`.
  - *Requirement:* Subtle warm-neutral/lavender callout box rendered between fields and submit CTA so visitors clearly see non-booking / non-SLA disclaimers.
- **[P1] Half-Width (`display.width === "half"`) Responsive Grid:**
  - *Requirement:* CSS grid pairing consecutive `"half"` fields into 2 columns on viewports `>= 640px` while collapsing cleanly to 1 column on mobile (`< 640px`).
- **[P2] `radio` and `checkbox` Field Renderers:**
  - *Requirement:* Defined in `field-registry.json` for future pool expansion; verify JSX branches exist in `UniversalFormSection.jsx` before enabling in any form's `approvedFieldPool`.

## 2. Easy Editing Sidebar (`form-template-capabilities.js` & Workspace Inspector)
- **[P0] `approvedFieldPool` Toggle UI:**
  - *Requirement:* UI list showing active fields (with Remove toggle when `canRemove === true`) and inactive pool fields (with `+ Add` button), plus enforcement of `conditionalContactRequirement` (`email` OR `phone` on `contact-form`).
- **[P1] Dropdown Option Editor (`canEditOptions`):**
  - *Requirement:* Inline list editor allowing site owners to add, rename, reorder, and delete `select` options for `customer-feedback`, `quote-request`, `appointment-request`, and `service-request`.

## 3. Backend Submission & Unified Inbox (`form-submission.js` & API)
- **[P0] Server-Side Schema-Aware Validator:**
  - *Requirement:* Validate submitted `answers` against the published site's active `formConfig` (checking required fields, option whitelists, integer ranges, ISO dates, and rejecting unknown `fieldId` keys).
- **[P0] Unified Inbox Storage & Read/Archive Endpoints:**
  - *Requirement:* Persist normalized `dimw.unified.submission` v1.0.0 envelopes and expose owner-authenticated endpoints to list, filter by `formId`, mark `read`/`unread`, and `archive` responses (without altering existing production tables until migration review).

universal-form-library/testing/acceptance-tests.md
# Compatibility & Acceptance Testing Checklist

## 1. Gallery & Preview Flow
- [ ] Opening **Choose Form** displays all 6 forms (`Contact`, `Customer Feedback`, `Quote Request`, `Appointment Request`, `Product Inquiry`, `Service Request`) with distinct structural thumbnails.
- [ ] Clicking any thumbnail opens **Full-Screen Form Preview** rendering the live interactive form (not a static image).
- [ ] Interacting with inputs, dropdowns, date picker, or star rating in Full-Screen Preview works and shows validation errors if submitted incomplete.
- [ ] Clicking **Back** returns to Choose Form without modifying the underlying website section.
- [ ] Clicking **Select** replaces the previous active form in the Stack Mode section completely and closes the gallery.

## 2. Easy Editing Guardrails
- [ ] Owner can edit `title`, `description`, field `label`, `placeholder`, and `submitButtonLabel` on all 6 forms.
- [ ] On **Contact Form**, owner can remove `phone` (leaving `email`), or remove `email` (leaving `phone`), and re-add them from `approvedFieldPool`.
- [ ] On **Contact Form**, attempting to remove both `email` and `phone` is blocked with a clear explanation.
- [ ] Owner cannot add `preferred_date` to **Contact Form** or `overall_rating` to **Quote Request Form**.
- [ ] Renaming a field label in Easy Editing preserves its underlying `fieldId` in subsequent submissions.

## 3. Per-Form Functional & Copy Checks
- [ ] **Customer Feedback Form** allows anonymous submission (`customer_name` and `email` blank) as long as `overall_rating` and `comments` are provided.
- [ ] **Appointment Request Form** displays clear notice that it is a *request* requiring confirmation, and includes zero calendar-booking or instant-confirmation claims.
- [ ] **Service Request Form** includes optional `urgency` without promising guaranteed response times.
- [ ] **Product Inquiry Form** accepts numeric `quantity >= 1` when entered, and submits cleanly when `quantity` is left blank.

## 4. Validation, Security & Legacy Compatibility
- [ ] Submitting an unknown `fieldId` or tampered `select` option value is rejected by server-side validation.
- [ ] Submitting `<script>alert(1)</script>` in any text/textarea field renders as escaped plain text in the Unified Responses Inbox.
- [ ] Existing pages using legacy enquiry forms continue loading and submitting without errors (`form-compatibility.js`).
- [ ] Responses from all 6 forms appear together in the Unified Responses Inbox with accurate form badges, readable snapshots, and working **Mark as Read** / **Archive** actions.


# Universal Form Library — Phase 2 Implementation

**Date:** 24 November 2026  
**Branch:** `work/dimw-universal-business-template-20261123`  
**Status:** Implemented on Preview branch; automated tests and build passed; manual browser/device acceptance remains open.

## Delivered

### Shared catalogue and renderer
- Added `src/site-studio/forms/form-submission.js` to map form values to the existing public enquiry payload. It accepts only the allowlisted keys `sender_name`, `sender_email`, `sender_phone`, and `message`; live forms must map every field and include name + message.
- Added `src/site-studio/forms/UniversalFormSection.jsx` and `universal-form.css`. The shared renderer uses application-owned field types and layouts, native browser validation, disabled preview submissions, accessible status/error announcements, and the existing public enquiry callback.
- Added `src/site-studio/forms/form-insertion.js` for fresh-ID repeatable section creation and immutable insertion before the footer.
- Initial catalogue contains Contact Form and General Inquiry, each with Card and Minimal layouts.

### Template compatibility
- Registered `universal_form` as `required: false`, `singleton: false`, and `stackModeOnly: true` in DIMW Universal Business and LeadFlow Digital Agency.
- Both package renderers dispatch to the same shared renderer.
- Existing `enquiry_form` renderer, default section, and submission path remain present and unchanged.
- Stack-only metadata keeps universal forms out of Easy Editing. The raw package Simple Editing contract still lists the registered section for schema completeness; the shared adapter filters Stack-only sections from the actual Easy Editing manifest.

### Stack Mode Browse
- Added a persistent `＋ Browse` entry in the Stack Mode top bar, separate from `＋ Add section`.
- Browse currently exposes the Forms category, Free/Premium catalogue metadata, and each form's registered layouts as insert actions.
- Added `form-template-capabilities.js`, an explicit allowlist of packages with editor + public renderer registration, supported field types, layouts, theme adapter and submission adapter. Browse now calls the compatibility evaluator and disables insertion if any capability is missing; a manifest declaration alone is not enough.
- The same Browse catalogue can be opened in other templates, but insertion is disabled unless that template explicitly registers a repeatable `universal_form` section. Only the two packages above are currently compatible.
- Insertion creates a unique section ID and uses the existing `setDocument` mutation path; the form can be repeated multiple times.

## Submission and safety boundaries
- Live submission is mapped only to the existing `submit_site_enquiry` RPC callback payload.
- No generic form-response storage, file uploads, multi-select, payment, authentication, CRM, webhook, or sensitive-data workflow was introduced.
- Premium is descriptive catalogue metadata only; no client-side premium gate is treated as entitlement enforcement.
- No Supabase schema, RPC, RLS, Storage, Auth, production data, or production deployment changes were made.

## Verification

Render Preview deployment:
- Service: `dimw-stack-preview-20261123`
- Deployment: `dep-dc29forrjlhs738h3fi0`
- Source commit: `b186e53ab64b3ea83a66ec6870375a72785c99b8`
- Status: `LIVE`
- Preview: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio

Build logs confirm:
- All release routing, theme-isolation, and Supabase Edge Function contract checks passed.
- Site Studio tests: **813 passed, 0 failed**.
- Vite production build completed successfully in **3.59 seconds**.
- Build output includes the shared `UniversalFormSection` chunk and both template bundles.

New tests:
- `universal-form-submission.test.js`
- `universal-form-insertion.test.js`
- `universal-form-package-integration.test.js`
- `universal-form-browse.test.js`
- `universal-form-template-capabilities.test.js`

## Remaining acceptance work
1. Authenticated Stack Mode browser test: open Browse, preview both layouts, add multiple forms, undo/redo, save and reopen.
2. Verify visual rendering on DIMW Universal Business and LeadFlow at desktop, tablet, and Android phone widths.
3. Verify public published-site submission end-to-end against the existing enquiry inbox using a safe Preview test site.
4. Add compatibility registrations and renderer dispatch to additional template packages only after their individual schema and renderer tests pass.
5. Add a dedicated safe editing experience for form fields later; Easy Editing intentionally remains unchanged in this phase.

**Release boundary:** Preview only. Do not merge or promote to production without explicit approval.
## Stack Mode form library UX refinement — 24 November 2026

- Removed the top-bar Browse button and the inline Browse panel. The top bar retains only the separate native Add Section action.
- Form library entry is contextual: when selecting the existing Enquiry Form section, a plus control appears beside its design collection; when selecting an inserted universal form, the plus control appears beside its Card/Minimal layout options. This also provides a first-form entry point without changing the native section registry.
- Plus opens a full-screen responsive modal with form preview tiles, category/tier metadata, Card/Minimal add actions, compatibility gating, Escape/backdrop/close handling, and touch-friendly mobile layout.
- Explicitly imported the universal form stylesheet into Stack Mode and added higher-specificity canvas-scoped form rules to prevent template CSS resets from stripping typography, spacing, input, textarea, button, border, or background styling.
- Added automated checks for no top Browse action, contextual plus entry, modal accessibility/compatibility, and Stack Mode CSS isolation. Final Preview build status is pending for the latest UI refinement commit.



## Form gallery + replacement flow — 24 November 2026

- Replaced the Card/Minimal preset-action menu with a thumbnail-only visual gallery. Each compatible thumbnail opens a dedicated full-screen detail preview; the preview has a Back action and a Select form action.
- The detail preview renders the real shared UniversalFormSection in preview-only mode, so it uses the actual form definition and form CSS while disabling submissions. Returning to the gallery or closing it does not mutate the site.
- Select now replaces the currently selected form section in place. It preserves the existing section ID and enabled state, replaces the entire form props payload with the selected form's defaults, and does not append a second form section or merge old fields. This works when replacing either an existing universal form or the legacy Enquiry Form section.
- Removed the active Card/Minimal layout chooser from the Stack Mode contextual panel. The selected form is now presented as the active form, with the plus button reopening the gallery.
- Added regression coverage for thumbnail → preview → back/select and in-place replacement semantics. Preview deployment and final test/build evidence are pending.
- Preview-only branch; production, Supabase, database, RLS, Storage, Auth, and Easy Editing remain untouched.


## Form gallery replacement — Preview verification (24 November 2026)

- Exact deployed source: `596a0f69d03b429f2480c7fdaca27c73d4dbd0ac` on `work/dimw-universal-business-template-20261123`.
- Render Preview deployment `dep-dc29tk2tfsbc739kcekg` is **LIVE** at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.
- Site Studio tests: **814 passed, 0 failed**. Vite production build completed in **3.67 seconds** and emitted the shared UniversalFormSection JS/CSS chunks.
- Gallery thumbnails open a full-screen preview of the real shared form renderer. Back leaves the current form unchanged; Select replaces the selected Enquiry Form/universal form section in place, preserving section ID and enabled state while replacing all form props with the selected definition's defaults.
- Card/Minimal picker actions are removed. No second section is inserted and no old field data is merged into the new definition.
- Authenticated browser/Android visual QA and end-to-end published submission verification remain separate acceptance gates.
- Preview only. Production, Supabase, database, RLS, Storage, Auth, and Easy Editing remain untouched.


## Preview alignment, return flow, and catalogue gap — 24 November 2026

- Full-screen detail preview now uses a centered single-column layout. The live form surface has a fixed maximum width, centered inner content, full-width controls, and responsive mobile padding to avoid the previous misalignment.
- Closing the detail preview or pressing Escape returns to the Choose Form gallery. Only closing the gallery itself exits to the editor.
- Current catalogue contains exactly two starter entries: Contact Form and General Inquiry. Their fields and submission mappings are almost identical. This is a known limitation, not a finished form library. The catalogue must be expanded with genuinely different use cases (for example feedback, appointment request, event registration, quote request, and service inquiry) after each one has a valid data contract and a safe supported submission path. Do not add labels-only duplicates or imply that unsupported fields are functional.
- Added regression tests for preview close/Escape state, responsive alignment rules, and the current two-form catalogue count.
- Preview deployment and test/build evidence for this correction are pending. Preview only; no production or Supabase changes; Easy Editing remains untouched.


# Easy Editing — Existing Template Coverage Audit

**Date:** 23 November 2026  
**Branch:** `work/easy-editing-template-coverage-20261123`  
**Base source:** `8df69233de0fa2b5e1f3047dbee44b99245c70ff`  
**Scope:** Six existing design packages and the shared Easy Editing contract.

## Product and safety boundaries

- Easy Editing remains the only active customer-facing editor, using one universal engine with Element and Stack panel contexts.
- Preserve all six template identities, designs, layouts, styling, and renderer behavior.
- Do not add template-specific editor implementations or template-ID branches. Fix the shared schema/control contract and renderer selection metadata.
- Simple, Advanced, Professional, and legacy editor/template systems remain paused/hidden and unchanged.
- Preview/work branch only. No merge to `main`, no Production deployment, and no Production or Testing001 Supabase/database/Auth/Storage/RLS/customer-data changes.
- Dark-mode work is paused. Do not modify theme controls, dark-mode styling, or appearance preferences in this task.

## Confirmed source-level gaps

The first pass compared package schemas, starter documents, renderers, and the universal Easy Editing adapter. Important correction: array/object fields with stable IDs are **already inferred by the shared adapter as structured collection controls**, even when an older field descriptor says `textarea`. They are not necessarily raw JSON textareas at runtime. The remaining collection problem is that package `propsSchema` item definitions are broad shared supersets, so an individual collection can expose irrelevant fields that do not belong to that item type.

| Template | Confirmed source findings |
|---|---|
| Serene Studio | The schema has explicit text, image, form and collection coverage. Canvas markers exist for the main service/gallery images, but a complete item-by-item selection and form-field check is still required. |
| Solstice Roastery & Bakehouse | The shared adapter converts object arrays such as navigation, paragraphs, stats, menu, gallery, testimonials, form options and social links into collections. However, their item schemas use a broad union of unrelated properties, so a navigation item can inherit menu/review/gallery fields it does not need. Form input/select/textarea elements themselves have no direct `data-av-path`; hidden sibling markers do not make the actual controls selectable when clicked. |
| Bhavishya Residences | Object arrays for highlights, residences, gallery, FAQ and form options are inferable as collections, but the item schema is a broad union. Confirmed missing canvas markers: header logo image, residence-card images, gallery images, and the form labels/controls. |
| Maison Velour | Object arrays for stats, creations, gallery, testimonials and form options are inferable as collections, but the item schema is a broad union. The form contains hard-coded placeholder strings, so those customer-visible strings cannot be edited from the site document. |
| Lumen Folio | Projects, services and statistics are inferable as collections, but share a broad item-property union. The project image element has no direct canvas selection marker, despite each project having an image asset field. |
| Vibe Card | Link and gallery arrays are inferable as collections, but share a broad item-property union. Profile avatar and spotlight image elements have no direct canvas selection markers, despite corresponding image asset fields in the document. |

### Confirmed shared canvas-selection defect

The Easy Editing canvas handler selects only the nearest element carrying `data-av-path`. A hidden sibling marker does not make its adjacent input selectable. Current source inspection found:

- Serene Studio and Solstice Roastery form inputs/select/textarea controls have no direct `data-av-path`; their labels or hidden placeholder markers are separate elements.
- Bhavishya Residences form labels and controls lack selection markers.
- Maison Velour labels are selectable, but several placeholder strings are hard-coded in the renderer instead of coming from the site document.
- Image elements missing direct markers: Bhavishya header logo, residence cards and gallery; Lumen project artwork; Vibe Card profile avatar and spotlight artwork.

These are direct explanations for why some visible form content and images cannot be selected by tapping them in Element mode.

### Confirmed collection-schema UX defect

The adapter correctly detects arrays of objects with stable `id` fields and builds structured repeaters. However, several package item schemas declare a generic superset of properties (for example title, description, imageAlt, url, assetId, price, tag, caption, quote, author, role, value, label, heading and body) for unrelated item types. The universal editor then renders those properties as item fields. Replace these broad unions with per-collection typed properties, preserving every field actually used by the starter data and renderer. Do not regress to raw JSON editing.

## Shared user-facing acceptance contract

1. **Text:** Every customer-authored visible heading, paragraph, label, caption, badge, button label, footer string, and form helper/placeholder text must be editable from the canvas or the relevant section's Element/Stack panel.
2. **Images:** Every customer-content image and image placeholder must select the correct image field. Users must be able to replace it, edit alt text, and see the replacement in preview. Decorative CSS artwork and purely decorative icons are not treated as customer content.
3. **Links/actions:** Every visible CTA, navigation link, social link, email/phone/WhatsApp action, and collection-item link must expose both its label (where applicable) and destination using safe controls.
4. **Forms:** Every visible form title, description, field label, placeholder, option, submit label, and success message must be editable. Functional field names, validation, submission wiring, and privacy behavior must not be broken by content edits.
5. **Collections:** Menus, cards, projects, services, properties, FAQs, testimonials, galleries, stats, navigation, social links, and select options must use structured repeaters with stable item IDs and typed fields. Do not ask customers to edit JSON in a text box.
6. **Selection:** Clicking an editable canvas element must open the exact field/item in Element context. Stack context must expose all editable fields in the chosen section. No unrelated field should be selected.
7. **Persistence:** Edits must survive undo/redo, Save, refresh, reopen, and Publish; public output must match the saved document.
8. **Unsupported content:** Do not silently show a dead selection or an empty "no editable fields" panel for customer-authored content. Either provide a safe field/control or clearly identify the content as decorative/system-generated.

## Implementation sequence

- Build a renderer-to-schema coverage matrix for every package and section, including dynamic collection item paths and hidden path markers for link destinations/alt text.
- Keep the existing universal structured collection controls; narrow each array's item schema to its own relevant typed fields, stable ID key, item label and limits. Do not regress to raw JSON editing.
- Replace broad union item schemas with collection-specific field definitions for all six templates.
- Add direct canvas selection markers to actual form controls and currently unmarked customer-content images; move hard-coded customer-visible placeholders into the site document and schema.
- Ensure image fields use the shared image-asset control, including nested collection image fields.
- Add contract tests that fail whenever a renderer's customer-editable path has no matching schema field, or a collection item path has no typed field.
- Add selection tests for exact text, form, image, and nested collection targets across all six templates.
- Run full release checks, Site Studio tests, and Vite build; then deploy a fresh Vercel Preview.
- Authenticated browser QA on desktop, tablet, and Android must verify real draft edits, image uploads, save/reopen, and publish/public output before calling this complete.

## Current status

- **Source audit:** First pass complete; corrected findings and exact canvas-selection gaps listed above.
- **Implementation:** First repair slice completed: actual form controls now carry direct canvas paths where appropriate; missing image selection paths were added for Bhavishya, Lumen and Vibe; Maison enquiry placeholders moved into the site document/schema; collection item schemas narrowed from broad unions to package-specific typed fields across all six templates.
- **Automated verification:** New regression tests added for form/image canvas selection, Maison placeholder binding, and exact collection field contracts. Test execution on this branch is still pending.
- **Browser/device verification:** Not performed.
- **Production/Supabase:** Untouched.


## Follow-up corrections from Preview test run

- Compatibility exports were brought into exact parity with canonical JSON files. Vibe Card's Links and Gallery collection descriptors were made explicit and typed so strict package validation accepts them.
- Dark mode is intentionally paused: Easy Editing no longer shows the toggle or restores a saved dark preference; workspace dark CSS is not imported. Dormant CSS is retained for a later restart.
- Loading tests now target the shared shimmer CSS and the current public loading component rather than stale progress-bar / `PublicLoadingScreen` expectations. Gallery loading remains text-free skeleton UI.
- First Preview build exposed these contract/test mismatches and is not a valid release. A new build is required after this correction.


## Completed schema coverage pass — 23 November 2026

| Template | Section properties uncovered | Collection item properties uncovered |
|---|---:|---:|
| Serene Studio | 0 | 0 |
| Solstice Roastery | 0 | 0 |
| Bhavishya Residences | 0 | 0 |
| Maison Velour | 0 | 0 |
| Lumen Folio | 0 | 0 |
| Vibe Card | 0 | 0 |

### Corrections made

- Added missing top-level editor controls for every previously uncovered property. This includes image positions/layout variants, header and section styling, CTA destinations, contact labels, form success text, form options, and other package-defined fields.
- Completed typed collection descriptors so every non-ID item property has a matching control. This includes previously incomplete Bhavishya Residences collections and Vibe Card links/gallery collections.
- Used safe, supported editor controls (`text`, `textarea`, `link`, `select`, `toggle`, `image-asset`, `theme-token`, and typed `collection`) and normalized stable descriptor IDs.
- Synchronized compatibility `manifest.js` exports with canonical `schema.json` definitions.
- Added a regression test that checks all six packages for missing top-level fields and missing nested collection item fields.

### Verification boundary

The static schema audit reports full coverage. The Vercel Preview release suite still needs a successful run after these changes, followed by real browser QA for each template's text controls, image upload/replacement, collection add/remove/reorder, mobile inspector, save/reload and publish-preview parity. Do not describe the feature as customer-ready until those checks pass.

- Follow-up package contract fixes: restored the Maison Velour creation-item image-position enum and exposed Solstice menu-item `assetId` upload. These preserve the renderer's supported image focal-position behavior and make collection image editing available.


## Typed collection follow-up — 23 November 2026

- Explicitly declared typed collection descriptors for all 32 object-array fields across the six active design templates (Serene 7, Solstice 8, Bhavishya Residences 6, Maison Velour 6, Lumen Folio 3, Vibe Card 2).
- Each descriptor retains stable item IDs, maps each item field to its real schema path, uses only supported safe controls, and keeps item defaults derived from the existing starter content/schema.
- Normalized all parent editor field IDs and collection item field IDs; static scan reports no duplicate field IDs, no duplicate item IDs, and no unsupported collection item control.
- Added a cross-template regression test for strict package validation, top-level schema field coverage, and nested collection item coverage.
- **Not yet release-verified:** the next Preview build must pass the complete `prebuild` suite. Browser QA remains required to confirm that canvas clicks select the exact text/image/form element and that collection/image edits survive save/reopen and appear correctly in published output.


### Preview verification — 23 November 2026

- Latest functional source commit: `7a69af3516c2f32b550ba11079dd435b7cd61c37` (`Remove escaped newline from Vibe Card regression test`).
- Vercel Preview deployment `dpl_9kQbWMzG347pLn1XGqRBbWDLRe8D` reached **READY** after the release prebuild, Site Studio test suite, and Vite production build completed. Preview: `https://company-001-enh4s77z3-bhavishyacodzs-projects.vercel.app/studio`.
- Earlier failed Preview builds are historical debugging attempts; use the READY deployment above.
- Scope remains Preview-only. No production deployment, Supabase/database/Auth/Storage/RLS/customer data changes, or legacy editor/template changes.
- Remaining sign-off is authenticated human browser QA on real drafts and mobile/desktop: click each visible form/image/text/collection item, edit, upload image, save, refresh/reopen, and verify published output. This was not automated or claimed complete in this run.

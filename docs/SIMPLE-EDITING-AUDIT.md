## Universal Simple Editing engine — 21 November 2026

- Active branch: `work/universal-simple-editing-phase1-collections-20261121`.
- Six schema-backed design templates—Serene Studio, Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio and Vibe Card—now point to the same `UniversalSimpleTemplateEditor` registry entry. They do not have six separate Simple Editing layouts.
- The shared `SchemaDrivenTemplateEditor` owns the experience: full live preview by default, click-to-open contextual inspector, hide/reopen, separate All Sections drawer, desktop floating glass panel and mobile bottom-sheet layout. Save, publish, undo/redo, draft revision checks and upload callbacks remain in the shared flow.
- `simple-editor-manifest-adapter.js` creates a non-mutating editor contract from each package's JSON schema and starter document. It fills missing field descriptors, converts stable-ID object arrays into typed collection controls, and derives supported field controls.
- Shared extensions preserve package-specific features without separate editor shells: ready-made parts for Serene, Solstice, Bhavishya and Maison; theme/palette settings for Maison, Lumen and Vibe. Original catalogues, palette definitions, renderers and document schemas remain package-owned.
- `Import Your HTML` deliberately retains its dedicated editor because it edits an imported document/tree model rather than a schema-backed design template.
- **Latest Vercel Preview:** [Open Site Studio](https://company-001-lskh4371w-bhavishyacodzs-projects.vercel.app/studio). Deployment `dpl_5g1XGV3d2fcKhWbZGSKhNYThZLu2`, exact source commit `1918c999f0235fcb758051932e81f02b05ccd688`, status **READY**.
- Latest Vercel build ran **788 Site Studio tests: 788 passed, 0 failed**, and the Vite production build completed successfully.
- This is a Preview deployment only. Production, Production Supabase, Testing001 Supabase, RLS, migrations, storage, auth, customer data, Advanced Editor and the legacy editor/template system remain untouched.
- Desktop/Android live interaction QA—especially click-to-edit, mobile sheet/keyboard behavior, collection editing, image uploads, ready-made parts, palette changes, save/reopen and publish—still needs to be completed before calling the rollout fully release-ready.

**Next:** perform the actual browser/mobile QA across all six templates; fix any interaction or visual regression in the shared engine rather than adding per-template editor layouts.

---


## Universal Simple Editing engine foundation — 21 November 2026

- Active branch: `work/universal-simple-editing-phase1-collections-20261121`.
- Added `src/site-studio/editor/simple-editor-manifest-adapter.js`: a shared, non-mutating adapter that derives a versioned Simple Editing contract from package manifests and their starter documents. It infers typed controls from each section's JSON schema and converts object-array fields with stable `id` keys into typed collection descriptors instead of raw JSON textareas.
- Added `tests/site-studio/universal-simple-editor-manifest-adapter.test.js` covering all seven registered package manifests (including the imported-site package), stable collection IDs, typed fields, and source immutability.
- This is the **engine foundation only**. The registry still points to the existing package-specific editors; the adapter is not yet connected to the live editor, so no user-facing universal-editor behavior is claimed yet.
- Migration must happen as one shared-engine rollout after feature parity is verified: preserve theme palettes, ready-made hero/section parts, package-specific controls, imported-site tree editing, image upload behavior, validation, undo/redo, revision-aware save/publish, and all existing document shapes. Do not switch registry entries early or remove package editors before their capabilities have a safe shared extension/adapter.
- Floating inspector redesign, full-screen preview default, hide/show control, separate All Sections drawer, mobile bottom sheet, and browser/Android visual QA remain open.
- Next: execute the new adapter tests and full Site Studio/release/build suites; add tests for every manifest's generated fields and default collection item creation; then connect the adapter to the common editor and migrate the registry atomically.
- No Production deployment, production or Testing001 Supabase/database/RLS/migration/storage/auth/customer-data change, Advanced Editor change, or legacy editor/template reconnection.

---

# Simple Editing Mode — Source Audit & Improvement Plan

**Audit date:** 14 November 2026  
**Repository:** `bhavishyacodz/Company-001`  
**Branch:** `work/public-performance-loading-20261113`  
**Scope:** Simple Editing only. Advanced Visual Editing and Professional Editing are explicitly out of scope.

## Executive status

Simple Editing is functional and uses a package-specific editor architecture. The workspace selects the active registered package's `Editor` component and supplies the same active draft, manifest, renderer, asset URLs, upload callback, save callback, publish callback and dirty-state callback.

The registered packages currently use:
- Serene Studio: `src/site-studio/editor/SereneStudioEditor.jsx`
- Solstice Roastery: `src/site-studio/editor/SolsticeRoasteryEditor.jsx`

`src/site-studio/editor/SchemaDrivenTemplateEditor.jsx` is a separate generic implementation. It is not the `Editor` registered for either current package in `src/site-studio/packages/registry.js`. Improvements to that generic component alone would therefore not improve the current registered Simple Editing screens.

## Files inspected

- `src/site-studio/editor/SchemaDrivenTemplateEditor.jsx`
- `src/site-studio/editor/schema-driven-editor.css`
- `src/site-studio/editor/SereneStudioEditor.jsx`
- `src/site-studio/editor/SolsticeRoasteryEditor.jsx`
- `src/site-studio/editor/editor.css`
- `src/site-studio/editor/SimpleEditorSectionNav.jsx`
- `src/site-studio/packages/registry.js`
- `src/site-studio/packages/serene-studio/manifest.js`
- `src/site-studio/packages/solstice-roastery/manifest.js`
- `src/site-studio/schema/validate-site-document.js`
- `src/site-studio/drafts/draft-service.js`
- `src/site-studio/drafts/supabase-draft-adapter.js`
- `src/site-studio/SiteStudioWorkspace.jsx`
- `tests/site-studio/schema-driven-editor.test.js`
- `tests/site-studio/solstice-roastery.test.js`
- `tests/site-studio/editor-contract.test.js`
- `docs/SITE-STUDIO-TEMPLATE-FACTORY.md`
- `docs/SITE-STUDIO-DEPLOYMENT-RELEASE-CONTRACT.md`

The repository's `MANAGER-HANDOVER.md` and `PROJECT-RULEBOOK.md` were not present at the requested paths.

## Existing user-facing behavior

### Workspace and modes

The workspace opens an active registered draft, presents a mode chooser, and mounts the registered package Editor for Simple Editing. Advanced and Professional editors are separate lazy-loaded components. All modes receive the same active draft identity and workspace persistence callbacks. The Simple Editing component is not responsible for direct Supabase access.

### Serene Studio

The dedicated editor exposes business name, hero copy and CTA, about/story, highlights, services, gallery, testimonials, contact information, business hours, enquiry form copy and footer content. It includes section visibility for optional sections, section ordering controls, quick section navigation, live preview click-to-focus behavior, upload handling, validation status and save/publish actions.

The implementation is manually authored. Structured navigation links and footer social links are surfaced as individual title/URL collection items with add/remove controls. Service items expose their manifest-backed image upload/replacement and alt-text fields. The header exposes logo upload/replacement, logo alt text, CTA label/link and CTA visibility. The editor also exposes hero CTA destination/artwork copy, About eyebrow, services subtitle and price/meta, contact heading/note copy, and enquiry field labels/placeholders. The remaining manifest-to-editor inventory should still be completed before claiming total coverage.

### Solstice Roastery

The editor builds its primary controls from manifest descriptors, with custom collection/repeater controls for paragraphs, statistics, menu items, gallery items, testimonials and social links. It includes section ordering, quick navigation, image uploads, live preview click-to-focus, validation and save/publish actions. The audit found that the manifest also declares structured navigation links (`header.navItems`) and enquiry options (`enquiry_form.typeOptions`), which were not included in the custom collection-control branch and therefore fell through to a plain textarea despite being arrays of objects. This could turn a structured collection into invalid text. Both now have dedicated structured collection controls and matching item factories.

The labels for some sections and generated collection fields are derived from internal identifiers and need more beginner-friendly wording. Some array controls are substantially easier than raw JSON, but collection editing still needs usability and boundary review.

### Generic schema-driven editor

The generic editor renders manifest section descriptors, optional section toggles, a live renderer, image upload, validation, save and publish. However:
- It is not registered for either current package.
- Its generic textarea path writes the entered string directly to the document. For array/object properties represented by textarea descriptors, that is not a safe JSON collection editor.
- It falls back to a text input for descriptor controls it does not explicitly implement (including select/link/theme-token).
- It does not provide the same package-specific collection experience or preview click-to-focus behavior as the current specialized editors.
- Its status/error semantics and touch controls need parity work before it can be treated as the common beginner editor.

## Confirmed source-level issues

1. **RESOLVED — Solstice social-link creation mismatch:** the item factory previously created `imageUrl: "#"` although the manifest supports `url` and rejects additional properties. The factory now creates `url: "#"`; the behavior is isolated in `src/site-studio/editor/solstice-editor-model.js`, and a regression test validates a newly created social link as part of a complete Solstice document. The test is authored but has not yet been executed.
2. **Generic collection editing is unsafe for array/object descriptors:** textarea values are strings, but some manifest paths expect arrays/objects. Do not register the generic editor for those packages until it has a typed collection editor or safely parses and validates structured input.
3. **Generic control coverage is incomplete:** manifest validation permits select, link and theme-token descriptors, while the generic editor currently falls back to text for unsupported controls. A fallback must not pretend to implement a control with different semantics.
4. **Serene manifest/UI coverage gap:** some declared renderer-backed fields are not currently exposed by its manually authored Simple Editor. Build a field-by-field inventory before adding controls; only expose values that the active renderer consumes.
5. **RESOLVED in Simple Editing UI — validation copy:** both registered editors now map indexed and section-ID-based validation paths to friendly section/field labels, including collection item numbers. The original issue objects and paths remain unchanged for diagnostics; focused utility tests are authored but not executed.
6. **RESOLVED in Simple Editing UI — error copy:** both registered Simple Editing editors now use `getSimpleEditorErrorMessage`. Stale revision conflicts show a reopen-from-My-Sites instruction; raw storage/protocol errors use safe fallback copy; known image type/size validation messages remain visible. Original error objects are not rewritten. Focused tests are authored but not executed.
7. **Mobile ergonomics need real-device verification:** responsive CSS stacks a sticky preview and a separately scrollable editing panel. Some quick-navigation controls are 34px high. Check Android viewport/keyboard behavior, nested scrolling, sticky preview, focus visibility and comfortable touch targets.
8. **Generic editor save-state race needs a focused test:** controls remain editable during an in-flight save. The snapshot logic should be verified when a user continues typing while a save is pending. Preserve the current behavior if it correctly leaves newer edits dirty.
9. **Accessibility parity:** verify polite live save status, focus movement after section navigation, label/control associations, keyboard operation and image alternative-text guidance across both package editors.
10. **RESOLVED in source — async collection image target:** both registered editors previously applied an upload result using the item's list index captured before awaiting the upload callback. Removing or changing the order of a collection item during that wait could direct the uploaded asset to a different item. Both editors now resolve the target by stable item ID after upload completion; if the item no longer exists, the result is not attached to another item. Focused source-contract regression coverage is authored but not executed.

These are code-inspection findings. They are not claims of browser-confirmed failures.

## Persistence and safety findings

The existing flow is appropriately separated:
1. The package editor maintains a local JSON document.
2. `validateSiteDocument(document, manifest)` validates against the selected package.
3. The editor calls the workspace-provided `onSave` or `onPublish` callback.
4. `saveDocument` calls `createRegisteredTemplateDraftService` for the active package.
5. `draft-service.js` validates and clones the JSON document and checks package identity and consecutive revision results.
6. `supabase-draft-adapter.js` calls the existing `load_site_draft` / `save_site_draft` RPCs. The server owns the atomic revision check and owner authorization.
7. Publish saves first, then calls the existing `publish_site_version` RPC with the acknowledged revision.

No persistence redesign is justified by this audit. Preserve optimistic revision conflict protection, owner checks, package identity, existing save/publish RPCs and the shared active draft. Do not change Supabase, database schema, migrations, RLS, storage configuration, auth or production data.

## Existing automated coverage

- `tests/site-studio/schema-driven-editor.test.js`: generic manifest rendering, validation/save/publish and isolation source contracts.
- `tests/site-studio/solstice-roastery.test.js`: Solstice manifest and starter-document contracts.
- `tests/site-studio/editor-contract.test.js`: editor package integration contracts.
- Additional package, renderer, draft-service, upload and workspace contracts are in the Site Studio test suite.

The user-provided checkpoint reports 403 Site Studio tests passing, Vite build success, and release checks passing before this audit. Those results are not a test run of the new upload-identity changes. The audit itself is a source-inspection record; later source changes are tracked in the implementation checkpoints below.

## Prioritized implementation plan

### P0 — correctness and safe foundation
1. **Completed in source, verification pending:** fix the Solstice social-link default object to match the manifest; add a regression test.
2. **Completed in source:** add user-safe error mapping for Simple Editing only, with explicit handling for stale revision conflicts and upload errors. Keep diagnostic details out of the UI.
3. Add a test for editing while save is pending, ensuring newer changes remain dirty and cannot be mistaken for saved.
4. **Completed in source, verification pending:** replace raw schema paths in user-facing validation with human-readable package-aware labels.

### P1 — beginner editing experience
5. **In progress:** improve repeatable collection controls: clear Add/Remove labels, item grouping, sensible empty states, item counts/limits, and direct image replacement where supported. The first reliability correction now binds asynchronous gallery/menu image uploads to stable collection item IDs in both registered editors.
6. Create a manifest-to-renderer-to-editor coverage matrix for both packages. Add only missing controls whose properties are actually consumed by the renderer.
7. Replace technical section labels and generated field labels with clear, friendly copy.
8. **Completed in source, verification pending — image replacement feedback:** Serene gallery items and Solstice menu/gallery items now show the current uploaded asset when its URL is available, label file controls as Upload or Replace, use item-aware alternative text, and announce upload progress. Existing assets remain in the draft until a replacement upload succeeds; removal is a separate explicit action. Solstice section-level image fields also have a clear replacement label and status. Focused source-contract assertions are authored but not executed.

### P2 — responsive and accessible polish
9. Standardize 44px minimum touch targets for primary interactive controls where layout permits.
10. Review mobile preview/panel scrolling, keyboard visibility, sticky positioning and landscape/tablet breakpoints.
11. Add keyboard/focus and screen-reader status tests.

### P3 — generic editor contract
12. Decide whether the generic editor should become the default for future packages. Before that, implement typed support for every accepted descriptor or reject unsupported controls at manifest validation. Do not silently coerce arrays/objects into strings.
13. Keep current package-specific editors intact until package parity is demonstrated by tests.

## First implementation checkpoint — completed in source, verification pending

The Solstice social-link item factory now creates the manifest-supported `url` property rather than unsupported `imageUrl`. The factory was extracted into `src/site-studio/editor/solstice-editor-model.js`, and `tests/site-studio/solstice-roastery.test.js` now creates a link, adds it to the default document and validates the result against the package manifest. This is a narrow document-shape correction: it does not change the manifest, renderer, persistence contract, active draft identity, other editing modes or backend. The test has not been executed yet.

## Second implementation checkpoint — async collection upload identity

Both `SereneStudioEditor.jsx` and `SolsticeRoasteryEditor.jsx` now capture the collection item's stable `id` before starting an image upload. When the upload completes, the editor searches the current document for that same ID and updates only that item. This avoids using a stale array index after the asynchronous wait. If the item was removed while upload was in progress, no other collection entry receives the asset. The Solstice section-level asset upload remains unchanged. Added focused source-contract coverage in `tests/site-studio/simple-editor-upload-identity.test.js` and updated the Serene editor contract assertion. These tests are authored but have not been executed.

### Collection guidance checkpoint — completed in source, verification pending

Both editors now show collection capacity/count information and useful empty-state guidance. Serene labels its gallery action "Add gallery image" rather than "Add image placeholder" and explains when services, gallery images, reviews or business hours have not yet been added. Solstice shows a collection item count, a consistent empty state, and an item-specific accessible remove-button label. Added/updated source-contract assertions in the editor tests. These tests have not been executed.

This change affects only the Simple Editing presentation layer; it does not change package schemas, saved content shape, renderer behavior or persistence.

### Validation guidance checkpoint — completed in source, verification pending

Added `src/site-studio/editor/simple-editor-validation.js` and wired it into both registered package editors. Indexed document paths and publish-validation paths that identify sections by ID now display friendly section/field labels and collection item numbers instead of raw JSON paths. The original validator issue objects remain untouched. Focused utility tests cover indexed paths, section-ID paths and root-level fallback messages. These tests have not been executed.

### Image preview and replacement checkpoint — completed in source, verification pending

Serene gallery items now show the current image preview when an asset URL is available, label the file control as Upload or Replace, use the item's alt text/caption for preview alternative text, and expose item-specific image removal. Solstice menu/gallery items and section-level asset controls now have equivalent Upload/Replace wording, descriptive preview alt text and polite upload-progress status. A replacement does not overwrite the current draft asset until the upload callback succeeds; removing an image remains a separate explicit action. Added focused source-contract assertions in `tests/site-studio/simple-editor-upload-identity.test.js`. Tests have not been executed.

### Serene renderer-backed copy controls — completed in source, verification pending

Added controls for hero CTA destination and artwork heading/subtitle, About eyebrow, services section description and item price/extra detail, contact section heading and note heading/body, plus enquiry field labels and placeholders. These controls map to existing manifest properties and renderer data paths; they do not alter the document schema. Added source-contract assertions. Tests have not been executed.

### Serene footer social-link collection — completed in source, verification pending

The footer's manifest-backed `socialLinks` array is now exposed as individual profile-name/URL controls with Add/Remove actions, an empty state and a 12-item count/limit. Each entry retains the `{ id, title, url }` document shape. Added package validation and editor source-contract assertions. Tests have not been executed.

### Serene header branding controls — completed in source, verification pending

The Serene header now exposes its existing logo asset, logo alternative text, CTA label, CTA destination and CTA visibility fields. Logo upload uses the existing owner-scoped upload callback and section-level asset update path; it participates in the same upload status and Save/Publish guard as collection uploads. The previous logo asset remains attached until a replacement succeeds. Added source-contract assertions. Tests have not been executed.

### Serene service image editing — completed in source, verification pending

Serene service items now expose image upload/replacement and image alternative-text controls, matching the existing manifest schema and renderer behavior. The upload handler now resolves collection targets by section type, collection key and stable item ID, so service and gallery uploads share the same race-safe behavior. Previews use the service alt text/title and Save/Publish remain disabled while an upload is active. Added source-contract coverage and expanded package validation coverage. Tests have not been executed.

### Serene navigation collection controls — completed in source, verification pending

The Serene header's `navItems` array is now exposed as individual navigation-link entries with editable link text and section URL, a 12-item limit, empty-state guidance, and item-specific removal labels. Add/remove/edit operations preserve the manifest's `{ id, title, url }` shape. Added package-document validation and editor source-contract coverage. Tests have not been executed.

### Solstice structured navigation and enquiry collections — completed in source, verification pending

The Solstice manifest defines `header.navItems` and `enquiry_form.typeOptions` as arrays of structured objects. They previously fell through to the generic textarea branch. Added collection controls for navigation link title/URL and enquiry option title/value, plus valid item factories in `solstice-editor-model.js`. Add/remove operations now preserve each collection's object shape and stable IDs. Added a document-validation regression test and source-contract assertions. Tests have not been executed.

### Save/publish guard during image uploads — completed in source, verification pending

Both registered editors now disable Save and Publish while an image upload is in progress and announce the upload state in the editor status region. This prevents a user from saving or publishing the pre-upload document while a replacement is still pending. The uploaded asset is still committed to the local editor document only after the upload callback returns successfully. Added source-contract assertions to the upload identity test file. Tests have not been executed. It does not alter document schema, item IDs, asset storage, upload callbacks, draft persistence, Supabase, Advanced Editor or Professional Editor.

## Verification gate

For every source change, run:
- `npm run test:site-studio`
- `npm run test:release`
- `npm run build`
- `git diff --check`

Then perform actual browser QA for desktop, Android/mobile and tablet: text, images, collections/sections, save/reload, preview, publish, Back navigation and error recovery. Do not claim browser QA without executing it.

At this checkpoint, the connected GitHub interface can inspect and commit repository files but does not provide an authorized private-repository Node/Vite execution environment. The social-link and safe-error regression tests have been authored but no test or build command has been run in this session. Do not commit unverified application code or trigger a Preview build/deployment to obtain a test run without the user's explicit Preview approval.

## Release boundaries

- Stay on `work/public-performance-loading-20261113`.
- No merge to `main`; no Preview or Production deployment.
- No GitHub Actions or CircleCI.
- No Supabase/database/migration/RLS/storage/auth changes.
- Do not modify Advanced Visual Editor or Professional Editor.
- Do not reconnect the retired legacy template/editor system.

 
### Solstice beginner-friendly labels and schema limits — 14 November 2026
 
- Replaced raw section identifiers in the Simple Editing section navigation and panel headings with clear names such as “Header & navigation”, “About your café”, “Photo gallery” and “Contact details”.
- Added friendly fallback labels for manifest fields and structured collection properties, including profile/page URLs, image descriptions, customer comments and enquiry options.
- Removed misleading “(JSON)” wording from manifest labels for collections that are now edited through structured controls rather than raw JSON textareas.
- Text and textarea controls now receive the maximum length declared by the active section/item schema, helping users avoid typing beyond supported limits before validation.
- This remains a presentation-layer change: package schemas, saved document shapes, renderer behavior, uploads, draft persistence, save/publish callbacks and backend contracts are unchanged.
- Added source-contract assertions for friendly section labels and manifest-driven input limits. These tests have **not** been executed; release checks, full Site Studio tests, build, diff check and browser/Android QA remain pending.
- No Advanced/Professional Editor changes, no legacy editor connection, no Supabase/database/auth changes, no merge and no deployment yet.

 
### Preview build feedback — stale assertion corrected — 14 November 2026
 
- The first user-approved Preview build ran the full release checks successfully, then ran the Site Studio suite: **430 passed, 1 failed**.
- The single failure was a stale source-contract assertion expecting the old raw manifest-label expression for a collection remove-button aria-label. The implementation now uses the friendly resolved `fieldLabel`; the assertion was updated to match the intended accessible label.
- The new friendly-label and manifest-driven max-length assertions passed in that first run.
- A corrected Preview build must rerun the complete suite and Vite build before the deployment is considered successful. No claim of a passing full suite is made yet.

 
### Successful Preview validation — 14 November 2026
 
- Corrected Preview deployment: `dpl_Aq29bYhHhPoQMoRFEyMRWCZ4rCKm`, source commit `00d718be8714efa35c5189c1dae109a0a8b3ce6b`, reported READY.
- Vercel build logs confirm release checks passed, Site Studio suite **431/431 passed / 0 failed**, and Vite build completed after transforming 1,694 modules.
- Preview URL: https://company-001-rgvfysem0-bhavishyacodzs-projects.vercel.app/studio
- Browser interaction, Google OAuth, save/reload/publish against Testing001, and Android/tablet visual QA are still pending. READY/build success is not a substitute for those manual checks.
- The deployment targets Preview only. No Production promotion, merge, GitHub Actions/CircleCI or Supabase/database/auth operation.

### Element-focused Simple Editing — 14 November 2026

- Follow-up safety correction: matching is centralized in `findUniqueSimpleEditorControl`. A text or image match is accepted only when exactly one editor control matches. Duplicate text values, duplicate image alt text, blank image alt text and unmatched images are ignored instead of selecting the first candidate.
- The image-click fallback to the first file input has been removed from both package editors. This avoids focusing an unrelated upload field when a preview image cannot be identified.
- Added behavioral unit coverage for unique and ambiguous text/image matches using lightweight DOM-like test doubles. The test is authored but has **not** been executed.

- Added a shared focus helper at `src/site-studio/editor/simple-editor-focus.js`.
- In both registered Simple Editing editors, clicking preview text now resolves the matching editor control by its current value; clicking a preview image attempts to match its alternative text to the corresponding image upload control.
- The editor panel enters a focused state that hides unrelated fields and keeps the selected field, its collection/section context, and a clear “Show all fields” action visible.
- Clicking another mapped preview element switches the focused control. The banner remains visible while switching.
- Added focused-field regression source-contract tests in `tests/site-studio/simple-editor-focused-field.test.js`.
- Styling was added only to the two registered Simple Editing stylesheets. Advanced Editing, Professional Editing, renderer schemas, saved document shape, upload callbacks, draft persistence and backend contracts were not changed.
- Important limitation: preview-to-input matching currently uses rendered text/value equality or containment, and image alternative-text matching. Preview elements without a corresponding match remain unchanged rather than guessing a field. Browser interaction testing is required to identify any remaining unmapped elements.
- Tests, release checks, build and browser/Android QA have **not** been executed for this change. No Preview deployment was made.
- No Production, `main`, Supabase/database/auth, migration, RLS, GitHub Actions or CircleCI changes.


### Contextual section and element editing refresh — 14 November 2026

- Clicking a preview element with one unique text/image match continues to focus only its corresponding control.
- Clicking a section surface, a form area, or content without a unique field match now focuses the complete matching section fieldset instead of doing nothing. This gives users the Hero-only, Form-only, or other section-only editing experience while retaining the stricter no-guess rule for individual fields.
- Both registered package editors use the shared section-focus helper. Selecting another preview section/element replaces the previous context.
- Refreshed only the registered Simple Editing stylesheet: wider desktop preview canvas, improved editor-panel spacing and controls, modern contextual focus banner, and a larger mobile/tablet preview area.
- Added source-contract assertions for section focus and layout behavior.
- Automated tests, release checks, Vite build, browser interactions and Android/tablet QA have **not** been executed for this change. Do not describe this checkpoint as verified until those checks run.
- Advanced/Professional Editing, legacy templates, save/publish/revision logic, document schemas, Supabase/database/auth, Production and main remain untouched. No deployment was performed.

### Deterministic preview element-to-control mapping — 14 November 2026

- Replaced preview click text/alt-text guessing with deterministic renderer-property mapping. Preview elements expose `data-av-path`; matching editor labels expose the corresponding `data-editor-path`.
- Added shared `findSimpleEditorFields` and `focusSimpleEditorFields` helpers. One click can focus a single field (headline), a related pair (button text + destination, image upload + alt text), or a complete section when the click lands on its blank/background area.
- Both Serene Studio and Solstice Roastery now resolve preview paths to editor controls. CTA clicks select text and link settings; image clicks select the corresponding upload and alt-text controls; section changes replace the previous focus.
- Fixed the enquiry section ID mapping (`sec_enquiry` → `enquiry_form`) in both editors.
- Added stable `data-editor-path` markers to Serene hero/CTA, header CTA, enquiry title/description/submit label, service images and gallery images; Solstice's manifest-driven scalar and collection controls receive their schema paths.
- Updated `tests/site-studio/simple-editor-focused-field.test.js` with path-resolution coverage.
- Verification still pending: run `npm run test:site-studio`, `npm run test:release`, `npm run build`, `git diff --check`, then verify actual clicks in desktop and Android browser. No test/build/interaction pass is claimed yet.
- This is shared editor behaviour for the two currently registered template packages. Future packages can inherit the focus engine, but their renderer paths and editor controls must expose matching path metadata; package-specific content fields still need their own mappings. No Production/main, Supabase/database/auth/RLS/migration, Advanced/Professional Editor or legacy template changes.

### Path-scoping hardening — 14 November 2026

- Follow-up hardening: renderer-path lookup is scoped to the clicked section before resolving a field. This is necessary because paths such as `props.title` and `props.eyebrow` are intentionally reused in different sections.
- Serene editor controls now carry stable path metadata across its section text, collections, CTA/link pairs, images, enquiry form and footer. Solstice controls use manifest field paths plus stable collection-item IDs.
- Do not mark the change fully verified until the test suite and build run on this latest branch head.


## Follow-up — universal manifest adapter connected (21 November 2026)

- `SchemaDrivenTemplateEditor` now calls `createUniversalSimpleEditingManifest(manifest, initialDocument)` and passes the adapted manifest to the shared inspector, preview-selection resolver, and typed collection image-upload path.
- This connects the existing schema-inference/typed-collection adapter to the shared editor instead of requiring package-by-package manifest rewrites.
- Added source-contract tests for adapter integration and the preview-first inspector/drawer/mobile styling.
- The registry still mounts each package's existing `Editor`; the shared schema editor is still not the live Simple Editing route for all current templates. Package-specific capabilities (ready-made parts, custom themes, imported-site tree editing, and specialised controls) need shared extension adapters and parity tests before the central route is switched.
- No test or build execution has yet been confirmed for these commits. A Vercel Preview build is being used as the next compilation check; do not claim READY until status confirms it.


## Verified Preview checkpoint — 21 November 2026

- Vercel Preview deployment: `dpl_8CEqjNjpLutMBmWcy2BXCJV2MZce`, state **READY**, source commit `89ecfd2315e53398d599a82fd380f75957a05c7e` on `work/universal-simple-editing-phase1-collections-20261121`.
- Preview URL: https://company-001-c97r36e97-bhavishyacodzs-projects.vercel.app/studio
- Vercel completed the configured release checks, Site Studio test command, and Vite build (built in 4.68s). This is a successful code/build deployment, not proof of authenticated UI interaction or universal editor rollout.
- Shared preview-first inspector foundation and manifest adapter are present in source. The registry and workspace still route each template to its package-specific editor. Universal activation across all current templates is still open.
- Next: complete common extension contracts for theme/palette controls, ready-made section libraries, and imported-site tree editing; add capability/parity tests; then switch the workspace centrally to the shared editor only when each package passes parity. Do not migrate editors one at a time or discard package features.
- Production, Supabase, Advanced/Professional Editor, and legacy editor/template systems remain untouched.


## Anchored Quick Edit Preview verification — 21 November 2026

- The shared schema-driven editor's desktop inspector now positions beside the exact clicked preview element using its live bounding rectangle, chooses the available side of the element, and refreshes placement on scroll/resize. The mobile bottom-sheet layout remains viewport-based.
- Closing or changing selection clears stale anchor state. This remains one shared implementation; no per-template panel copies were added.
- Verified Vercel Preview: **READY** — https://company-001-rfs85r3md-bhavishyacodzs-projects.vercel.app/studio
- Deployment: `dpl_9JBrXh9f5y26vU41uUSxZwVZNDqH`; source commit: `a341bd7476e5f5be7959becc5163a0734db4c1e6`; branch: `work/universal-simple-editing-phase1-collections-20261121`.
- Vercel checks: release checks passed; Site Studio tests **782 passed, 0 failed**; Vite build succeeded in **5.57s**.
- Boundary: deployment compiles the shared editor, but registry/workspace still mount package-specific editors. Universal activation across all current templates is **not complete**; authenticated desktop/mobile interaction and save/reopen/publish QA also remain open.
- Next: complete shared extension contracts for palette/theme, ready-made parts and imported HTML tree editing, then switch the workspace once through a capability-validated shared route. Keep all specialised behaviors; no template-by-template duplicate editor UI.
- Production, Supabase, Advanced/Professional Editor, and legacy editor/template systems remain untouched.


## Universal Simple Editing rollout checkpoint — 21 November 2026

- All six schema-backed design templates now register the same `UniversalSimpleTemplateEditor` entry point from the package registry. The shared editor owns the preview-first canvas, preview-click selection, anchored floating inspector, hide/reopen behavior, mobile bottom sheet, All Sections drawer, save/publish and undo/redo integration.
- Package differences are handled by manifest schemas and shared extension slots: `UniversalReadyMadePartsExtension` preserves compatible ready-made section libraries; `UniversalThemePaletteExtension` preserves supported theme palettes, custom colours and font options. These extensions stay inside the shared inspector, not separate editor layouts.
- `ImportedWebsiteEditor` remains the only registry exception because imported HTML has a distinct editable document/tree model. Do not force it into schema-driven section editing without a dedicated safe tree adapter.
- Registry contract test enforces six shared-editor registrations and the imported-site exception. Shared editor/extension tests and manifest-adapter tests are included.
- Vercel Preview: **READY** — https://company-001-rllspixp8-bhavishyacodzs-projects.vercel.app/studio
- Deployment `dpl_GQGp5Zn6AUSSKRz37en5xtqw5abz`; tested source commit `46920ab6d1fcd7ce881c79dfaba6b886a49ce78e`; branch `work/universal-simple-editing-phase1-collections-20261121`.
- Verification: release checks passed; Site Studio tests **788 passed, 0 failed**; Vite production build succeeded in **5.02s**. Automated build success does not replace authenticated desktop/Android interaction testing, nor save/reopen/publish persistence QA.
- New-template rule: schema-backed templates must register `UniversalSimpleTemplateEditor`; package-specific differences belong in schemas and shared extension data/components. Do not create another template-specific editor layout.
- Production, Supabase, Advanced/Professional Editor, and legacy editor/template systems remain untouched.

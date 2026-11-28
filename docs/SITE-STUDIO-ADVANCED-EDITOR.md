## Advanced Editor — persistent named element groups (11 November 2026)

- Added safe document-model operations: `createElementGroup`, `resolveElementGroups`, `renameElementGroup`, and `deleteElementGroup`. Groups are scoped to a section and stored in `metadata.advancedEditor.elements[sectionId].namedGroups`; they do not modify template props or registry manifests.
- Group creation requires a unique stable ID, a non-empty name of at most 48 characters, and 2–100 unique renderer paths that resolve to real section content. Duplicate names are rejected case-insensitively within the section. Rename and delete reject missing sections/groups.
- The Layers panel can save the current multi-selection as a named group, reselect its saved members later, rename a group (one history transaction on focus/blur), and delete it. Applying a group filters its saved members against the currently rendered element inventory and reports a clear error if fewer than two remain.
- Added model regression coverage for create/resolve/rename/delete, immutable persistence, duplicate names/paths, invalid and stale paths, missing groups and invalid names. Added integration source assertions for the UI and restore flow.
- Current authored test inventory: document-model file 18 cases; Advanced Editor integration file 68 cases. These are test declarations, **not executed passes**. Static source audit passed 9 targeted checks for named-group controls/state.
- Runtime Node tests, full Site Studio suite, release invariants, Vite build, browser verification, save/reload group persistence and Android touch/accessibility QA have **not** been run for this change. The current exact branch head is not Preview-verified.
- Layer reordering and named groups are implemented in source, but must be tested together for overlapping elements, nested stacking contexts, section switching, deleted renderer paths, undo/redo, save/reload and publish parity before acceptance.
- The last verified Preview remains commit `7a89dad02556d975b2e6093ead0b5deb93bf7947`; it does not include the later layer-order or named-group implementation. Wait for the user's planned Vercel quota reset before deploying the exact latest branch head.
- No archived legacy template, Simple Editor, Production Worker, Production Supabase, production data, migrations or RLS files were changed.

---

## Advanced Editor — persistent element-layer ordering (11 November 2026)

- Added `reorderElementLayers(document, sectionId, orderedPaths)` to the safe document model. It validates list shape/size, property-path syntax, uniqueness, selected section existence and that every path resolves to actual section content before writing order metadata.
- Layer order is stored per renderer path under `metadata.advancedEditor.elements[sectionId].elementStates[path].order`. The order is draft metadata; it does not mutate template props or registry manifests.
- The Layers panel now exposes accessible earlier/later controls. Reordering persists one document update and the panel sorts from saved order. The renderer applies saved z-index to the corresponding registered element nodes; static nodes are made relatively positioned and their prior inline position is restored if no saved order exists.
- Hide/show and lock/unlock updates preserve saved layer order. Added model regression coverage for persistence, invalid/stale paths, duplicates, missing sections and preservation of order when visibility/lock state changes. Added an integration source assertion for panel controls and canvas stacking.
- Current authored test inventory: document-model file 17 cases; Advanced Editor integration file 67 cases. These counts describe test declarations, **not executed passes**. Static source audit passed 11 targeted checks for this layer-order feature.
- Runtime test suite, release checks, Vite build, real-browser stacking behavior and Android touch/accessibility QA have **not** been run for this change. Do not mark this feature Preview-verified until the next exact-HEAD Preview build and browser QA.
- Element-level layer reordering is now implemented in source; persistent named groups remain outstanding. Continue to protect completed multi-selection/group resize behavior.
- Last verified deployed Preview remains commit `7a89dad02556d975b2e6093ead0b5deb93bf7947` (219 Site Studio tests and release checks passed); it does not include this layer-order implementation. Wait for the user's planned Vercel quota reset before deploying the exact latest branch head.
- No archived legacy template, Simple Editor, Production Worker, Production Supabase, production data, migration or RLS file was changed.

---

## Advanced Editor — element-layer controls in progress (11 November 2026)

**Active branch:** `work/template-factory-foundation-20261111`  
**Last verified Preview app commit:** `7a89dad02556d975b2e6093ead0b5deb93bf7947` — READY, 219 Site Studio tests passed, release checks passed, Vite build completed. This Preview does not include the element-layer changes below.

### New implementation after that Preview
- Added persistent per-renderer-path element state under `metadata.advancedEditor.elements[sectionId].elementStates[path]`.
- Added model helpers to resolve and update element `visible` and `locked` flags with strict path/property/type validation and immutable document updates.
- Added Hide/Show and Lock/Unlock actions to each renderer-registered element row in the Layers panel. Hidden elements remain in the layer list so they can be restored.
- Canvas rendering applies a scoped hidden marker; locked/hidden elements are blocked from transform, movement, distribution and inline editing. Inspector controls for a locked selected element are disabled.
- Added model and integration regression tests plus scoped CSS for the controls.
- Static source audit: 14 targeted implementation/test/style assertions passed. The model test file contains 16 cases and the Advanced Editor integration test file contains 66 cases. These counts are authored test inventory, **not executed pass counts**.

### Remaining layer work
- Element-layer reorder is still outstanding; current element list order follows renderer DOM order.
- Persistent named groups are still outstanding; multi-selection remains transient.
- Full renderer editability audit, authenticated Testing001 save/reload/publish parity, physical Android QA, and bundle-size improvement remain open.

### Verification and deployment boundary
- Current element-layer code has not yet run through the Node test suite, release checks, Vite build or browser QA. Do not describe it as Preview-verified.
- Wait for the Vercel deployment quota reset before requesting a new Preview build. Deploy the exact current branch head, not the previous 7a89dad checkpoint.
- Preview-only. No Production deployment, database/RLS/migration changes, Production Worker/Supabase changes, archived legacy-template changes or Simple Editor changes.

---

# Site Studio Advanced Visual Editor

**Status:** Active development; Preview-only. Not acceptance-complete.  
**Branch:** `work/template-factory-foundation-20261111`

## Architecture

Advanced Visual Editor is a separate authoring experience hosted by Site Studio. It receives the selected package manifest, the package's registered Renderer, the current draft document and existing save/publish/upload callbacks. It renders the same registered package Renderer used by private preview and public pages; it does not create a separate editor-only site representation.

Simple Editing remains a separate package Editor. Advanced-only UI state is stored under `document.metadata.advancedEditor`; template content remains in the same draft document. Existing authenticated draft services and revision-aware persistence remain the save boundary. Publishing continues through the existing publication callback/RPC.

## Element registration and selection

Template renderers expose editable targets with `data-av-path` attributes. The path identifies a property in the selected section's `props` object. The Advanced Editor discovers those markers in the selected section to populate the element list, selects the matching DOM node and resolves inspector fields through the package manifest.

Current renderer path coverage has been expanded for visible schema-backed content in Serene Studio and Solstice Roastery. The package manifest remains the authority for editable properties and controls; do not make unsupported properties silently writable.

**Known limitation:** registration is still explicit. Not every decorative, derived or static visible node is represented as a selectable property. Repeated collection paths currently use numeric array indexes. A future schema/renderer contract should use stable item IDs so selection identity survives insertions and reordering.

## Transform model

Per-element layout metadata is stored under `metadata.advancedEditor.elements[sectionId].elementLayouts[elementPath]` and currently supports X, Y, rotation, width and height. The selected element is transformed in the canvas and the resulting layout patch is committed to the same document. Resize sessions now initialize both base dimensions and both base coordinates. DOM lookup is section-scoped to avoid collisions when separate sections reuse a property path.

The inspector exposes numeric X, Y, rotation, width and height controls. Width/height have bounded values. Resize handles are enlarged for touch devices and use pointer events.

**Current behavior and remaining QA:** the inspector has a Lock aspect ratio toggle for single-element resize, and group resize is proportional by design. Physical pointer/touch geometry has not been verified on Android; all four single-element resize corners and group anchors still need hands-on QA at multiple zoom levels before sign-off.

## Alignment and movement

Movement is opt-in through Move mode, corrects pointer deltas for editor zoom and snaps movement to an 8px grid. Basic section center guides are shown during movement. Section-relative left/center/right and top/middle/bottom alignment actions are available. Multi-selection movement is present.

**Known limitations:** this is not yet a full smart alignment engine. Nearby element edge/center snapping, section-edge snapping and configurable tolerance remain incomplete. Multi-selection movement, proportional group resize and 3+ element horizontal/vertical distribution are implemented; verify spacing accuracy and guide behavior in the browser.

## Layers and inspector

The Layers panel lists sections and the selected section's registered element paths. It supports section reordering, section visibility/locking and multi-selection of listed elements. The inspector exposes manifest-declared content controls plus layout controls. Image replacement uses the existing owner-scoped upload callback.

**Known limitations:** not every renderer node is registered; arbitrary grouping and cross-section element grouping are not claimed. Typography, button destination and other controls must only be added when supported by the package schema and renderer contract.

## History, persistence and publishing

The editor has bounded undo/redo history. Drag/move/resize operations are intended to commit once at pointer completion; inspector inputs may currently create history entries per input change. Save and publish continue to use the existing host callbacks and revision-aware draft service. The same registered Renderer is used for the editor canvas and published site.

**Required verification:** test save/reload and publish/public-render parity with an authenticated owner on the exact Preview deployment. Automated contract tests do not replace this end-to-end check.

## Responsive editing and Android

Desktop/tablet/mobile preview widths and section-level responsive controls exist. Responsive styles are stored separately per viewport and applied to the live renderer DOM.

**Current behavior and remaining QA:** per-element responsive X/Y/rotation/width/height overrides are stored and applied to the renderer for desktop/tablet/mobile, alongside section-level responsive controls. Full responsive typography and every template-specific visual property are not independently configurable. No physical Android browser QA has been performed; touch target CSS improvements are not evidence of device-level success.

## Latest verified Preview checkpoint

- Deployed commit: `1e5fbdc08c74e2acb0c9c8e00166e6224142c290`
- Deployment: `dpl_CLzvMyYZA78HCZ19QGYpnF4ahnDX`
- URL: `https://company-001-93wplf9bk-bhavishyacodzs-projects.vercel.app/studio`
- State: READY
- Release verification: 71 explicit PASS checks across release invariants, auth routing, tactile UI and Level One Preview checks
- Site Studio tests: 216 passed, 0 failed, 0 skipped
- Vite 6.4.5 production build: successful (4.79s)
- Vercel warning: a JavaScript chunk exceeds 500 kB after minification; build is successful
- Group resize now preserves fractional X/Y/width/height values through pointer-up and the document transaction. The minimum resize factor no longer forces pre-existing undersized elements to expand on a zero-distance release.
- Android authenticated interaction, save/reload/publish parity and physical pointer/touch QA: not verified

Production, Production Worker, Production Supabase, database policies and the Simple Editor were not changed in this checkpoint.


## Stable collection identity checkpoint — 11 November 2026

**Branch HEAD:** `8476f5dfc58e2a4676db464aeecf577d21f5ea16`  
**Preview deployment:** READY — `https://company-001-c4xpbkilg-bhavishyacodzs-projects.vercel.app/studio`  
**Deployment ID:** `dpl_BbdFtD34debSfCHNt1MhvydfVxgT`

### Completed in this checkpoint
- Repeated collection renderer targets in Serene Studio and Solstice Roastery now use stable ID-based selection paths, for example `props.items.@srv_1.title`, instead of positional array indexes.
- The Advanced Editor path reader, inspector field discovery, document property updater and element-layout metadata validator now understand stable `@itemId` segments.
- Updates resolve the current item by ID after reorder, reject missing item IDs and reject ambiguous duplicate IDs rather than silently editing the wrong item.
- Updated renderer contract and document-model regression tests to cover stable collection identity, reorder behavior, missing IDs and malformed paths.
- Preserved numeric array-index path support for compatibility with any existing stored editor metadata.

### Verified build evidence
- Vercel Preview deployment reached **READY** for commit `8476f5dfc58e2a4676db464aeecf577d21f5ea16`.
- Site Studio test suite: **141 passed, 0 failed**.
- Vite 6.4.5 production build: **successful**, 4.98 seconds.
- Non-blocking bundle-size warning remains for chunks larger than 500 kB.

### Remaining work
- Full visible-element audit and schema-backed registration coverage still need completion.
- Duplicate item IDs must be prevented at document validation/import boundaries as well as guarded during individual updates.
- Smart element-to-element alignment, equal spacing and configurable snapping remain incomplete.
- Aspect-ratio locking, rotation/resize geometry QA and stronger pointer-capture lifecycle handling remain incomplete.
- Full element-level responsive inspector controls, undo transaction QA and authenticated save/reload/publish parity remain outstanding.
- Physical Android browser QA has not been performed.

No Production environment, Production Worker, Production Supabase, database policy, or Simple Editing implementation was changed.


## Collection-ID validation follow-up — 11 November 2026

- Added schema-aware validation for repeated object collections whose item schema declares an `id`: IDs must match the stable lowercase identifier contract and be unique within each collection.
- This complements ID-based editor paths and the document updater's missing/ambiguous-item guards, preventing duplicate IDs from entering valid draft documents through normal schema validation.
- Regression coverage includes valid IDs, duplicate IDs and invalid IDs.
- Verified Preview deployment: `dpl_6sWdczqSkZrPnjjsdJHxePmWdZDn` — READY.
- Deployed code commit: `9bc0a774ea74e084ee9b49efe5f1ca3ab496032a`.
- Preview URL: `https://company-001-99rj609u2-bhavishyacodzs-projects.vercel.app/studio`.
- Site Studio tests: **142 passed, 0 failed**. Vite build: **successful in 4.02 seconds**. Existing >500 kB chunk-size warning remains.
- Remaining major work is full renderer registration coverage, smart alignment/spacing, aspect-ratio and pointer lifecycle improvements, responsive element controls, undo transaction QA, authenticated save/reload/publish parity, and physical Android QA.


## Smart alignment snapping checkpoint — 11 November 2026

- Element move sessions now capture the selected element's starting bounds, the section bounds and nearby registered element bounds.
- During movement, the editor compares the moving element's left/center/right and top/middle/bottom against section and peer-element edges/centers.
- The closest candidate within an 8 CSS-pixel zoom-adjusted tolerance is snapped; otherwise the existing 8px grid fallback is used.
- At most one vertical and one horizontal guide are rendered for the best active snap, reducing guide clutter.
- Multi-selection uses the active element as the snap reference while applying the same movement offset to every selected element.
- Regression test covers section/peer candidate collection, bounded tolerance and dynamic guide creation.
- Verified Preview: `dpl_4qDSCxT6moZ5wKUvR7H3CBiFV9Dj` — READY at `https://company-001-dnaom8ikt-bhavishyacodzs-projects.vercel.app/studio`.
- Deployed code commit: `12a9b60d7c5088fe46a120fe92005ff921405a49`.
- Site Studio tests: **143 passed, 0 failed**. Vite production build: **successful in 4.00 seconds**. Bundle-size warning above 500 kB remains.
- Still outstanding: equal-spacing guides/distribution, full element inventory, aspect-ratio controls, responsive per-element controls, pointer lifecycle/device QA, history transaction QA, authenticated persistence/publish parity and physical Android testing.

## Pointer lifecycle and stale-selection checkpoint — 11 November 2026

- Element-layer refresh now clears the active element and multi-selection when the selected element or section no longer exists in the rendered template.
- Selecting a new canvas target clears an old multi-selection so unrelated elements cannot remain grouped accidentally.
- Transform sessions preserve their original inline styles. A cancelled pointer interaction restores those styles rather than committing a partial resize or rotation.
- Multi-element move sessions preserve each element's original translation and restore it on pointer cancellation.
- Unexpected pointer-capture loss follows the same rollback path; normal pointer-up still commits the completed operation once.
- Added regression coverage for stale-selection cleanup, transform rollback, move rollback, pointer-cancel and lost-pointer-capture handlers.
- Verified Preview deployment: `dpl_5nvcArRqwqg3B1WWSyebpgq8g1mX` — **READY** at `https://company-001-47rji6gxr-bhavishyacodzs-projects.vercel.app/studio`.
- Code commit: `05f1378cfa1b78429be64c274f4af3bf3efee531`. Site Studio test suite: **144 passed, 0 failed**. Vite production build: **successful in 4.41 seconds**.
- The existing bundle-size warning remains (main JS chunk about 540 kB minified). No Android physical-device interaction test has been performed.
- Remaining: equal-spacing/distribution tools, aspect-ratio lock, complete visible-element registration, responsive per-element controls, history transaction QA, authenticated save/reload/publish parity and Android QA.

No Production Worker, Production Supabase, database policy, or Simple Editing implementation was changed.

## Aspect-ratio resize checkpoint — 11 November 2026

- Added a visible inspector toggle to lock/unlock the selected element's aspect ratio while dragging any corner resize handle. Locking is enabled by default for the current selection.
- Resize sessions capture the element's measured starting ratio and use the larger normalized pointer change to scale both dimensions together when locked.
- The proportional scale factor is constrained by both dimension limits (width 40–2000 px; height 24–2000 px), so preserving the ratio cannot bypass the existing size bounds.
- With the lock disabled, width and height continue to resize independently.
- West/north corner resizing keeps the opposite edge anchored by adjusting the stored x/y offset after the new dimensions are calculated.
- Added a regression test for the toggle, proportional resize path and bounded scale factors.
- Preview deployment for code commit `e41681bb3794c99506d87e7dc12568d6494f8fc5`: `dpl_CbuBArJgSf4t6uALv8AiFJdehNk6` — build in progress at documentation time; 145 tests passed, 0 failed in the build test step. Final READY state is recorded in the next deployment checkpoint.
- This is automated source/test/build verification only. No physical pointer/Android QA has been performed.
- Remaining: equal-spacing/distribution tools, complete visible-element registration, responsive per-element controls, history transaction QA, authenticated save/reload/publish parity and Android QA.

No Production Worker, Production Supabase, database policy, or Simple Editing implementation was changed.


## Advanced Visual Editor — equal-spacing snap checkpoint (11 November 2026)

- Element movement now detects when a selected element is positioned between two stationary peer elements and can snap it to the midpoint of the available horizontal or vertical gap, creating equal spacing on that axis.
- Equal-spacing candidates are compared against the existing section/peer edge-and-center alignment candidates; the closest valid candidate within the existing zoom-adjusted 8px tolerance wins. If neither alignment nor equal spacing qualifies, the existing 8px grid fallback remains active.
- The guide records its type so equal-spacing feedback can use a distinct dashed treatment. The same movement commit path persists the resulting X/Y offsets, including multi-selection movement.
- Added an integration regression contract for both-axis equal-gap detection and candidate priority.
- Vercel Preview deployment: `dpl_28mttA9eyACCGjLytg7ag45g6iua` — **READY** at https://company-001-965eyq5ai-bhavishyacodz-projects.vercel.app/studio.
- Source commit: `7e52fe702f77a2ba984cb02e34385e2a5c91346c` on `work/template-factory-foundation-20261111`.
- Build verification: **146 Site Studio tests passed, 0 failed**; Vite production build completed successfully.
- This is automated test/build and Preview deployment verification only. No physical Android pointer/touch QA has been performed. No Production deployment, Production Worker, Production Supabase, database migration, RLS change, or Simple Editing change was made.

Remaining: finish the renderer visible-element inventory and schema-backed editable coverage, expand responsive per-element controls, verify history transaction boundaries and authenticated save/reload/publish parity, and complete real Android QA. The current equal-spacing implementation handles an element placed between two stationary peers; it is not a full multi-object auto-distribution command.


## Renderer selection audit follow-up — 11 November 2026

- The Serene Studio Testimonials section heading was missing its `data-av-path`, so it could be edited only from the section inspector rather than selected directly on the canvas. Added the stable `props.title` path to that heading and a renderer regression test.
- Preview deployment: `dpl_4sGPgdsPEDFNfMsycbVd7EKnd7dk` — **READY** at https://company-001-pjs9tcvya-bhavishyacodzs-projects.vercel.app/studio.
- Source commit: `060cd0fdd8002c3cf54cf0ee6db517f845b63348`; **147 Site Studio tests passed, 0 failed** and the Vite production build completed successfully.
- This closes the identified heading-selection gap only; it is not a claim that every possible decorative or derived visual node is independently editable. Renderer coverage continues to be audited. Android QA and authenticated save/reload/publish parity remain outstanding.


## Advanced Visual Editor — multi-element distribution checkpoint (11 November 2026)

- Added horizontal and vertical distribution actions for selections of three or more canvas elements. Elements are ordered by their rendered position; the first and last remain anchored while intermediate elements are repositioned to create equal gaps between their rendered bounds.
- Distribution is computed from the current viewport's rendered geometry and zoom scale, then committed as one document-history transaction. Existing element selection, section lock protection, and bounded X/Y layout validation remain in effect.
- If fewer than three selected elements exist, required targets are missing, or the available gap would be negative, distribution does not change the document.
- Added an integration regression contract for minimum selection count, equal-gap calculation, both axis actions, and a single batched update.
- This is source/test implementation only until the Preview build finishes. No physical Android interaction, authenticated save/reload/publish parity, or Production environment testing is claimed.


### Distribution Preview verification

- Vercel Preview deployment `dpl_BvpVjksegNxudNr77b6T6y9icx6b` reached **READY** for source commit `baeeeb890d44da9e1f33f711ef7acc3548829c70`.
- Site Studio automated tests: **148 passed, 0 failed**. Vite production build completed successfully.
- Preview URL: https://company-001-bjyq86hno-bhavishyacodz-projects.vercel.app/studio.
- No Production deployment or Production data changes. No Android physical QA performed.


## Phase A — responsive element-level layout implementation (11 November 2026)

**Implementation checkpoint:** `c7d55432a5a3ad29385ec58a029c5ec29920d5d9` (source/test changes; documentation follows in the next commits).

- Preserved the existing `elementLayouts` map as the desktop/base layout so previously saved element geometry remains compatible.
- Added per-section `responsiveElementLayouts.tablet` and `responsiveElementLayouts.mobile` maps. Tablet/mobile resolve each property by merging their override over the desktop base; absent overrides inherit the desktop value.
- Fixed `ensureAdvancedEditorState` so it preserves existing per-section metadata, including `elementLayouts`. Previously its normalization rebuilt the section state from a small allowlist and could discard element-layout metadata.
- Added model helpers to resolve effective geometry, detect viewport overrides, and reset tablet/mobile overrides to inheritance without changing the desktop base.
- Drag, resize, rotate, alignment, distribution and numeric inspector changes now write to the active viewport. The selected-element inspector indicates whether the active viewport is inherited or overridden and exposes **Reset to inherited layout** when an override exists.
- Added a shared renderer CSS builder. Both Serene Studio and Solstice Roastery renderers apply the same base/tablet/mobile element geometry to private/public rendering. The Advanced Editor passes an explicit editor flag and continues applying the currently selected preview viewport itself, avoiding browser-width media queries overriding the editor's selected canvas viewport.
- Published responsive breakpoints currently use tablet 681–1024 CSS px and mobile up to 680 CSS px. These are implementation defaults and should be validated against the template's actual responsive breakpoints during visual QA.

### Files changed
- `src/site-studio/advanced-editor/document-model.js`
- `src/site-studio/advanced-editor/AdvancedVisualEditor.jsx`
- `src/site-studio/renderer/advanced-element-layout-css.js` (new)
- `src/site-studio/renderer/SereneStudioRenderer.jsx`
- `src/site-studio/renderer/SolsticeRoasteryRenderer.jsx`
- `tests/site-studio/advanced-editor-document-model.test.js`
- `tests/site-studio/advanced-element-layout-renderer.test.js` (new)
- `tests/site-studio/advanced-editor-integration.test.js`

### Regression coverage added
- Desktop base geometry is retained when tablet/mobile overrides are edited.
- Tablet/mobile overrides are independent and merge over the base layout.
- Missing overrides inherit desktop geometry.
- Reset removes only the selected viewport's override.
- Existing saved metadata and legacy element layouts survive editor-state normalization.
- Shared renderer CSS emits desktop, tablet and mobile rules and bounds non-finite legacy values.
- Integration contracts check the editor's viewport-specific writes and both package renderers' shared responsive layout integration.

### Verification and remaining gates
- Automated tests and production build: **not yet executed for this checkpoint**; verify the Vercel build logs before treating Phase A as test-passing.
- Preview deployment: pending verification for the final documented branch HEAD.
- No physical Android browser interaction has been performed.
- Authenticated save/reload and publish/public-render parity have not been re-run against this checkpoint.
- No Production deployment, Worker, Supabase project, database migration, RLS policy or Simple Editor change was made.


### Phase A Preview verification follow-up

- First two Preview builds exposed outdated source-contract assertions after the editor began passing the active viewport to transform commits and switched from direct shared-map access to the effective-layout resolver. Updated those assertions; no product behavior was rolled back to satisfy the old tests.
- Verified Preview deployment: `dpl_2sG1CBom4zSmsS8cGksTMZsPRfjy` — **READY**.
- Exact deployed source SHA: `51f99264e6b87972ec4246af6dad05b523a7d9e9`.
- Preview URL: `https://company-001-1091pgglf-bhavishyacodz-projects.vercel.app/studio`.
- Vercel build ran `npm run build`, whose prebuild executes `npm run test:site-studio`: **156 passed, 0 failed**.
- Vite 6.4.5 production build: **successful in 4.69 seconds**. Vercel reports existing-size warnings: main JS about 537.62 kB and main CSS about 758.09 kB.
- Deployment metadata confirms branch `work/template-factory-foundation-20261111` and exact SHA above. The Vercel deployment state is READY.
- Direct authenticated browser access and HTTP route response could not be independently verified through the available web inspection path. The user should open the Preview URL in their browser for visual checks.
- Physical Android interaction, authenticated save/reload, and actual publish/public-page parity remain unverified. Do not mark Phase A accepted until those checks are completed.


### Phase A follow-up — editor/published geometry parity hardening

- A source audit found that the editor applied legacy element geometry directly while the published responsive CSS builder clamped out-of-range values. This could make an old or malformed saved layout render differently in the editor and on the published page.
- Added shared `sanitizeElementLayout` logic in the document model and now use it for both editor canvas geometry and the published responsive CSS builder.
- Sanitization consistently bounds X/Y to ±2000 px, rotation to ±180°, and width/height to 0–2000 px; non-finite values resolve safely to zero.
- The editor now also marks height-only geometry as positioned, matching the published renderer's handling.
- Added document-model, renderer and editor-integration regression coverage for the shared normalization contract.
- Files changed in this follow-up: `src/site-studio/advanced-editor/document-model.js`, `src/site-studio/advanced-editor/AdvancedVisualEditor.jsx`, `src/site-studio/renderer/advanced-element-layout-css.js`, `tests/site-studio/advanced-editor-document-model.test.js`, `tests/site-studio/advanced-element-layout-renderer.test.js`, `tests/site-studio/advanced-editor-integration.test.js`.
- Tests/build and Preview deployment for this follow-up: pending. Do not treat the earlier 156-test deployment as verification of these latest changes.
- Existing limitation remains: actual Android interaction and authenticated save/reload/publish parity require browser/account testing and are not claimed.


### Geometry parity Preview verification

- Preview deployment `dpl_G2CJwjybtiJiytzriwA9jgPqm9bh` reached **READY** from branch `work/template-factory-foundation-20261111`, exact SHA `11cbc0f9e7d8b4afccf3eff52ef4c097e0d7a47a`.
- Vercel build executed the Site Studio prebuild test suite: **158 passed, 0 failed**. Vite production build completed successfully in **4.05 seconds**.
- Build emitted the existing non-blocking large-chunk warnings (main JS 537.64 kB and main CSS 758.09 kB) and npm configuration/install-script warnings. No build error was reported.
- Preview URL: `https://company-001-8ucjuojv4-bhavishyacodzs-projects.vercel.app/studio`.
- After this successful build, one additional renderer regression test was added to verify that identical element paths remain scoped to their own section roots (including the nested enquiry form). That additional test is not included in the 158 count and is pending a fresh Preview build.
- Release invariant scripts are not run by Vercel's configured `npm run build` prebuild; only the Site Studio test suite is run automatically. Do not report release invariants as passed.


### Section-scoping regression test correction

- The first build including the new multi-section CSS scoping test failed at test-file load: **155 passed, 1 failed**. The failure was caused by over-escaped brackets in the newly added JavaScript regular-expression assertions, not by the responsive CSS implementation.
- Corrected the test regex escaping in commit `31a80deaa867f4d0571efe164254b38a0597d5f2`. The test now checks section-specific selectors for Hero, About and the nested Enquiry Form roots.
- A fresh build is required before considering this regression resolved. The failed deployment is `dpl_DXfpvx3kQAvdftgDR4mR2zY9JUUB`; it is not the active Preview.


### Final section-scoping Preview verification

- Corrected the over-escaped regex test and rebuilt. Preview deployment `dpl_CkDo43vfpFfeiZpj9hmFDW9MgGuN` reached **READY**.
- Exact deployed branch: `work/template-factory-foundation-20261111`.
- Exact deployed source SHA: `8cd1c517c4d08e0ab3199fe563b47f47eb6e58f6`.
- Preview URL: `https://company-001-p9oc2ft7w-bhavishyacodz-projects.vercel.app/studio`.
- Site Studio suite: **159 tests, 159 passed, 0 failed**.
- Vite 6.4.5 production build: **passed in 3.74 seconds**, 1,681 modules transformed. Build emitted the existing non-blocking large-chunk warnings (main JS 537.64 kB; main CSS 758.09 kB) and npm config/install-script notices.
- The section-scoping test passed for Hero, About and Enquiry Form roots. This confirms generated CSS selector scoping at unit-test level; it is not a substitute for visual browser inspection.
- Release invariant scripts were not executed by this Vercel build; the configured prebuild runs only `npm run test:site-studio`.
- Direct browser route inspection was inaccessible to the external inspection tool. Authenticated visual inspection, actual saved-draft reload and public publish parity remain unverified. Physical Android interaction remains unverified.
- No Production deployment, Worker, Supabase, database, RLS or Simple Editor change was made.

## Independent source audit — responsive publishing and CSS hardening (11 November 2026)

The user's visual review is positive. A separate source-level audit found two additional gaps and implemented fixes on the same Preview-only branch.

### Findings and fixes
- **CSS selector hardening:** published layout CSS previously interpolated metadata element paths into a quoted attribute selector after escaping only quotes and backslashes. Since document metadata is not deeply validated by the site-document validator, malformed legacy/imported metadata could break out of that selector. Added isValidElementPropertyPath() using the same strict path grammar as editor updates; the published CSS builder now ignores malformed paths. Added a regression test with a selector-breakout payload.
- **Section responsive publishing parity:** the editor already applied section-level responsive padding and grid-column settings to its canvas, but the public renderer's shared CSS output only included per-element geometry. Added published desktop/tablet/mobile CSS for valid section padding and 1–4 grid columns. Invalid legacy values are ignored rather than interpolated into CSS.
- **Grid target consistency:** expanded the editor and published responsive grid target list to include Solstice review grids and statistics grids, so the same supported grid-column setting reaches both render paths.

### Changed files
- src/site-studio/advanced-editor/document-model.js
- src/site-studio/advanced-editor/AdvancedVisualEditor.jsx
- src/site-studio/renderer/advanced-element-layout-css.js
- tests/site-studio/advanced-element-layout-renderer.test.js

### Verification status
- Source changes and regression tests are committed on work/template-factory-foundation-20261111; latest source/test commit: 434ba62c3b752159a8d3dfef86d20891dfc03fc1.
- The prior Preview dpl_CkDo43vfpFfeiZpj9hmFDW9MgGuN remains the last verified deployment at source SHA 8cd1c517c4d08e0ab3199fe563b47f47eb6e58f6; it does not include this audit follow-up.
- A new Preview deployment could not be started through the available deployment authorization. Therefore the new tests and build are pending; do not count them as passed or use the old Preview as proof of these changes.
- Release invariants (npm run test:release) are still not covered by Vercel's current npm run build prebuild, which runs only npm run test:site-studio.

### Remaining improvement opportunities
- Undo history currently records many inspector onChange edits individually; coalesce text/number editing into one transaction per field edit or blur.
- Complete a renderer-to-manifest inventory for every visible text, image, button destination, icon/decoration and repeated collection field. Decorative/derived content should be explicitly labelled as non-editable rather than silently appearing editable.
- Reduce the existing large initial bundles (last verified build: JS 537.64 kB and CSS 758.09 kB) with route/template lazy loading and CSS splitting, while measuring actual mobile load performance.
- Finish authenticated save/reload and publish/public-render parity checks, then physical Android touch QA. Phase B remains gated until Phase A passes these checks.

No Production deployment, Worker, Supabase, database migration, RLS policy or Simple Editor change was made.

### Responsive grid selector scoping correction — 11 November 2026

- A final review of the new public grid-column CSS caught a selector-list scoping issue: prefixing a comma-separated selector list only once would have left later grid classes global. Corrected generation so every grid selector is individually prefixed with the owning section root.
- Added a regression assertion that all seven supported grid selectors remain section-scoped and that no unscoped selector is emitted.
- Latest source/test commit: 5a4f2725ebf87129870a40d4977c748af5ed7b99.
- This correction is also pending automated test/build verification and a fresh Preview deployment. The last READY Preview still points to 8cd1c517c4d08e0ab3199fe563b47f47eb6e58f6.

### Complete responsive section-style publishing parity — 11 November 2026

- Extended the shared public renderer beyond padding and grid columns to emit the full responsive section style set accepted by the document model: width, min-height, padding, gap, align-items, justify-content and grid columns for desktop/tablet/mobile.
- Added a strict dimension-value allowlist for numeric pixel values and simple CSS dimensions/keywords. Invalid strings, negative values, oversized values, invalid alignment/justification and unsupported grid counts are omitted instead of entering generated CSS.
- Added regression coverage for all supported properties across all three viewports and for unsafe/out-of-range legacy metadata.
- Source/test changes are committed; automated build verification and a fresh Preview deployment are pending. Do not treat the prior READY Preview as containing this follow-up.

### Responsive section-style parity Preview verification — 11 November 2026

- Fresh Vercel Preview deployment is READY: https://company-001-pw2siymgw-bhavishyacodzs-projects.vercel.app/studio
- Deployment ID: dpl_6Cs2YMNRTGTQnRoGh6d9K6FDXsoT
- Deployed source SHA: 15ee238ab23b040c99eacfbb94122f60bdaeed53 on work/template-factory-foundation-20261111.
- Vercel build completed successfully. Site Studio test suite: 164 passed, 0 failed, 0 skipped. Vite production build completed in 4.19s.
- The build still reports large initial assets (main JS 537.68 kB; main CSS 758.09 kB). This remains a performance improvement item, not a build failure.
- This Preview includes the responsive section CSS parity changes (width, min-height, padding, gap, align, justify, columns), strict style-value filtering, CSS selector/path hardening and their regression tests.
- The build's prebuild hook runs test:site-studio only. Release invariant suite npm run test:release has not yet been run for this source.
- Authenticated save/reload, public publish parity and physical Android touch QA still require user/device-level verification. Phase A remains open until those pass; Phase B remains gated.
- No production Worker, production Supabase, production data, RLS, migrations or Simple Editor changes.


## 2026-11-11 — Responsive section inspector completion

- The Advanced Editor now exposes all seven responsive section properties already supported by the document model and published renderer: width, minimum height, padding, gap, vertical alignment, horizontal distribution, and grid columns.
- Controls write to the active viewport only (desktop, tablet, or mobile) through `updateResponsiveSectionStyle`; the existing model validation remains the authority for accepted values.
- Section lock state disables these controls.
- Added a regression contract test requiring every supported property to remain available in the inspector.
- This closes the previously documented UI/renderer mismatch. It does not by itself verify authenticated save/reload, published-page parity, or physical-device interactions; those remain Phase A release gates.


### Responsive section inspector Preview deployment — 11 November 2026

- Preview deployment is READY: https://company-001-mgn6v8inn-bhavishyacodzs-projects.vercel.app/studio
- Deployment ID: dpl_8YLtEv92cJaYgpdCvdYhqsVEHg5R
- Deployment source commit: 211f7b1e877e83c103b12c4eb2d1e3f47e7c7736 on work/template-factory-foundation-20261111.
- The source implementation commit is 0c22d6f922517f797b0322ee4d8506d076041890; responsive inspector regression test commit is 65aa0259c764174c6efc56e1350f360ce6756e66.
- Vercel prebuild Site Studio test suite: 165 passed, 0 failed, 0 skipped; Vite production build completed and deployment reached READY.
- The new inspector exposes width, minimum height, padding, gap, vertical alignment, horizontal distribution and grid columns per active viewport. Locked sections disable these controls.
- This is Preview only. The release invariant suite npm run test:release was not run. Authenticated save/reload, public published-page parity and physical Android touch QA remain manual Phase A gates.
- No production Worker, Production Supabase, production data, RLS, migrations or Simple Editor changes.


### Advanced Editor collection editing — 11 November 2026

- Closed a template-editability gap: manifest-declared array collections are now included in the Advanced Editor inspector instead of being silently filtered out.
- Collections can be edited as JSON arrays, including adding, removing, changing and reordering items. JSON syntax is checked on blur; non-array JSON is rejected. Existing document validation still gates Save/Publish.
- Added a regression contract test for collection JSON controls.
- Source commit: 03d30ce9b26225caa63d5172807f3b08ec2d0223. Test commit: 0d17354ec79da54f35b6bfa98f69243f416739d6.
- This provides collection-level editing for current template schemas; nested object values and a friendlier visual collection builder remain possible follow-up improvements.
- The previous READY Preview does not include this latest collection editing change; a fresh Preview and test run are required.
- Production Worker, Production Supabase, production data, RLS, migrations and Simple Editor remain untouched.


### Collection editing Preview verification — 11 November 2026

- Latest Preview is READY: https://company-001-7s4aa5xar-bhavishyacodzs-projects.vercel.app/studio
- Deployment ID: dpl_6Tdkz1zsn3Crvpo3h8xtaAa3eC1j
- Deployed source SHA: 6febf917f076d463743e208cc45752a6884e2b35 on work/template-factory-foundation-20261111.
- Latest implementation commit: 03d30ce9b26225caa63d5172807f3b08ec2d0223. Latest collection-editor regression test commit: 0d17354ec79da54f35b6bfa98f69243f416739d6.
- Vercel Site Studio test suite: 166 passed, 0 failed, 0 skipped. Vite production build completed; deployment status verified READY.
- The Advanced Editor now exposes manifest array collections as JSON arrays, enabling item add/remove/edit/reorder; invalid JSON is rejected and document validation remains required before Save/Publish.
- A visual collection builder is still a usability improvement; structured nested objects are not yet given dedicated controls.
- npm run test:release has not been run. Authenticated save/reload, published-page parity and physical Android touch QA remain open Phase A gates. Phase B remains gated.
- Preview only. No production Worker, Production Supabase, production data, RLS, migrations or Simple Editor changes.


### Visual collection manager implementation — 11 November 2026

- Replaced raw JSON-only editing for manifest-declared arrays of objects with a visual collection manager in the Advanced Editor.
- Supports adding new items with schema-derived empty defaults and stable IDs, selecting an item to expose its schema-backed fields, moving items up/down, and removing items.
- Add/remove controls honor manifest maxItems/minItems. Section lock state disables collection mutations.
- Existing document schema validation remains the final Save/Publish gate. Existing primitive/unsupported structured-value fallback remains explicit rather than silently accepting malformed data.
- Added an automated integration contract test for visual collection controls.
- Source commit: ab655b4d42a9c14166ad9deca8379e94d7de51d7; test commit: c133bf807441dd09c6551d27853c2752d52a1d99; styling commit: be5842bb3662ff6da0f926df9bc844241233b8e7.
- This improves editing of repeated content in both registered template packages. It does not yet provide specialized per-item image preview/upload or a complete nested-object editor.
- Run the Site Studio suite and Vite build on a fresh Preview before manual review. Authenticated save/reload, published parity and Android touch QA remain Phase A gates.
- Production Worker, Production Supabase, production data, RLS, migrations and Simple Editor remain untouched.


### Visual collection manager Preview verification — 11 November 2026

- Latest Preview deployment is READY: https://company-001-5qyesw2bl-bhavishyacodzs-projects.vercel.app/studio
- Deployment ID: dpl_7pa2uf2w97JcpqeNw1zVmwFcACaE
- Deployed source SHA: b1e9aca1a71dcca684c74d1abd230e0bd52f0a4a on work/template-factory-foundation-20261111.
- Visual collection manager implementation commits: ab655b4d42a9c14166ad9deca8379e94d7de51d7 (editor), be5842bb3662ff6da0f926df9bc844241233b8e7 (styles), b1e9aca1a71dcca684c74d1abd230e0bd52f0a4a (updated regression test).
- Site Studio test suite: 167 passed, 0 failed, 0 skipped. Vite build completed in 4.22 seconds; Vercel deployment verified READY.
- An earlier build exposed one obsolete test assertion that still required JSON textarea editing; that assertion was updated to enforce the new visual manager instead. The successful deployment includes the corrected test.
- Bundle warnings remain: main JS approximately 543.17 kB and main CSS approximately 759.83 kB. Build succeeded; bundle optimization remains outstanding.
- Authenticated save/reload, published-page parity and physical Android touch QA remain manual Phase A gates. npm run test:release has not been run. Phase B remains gated.
- Preview only. Production Worker, Production Supabase, production data, RLS, migrations and Simple Editor remain untouched.


### Collection selection reliability improvement — 11 November 2026

- Follow-up audit found that selecting a collection item could point to a schema field not represented by a renderer element path; the element-layer reconciliation could then clear that selection.
- Added renderer-aware collection selection: prefer a real `data-av-path` present in the selected section, with a section/collection-specific schema fallback for newly added items that are not yet in the DOM.
- This keeps item inspector fields available for image collections, service/menu items, testimonials, statistics, paragraphs, business hours and social links.
- Added a regression contract test for renderer-path resolution and fallback mapping.
- Source commit: 9d9f16623c9e389d32dd513df1c77162f845df84; test commit: 2843b5e2ee761b163075aa7894ea8659c1f529fc.
- These latest selection changes need a fresh Preview test/build before manual review.


### Collection manager and selection fix — Preview verified — 11 November 2026

- Latest Preview deployment is READY: https://company-001-e6ppyu5wl-bhavishyacodzs-projects.vercel.app/studio
- Deployment ID: dpl_4fJr13xf1sKtRyuarWeeVuZTjjGS
- Deployed source SHA: 1fe86eb3a3877116c008ded8c324ee3f8b8e5270 on work/template-factory-foundation-20261111.
- The deployed build includes the visual collection manager, schema item creation, add/remove/reorder limits, and renderer-aware item selection fallback.
- Site Studio test suite: 168 passed, 0 failed, 0 skipped. Vite production build completed in 4.14 seconds. Vercel status verified READY.
- Earlier attempt failed because an old regression test still asserted JSON textarea behavior. Updated the test to require the visual manager; the corrected build passed.
- Main bundle warning remains (JS ~543.17 kB, CSS ~759.83 kB); performance optimization remains open.
- Authenticated save/reload, public published-page parity, physical Android touch QA, and npm run test:release remain open. Phase A is not complete; Phase B remains gated.
- Preview only. Production Worker, Production Supabase, production data, RLS, migrations and Simple Editor remain untouched.


## Collection field and asset audit follow-up — 11 November 2026

- Audited manifest-defined repeated collections against both registered renderers.
- Serene Studio collections: about.highlights (value, label); services.items (title, description, label, priceOrMeta); gallery.images (assetId, altText, caption); testimonials.items (quote, authorName, authorRole); contact_info.businessHours (days, hours).
- Solstice Roastery collections: about.paragraphs (body); about.stats (value, label); menu.items (assetId, imageAlt, title, price, description, tag); gallery.items (assetId, imageAlt, caption); testimonials.items (quote, author, role); footer.socialLinks (title, url, tag).
- Advanced Editor collection item IDs are no longer exposed as editable fields; integer schema values use numeric controls.
- Collection inspector fields are now filtered against the active renderer's actual registered `data-av-path` targets, avoiding generic schema fields that are not rendered for that collection.
- Image asset controls now show the current known asset URL preview (when supplied by the existing host asset URL map) and distinguish empty assets from saved assets whose preview URL is unavailable; replacement continues through the existing upload callback and asset ID persistence path.
- Source commits: `58ff2f9c8651343389c53a0b7c9b632627d176e5`, `9cee09f586a288be1151c4f2f582b61b3f639057`, `905c4b79ba1460399409f17555f1cf30d73ff8a5`, `81d6f89ea641a6c966b0e0de4be9fefaccae589b`. Regression test commits: `b75fb9d5b225a99e31721b5947d4954d6aa43fd1`, `fd06a97e4802dae94a59d9e9fba222ad9dc9b677`, `2bd54473dea350ace32e445a4f5dd3b1926afc9b`, `1db2efbe8cea6f3762b1e5e79536665bcb714506`.
- Preview `dpl_5iC96c2ZgnxkcQvXU19mqf5zsxWk` reached READY for `b75fb9d5b225a99e31721b5947d4954d6aa43fd1`, validating the immutable-ID change and initial regression assertion.
- A later Preview build for `2bd54473dea350ace32e445a4f5dd3b1926afc9b` failed on an outdated assertion expecting the previous two-argument helper call. That assertion was corrected in `1db2efbe8cea6f3762b1e5e79536665bcb714506`.
- A fresh deployment for the corrected renderer-aware field filtering and asset preview is currently blocked by Vercel's free API deployment quota (HTTP 402, `api-deployments-free-per-day`, retry after 24 hours). The last READY Preview remains `dpl_4fJr13xf1sKtRyuarWeeVuZTjjGS`, SHA `1fe86eb3a3877116c008ded8c324ee3f8b8e5270`; it does not include these latest changes.
- Site Studio test execution for the final corrected source and `npm run test:release` are pending. Phase A remains open; Phase B remains gated.
- No Production Worker, Production Supabase, production data, RLS, migrations, storage policy or Simple Editor changes.


## Renderer-backed collection metadata coverage — 11 November 2026

- Extended renderer registration for collection properties that were present in the manifest and used by rendering, but not selectable in the Advanced Editor: Serene Studio gallery `altText`, service fallback `label`; Solstice Roastery menu/gallery `imageAlt` and footer social-link `url`.
- These metadata paths are represented by hidden DOM markers because they affect image accessibility or link destinations rather than visible text nodes. They remain available in the schema-backed inspector and do not create visible layout content.
- Renderer commits: `f497975c9c2098cdbff0a29bc2049225d0b86a09`, `80a11cc9db2e1854a48c63d7556616694b92c0fc`. Regression test commits: `d91d70f572532e0103154094e1f8cc36c3492f23`, `030be2bbc16e6a72b9c818192d57fff046d21723`.
- Verification remains pending: Vercel Preview API deployment quota was reached (HTTP 402, `api-deployments-free-per-day`, retry after 24 hours). The previous READY deployment `dpl_5iC96c2ZgnxkcQvXU19mqf5zsxWk` contains only the earlier immutable-ID change, not these renderer changes. The last READY Preview for the broader editor remains `dpl_4fJr13xf1sKtRyuarWeeVuZTjjGS`, SHA `1fe86eb3a3877116c008ded8c324ee3f8b8e5270`.
- Do not claim complete editability or collection acceptance until the corrected Site Studio suite/build is verified and the remaining visible-element inventory is complete.


## Verification correction — latest successful collection asset preview build

- The latest successful Preview build in this audit is `dpl_819m6iR6uY2qp6jDcHabhV4hP9Cp` — **READY** at `https://company-001-hjrphpynv-bhavishyacodzs-projects.vercel.app/studio`.
- Exact deployed source SHA: `fd06a97e4802dae94a59d9e9fba222ad9dc9b677`.
- Vercel build executed `npm run test:site-studio`: **170 passed, 0 failed, 0 skipped**. Vite build completed successfully in **5.04s**.
- This deployment includes immutable collection IDs, integer numeric controls, and current image-asset preview/replacement UI.
- It does not include the subsequent renderer-aware collection field filtering and hidden metadata path registrations. Those remain unverified because Vercel returned HTTP 402 for the daily deployment API quota.
- Latest attempted renderer-aware source `2bd54473dea350ace32e445a4f5dd3b1926afc9b` failed only because of an outdated test assertion; the assertion was corrected in `1db2efbe8cea6f3762b1e5e79536665bcb714506`. Later renderer metadata changes are committed but still require a fresh passing build.


## Collection selection and image thumbnail follow-up — 11 November 2026

- Corrected the collection item-field helper so secondary operations (including inline edit / alignment field lookup) can resolve schema-backed item fields when they do not supply the inspector's renderer-path filter. The main inspector still supplies renderer paths and remains filtered.
- Improved visual collection cards: known image asset URLs now show compact thumbnails in the collection list, and collection item selection recognizes integer fields as editable keys in addition to strings, numbers and booleans.
- Existing asset replacement remains in the inspector and uses the existing upload callback. No new upload endpoint, storage policy or database contract was introduced.
- Source commits: `10a1173423c5b29d5d02822a1f974144f9305b31`, `741e85d64580127c66f1309a0cfdfc1e36e0cc8f`; CSS commit: `d5f4665e7280deae1958d3d7ecb984a884a33c77`; regression test commits: `ce51dbf3307e357e5d5748ca0cfd6deb560c3a83`, `e7ed556d0f09ee718e7bdca2d7a63018c0aff126`.
- Verification status: automated execution for these newest commits remains pending. Vercel Preview creation returned HTTP 402 `api-deployments-free-per-day` with a 24-hour retry window; no mapped local Vercel CLI workspace is available to use the CLI fallback. The last successful Preview is `dpl_819m6iR6uY2qp6jDcHabhV4hP9Cp` (READY, source `fd06a97e4802dae94a59d9e9fba222ad9dc9b677`), and does not contain these changes.
- Newly identified editability inventory gaps to address next: navigation labels/destinations are hardcoded in both renderers; several CTA destinations are hardcoded; Solstice hero/about image alt-text fields are in the manifest but not independently registered as canvas paths. These are not yet accepted as editable through direct canvas selection.
- Phase A remains open; release invariant execution and complete save/reload/published parity checks are pending. Phase B remains blocked.
- No Production Worker, Production Supabase, production data, RLS, migrations, storage policies or Simple Editor changes.


## Editable navigation and CTA destination milestone — 11 November 2026

- Added schema-backed `navItems` collections to both registered templates. Each navigation item has a stable ID, editable label/title and editable URL/destination, and uses the existing visual collection manager rather than JSON-only editing.
- Added editable header CTA destinations to both templates and editable primary CTA destinations to Serene Studio and both primary/secondary CTA destinations to Solstice Roastery.
- Default documents seed the existing visual navigation labels and internal section destinations, preserving the current appearance and behavior.
- Renderer URLs are constrained by `safeNavigationHref`: only internal `#sec_...` anchors and HTTPS URLs are accepted; unsupported schemes and malformed destinations fall back to `#`. No arbitrary script or unsafe URL scheme is rendered.
- Added manifest editor descriptors and renderer `data-av-path` registrations for navigation labels/destinations and CTA destinations. Collection item editing therefore routes through the existing schema validation and document update path.
- Implementation commits: Serene/Solstice renderers `48e1c1b13e24ce3f14d546b2068ce5e7f67699f5`, `6e37990f760882eb28743c4e953118adfb5756d6`; manifests `26c50f963e8673d911b77fd070bb86cf8286e52c`, `ed65b88c555a06a8d503dc9c409cba3d4e7b2944`; defaults `0beb833f59ecf6eed8231268be9b8b8b1f7cfff8`, `5946fa926d53ca98724a570539865177015c6818`; initial navigation regression test `f3c5f4b1a1ac9cc73b972444bf2d43458ed5a3bb`, test declaration correction `004b3300adf729d200d1a76ea4177fd51589b3cc`.
- Important scope note: image alt-text fields for Solstice hero/about images are editable in the inspector when the corresponding image element is selected by its asset path; they do not need a separate transformable canvas element.
- Verification is pending for the latest source: Vercel Preview creation still returns HTTP 402 `api-deployments-free-per-day` (retry after 24 hours). The latest READY Preview remains `dpl_819m6iR6uY2qp6jDcHabhV4hP9Cp`, SHA `fd06a97e4802dae94a59d9e9fba222ad9dc9b677`, and does not include these navigation changes.
- Next: run the full Site Studio test suite, release invariants and Vite build on the latest branch head once an execution environment is available; then continue the editability inventory for remaining static template content and verify save/reload and published output.
- Phase A remains open; Phase B remains blocked. No Production resources or Simple Editor code were changed.


## Logo asset editing milestone — 11 November 2026

- Added optional logo asset and logo alt-text properties to both template header schemas. Both packages already declare the `logo` asset purpose; the new editor fields use the existing image-asset upload control.
- Added default alt text and empty asset references so existing template appearance is unchanged until the organizer uploads a logo.
- Updated both renderers to show the uploaded logo when the existing authorized `assetUrls` map contains the saved asset ID, retain editable brand-name text, and provide descriptive alt text. Existing text branding remains the fallback when no logo is uploaded.
- Added compact, contained logo image styling for both templates.
- Implementation commits: manifests `7e750f58a59f9bb0908cd569391a7421d33f5c84`, `b1d73cbcc0c71a3e88f62895a748fdd45ec07a3b`; defaults `d53240064eff68725d83b6c9465d7d67f8630524`, `4446125f0a38d6c41a85c962a6ec95682aff823f`; renderers `6ca1c240e0d6325f21f7f261254c9efcd9d925d7`, `b0976eacae5375b972bdf9af6e7f3baa7e4a34d4`; styles `ff06f71d3e376cc289912bef4926077a897a3db5`, `85197f937fa5614942c0842c17f479996e3c9f56`; regression test `556449e63443e4e90c963ae5f51dbc0d3c8935db`.
- The logo feature does not introduce a new upload endpoint or storage policy. Upload authorization and asset URL resolution remain on the existing host path.
- Automated test execution, release invariants and Preview build remain pending because Vercel's daily deployment API quota is still exhausted (HTTP 402). Last READY Preview: `dpl_819m6iR6uY2qp6jDcHabhV4hP9Cp`, source `fd06a97e4802dae94a59d9e9fba222ad9dc9b677`; it predates all current navigation and logo work.
- Phase A remains open. No Production Worker, Production Supabase, production data, RLS, migrations, storage policies or Simple Editor changes.


## Renderer-to-manifest editability audit follow-up — 11 November 2026

- Added missing canvas property registrations for Solstice Roastery hero and about image alt text. The corresponding manifest inspector field for About image alt text is now explicit; the hidden canvas path allows inspector selection without turning accessibility metadata into a visible design element.
- Continued the Serene Studio visible-copy audit. The decorative hero-card title/subtitle and the contact-note title/body were visible renderer strings with no document fields. Added schema-backed fields, defaults, editor descriptors and renderer paths so organizers can edit them without changing the existing design.
- Added regression assertions for the Solstice image alt-text canvas path and the Serene visible-copy fields.
- Commits: Solstice manifest `33e223517da2cca83aff57dae27105915cb49c7a`; Solstice renderer `74308e4c2c7eb7943f7fe935dabcd39809979337`; regression test `32ce773ecc3e38292fb4e4174d5e5557a56bfce2`; regex correction `4b6fa412fecd58be10047938bc2355f6bc88cdf1`; Serene manifest `619765581b954b7b011045ef69eef5c031c052ca`; Serene defaults `362b113400306f504cf5f6af29573096791de7d5`; Serene renderer `8bd29c9af3f96ab734428ada076788282e585d99`; Serene regression test `5f75e66ebfb0f1d43273e2e2a8f0c23aeea97356`.
- The new assertions have not yet been executed. Source-level checks only; do not interpret them as passing tests.
- Remaining renderer audit still needs to classify and, where appropriate, expose static labels/decorative copy in both templates. Save/reload and published-page parity remain unverified. Phase A remains open; Phase B remains blocked.
- No Production Worker, Production Supabase, production data, RLS, migrations, storage policies or Simple Editor changes.


## Build verification and collection-inspector test correction — 11 November 2026

- Created Vercel Preview build `dpl_KXKzydgz8tpwtP2s6veQBLQa3tBb` from source SHA `dffdc6017dc29c9641f1511627f328a490a4867c`. It reached build execution but ended in ERROR because one Site Studio assertion still expected the old collection helper default (`renderedPaths = []`) and old unconditional renderer-path filtering. The implementation now intentionally uses `renderedPaths = null` for secondary collection operations and only filters when a renderer-path list is supplied.
- Corrected the stale regression assertion in commit `c707b711743edb6d6b832a9f1ec91db343a933a9`. This correction is source-reviewed but has not yet been re-executed.
- Updated `package.json` prebuild to run both `npm run test:release` and `npm run test:site-studio` before Vite build; commit `bc133560c8d818d8474f0dde04a99458c4e074a4`. This ensures subsequent Vercel builds execute the release invariant suite as well as Site Studio tests.
- A new Preview attempt from `bc133560c8d818d8474f0dde04a99458c4e074a4` was rejected by Vercel HTTP 402 `api-deployments-free-per-day` with retryAfter 86400. The available local CLI fallback is not usable because this session has no verified local checkout linked to the Vercel project.
- The failed deployment `dpl_KXKzydgz8tpwtP2s6veQBLQa3tBb` is not READY and must not be used as a release Preview. No new deployment is claimed.
- Latest source branch HEAD at this note: `bc133560c8d818d8474f0dde04a99458c4e074a4`. The source changes since the prior READY Preview remain unverified by a successful build.
- Phase A remains open. Save/reload, live published parity and Android device QA remain unverified. Phase B remains blocked. No Production resources or Simple Editor code were changed.


## Further template element coverage — 11 November 2026

- Serene Studio service collection cards now render an uploaded service image or an editable placeholder. Both asset ID and alt-text paths are registered so selecting a service exposes the existing image upload/replacement control and alt-text inspector field. Styling preserves the cream/lavender direction and uses a responsive 16:10 crop.
- Serene Studio footer now supports a visual collection of social links with editable labels and destinations. Destinations pass through the same safe navigation URL allowlist; HTTPS links open in a new tab with `rel=noreferrer`.
- Serene Studio hero decorative-card title/subtitle and contact-note copy are now editable through manifest-backed properties. The about-section monogram derives from the current editable business name instead of remaining hardcoded as “S”.
- Solstice Roastery hero suffix (“coffee.”) and contact labels (“Address”, “Kitchen & Bar Hours”, “Direct Line & Wholesale”) are now schema-backed, editable and registered in the renderer.
- Relevant commits: Serene service renderer `b6f99d72a834a5e6ec91b875947b8d83efb22ca4`, service CSS `3529d1a8e1e1acff3056deaac008e0694e9f554b`, service regression test `514334d35dc0cc38bdbf9c5b11a99bc47371f233`; Serene footer manifest/default/renderer `e822dbd3920319965a6f025a4ac83d8ab330681b`, `00ec58ecc45fe4fb627da3cbc79d3eb535b6ca19`, `3b260cef8858eb086bf6a83c13d9466c2838f002`; footer CSS `70260058b5362bf10beeb5bd2063f7b6264213ab`; footer regression test `0de3980aa4497dca1b36f4b9544e6693e536c019`; Solstice manifest/default/renderer `374e9bc95e8ffed7d641faaf8230644c7fc43322`, `5d2fe3236cfe2b0e5983ab7330c849c7cf766121`, `dffca5825f5faffeaeb7604e86069d8c8316022c`; Solstice regression test `1589078dbbc6d916fccb4194d5e5557a56bfce4`; Serene brand-derived monogram renderer/test `6a4e33b7d49ce49753b778f698cf8e261baa5702`, `da9652bec4cd93774110b303f95da2e68d0de5aa`.
- The latest source-level tests are not yet executed. The most recent Vercel build before these additional changes failed on a stale assertion for the collection helper's optional renderer filter; the assertion has since been corrected. Vercel has returned HTTP 402 `api-deployments-free-per-day` for another Preview attempt. No successful Preview exists for the current source.
- `package.json` prebuild now runs release invariants followed by the full Site Studio test suite before `vite build` (`bc133560c8d818d8474f0dde04a99458c4e074a4`). This is not yet verified by a completed build.
- Latest branch source commit before this documentation update: `da9652bec4cd93774110b303f95da2e68d0de5aa`. Phase A remains open. Phase B remains blocked. No Production resources or Simple Editor code were changed.


## Edge resize handles and collection/image coverage — 11 November 2026

- Added all four edge handles (north/east/south/west) alongside the four corner handles and rotation control.
- Resize calculations now detect horizontal and vertical handles separately. Without aspect-ratio lock, an edge drag changes only its corresponding dimension; corner drags continue to update both dimensions. With aspect-ratio lock, edge resizing scales both dimensions proportionally.
- Added edge-handle placement/cursor styling and regression assertions for all eight resize handles and axis-constrained calculations.
- Commits: Advanced Visual Editor `4eee2a503867ed1f2b1e0fa4ecb47ad1394034bb`; editor CSS `3729cdde0f917ad10a68059014c4754e0f2f17cf`; regression test `e801b369be4d107c0cb34bfecd51428a7a5dd10a`.
- This is source-level implementation only. Automated tests and real Android touch behavior have not been verified after this change.
- The latest successful Preview is still an older source snapshot. The last new build attempt failed on the stale collection-filter assertion before the assertion correction and later changes. Vercel deployment creation is currently blocked by the daily API quota (HTTP 402); do not claim the current branch is deployed.
- Phase A remains open. Phase B remains blocked. No Production Worker, Production Supabase, production data, RLS, migrations, storage policies or Simple Editor changes.


## Form copy and safe link editing follow-up — 11 November 2026

- Serene enquiry form now exposes success copy, all four field labels, and all four placeholders through manifest-backed inspector fields and renderer paths. The form submission payload and validation behavior are unchanged.
- Solstice enquiry form now exposes all field labels and placeholders, success copy, and the enquiry-type options as a visual collection. Both option display text and submitted option values are registered as editable collection fields. Existing option values/default wording are preserved.
- Both renderers' destination allowlists now accept safe HTTPS URLs (including query/fragment), internal `#sec_...` anchors, valid email `mailto:` destinations, and constrained telephone `tel:` destinations. Credentials and unsupported protocols remain rejected; mailto/tel query and fragment components are rejected. Regression assertions cover the allowed protocols.
- Commits: Serene enquiry manifest/default/renderer `b43318df7a73dccb3c630228dfd61199d569408d`, `1dd0505be344f9823435cc7161a385551dfdb1a8`, `c70eeacf1310465f06fd09117a7e445e39e3d662`; Serene form regression test `af7b6addbd400211ad749c0c6e740705e11a235b`; Solstice enquiry manifest/default/renderer `374e9bc95e8ffed7d641faaf8230644c7fc43322`, `845d23f2d1be97a860d4826ef6803ebc45a62d6d`, `65bd616535a2d771002e90b6cf14803af2911254`; Solstice option value path `ec0001356ea725a3b2c34e09f35076a6d055b1f4`; Solstice form regression test `88ded83b30a660c9c4914c23b2a5a9fcba9d131e`; safe-link allowlist commits `bca0647117a73167936345be03cb14105e2c69a6`, `6799e5786cf27cdc6d77674c2cd2064193aeddf9`, `d51e2801cb2bc05d61dbaf71f6372f1082ca5f4c`, `1b91cb1c05598f5b049356a18d8be48ce5c9a6e2`; safe-link regression test `99da6b95b8434653c6b87226f1c9a4b46f98a505`.
- These changes have not been executed by the Site Studio suite or a Vite build. Vercel Preview creation remains blocked by HTTP 402 `api-deployments-free-per-day`; the latest new deployment is not READY and predates these changes. The corrected stale collection-filter assertion and updated prebuild test sequence still await execution.
- Phase A remains open; Phase B remains blocked. Save/reload, published parity, full release invariants, complete build and Android device QA are still unverified. No Production resources or Simple Editor code were changed.


## Phase A3 — template editability source inventory (11 November 2026)

The following is a source-level inventory based on the current manifests, default documents and renderer `data-av-path` registrations. “Implemented in source” does **not** mean runtime selection, persistence or published parity has passed; those verification gates remain open until the test suite and manual Preview checks pass.

### Serene Studio — `tpl_serene_studio_v1`

| Visible area | Current editable coverage in source |
|---|---|
| Header / logo | Brand name, logo asset, logo alt text, navigation item labels and destinations, header CTA label/destination, CTA visibility |
| Hero | Eyebrow, headline, description, primary CTA label/destination, decorative card title/subtitle |
| About | Eyebrow, title, body, highlight collection; decorative monogram derives from the editable brand name |
| Services | Section title/subtitle; collection title, description, metadata/label, service image asset and alt text |
| Gallery | Title/subtitle; image asset, alt text and caption for each item |
| Testimonials | Title; quote, author name and role for each item |
| Contact | Title, address, phone, email, business-hours collection, contact-note title/body |
| Enquiry form | Title, description, submit label, success copy, all field labels and placeholders |
| Footer | Brand derives from header; tagline, copyright and social-link labels/destinations |

### Solstice Roastery — `tpl_solstice_roastery_v1`

| Visible area | Current editable coverage in source |
|---|---|
| Announcement | Announcement text |
| Header / logo | Brand name, logo asset, logo alt text, navigation labels/destinations, header CTA label/destination |
| Hero | Eyebrow, headline, accent and suffix, description, primary/secondary CTA labels/destinations, stamp, hero image and alt text |
| About | Eyebrow, title, paragraphs, statistics, image and alt text |
| Menu | Eyebrow, title, subtitle; item title, description, price, tag, image and alt text |
| Gallery | Eyebrow, title, subtitle; image, alt text and caption for each item |
| Testimonials | Eyebrow, title; quote, author and role for each item |
| Contact | Eyebrow, title, intro, address, hours, phone, email and visible contact labels |
| Enquiry form | Eyebrow, title, description, submit label, success copy, field labels/placeholders, enquiry-type option labels and values |
| Footer | Brand, tagline, copyright and social-link labels/destinations |

### Remaining verification / known limitations

- This inventory records fields currently represented by manifest schema and renderer paths. It does not yet certify every canvas node can be selected accurately, particularly hidden metadata paths such as image alt text and form placeholders.
- The templates retain a small number of static UI/decorative strings (for example, empty-state guidance, fixed decorative icons and rating stars). These are treated as interface/decorative copy rather than business content; this classification still needs visual acceptance.
- Collection add/remove/reorder and per-item inspector behavior must be exercised for every listed collection. In particular: Serene navigation, service items, gallery images, testimonials, business hours, highlights and footer social links; Solstice navigation, paragraphs, statistics, menu items, gallery items, testimonials, enquiry type options and footer social links.
- Image upload/replace must be checked for logo, hero, about, service, menu and gallery assets through the existing authorized upload path. No new storage policy or endpoint was introduced.
- Save/reload, revision conflict behavior, responsive overrides and public renderer parity have not yet been verified for the newly added fields.
- Current test correction and the expanded source coverage remain unexecuted after the Vercel build failed on the prior stale assertion. Vercel's deployment API quota (HTTP 402) currently prevents a fresh Preview build.
- Phase A remains open until automated checks, real selection/collection tests, save/reload, published parity and Android touch QA pass.


## Site Studio authentication and release-gate correction — 11 November 2026

- The latest Preview build `dpl_GJi14Pz7cnNjPKzh3NPrL9y8uMZ2` (source `0bbb6faac0a5cb492a35db733bd48be4707e9194`) reached the release-invariant suite and failed four checks before the Site Studio suite/build. Three checks still expected the retired `setView("templates")` / `TemplateGallery.jsx` flow; the active route now opens `SiteStudioApp.jsx` at `/studio`. The fourth still expected an obsolete owner-login routing expression.
- Updated `scripts/check-release-invariants.mjs` to verify the current `/studio` entry route, active Site Studio app, registered-package draft creation, and separation from the retired legacy template-provisioning path. Updated the owner/user separation invariant to inspect the actual role resolver and both owner-panel and Site Studio guards. Commit: `6f4db966a9abe6f891224ef73af26e19350e35ff`.
- A real access-control gap was found during that audit: direct `/studio` sign-in previously accepted any authenticated Supabase user without checking `profiles.platform_role`. `SiteStudioApp.jsx` now resolves the restored/current session against the profile role before mounting the workspace. Only `organizer` is allowed; `owner`, missing/unknown roles and role-lookup failures are blocked with an explicit message and sign-out action. Async role checks are versioned so a stale response cannot authorize a newer session. Public `/site/:slug` rendering remains unauthenticated. Commit: `208529035599ba6a6e4600d9f0ef17fdbc9a7899`.
- Added a regression test for session restoration, organiser-role verification, platform-owner blocking and stale-request protection. Commit: `a1c37506b82d67a3b60bf044e5048f1b6e5e33f1`.
- The latest development branch HEAD is `a1c37506b82d67a3b60bf044e5048f1b6e5e33f1`; GitHub comparison confirms the branch is at that commit. Source assertions were inspected, but no tests have been executed against this newest HEAD.
- A fresh Preview deployment was attempted for the corrected HEAD, but Vercel rejected creation with HTTP 402 `api-deployments-free-per-day` and `retryAfter=86400`. The preceding deployment failed during release invariants and is not a usable Preview. No READY deployment currently contains these changes.
- Next gate: once Preview deployment quota is available, rerun the full prebuild. Resolve any remaining genuine invariant or Site Studio test failures without weakening security checks. Then complete browser/device QA, save/reload, published parity and all Phase A acceptance checks.
- Phase A remains open; Phase B remains blocked. Production Worker, Production Supabase, production data, RLS, migrations, storage policies and Simple Editor remain untouched.


## Correction — Site Studio account eligibility and remaining server-side gate — 11 November 2026

- The first UI role-guard draft was too restrictive: the main app explicitly routes ordinary Site Studio accounts independently of legacy organiser accounts. The final UI guard therefore blocks only an explicit `profiles.platform_role = 'owner'`; ordinary user accounts, organiser accounts and accounts with no legacy role value remain eligible after a successful profile lookup. Profile lookup errors still fail closed. This preserves the independent Site Studio account model.
- The regression test now verifies owner-only blocking and explicitly rejects an organiser-only restriction. The release invariant checks the owner-only guard. Commits: UI correction `d99e6cab2c7cb6632459e59ad4d4673a3047b852`, regression-test correction `c02ecd2303d30adcd4c0b3f2c09ca7b51321f5f5`, release invariant correction `f9f0e5204885430584b3b675a9e5de0021ca2478`, auth-state assertion correction `02ebfc87756d53a5e82d2368771eeac1c0f134a5`.
- Important security limitation found during migration review: the current Site Studio write RPCs authenticate the caller and scope records to `auth.uid()`, but their SQL bodies do not independently reject a platform-owner profile. The UI blocks owners, but this alone is not a server-enforced role boundary against direct authenticated RPC calls. This remains an explicit security task: add a non-exposed server-side role check to the Site Studio read/write boundary, generate a new migration using the Supabase CLI, validate it on Testing001, and keep Production untouched. No database migration was created or applied in this step.
- The build/release checks have not run after these corrections. Vercel Preview creation remains blocked by the daily deployment API quota; no READY Preview contains this source yet.


## Current checkpoint after access-policy correction — 11 November 2026

- Latest branch HEAD after the UI access correction, release-invariant updates, regression assertions and continuity updates: `029ff313902e987a8a64d839c6f2cdd777b6d916`.
- Site Studio now permits ordinary Site Studio accounts and organiser accounts after a successful profile lookup, while explicitly blocking `platform_role = 'owner'`. Profile lookup errors fail closed. This matches the main app's independent Site Studio account routing.
- The release invariant source now checks the active `/studio` route and Site Studio app instead of the retired `TemplateGallery.jsx` component. It also checks the owner-only UI guard. This is a source correction only; the release suite has not run on this HEAD.
- A Preview build for this corrected HEAD could not be started because Vercel returned HTTP 402 `api-deployments-free-per-day` with a 24-hour retry window. Last attempted build `dpl_GJi14Pz7cnNjPKzh3NPrL9y8uMZ2` is an earlier source commit and failed release invariants; it is not the current build.
- Open security item remains: enforce platform-owner exclusion inside the Site Studio SQL RPC boundary, not only the UI. Must use a CLI-generated migration and validate on Testing001 before considering the boundary complete. Production remains untouched.


## Database-boundary audit — Site Studio owner-role enforcement — 11 November 2026

- Read-only inspection of Testing001 (`vctyqqzedytovfsayqae`) confirmed the Site Studio write API uses public `SECURITY INVOKER` wrappers that delegate to private `SECURITY DEFINER` routines: `create_site_draft`, `save_site_draft`, `publish_site_version`, and `unpublish_site`. Their internal routines verify `auth.uid()` and row ownership, but do not reject `profiles.platform_role = 'owner'`. This means the UI owner guard is not a complete database authorization boundary.
- `load_site_draft` is a public `SECURITY INVOKER` read function. The current `site_drafts` RLS policy checks only `owner_user_id = auth.uid()`; the authenticated policies on `site_projects`, `site_versions`, `site_publications`, and `site_enquiries` similarly have no platform-owner exclusion. A complete fix must cover both the privileged write routines and direct table/read access, not only the visible editor.
- Safe migration design: add a narrowly scoped, non-exposed private authorization helper that returns false for unauthenticated callers and for an explicit `profiles.platform_role = 'owner'`, while preserving eligibility for ordinary Site Studio accounts and organisers. Add restrictive authenticated RLS policies for the five owner-data tables, and call the same guard explicitly inside the four private write routines because `SECURITY DEFINER` routines bypass RLS. Keep public package reads, `get_published_site`, and public `submit_site_enquiry` behavior intact.
- Explicit public-flow exception: `public.submit_site_enquiry` is intentionally executable by `anon` and `authenticated` and delegates to a private rate-limited routine. Do not add the organiser-role guard to this visitor-facing form path; doing so would break enquiries on published sites. Public published-site reads must also remain public.
- Testing001 currently reports one profile with role `organizer` and no `owner` fixture. The project is ACTIVE_HEALTHY on Postgres 17.11. A real owner-denial test therefore still requires a controlled owner-role fixture or equivalent isolated test setup; no user/profile data was created for this audit.
- Supabase security advisors were read. They report existing unrelated public SECURITY DEFINER warnings for legacy organiser/business/owner review RPCs and informational RLS-without-policy notices on other tables; no Site Studio public wrapper was reported as SECURITY DEFINER. These findings were not modified as part of this scoped task.
- No database DDL or data was changed, and no migration was applied. The available repository workflow did not provide the Supabase CLI command needed to generate the required migration file, so the migration remains blocked rather than inventing a timestamped filename or applying an untracked schema change. Next step: generate the migration with the Supabase CLI, commit it on this development branch, apply/verify it on Testing001, run advisors, and test organiser-allow / owner-deny / anonymous-public-enquiry behavior. Production remains untouched.
- Automated release and Site Studio tests have not been run on this checkpoint. Vercel Preview remains unavailable for the current source until its daily deployment API quota permits a new deployment.


### Exposure-scope clarification — 11 November 2026

- Follow-up inspection confirmed the authenticated role currently has schema USAGE and EXECUTE grants on the private Site Studio write routines. The SQL session did not expose a readable `pgrst.db_schemas` setting, so this audit does not certify whether the private schema is included in the active Data API exposed-schema configuration. Do not rely on schema naming or assumed PostgREST defaults as the authorization boundary. The role check must remain inside every privileged Site Studio write routine and the restrictive RLS/read boundary regardless of schema exposure. The public visitor enquiry routine remains the intentional anon exception.


## Advanced Editor schema-path fix — 11 November 2026

- Phase A source audit found a concrete nested-collection inline-edit defect: the inline editor resolved schema paths by looking up every dot-separated segment under `properties`, so collection item paths such as `props.items.@item_123.title` stopped at the array's `@item_123` segment. As a result, the inline-edit length cap fell back to 1,200 characters instead of the manifest's item-specific `maxLength` (for example, 70 for titles and 500 for descriptions). Document validation still prevented invalid saves, but the canvas allowed typing beyond the declared field limit.
- Added `src/site-studio/advanced-editor/schema-path.js` with shared `readSchemaPath` handling for ordinary object properties and array-item `@id` segments. AdvancedVisualEditor now uses it when determining inline-edit maximum length.
- Added a focused integration test covering nested collection title/description limits, missing properties, missing collections, and the editor's use of the shared resolver.
- Commits: `bfa0bc4` (initial correction), `c580304` (shared resolver module), `df70cbd` (editor integration), `288a69b` (test).
- Tests have not been executed in this environment. Do not count this fix as runtime-verified until `npm run test:site-studio` and the full `npm run test:release` suite run on this branch. Production remains untouched; no database migration was applied.


## Nested collection schema-limit correction — 11 November 2026

- Extracted schema traversal into `src/site-studio/advanced-editor/schema-path.js`. The helper follows object properties normally and resolves `@itemId` path segments through the array's `items` schema.
- Advanced Visual Editor now resolves inline-edit `maxLength` against nested item schemas, rather than silently falling back to 1,200 characters for collection item paths.
- Added a focused test using nested collection schemas (70-character title, 500-character description) and missing-path cases. The test imports and exercises the actual helper rather than relying only on a source-text assertion.
- Commits: `c580304` (helper), `df70cbd` (editor integration), `288a69b` (test). The earlier direct inline correction `bfa0bc4` was superseded by the shared helper refactor.
- The test suite has not been executed yet; this is source- and test-authored, not runtime-verified. Run `npm run test:site-studio`, `npm run test:release`, and `npm run build` before considering the checkpoint complete. No production resources or databases were changed.


## Visible collection-selection correction — 11 November 2026

- Continued the Phase A renderer/manifest audit and found that collection selection chose the first existing `data-av-path` node, even when that node was a hidden metadata marker (for example, an image alt-text span). This could select a zero-size target instead of the visible gallery image, making canvas selection and transforms appear broken.
- Added `resolveCollectionSelectionKey` to `src/site-studio/advanced-editor/schema-path.js`. Collection selection now checks the section's preferred field first when its rendered node is visible, otherwise chooses the first visible registered field; hidden metadata markers are skipped. Existing schema-based fallback remains when no visible node is available.
- Added a regression test for preferred visible targets, fallback to another visible field, hidden-only fallback behavior, and empty collections.
- Commits: `5000be8` (selection helper), `8c393c1` (editor integration), `f675304` (regression test).
- This is source- and test-authored only. Automated tests/build have not been run, and no new Preview deployment is verified. Production, Production Worker, Production Supabase, database policies, and Simple Editor remain untouched.


## Renderer-aware collection selection — 11 November 2026

- Continued the new Site Studio Advanced Editor audit only. No legacy template/editor files, legacy template navigation, Production Worker, Production Supabase, or database objects were changed.
- Found that the collection manager previously chose the first scalar field in a schema. This was not necessarily registered by the active renderer (for example, Solstice paragraph items render `body`, while an earlier schema property could be `title`). The manager could therefore select a non-rendered field and show no useful inspector target.
- Collection-manager selection now prefers fields whose exact item paths are registered by the current renderer. It also receives the active canvas layer paths rather than guessing solely from schema property order.
- Added post-render path resolution: when a newly added item is initially selected using a schema fallback, the canvas layer scan resolves that selection to the first field actually registered for the new item. This covers empty collections whose first item has no existing rendered path to inspect before insertion.
- Regression coverage added for renderer-registered collection fields and post-render resolution of new collection item paths.
- Commits: `b01efe2` (renderer-aware collection selection), `8d1a046` (renderer-aware selection tests), `716c372` (post-render resolver), `2b00398` (editor integration), `95194b4` (post-render regression tests), `fdd096b` (regex escaping correction).
- Verification remains source-level only: automated tests and build have not been run. No new READY Preview deployment is verified. Do not treat this as runtime QA.

## Preview gate reconciliation — 11 November 2026

**Current source checkpoint:** `8e29462299628b9c5f23ba6ae422d91c39c0e98b` on `work/template-factory-foundation-20261111`. This checkpoint contains test-script expectation corrections only after the prior `438b8ec` source checkpoint; no application or template code was changed during this verification pass.

### What the Preview attempts established
- A fresh Vercel Preview was successfully created for commit `77720e1`; its build reached the release scripts and failed because two auth-routing assertions still expected superseded navigation/bootstrap strings.
- Updated `scripts/check-auth-routing.mjs` to assert the current verified workspace handoff and current auth-restoring gate. A subsequent build showed those checks passing, then exposed one obsolete My Sites assertion. Updated it to assert the current /studio route and explicit authenticated-user setup handoff.
- Updated `scripts/check-tactile-ui.mjs` after the next Preview showed two old assertions expecting local `setView("templates")` routing. The current app intentionally routes both Templates and the organizer shortcut to `/studio`, where Site Studio owns session routing.
- The next Preview showed those homepage checks passing, and all 78 release invariants plus the auth-routing and tactile UI checks passed. It then failed one check in `scripts/check-level-one-preview.mjs` because it expected the archived Level 1 picker to own the Templates route. Updated only that check to require `SiteStudioApp` at the Templates route and forbid the archived picker imports.
- No successful rerun exists yet for the final corrected release scripts. The Site Studio Node test suite and production build have therefore not been certified on this checkpoint.

### Preview quota
Vercel accepted Preview builds for the intermediate commits, but after more than 100 deployment API requests in the rolling daily window, it returned HTTP 402 `api-deployments-free-per-day` with a 24-hour retry window. Do not retry deployment creation until the quota window resets. No billing or team settings were changed. The last build attempt was not READY and must not be shared as a usable Preview.

### Current verification state
- `check-release-invariants.mjs`: 78/78 passed in the latest available build log.
- `check-auth-routing.mjs`: all checks passed in the latest available build log after corrections.
- `check-tactile-ui.mjs`: all checks passed in the latest available build log after corrections.
- `check-level-one-preview.mjs`: final stale Templates-route assertion corrected in source, but not rerun due Vercel quota.
- `npm run test:site-studio`: not yet observed running on this checkpoint.
- `npm run build`: not completed successfully; Vercel stopped during prebuild checks.

### Scope and safety
Only three release-check scripts and this documentation were changed in this pass. No legacy template/editor source, Simple Editor, production code, production Worker, production Supabase, Testing001 database, or database migration was changed. The existing Site Studio owner-role SQL/RLS authorization gap remains open and is a release blocker until safely validated on Testing001.

### Next step after quota reset
Deploy this exact branch head to Preview once, inspect all build logs, and require the full release checks, Site Studio tests, and Vite build to pass. If they pass, proceed with authenticated save/reload/publish parity and Android QA. Do not weaken release invariants to obtain a green build.


## Inline element resize correction — 11 November 2026

A static audit of the new Advanced Visual Editor found that CSS `width` and `height` do not reliably resize inline-rendered targets such as `span`, `strong`, and inline links. The correction is isolated to the Site Studio editor and renderer:

- The editor switches supported inline text/control targets to `inline-block` only while an explicit width or height is set, and restores their original inline display when sizing is cleared.
- Resize preview records the original display value and restores it if the pointer operation is cancelled.
- Published-site layout CSS emits the matching `inline-block` rule for supported inline tags with explicit dimensions, keeping editor and published rendering aligned without changing block elements.
- Added a renderer regression test covering inline target sizing and ensuring a block heading does not receive the inline sizing rule.

This is a source-level correction only. The new test and complete Site Studio suite have **not** been executed in this environment; no test-pass claim is made. Vercel Preview remains blocked by the previously observed daily deployment quota, so do not claim a current READY deployment. Re-run `npm run test:site-studio`, `npm run test:release`, and `npm run build` when an execution environment/deployment slot is available.

Scope since the prior checkpoint: changed only `src/site-studio/advanced-editor/AdvancedVisualEditor.jsx`, `src/site-studio/renderer/advanced-element-layout-css.js`, and `tests/site-studio/advanced-element-layout-renderer.test.js`, plus continuity documentation. No archived/legacy template or editor files, production Worker, production Supabase, Testing001 database, or database migrations were touched.


## Collection-selection compile blocker correction — 11 November 2026

A subsequent static source review found a duplicate `const sectionRoot` declaration inside `selectCollectionElement()` in `AdvancedVisualEditor.jsx`. Duplicate lexical declarations in the same function scope are a JavaScript syntax error and can stop the Site Studio editor bundle from compiling. Removed the second declaration and retained the existing section-root lookup for the visible-rendered-node resolver. This change is isolated to the new Site Studio Advanced Editor.

Verification: fetched the updated branch file and confirmed `selectCollectionElement()` now contains one `sectionRoot` declaration. This is a source inspection only; no local parser, test suite, production build, or Preview deployment has run. The prior Vercel daily deployment quota remains the known deployment blocker. The source fix is committed as `b15ff25c78870fac9b2866df65d9cc7864d9ba85`.

Scope: no archived/legacy template or editor source, production Worker, production Supabase, Testing001 database, or migrations were touched.


## Collection element path parsing correction — 11 November 2026

A deeper inspection of the collection-selection handler found its path-matching regular expression was over-escaped. It expected literal backslashes rather than normal paths such as `props.items.@item_123.title`, so selecting collection items could fall back instead of resolving the intended visible field. Corrected the expression, removed an unused collection-item lookup, and added an integration regression test that checks both the handler's exact expression and a representative collection path match.

Source commit: `4aafa07f100192e1a6701a614eaa346740c54a37`. Regression-test commit: `e246088e8262308aa0a44c6211bda6990fdf6a18`. The test has been added but **not executed**. No build or Preview certification is claimed.

Scope remains limited to the new Site Studio Advanced Editor and its tests. Archived/legacy template source, Production Worker, Production Supabase, Testing001, and database migrations remain untouched.

### Published element sizing parity correction — 11 November 2026
- Corrected the shared Advanced Editor layout CSS generator so explicitly sized elements receive `box-sizing:border-box` in published output, matching the editor canvas box model. This prevents padding/borders from making published widths and heights larger than the dimensions shown in the editor, including Serene Studio where the template stylesheet does not set a universal box-sizing rule.
- Added a renderer regression test for explicit width/height box-model parity. Test execution and build remain pending; this is a source-level correction, not a verified runtime/deployment result.

### Pixel-precise element positioning correction — 11 November 2026
- Updated Advanced Editor drag movement so positions retain one-pixel precision when no alignment target is within the snap threshold. Nearby section/peer alignment and equal-spacing guides remain active; the fallback no longer forces every drag to an eight-pixel grid.
- Section alignment actions now round to the nearest pixel rather than eight-pixel increments. Added a source-level regression assertion. Tests/build/Preview are still unverified.

### Save/publish interaction lock — 11 November 2026
- The Advanced Editor now blocks document commits and new drag/resize/inline-edit sessions while a save or publish save is in progress. Starting a save also cancels and rolls back active canvas move/transform previews before the document snapshot is persisted.
- Added a source-level integration assertion for the save interaction lock. Automated execution, build, and Preview verification remain pending. The archived legacy template system and production infrastructure were not changed.

### Image upload/save sequencing — 11 November 2026
- Save and Publish are disabled while an image upload is active, and a new image upload is rejected while saving. This prevents an upload finishing during a save and its asset reference being dropped from the persisted document.
- Added integration source assertions for the upload/save sequencing guard. Runtime tests and Preview validation are still pending.

### Undo/redo save-state guard — 11 November 2026
- Undo and Redo handlers now independently reject changes while a save is in progress, in addition to their disabled toolbar controls. This protects against non-button invocation and keeps the in-flight document snapshot stable.
- Added integration source assertions for both guards. Automated tests/build/Preview verification remain pending.

### Touch resize-handle alignment — 11 November 2026
- The eight visible resize handles remain compact at 13px. Each now has a transparent 28px pseudo-element hit target centred on the visible handle, preserving accurate edge/corner placement while improving touch pickup. The earlier attempt to enlarge the button itself was replaced because it enlarged the visible control rather than only its hit area.
- Added CSS source assertions for compact visible controls, expanded touch targets, and all eight handle offsets. Runtime tests and mobile Preview interaction checks remain pending.

### Rotation-aware resize geometry — 11 November 2026
- Selected-element transform frames now use the element's unrotated layout dimensions (offsetWidth / offsetHeight) and the rendered bounding-box centre. The overlay rotates around its own centre to match the selected element instead of placing handles on the axis-aligned bounding rectangle.
- Resize pointer deltas are converted from screen coordinates into the element's local coordinate system using the saved rotation angle. Aspect-ratio calculations now use unrotated dimensions.
- Added regression assertions for unrotated sizing, local-axis pointer conversion, rotated overlay alignment, and the updated aspect-ratio source. Runtime tests, browser geometry validation, and Preview/mobile verification remain pending.

### Resize cancellation frame recovery — 11 November 2026
- Pointer-cancel cleanup restores the element's original inline styles without clearing the transform-frame state. This prevents the resize handles from disappearing after a cancelled gesture when no document update occurs to retrigger measurement.
- Added a regression assertion that cancellation restores styles and does not clear the transform frame. Runtime and pointer-device verification remain pending.

### Multi-selection transform boundaries — 11 November 2026
- Multi-selection currently supports group movement and spacing distribution, not group resizing. The previous canvas overlay showed resize handles around only the active element even while several elements were selected, which could misleadingly imply the whole group would resize. The overlay is now hidden for multi-selection and the transform handler rejects multi-selection starts.
- Section alignment controls now explicitly say they align the active element and are disabled when multiple elements are selected, preventing a misleading single-element action during a group selection. Group move and 3+ spacing distribution remain available.
- Added regression assertions for the multi-selection transform guard, overlay visibility boundary, and alignment-control disabling. Full group resize is not implemented; runtime and Preview verification remain pending.

### Multi-selection movement snap geometry — 11 November 2026
- Group movement now computes the union of all selected elements' rendered rectangles and uses that combined bounding box for alignment/equal-spacing snap calculations. Previously, the active element alone supplied the moving rectangle even though all selected elements moved together, which could produce misleading guides and snap decisions.
- Each selected entry retains its own original rectangle for group-bound calculation; the movement delta is still applied uniformly to every selected element. Added a source regression test for union bounds and the group snap reference.
- Group resizing remains deliberately unavailable until the editor has a complete group transform session, including preview/cancel restoration and per-element bounded layout patches. Rotation-aware group bounds need a separate design; this movement fix does not claim to implement group resizing.

### Multi-selection canvas visibility — 11 November 2026
- The canvas now marks every path in the multi-selection with a distinct dashed outline, while the active element retains its solid outline. This makes the full group visible on the rendered template instead of relying only on checked layer-list boxes.
- Selection cleanup removes both active and multi-selection markers before applying the current state, and the effect responds to selected-path changes. Added regression assertions for marker cleanup, per-path marking and the scoped CSS distinction.
- This is a selection-clarity improvement only. It does not enable group resizing; combined group resize remains deferred until pointer preview, cancel restoration, rotation-aware bounds and safe per-element geometry patches can be implemented and verified together.

### Multi-selection group bounds — 11 November 2026
- The canvas now measures the union of the selected elements' rendered rectangles and draws a dashed visual-only bounding box around the group. It uses canvas-relative coordinates adjusted for editor zoom and updates on selection changes, document/viewport changes, resize and scroll.
- Individual element outlines remain visible. The group bounds intentionally expose no resize or rotation handles yet; group transforms are still disabled until proportional per-element previews, boundary clamping, rotation policy, cancellation restoration and one-step undo can be delivered as a complete operation.
- Regression coverage checks group rect collection, union calculation, group marker/render path, hidden transform handles and scoped group-outline styling. Browser/mobile verification and actual test execution remain pending.

### Multi-selection capability guidance — 11 November 2026
- When two or more elements are selected, the Layers panel now shows a status hint that confirms group movement is supported and group resizing is not yet available. This avoids presenting a visible group bounding box as if it were already a functional resize frame.
- The hint is accessible as a status message and uses a scoped, low-emphasis style. Regression coverage checks both the user-facing capability statement and its style hook.

### Layer selection consistency — 11 November 2026
- Picking an element by its layer-name button now collapses any previous multi-selection before setting the new active element. Multi-selection remains controlled by the checkboxes, preventing a stale group bounding box from disagreeing with the active element used by canvas movement.
- Added a regression assertion for direct layer-name selection clearing the multi-selection state.

### Selection bounds reflow tracking — 11 November 2026
- Selection/group bounds now also remeasure through `ResizeObserver` when the canvas root or selected element dimensions change, in addition to existing window-resize and canvas-scroll listeners. The observer watches only the current selection and disconnects during effect cleanup, so late image/font/content reflow does not leave the overlay using stale geometry.
- Added regression assertions for root/selected-node observation and observer cleanup. A browser run is still required to validate real rendering and observer behaviour.


### ResizeObserver scope correction — 11 November 2026
- Corrected a runtime scope defect in the selection-bounds effect: `sectionRoot` is now declared in the effect scope and shared by the measurement callback and observer setup. Previously, the observer setup referenced a block-scoped variable declared only inside the callback, which could throw when an element was selected.
- Added a regression test at `tests/site-studio/advanced-editor-resize-observer-scope.test.js` covering declaration scope, selected-section observation and cleanup.
- Source fix: `ec6ef07aa5573982f67bc627e2fb354fe30d7c5d`; test: `399ba67af9fd56093687eadd16e6c92ca62070ff`. Test execution, build, browser/mobile QA and Preview verification remain pending.


### Proportional multi-selection resizing — 11 November 2026
- Added eight-direction resize handles to the combined multi-selection frame. Group resizing applies one proportional scale factor to all selected elements, preserves their individual rotation angles, and converts screen-space centre movement into each element's local translation.
- Dimensions are clamped against the supported per-element width/height limits. Group rotation remains disabled; single-element transform behavior is retained.
- The preview is DOM-only until pointer-up. All per-element layout patches are committed in one document transaction (one undo step); pointer-cancel/lost-capture restores original inline styles for every selected node.
- Added `tests/site-studio/advanced-editor-group-resize.test.js`. Runtime test execution, browser verification of rotated/differently sized elements, physical Android touch QA and Preview deployment remain pending.
- Commits: `a0ac20d741e1b816d259afda34f50ec72da73221`, `2c1d273bf957031f08dc6f50ba0787363a18f9ce`, `eb5958ddb188c87fea0a2f9a44bacae8bda5d4f2`.


## Latest Advanced Visual Editor checkpoint — 11 November 2026

- Latest implementation/test checkpoint: `4402d68bd4faf115dafa57df88fd47d751fb1c8c` on `work/template-factory-foundation-20261111`.
- The selection-bounds effect now declares `sectionRoot` in effect scope and observes the canvas root, selected section root and selected nodes. A regression test covers declaration scope and observer cleanup.
- Multi-selection now has eight resize handles. Dragging any handle applies one uniform proportional scale to the selected elements, preserves each element's rotation, and recalculates its translation. Group rotation remains disabled. The whole group update is committed once for one-step undo; cancellation restores each selected node's original inline styles.
- Added dedicated regression files: `tests/site-studio/advanced-editor-resize-observer-scope.test.js` and `tests/site-studio/advanced-editor-group-resize.test.js`. Updated legacy integration assertions to reflect the current renderer-aware collection field handling, manifest editor schemas, collection-path cleanup, group-resize capability and transform cancellation behavior.
- Latest source-level checks performed through the repository API confirmed the intended group begin/move/commit/cancel patterns and observer scope/cleanup. These are static source checks, not execution of the Node test suite.
- Preview build history: commit `e5a4e390c3f05b7a61ac66da6da5d3aef3bed2c4` passed all 44 Level 1 preview/live-dashboard invariants, then stopped on an outdated Serene manifest assertion. Later Preview builds identified and helped correct further stale integration expectations. The latest build actually attempted, commit `a8e8942154c4c563e8639638a8f9dd8586d6b29a`, still failed on the old aspect-ratio guard assertion; that assertion and a stale single-element cancellation assertion were corrected in later commits.
- A Preview deployment for the latest commit `0bcd3b5cc14d4dc887aabcc826911a1068e8e35f` could not be started: Vercel returned HTTP 402, `api-deployments-free-per-day`, with a 24-hour retry window after more than 100 API deployment attempts. GitHub combined status is empty and Vercel has no deployment record for this exact SHA. Do not claim latest tests/build passed or that Preview is deployed.
- Next gate: after the Vercel deployment limit resets, run the Preview build against the exact latest branch head; fix any remaining test/build failures, then browser-test multi-selection resizing at multiple zoom levels with rotated and differently sized elements, test pointer cancellation and one-step undo, and perform Android touch QA. Only then mark Preview verified.
- Scope protection: no archived legacy template system, Simple Editor, Production Worker, Production Supabase, production data, migrations or RLS policies were changed.


### Group resize coordinate review — 11 November 2026
- Reviewed the group transform math against the editor's existing move/align model. Element translation values are canvas-axis offsets, so the group-resize preview now applies screen-space centre deltas divided by the current zoom directly to each element's x/y translation. It no longer incorrectly inverse-rotates translation deltas for rotated elements.
- Per-element rotation remains untouched while width and height scale uniformly. This is a source-level correction only; rotated/mixed-size interaction still requires real browser verification.
- Implementation commit: `06be4fd3504d54182f55e8cf4790c464219ef9c2`; updated regression test: `4402d68bd4faf115dafa57df88fd47d751fb1c8c`.
- Preview is still blocked by Vercel's 24-hour API deployment quota. The latest code/test checkpoint has not been built or executed; do not mark the editor or Preview as verified.


### Advanced Editor follow-up — isolated group-resize geometry

- Extracted proportional multi-selection resize math into `src/site-studio/advanced-editor/group-resize.js` as pure `calculateGroupResizePreview`. The canvas component now delegates geometry calculation to this helper and retains responsibility for DOM measurement, temporary inline preview styles, document commit and cancellation restoration.
- The helper validates finite pointer/bounds/element geometry, rejects degenerate selections, calculates a shared-anchor proportional scale, respects the 40px minimum / 2000px maximum element dimensions, and converts screen-space movement into canvas-axis x/y offsets using the active zoom. It does not alter element rotation.
- Added `tests/site-studio/advanced-editor-group-resize-geometry.test.js` with numeric cases for corner scaling, edge scaling at 200% zoom, min/max dimension clamping, and invalid geometry. Updated `advanced-editor-group-resize.test.js` to assert the editor uses the helper and retains one-transaction commit/cancel restoration behavior.
- The configured `npm run test:site-studio` command uses `node --test tests/site-studio/*.test.js`, so the new geometry test is included automatically. This was verified from `package.json`; the suite itself has NOT yet been executed.
- Latest implementation/test commit: `b00f3b1b3e7fdb2a85e9b6d646a2299ae738b9e1` on `work/template-factory-foundation-20261111`. Static source checks confirm helper import/call, geometry-test presence, one group document transaction and cancellation restoration. No claim of runtime test success.
- Preview remains unverified. The latest actual Vercel deployment attempt still ended in a build error, and the subsequent Vercel daily API deployment quota blocked starting a build for the later code. Do not use older failed Preview URLs as proof of the current branch. Retry only after the quota window resets.
- Scope remains unchanged: archived legacy templates, Simple Editor, Production Worker, Production Supabase, production data, migrations and RLS policies were not touched.

- Added keyboard cancellation: pressing Escape while a transform is active calls the same cancellation path as pointer cancellation/lost pointer capture, restoring original inline styles without committing the document. The group-resize integration tests now include this Escape path.
- Follow-up static inspection verified the editor imports and calls the pure geometry helper, preserves a single group commit, restores original styles on cancellation, wires pointer-cancel/lost-capture handlers, and includes the new 5-case geometry test plus 5-case group-resize integration test. These tests have not been executed yet.
- The pure geometry helper also rejects unsupported handles and malformed/non-finite input before producing a preview; the invalid-geometry test covers unsupported rotation handles as well as degenerate bounds and invalid zoom.
- Added coverage for all eight group resize handles; each must produce a positive, bounded preview without inverting the selection.


### Pointer-cancellation regression coverage — 11 November 2026
- Added an additional static integration assertion that the canvas routes pointer-up to `finishTransform`, pointer-cancel and lost-pointer-capture to `cancelTransform`, and cancellation restores each element's original inline styles and clears alignment guides.
- Test file: `tests/site-studio/advanced-editor-group-resize.test.js`; new pointer lifecycle assertion brings that file to six cases. The geometry file has five cases and the ResizeObserver file has one.
- Commit: `72604f19005bfebbe69cd5534e247458db2a536a`.
- These are source-level regression assertions only. The Node suite, full release checks, browser/Android interaction and Preview build remain unexecuted/unverified for the current branch head.
- Scope unchanged: archived legacy templates, Simple Editor, Production Worker, Production Supabase, production data, migrations and RLS policies remain untouched.


## Group-resize geometry coverage follow-up — 11 November 2026

- Extended `tests/site-studio/advanced-editor-group-resize-geometry.test.js` with numeric coverage that checks all eight resize handles preserve the correct opposite anchor and perpendicular centre, a zero-distance pointer release produces an unchanged preview, and non-finite element geometry is rejected atomically.
- The geometry test file now contains eight cases; group-resize integration contains six; ResizeObserver scope contains one. These are **15 authored regression cases** across the three focused files. This is a source/test inventory count, not a claim that they have executed or passed.
- The new anchor fixtures were checked against the measured union bounds and the helper's current scale/translation equations. Runtime Node execution, the complete Site Studio suite, release invariants, Vite build, browser interaction, Android touch QA and Preview deployment remain outstanding for the exact branch head.
- No production, database, RLS, archived legacy template or Simple Editor files were changed.


## Group-resize sub-pixel precision correction — 11 November 2026

- The source audit found that group resize calculated fractional geometry for the live preview but rounded each element's width/height in the geometry helper and rounded X/Y again at pointer-up. That could move the group boundary slightly when a resize completed, and could make the saved geometry differ from the preview.
- Removed those group-only rounding steps. Fractional width, height, X and Y values are now preserved through the single document transaction; `updateElementLayout` and `sanitizeElementLayout` accept finite numeric values within the existing bounds. Single-element resize and movement behavior were not changed.
- Expanded the focused geometry test to assert all eight handles preserve their opposite anchor/perpendicular center, plus zero-distance no-op and non-finite geometry rejection. The integration test asserts fractional group values are committed without rounding.
- A focused Node runtime check against the current pure geometry implementation passed 10 assertions covering all eight directional anchors, no-op and invalid input. This is **not** the complete Site Studio suite or release verification.
- Current focused authored test inventory: 8 geometry cases + 6 group-resize integration cases + 1 ResizeObserver-scope case = **15 cases**. Full `npm run test:site-studio`, `npm run test:release`, Vite production build, browser/Android interaction and exact-head Preview deployment remain unverified.
- No archived legacy template, Simple Editor, Production Worker, Production Supabase, production data, migration or RLS file was changed.


## Group-resize zero-distance correction and CI feedback — 11 November 2026

- The exact-head Preview build ran the Site Studio test suite and exposed a real no-op edge case: when existing rendered elements are narrower/shorter than the configured minimum, the previous minimum scale factor forced a group resize even with zero pointer movement. The minimum factor is now capped at 1, so a no-op stays unchanged and an already-small element is not force-expanded. Such an element cannot be shrunk further by a group transform.
- First exact-head CI attempt: **215 passed, 1 failed**. After the no-op fix, the next run was **214 passed, 2 failed** because two pre-existing geometry assertions incorrectly required every starting element to be at least the new minimum size. Updated those assertions to preserve the baseline size for initially undersized elements; the min-scale expectation is now 1 for that fixture.
- These CI failures are test feedback, not yet a passing verification. A fresh Preview build for the updated test commit is required. Do not treat any earlier pass count as current verification.


## Inspector undo transaction improvement — 11 November 2026

- The source audit confirmed that each controlled inspector change called `commitDocument` immediately, so typing a word created a history entry per keystroke. This made undo unnecessarily noisy.
- Added a focus-scoped history transaction: the first document change while one inspector control is focused stores the pre-edit document once; subsequent keystrokes in that same control update the document without adding more history entries. Leaving the control ends the transaction, so the next field edit receives its own undo step.
- Canvas inline text editing uses the same transaction boundary and commits once when editing finishes. Existing non-text actions continue to create their own history entries.
- Added an integration regression assertion for transaction start/end and the single-history-entry guard. The assertion is authored but has **not yet been executed** against the latest branch head.
- Verification status: last known passing Preview (216 Site Studio tests, 71 release checks and successful Vite build) is commit `1e5fbdc08c74e2acb0c9c8e00166e6224142c290`, not this newer source. A new Vercel Preview deployment was blocked by the Vercel free-plan API daily deployment quota (HTTP 402, retry after 24 hours). Do not treat the current branch head as tested or deployed until a fresh run completes.
- Refined the transaction boundary so an edit that is fully reverted before leaving the field removes its temporary history entry. This prevents Undo from consuming a step that produces no document change. Added a focused source-level regression assertion; latest source and test edits still require execution in CI/Preview.

- No archived legacy template, Simple Editor, Production Worker, Production Supabase, production data, migration or RLS file was changed.


## Named-group follow-up audit — 11 November 2026

- A fresh exact-HEAD source inspection found two issues in the newly added named element-group UI: a literal backslash-n had been inserted between React state declarations (invalid JSX/JavaScript syntax), and the rename blur handler ended its history transaction immediately after scheduling the rename state update. The latter compared against the stale render snapshot and could remove the rename's undo entry.
- Corrected the declaration separator to a real newline. The rename blur handler now closes its already-committed transaction without running the stale-snapshot no-op cleanup; a successful rename therefore retains one undo step, while unchanged/blank names do not create a document edit.
- Added integration source assertions for the transaction close and malformed declaration regression. These assertions are authored only; they have not been executed yet.
- Runtime Node tests, complete Site Studio suite, release invariants, Vite build, browser/Android interaction, save/reload verification and Preview deployment remain outstanding for the current branch head. The Vercel deployment quota restriction remains in force; do not deploy until reset.
- Scope unchanged: no Simple Editor, archived legacy template, production Worker, Supabase, production data, migrations or RLS files were changed.


## Named-group rename history rendering fix — 11 November 2026

- A follow-up UI audit found that the rename field used an uncontrolled `defaultValue` with a row key based only on the group ID. The underlying group name changed after rename/undo, but React could preserve the old input node and leave the displayed field stale.
- The named-group row key now includes both the stable group ID and current group name. A rename or undo/redo changes the key, remounting the input with the authoritative stored name. Added a source-level integration assertion. This is a source correction only; runtime verification remains pending.
- Current-head Node tests, release checks, Vite build, browser/Android QA, save/reload checks and Preview deployment remain outstanding. Do not deploy until the Vercel quota resets.


## Section-switch selection isolation — 11 November 2026

- Latest source audit found that switching sections through the Layers section list did not clear the previous section's multi-selection. Because different sections can expose identical renderer paths (for example, `props.title`), the old selection could be incorrectly retained against the new section. Inline-text editing could also change the selected section without clearing multi-selection.
- Both section-switch paths now clear multi-selection before the new section's active element is used. Canvas selection already cleared it.
- Added an integration regression assertion for section-list selection and inline-edit selection. This is authored source-level coverage; the current branch tests and build have not yet been run.
- Layer-order z-index behavior across nested CSS stacking contexts remains a separate browser-verification item; no claim is made that global cross-container reordering is guaranteed.
- Deployment remains deferred until the Vercel daily quota resets. No production, database, archived legacy template or Simple Editor files were changed.

# Universal Simple Editing Engine

**Status:** Phase 1 in progress — typed collections, versioned manifest validation, and shared preview selection are implemented on an isolated work branch; package migration and full QA remain open  
**Started:** 21 November 2026  
**Target:** Site Studio Simple Editing for every current and future registered template  
**Branch:** `work/universal-simple-editing-phase1-collections-20261121`

## Product decision

Simple Editing is one platform capability, not a separate editor that every template author must reinvent. Every eligible template must use the same beginner-friendly editing experience and shared interaction model. A template contributes its content schema, human-readable labels, supported controls, collection item definitions, renderer path metadata, and only genuinely unique editing extensions.

The default for a new template is the shared engine. A bespoke full-page editor is not the default and must not be required merely because the template has different content.

## Source audit findings

The current package registry assigns separate editor components to registered packages (including Serene Studio, Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio, Vibe Card, and Imported Website). The existing `SchemaDrivenTemplateEditor.jsx` is not the universal editor currently registered for those packages.

The manifests already contain editor descriptors, but control coverage is inconsistent. Some object/array values are represented by textarea descriptors, while package-specific editors implement their own collection controls, section navigation, preview click mapping, and save-state UI. Vibe Card has its own contextual editor and palette controls. Imported Website uses a distinct tree-based editor. These differences mean that one package's editor improvements do not automatically reach future templates.

The previous Simple Editing audit also identified unsafe generic handling of structured values: serializing an array/object to a textarea and writing the resulting string back is not a valid typed collection editor. The universal engine must never silently coerce structured data into strings.

## Universal user experience

Every template using Simple Editing must share:

1. **One editor frame:** consistent header, back-to-My-Sites action, template name, save status, validation summary, Save and Publish actions.
2. **One section navigator:** friendly section names, clear current section, optional/required state, and reliable focus/scroll behavior.
3. **One preview interaction model:** click/tap a supported rendered element to select its owning field or collection item in the editor. Renderer paths must be stable and explicit; ambiguous text matching is not an acceptable primary mapping.
4. **One contextual inspector:** show the selected field and the small amount of related context needed to edit it. Users can still browse all sections normally.
5. **One typed control library:** text, multiline text, number, toggle, select, link, theme token, image/asset, and typed collection/repeater controls. Controls must be selected by declared field type, not guessed from JavaScript values.
6. **One collection experience:** add, edit, remove, reorder, item limits, empty states, stable item IDs, and item-specific image upload where the manifest permits it.
7. **One state model:** dirty tracking, save-in-progress protection, clear saved/error states, undo/redo, and no false “saved” state when edits occur during an in-flight save.
8. **One responsive layout:** desktop preview/editor split; tablet/mobile layout with comfortable touch targets, predictable scrolling, keyboard-safe focus, and no horizontal page overflow.
9. **One accessibility contract:** associated labels, keyboard operation, visible focus, live status announcements, and meaningful image alternative-text guidance.

The platform frame and interaction model stay visually consistent. Template content, labels, palettes, section order, and declared controls remain template-specific.

## Manifest capability contract

The shared engine consumes a versioned `simpleEditing` manifest capability. The contract must declare:

- `contractVersion`;
- ordered section navigation metadata (section type, friendly label, optional description);
- field descriptors with stable IDs, schema paths, human-readable labels, control kinds, and applicable limits/options;
- typed collection definitions (item schema, item label, supported operations, and maximum item count);
- renderer selection metadata mapping stable renderer paths to the field or collection item they edit;
- optional package extension identifiers for capabilities the common controls cannot express.

The manifest is the source of truth. The engine must validate every path against the package document schema. Unknown controls, duplicate field IDs, invalid paths, unsafe extension identifiers, and mismatched collection definitions must fail package validation with actionable messages.

Arrays and objects must use typed collection/object controls. A plain textarea may only edit a string field. JSON text editing is not an acceptable beginner-facing fallback.


## Implementation checkpoint — 21 November 2026

**Current branch:** `work/universal-simple-editing-phase1-collections-20261121`

Implemented on this isolated branch:

- Typed collection helpers with immutable add/update/remove/reorder operations, stable item IDs, min/max limits, safe field paths, and fail-closed malformed-value handling.
- A shared collection-card control integrated into the schema-directed field control. It provides beginner-friendly item fields and add/remove/reorder actions instead of JSON text editing.
- Versioned `simpleEditing` manifest contract validation: section metadata, renderer bindings, extension IDs, safe paths, renderer-to-field matching, and typed capability declarations such as shared section ordering.
- Typed collection descriptor validation against the package's actual array/item schema, including item ID requirements, control/type matching, and schema-bounded item limits.
- Shared preview click selection for schema-driven editors. Stable `data-av-path` values resolve to the owning field or exact collection item; the inspector narrows to that field and focuses/highlights the selected collection item field. The shared inspector also supports declared extension slots and manifest-gated section ordering.
- Unit/source-contract tests and a complete fixture package contract.

**Deployment checkpoint:** Vercel Preview for commit `326dc99d1715cfa804044b33117c37192f2fcae9` is **READY** at https://company-001-2668am8y2-bhavishyacodzs-projects.vercel.app/studio. The exact commit passed release checks, the complete Site Studio test run (**766 passed, 0 failed**), and Vite production build (**4.83s**). This confirms automated build/deployment only; authenticated browser and Android interaction QA remain outstanding.

**Not yet complete:** Serene Studio's manifest now opts into contract version 1 and declares typed collections and renderer bindings. Its ready-made hero picker is implemented as a declared extension, a `SereneStudioSchemaEditor` adapter wrapper is prepared, and shared section ordering is implemented; however, its registry entry intentionally still uses the existing `SereneStudioEditor`. This is not yet a user-facing editor migration. The registry still uses existing package-specific editor components. Renderer bindings have been implemented for the generic fixture contract, but existing package manifests still need full field/collection mapping. Save-race protection, universal shell adoption, image-enabled collection items, authenticated save/reload/publish QA, and desktop/tablet/Android visual QA remain open. Do not claim universal adoption or end-to-end completion.

**Safety boundary:** No Production deployment, production or Testing001 Supabase mutation, database/RLS/migration/storage/auth/customer-data change, Advanced Editor change, or legacy editor/template reconnection was made.

## Extension boundary

A template may provide a small registered extension for a truly unique interaction (for example, Vibe Card's palette picker or an imported-HTML element inspector). Extensions must render inside the shared editor frame, use the shared document/update/history/save state, and declare their capabilities. They may not replace the common navigation, save/publish flow, validation, accessibility, or responsive shell.

Before switching Serene's editor registration, the adapter still needs authenticated browser interaction, asset upload, save/reopen/publish, and mobile parity QA; its ready-made hero picker now runs through the shared extension slot and section ordering is built into the shared inspector. Imported Website may keep a specialized tree inspector because its source document is structurally different, but it must still use the shared frame, state model, status, and responsive interaction contract.

## Implementation phases

### Phase 0 — contract and audit (this checkpoint)

- Record the universal product decision and acceptance gates.
- Inventory every registered editor and manifest descriptor.
- Keep the current package editors working; do not switch registrations yet.

### Phase 1 — shared engine foundation

- Add a typed manifest capability validator and safe path read/update utilities.
- Add shared document state/history with bounded undo/redo and save-race protection.
- Build the shared editor frame, section navigator, contextual inspector, status/actions, and responsive layout.
- Add unit and source-contract tests before migrating any package.

### Phase 2 — package adapters

Migrate one representative schema-driven package first, then the remaining registered packages. Each adapter supplies only manifest data and narrowly scoped extension blocks. Keep existing package editors available until the replacement passes the complete package acceptance suite.

Imported Website is migrated through a compatible adapter/extension rather than forcing its tree model into ordinary section fields.

### Phase 3 — future-template default

- Make the universal engine the default editor registration for new packages.
- Require the Simple Editing capability in the template intake and package release gate.
- Reject new package-specific full editor implementations unless a documented exception is approved.
- Verify a newly added fixture template receives the common UI without adding a new editor component.

## Acceptance gates

A template is not Simple Editing-ready until all are true:

- every visible renderer-backed editable field has a manifest mapping;
- every manifest field maps to an actual renderer-consumed document path;
- typed controls preserve the document schema (especially arrays and objects);
- click/tap selection opens the correct field or collection item;
- add/edit/remove/reorder and item limits work for declared collections;
- image upload uses stable item IDs and preserves the previous asset on failure;
- save, reload, undo/redo, dirty-state, stale revision conflict and publish behavior pass;
- desktop, tablet and Android viewport/keyboard/scroll checks pass;
- accessibility checks pass;
- package-specific extension behavior remains inside the shared shell;
- full Site Studio tests, release checks and production build pass on Preview.

Automated source tests and deployment status do not substitute for authenticated browser or Android QA.

## Non-goals and safety boundaries

- Do not modify Advanced/Professional Editing as part of this work.
- Do not revive or reconnect the archived legacy template/editor system.
- Do not change document persistence, Supabase RPCs, database schema, migrations, RLS, storage configuration, authentication, or customer data for this UI architecture task.
- Do not change Production or merge to `main`.
- Preserve current package identity, manifest compatibility, document shape, renderer behavior, owner checks, and revision-conflict protection.

## Immediate next implementation step

Implement Phase 1 as isolated shared modules and tests. Do not switch any registry entry until the common shell and typed controls are proven against a fixture package and at least one real package. Then migrate package-by-package on Preview.


## Phase 1 initial implementation checkpoint — 21 November 2026

- Added shared JSON-document history model `src/site-studio/editor/simple-editor-history.js` with bounded undo/redo, redo invalidation after new edits, no-op suppression, reset, and exact-snapshot save acknowledgement.
- Added React adapter `useSimpleEditorDocument.js` so package editors can adopt the same document state and history API.
- Migrated Vibe Card as the first consumer and exposed Undo/Redo controls. Save acknowledgement records the exact submitted document snapshot, so newer edits made while a save is pending remain dirty.
- Added unit coverage for history behavior, bounded stacks, save races, reset, and Vibe Card integration in `tests/site-studio/simple-editor-history.test.js`.
- This is a first shared-state primitive and one-package integration, not the complete shared frame/typed controls or all-template migration. Tests/build/Preview deployment and browser/Android verification remain pending.


## Phase 1 verification — shared history foundation

- Render Preview service `company-001-familiar-flow-preview-7bdg` reports deployment `dep-dc0957ntfofc73a3hp4g` **LIVE** for source/docs commit `249f0260ab4020420c9530b591532bf77cd9fd7e`.
- Render build logs: Site Studio suite **724 passed / 0 failed**; all 7 theme-isolation release checks passed; Supabase Edge Function production-origin/authorization contracts passed; Vite build succeeded in **3.06s**.
- The Vibe Card shared-history source commit `36287e9cdb91c0ce767ac3d5ecc48512bbc1767c` was also independently deployed **LIVE** before the continuity-only commit.
- This is automated test/build/platform deployment verification only. Authenticated browser interaction and Android visual verification of the new Undo/Redo controls remain outstanding.


## Phase 1 shared toolbar checkpoint — 21 November 2026

- Added reusable `SimpleEditorToolbar.jsx` with consistent My Sites navigation, template title, polite live save-status announcement and a responsive action slot.
- Adopted the toolbar in Vibe Card and the generic `SchemaDrivenTemplateEditor`. Both use the same shared document-history hook; both expose Undo/Redo alongside Save/Publish.
- The generic schema-driven editor now shares the same exact-snapshot save acknowledgement behavior, preserving dirty state when newer edits occur during an in-flight save.
- Added a source-contract regression test requiring both editor surfaces to consume the shared toolbar and history controls.
- This is a shared shell/history foundation only. Package-specific editors remain registered in the package registry; typed manifest validation/controls, typed repeaters, renderer-to-field selection and package-by-package migrations are still required before claiming universal coverage.
- Automated Preview tests/build/deployment and authenticated browser/Android QA for this checkpoint remain pending until Render completes.


## Shared shell Preview verification — 21 November 2026

- Render Preview service `company-001-familiar-flow-preview-7bdg` deployment `dep-dc097l0euj6c73f3t46g` is **LIVE** for commit `8c0b9555652029b2661a3a8368bdc63070949fb7`.
- Build logs report Site Studio tests **724 passed / 0 failed** and Vite build succeeded in **3.30s**.
- This confirms automated build/deployment only. No authenticated browser or Android visual QA has been performed for the shared toolbar.


## Preview-first editor workspace refinement — 21 November 2026

- Rebalanced the shared Simple Editing desktop split: the inspector now uses a responsive 360–480px width while the live preview receives the remaining, larger canvas.
- On desktop, the inspector and preview are independently scrollable within the available viewport; the preview label remains visible while browsing a long website.
- On tablet/mobile, the editor becomes a natural single-column flow. The preview stays visible at a useful compact height, while the inspector expands to its full content height instead of trapping users inside a short nested scroll panel.
- Kept template renderer contents and package-owned design styles untouched. This is editor chrome/layout only.
- Added source-contract regression tests for desktop preview priority, independent panes and mobile scroll behavior.
- Render auto-deploy verification and full test/build results must be recorded after this commit. Authenticated browser/Android visual QA is still required before calling the sizing visually approved.


## Preview-first workspace sizing — verification result (21 November 2026)

- Render Preview URL: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio
- Application/layout source commit fb8501e8e003fbbebdfae2a63b1210df1de78b0f is included in the verified Render Preview build.
- Render Site Studio suite: **727 passed, 0 failed** (including the new responsive workspace source-contract checks).
- Vite production build completed successfully in **3.69s**.
- The application change is LIVE. This is automated verification, not a visual QA claim.
- Authenticated desktop/tablet/Android visual review remains open. No Production, Supabase, Advanced/Professional, legacy editor or customer-data changes.


## Shared Simple Editing workspace sizing — 21 November 2026

- Extended the Familiar Flow editor-chrome stylesheet with one responsive geometry contract for every registered Simple Editor: Serene Studio, Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio, Vibe Card and Imported Website.
- Desktop uses a preview-priority two-column layout with a comfortable bounded inspector and independently scrollable panes. Tablet/Android widths switch to a natural single-column flow with the live preview first and the inspector below it; the inspector has no nested scroll trap.
- The rules target only editor layout/panel/preview wrapper classes. They do not style customer renderer descendants, change template documents, or modify the Advanced/Professional editor.
- Added regression coverage that checks all seven active Simple Editor entry points expose the shared layout hooks and that desktop/mobile sizing rules remain present.
- This is a shared layout consistency improvement, not proof that all Simple Editors have been migrated to one shared editing engine. Typed manifest controls, common state/history adoption, and authenticated desktop/Android visual QA remain open.
- Preview branch only. No Production, Supabase/database/RLS/storage/auth/customer-data, or legacy editor changes.

## Beginner-first guidance checkpoint — 21 November 2026

- Added one shared, plain-language `SimpleEditorGettingStarted` guide to all seven active Simple Editing entry points: Serene Studio, Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio, Vibe Card and Imported Website.
- For normal templates, the guide explains the simplest action: tap text, a photo or a button in the preview; edit it in the panel; watch the preview update. Imported Website uses accurate list-first instructions because its current editor exposes a detected-item list rather than preview click selection.
- Kept the guide short, visually quiet and responsive. It does not introduce new editor modes, technical terms, customer-site CSS, or persistence changes.
- Strengthened the layout regression test: it now checks actual JSX `className` attributes instead of merely finding class-name strings anywhere in source, and requires the guide to be present in every Simple Editor.
- This is an onboarding improvement, not completion of the universal typed editor migration. Per-field edit coverage, consistent image controls, undo/redo adoption, and authenticated desktop/Android QA remain open.

## Beginner-first guidance verification — 21 November 2026

- Render Preview deployment `dep-dc09ijfcd8ss73aciplg` is **LIVE** for source commit `075a3e281deafdca8e1dacb1b77e7efc73d61255`.
- Render logs confirm Site Studio tests: **730 passed / 0 failed**. Vite production build completed successfully in **3.24s**.
- The first strengthened class assertion exposed a test-helper escaping error; corrected it to tokenize actual JSX `className` values. The corrected run passed.
- Preview URL: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio
- Automated tests/build/deployment only. Authenticated desktop/Android visual QA remains outstanding.


## Shared history migration — Serene Studio (21 November 2026)

- Migrated Serene Studio to the existing shared `useSimpleEditorDocument` history controller; its current field controls, section navigation, renderer click-to-focus, ready-made parts, collections and upload flow remain in place.
- Added Undo and Redo actions to its existing editor header. Save and Publish now acknowledge the exact submitted document snapshot through `markSaved(document)`, so edits made after an in-flight save are not falsely marked as saved.
- Added a source-contract regression test for the shared hook, save acknowledgement and disabled Undo/Redo states.
- This is an incremental package migration, not universal coverage. Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio and Imported Website still need individual shared-history integration; shared typed manifest controls, a common contextual inspector and a universal registry default remain open.
- Render Preview auto-deploy is expected from the branch push; record test/build/deploy results only after checking the new deployment. Authenticated browser and Android QA remain outstanding.
- Preview branch only. No registry switch, Production, Advanced/Professional, legacy editor, persistence or Supabase changes.


## Shared history migration — Solstice Roastery (21 November 2026)

- Migrated Solstice Roastery to `useSimpleEditorDocument` without replacing its existing section navigation, tap-to-edit mapping, ready-made hero parts, collections, image upload, validation, or renderer.
- Added Undo/Redo controls to its existing editor header. Save and Publish now acknowledge the exact document snapshot submitted, so edits made while a request is pending remain dirty.
- Added a source-contract regression test for the shared history hook, save acknowledgement, and disabled Undo/Redo states.
- This is a second package migration after Serene Studio. It does not make the editor universal; remaining package migrations, shared typed controls/inspector, future-template fixture, and authenticated browser/Android QA remain open.
- Preview branch only. No Production, Supabase/database/RLS/storage/auth/customer-data, Advanced/Professional, or legacy editor changes.

## Current package parity snapshot

| Template | Shared history | Package-specific editing preserved | Full universal engine |
|---|---|---|---|
| Serene Studio | Implemented | Yes | Not yet |
| Solstice Roastery | Implemented | Yes | Not yet |
| Bhavishya Residences | Implemented | Yes | Not yet |
| Maison Velour | Implemented | Yes | Not yet |
| Lumen Folio | Implemented | Yes | Not yet |
| Vibe Card | Implemented | Palette and contextual editor retained | Not yet |
| Imported Website | Implemented through tree-model adapter | Tree inspector and imported HTML/CSS editing retained | Not yet |

This table tracks shared history adoption only. It is not a complete feature-parity or browser-QA sign-off.

## Shared history migration — all seven current templates (21 November 2026)

- Added the shared `useSimpleEditorDocument` history model to Bhavishya Residences, Maison Velour, Lumen Folio and Imported Website, completing shared history adoption across the seven registered Simple Editors. Serene Studio and Solstice Roastery were migrated in the preceding checkpoints; Vibe Card already used the shared history hook.
- Each migrated editor now exposes Undo/Redo in its existing header and acknowledges the exact submitted document snapshot after Save/Publish. The Imported Website adapter retains its specialized imported-tree inspector and uses the shared document/history state without flattening its tree into ordinary section fields.
- Added source-contract regression checks for the migrated editors. The package-specific fields, collection controls, palette/theme features, image upload and preview interactions were retained.
- The generic `SchemaDrivenTemplateEditor` also continues to use shared history and the shared toolbar.
- This completes one foundation layer only. The package registry still points to package-specific editors; the versioned typed manifest control system, universal contextual inspector/frame, future-template fixture, full behavior parity and authenticated desktop/Android QA remain incomplete.
- Render build runs the repository `prebuild` checks and Site Studio tests before Vite build. Verify the newest deployment logs for the final migration batch before marking automated verification complete.
- Preview only. No Production/main, Supabase/database/RLS/storage/auth/customer-data, Advanced/Professional, or legacy editor changes.


## Shared history migration — Preview verification (21 November 2026)

- Latest migration/test checkpoint 95b030c25365b3f6ee49c48a9ed86519469a3295 is **LIVE** on Render Preview deployment dep-dc0a0hftfofc73a4cbog.
- Render prebuild checks passed: all 7 Site Studio theme-isolation release checks and Supabase Edge Function production-origin/authorization contracts.
- Site Studio automated suite: **736 passed / 0 failed**. Vite production build: successful in **3.22s**.
- This verifies source-contract tests, release checks, production build and Render deployment. It does not verify authenticated save/reopen/publish flows or visual/touch behavior in a real browser or Android device.
- Preview URL: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio


## Shared editor toolbar — all seven templates (21 November 2026)

- Adopted SimpleEditorToolbar across Serene Studio, Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio, Vibe Card and Imported Website. The same toolbar now provides My Sites navigation, template title, live save status and a consistent action area.
- Undo, Redo, Save and Publish remain package-bound actions with each editor's own validation and upload guards. Imported Website retains its special save/publish checks and imported-tree editing behavior.
- Added a regression test requiring all seven registered Simple Editors to render the shared toolbar. Also adjusted the Solstice upload-guard assertion to be whitespace-formatting agnostic after the shared toolbar markup was normalized.
- Verified Preview deployment dep-dc0a2havcj2c73dkliog for checkpoint 0d923693e2268c92cdbb97738d17195f58959ec0 is LIVE. Site Studio suite: **737 passed / 0 failed**; Vite build succeeded in **3.13s**.
- The shared frame remains partial: common toolbar is adopted, but the registry still points to package-specific editors. Typed manifest-driven controls, shared contextual inspector/section navigation, future-template fixture and authenticated desktop/Android QA remain open.
- Preview only. No Production, Supabase/database/RLS/storage/auth/customer-data, Advanced/Professional, or legacy editor changes.


## Typed field-control foundation — first shared adapter (21 November 2026)

- Added `SimpleEditorFieldControl.jsx` as a reusable schema-directed control primitive and integrated it into `SchemaDrivenTemplateEditor.jsx`.
- Supported primitive controls now include text, multiline text, number, email, telephone, URL/link, toggle, select/enum, theme-token selection and image asset upload.
- Removed the previous unsafe behavior that JSON-stringified arrays/objects into text inputs. When a manifest declares a structured value through a primitive control (for example an array described as `textarea`), the editor now shows a clear non-destructive explanation rather than converting the value into a string.
- This is deliberately a safe foundation, not yet collection-editor parity. Typed object/collection/repeater controls, item add/remove/reorder, stable item IDs, full contextual inspector, and package-specific editor adoption of this shared control remain open.
- The shared control is currently integrated in the generic schema-driven editor, not yet switched into the seven registry-bound package editors. Do not describe all templates as having shared field controls until each adapter is migrated and tested.
- Preserve package-specific editing and Imported Website tree operations during future adoption. No registry swap until the typed manifest contract and all adapters pass.


## Shared contextual inspector foundation — generic adapter (21 November 2026)

- Added `SimpleEditorInspector.jsx`, a reusable manifest-driven section navigator and contextual section panel. It uses human-friendly showcase labels, highlights the active section, exposes optional-section visibility, and renders the shared typed field controls.
- Integrated it into `SchemaDrivenTemplateEditor.jsx`. This creates the first complete shared inspector composition from the new toolbar + section navigator + typed field control primitives.
- The generic schema-driven editor remains an adapter foundation only; registry-bound package editors still retain their current custom inspector layouts. Do not claim all seven templates use this inspector yet.
- Preview click-to-field mapping, collection/repeater editing, explicit per-renderer field path metadata, and adapter migrations for all seven templates remain required before a registry switch.


## Contextual inspector Preview verification (21 November 2026)

- The generic schema-driven editor's shared toolbar + contextual inspector + typed field control composition is LIVE on Render Preview deployment `dep-dc0a65re6fdc73c1bh6g`, checkpoint `30a0e933762b2ac790cbc2ab5116f6df8c337325`.
- Render automated suite: **740 passed / 0 failed**. Vite production build succeeded in **3.06s**.
- The new shared inspector remains a generic adapter foundation; the seven registry-bound editors still need adoption and browser/touch QA. This deployment does not establish universal-engine completion.
- Preview: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio

## Beginner-first Simple Editing UI/UX polish — 21 November 2026

- Added a shared visual polish layer in src/site-studio/familiar-flow-system.css, loaded by the authenticated Site Studio workspace and scoped to .ss-schema-editor Simple Editing chrome.
- Improved the editor toolbar hierarchy, save-status legibility, action button contrast, inspector cards, section navigation, field labels, input sizing, focus rings and preview framing.
- Desktop retains the larger preview with a bounded inspector. Android/mobile gets a compact preview-first flow, horizontally scrollable section chips, comfortable 44–48px controls and 16px form text to avoid browser focus zoom.
- The CSS does not target published template renderer descendants or Advanced/Professional editor surfaces. No editor data, save/publish logic, manifest, package registry, Supabase, or persistence behavior changed.
- This is a visual-layer improvement shared by the existing Simple Editor shell; it does not complete the universal inspector migration. Browser/Android visual QA and automated release/build verification must be recorded separately after deployment.

## Beginner-first UI/UX polish — Preview verification (21 November 2026)

- CSS checkpoint 17af150d8f44626997c076ba9aa4babc3c362658 is LIVE on Render Preview deployment dep-dc0a8meq1p3s73dimjkg.
- Render prebuild: all 7 theme-isolation release checks passed; Supabase Edge Function production-origin and authorization contracts passed.
- Site Studio test suite: 740 passed / 0 failed. Vite production build succeeded in 4.07s.
- Preview URL: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio
- Automated verification only. Authenticated visual review on desktop and Android remains outstanding; do not claim the visual appearance was personally browser-verified.
- Preview branch only. No Production, Supabase/database/RLS/storage/auth/customer-data, Advanced/Professional source, or legacy editor changes.

## Beginner interaction clarity — 21 November 2026

- Reworked the shared `SimpleEditorGettingStarted` component into a scannable three-step guide: Select → Edit → Check. Imported Website receives its own accurate Choose → Change → Check instructions for its tree/list workflow.
- All seven registered package editors were checked and already consume the shared getting-started component and shared toolbar: Serene Studio, Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio, Vibe Card and Imported Website. The new guidance therefore reaches all seven without bespoke package edits.
- Shared toolbar save feedback now has distinct visual states for Saved, Unsaved and Saving, with an accessible live status announcement.
- Responsive styling stacks the guide into easy-to-scan touch rows on narrower screens; desktop uses a compact three-step layout.
- Added `tests/site-studio/simple-editor-beginner-ux.test.js` for guide copy, imported workflow, accessible status states and responsive styling.
- This is a shared guidance/status UI improvement, not completion of the universal editor migration or proof of authenticated browser QA. Package editors remain registered individually; no renderer, template data, save/publish behavior, Supabase, Advanced/Professional, legacy editor or Production changes.

## Beginner interaction clarity — Preview verification (21 November 2026)

- Render Preview deployment `dep-dc0ad0427q1c73dbmh50` is **LIVE** for the shared guide/status UI and regression coverage.
- Site Studio suite: **744 passed / 0 failed**. All 7 theme-isolation release checks passed; Supabase Edge Function production-origin/authorization contracts passed; Vite production build succeeded in **3.08s**.
- Preview: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio
- The build also preserves the existing shared getting-started copy contracts and all previous editor tests.
- This confirms automated release/build/deployment only. Authenticated visual review on desktop and Android remains outstanding.
- Preview branch only; no Production, Supabase/database/RLS/storage/auth/customer-data, Advanced/Professional source, legacy editor, or published renderer changes.


## Phase 1 — typed collection control vertical slice (21 November 2026)

- Isolated implementation branch: `work/universal-simple-editing-phase1-collections-20261121`, based on the latest familiar-flow Preview source checkpoint `4efd5f7afec6bd157a11b969f260d5bbdbb81134`.
- Added `simple-editor-collections.js`: safe immutable add/update/remove/reorder operations; descriptor validation; item count limits; stable unique item IDs; protected ID fields; safe nested property paths; malformed collection values fail closed without coercion.
- Added `SimpleEditorCollectionControl.jsx`: beginner-friendly item cards with declared text, multiline text, number, toggle and select fields; Add, Remove, Move up and Move down actions; count/limit feedback; mobile-friendly styling.
- Wired the new control into `SimpleEditorFieldControl.jsx` only when a manifest explicitly declares `control: "collection"` and a valid `field.collection` definition. Existing `textarea` descriptors for arrays remain non-destructive placeholders; no automatic guessing or conversion.
- Added `tests/site-studio/simple-editor-collections.test.js` for definition validation, safe IDs, immutable operations, limits, required collection first-item behavior, protected identity fields and adapter wiring.
- This is a shared-control foundation only. No existing package manifest has been migrated to opt into the new collection descriptor yet; no current template UI should be claimed to use these cards. The versioned `simpleEditing` manifest capability, renderer selection mappings, universal frame/inspector, registry default and package migrations remain open.
- Verification status at handoff: source files and regression tests committed to the isolated work branch. Tests, release checks, Vite build, Render deployment, authenticated browser and Android QA have **not** been run for this branch. Do not merge or promote until these pass.
- Safety boundaries preserved: no registry changes, no Production/main changes, no Supabase/database/RLS/storage/auth/customer-data changes, no Advanced/Professional changes, and no legacy editor/template changes. Existing package-specific editors remain the active registrations.

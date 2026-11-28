# Universal Simple Editing — Phase 1 collection-control handoff


## Phase 1 — typed collection control vertical slice (21 November 2026)

- Isolated implementation branch: `work/universal-simple-editing-phase1-collections-20261121`, based on the latest familiar-flow Preview source checkpoint `4efd5f7afec6bd157a11b969f260d5bbdbb81134`.
- Added `simple-editor-collections.js`: safe immutable add/update/remove/reorder operations; descriptor validation; item count limits; stable unique item IDs; protected ID fields; safe nested property paths; malformed collection values fail closed without coercion.
- Added `SimpleEditorCollectionControl.jsx`: beginner-friendly item cards with declared text, multiline text, number, toggle and select fields; Add, Remove, Move up and Move down actions; count/limit feedback; mobile-friendly styling.
- Wired the new control into `SimpleEditorFieldControl.jsx` only when a manifest explicitly declares `control: "collection"` and a valid `field.collection` definition. Existing `textarea` descriptors for arrays remain non-destructive placeholders; no automatic guessing or conversion.
- Added `tests/site-studio/simple-editor-collections.test.js` for definition validation, safe IDs, immutable operations, limits, required collection first-item behavior, protected identity fields and adapter wiring.
- This is a shared-control foundation only. No existing package manifest has been migrated to opt into the new collection descriptor yet; no current template UI should be claimed to use these cards. The versioned `simpleEditing` manifest capability, renderer selection mappings, universal frame/inspector, registry default and package migrations remain open.
- Verification status at handoff: source files and regression tests committed to the isolated work branch. Tests, release checks, Vite build, Render deployment, authenticated browser and Android QA have **not** been run for this branch. Do not merge or promote until these pass.
- Safety boundaries preserved: no registry changes, no Production/main changes, no Supabase/database/RLS/storage/auth/customer-data changes, no Advanced/Professional changes, and no legacy editor/template changes. Existing package-specific editors remain the active registrations.


## Files added or changed

- `src/site-studio/editor/simple-editor-collections.js`
- `src/site-studio/editor/SimpleEditorCollectionControl.jsx`
- `src/site-studio/editor/SimpleEditorFieldControl.jsx`
- `src/site-studio/editor/schema-driven-editor.css`
- `tests/site-studio/simple-editor-collections.test.js`

## Next engineering steps

1. Review the collection helper and component for runtime edge cases, then execute the focused test and full Site Studio suite.
2. Add and validate the versioned `simpleEditing` capability contract in package manifests. Keep existing descriptors backward-compatible.
3. Add a fixture manifest that explicitly declares one typed collection and proves the generic inspector renders the cards without a package-specific editor.
4. Add renderer-path selection metadata and a generic preview click-to-field/item mapping.
5. Migrate one low-risk schema-driven package only after the fixture passes; keep its existing editor as rollback until acceptance gates pass.
6. Migrate other packages incrementally. Imported Website retains its tree-model extension; Vibe Card retains its palette extension inside the shared shell.
7. Verify save/reload/publish, undo/redo, revision conflicts, desktop/tablet/Android and accessibility before any registry default changes.

No production or Supabase changes are authorized by this checkpoint.

## Later progress — 21 November 2026

- Added typed per-item image upload to collection cards using the existing asset callback and stable item IDs.
- Added versioned simpleEditing manifest contract validation, renderer bindings, capability validation, and package schema matching.
- Serene Studio manifest now opts into the contract with seven typed collections and renderer paths; the old Serene editor remains the registry target.
- Added the shared inspector extension slot, manifest-gated section ordering, Serene ready-made hero extension, and a prepared SereneStudioSchemaEditor wrapper.
- Added authenticated, Vercel-Preview-only /studio/simple-editing-lab route. It uses sample Serene content and intentionally refuses persistence, publishing, and image uploads. It does not read or write customer drafts.
- Latest Vercel Preview: https://company-001-85isxsy60-bhavishyacodzs-projects.vercel.app/studio
- Lab URL: https://company-001-85isxsy60-bhavishyacodzs-projects.vercel.app/studio/simple-editing-lab
- Exact deployed code commit: 0b214ba6e3f2e22a9fde43636f76a97a3b0b72cd
- Latest automated verification: 773 passed / 0 failed; release checks passed; Vite build 4.30s.
- Not complete: no registry migration; no authenticated real-draft save/reopen/publish test; no manual Android/tablet QA.
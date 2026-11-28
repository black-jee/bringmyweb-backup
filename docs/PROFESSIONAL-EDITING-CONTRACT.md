## Phase gate and verification status — 12 November 2026

The complete phase plan is maintained in [PROFESSIONAL-EDITING-ROADMAP.md](PROFESSIONAL-EDITING-ROADMAP.md).

At checkpoint `6fceed24ea60cb6c7e50bcda22f66f5417b1f26b`, the Phase 1 foundation is present in source, but Phase 1 is not accepted: the full runtime test suite, release checks, Vite build and browser/Android QA have not been verified. Authored tests must not be described as passing tests. The next task is to run the documented Phase 1 acceptance sequence in an executable checkout. Phase 2 must not begin until that gate passes.

---

## Professional Editing — versioned package capability contract (12 November 2026)

- Added a version 1 Professional Editing capability declaration to both registered template manifests. It explicitly describes the currently supported section ordering, section visibility, renderer-backed element selection, and read-only element geometry.
- The package manifest validator now requires this contract and rejects unknown capability keys, unsupported contract versions, and geometry claims beyond read-only. This prevents the editor from treating unimplemented drag/resize behavior as package-supported.
- Added regression tests covering both registered packages and rejection of unsupported/unknown capabilities. Tests are authored but not executed; release checks, full Site Studio suite, Vite build, browser/Android QA and Preview deployment remain pending.
- This is capability-contract groundwork only. No element geometry is persisted, and drag/resize/rotation remain disabled. Simple Editing, Advanced Visual Editing, legacy templates, production and Supabase remain untouched.

---

## Professional Editing — layer visibility clarity (12 November 2026)

- Professional Layers rows now display a clear Visible/Hidden status for each registered section, based on the existing document `enabled` flag. This makes optional section visibility discoverable without selecting every section.
- The status is informational only; the existing manifest-gated Inspector toggle remains the only visibility control. Required sections cannot be hidden. No new document fields or persistence behavior were added.
- Added workspace integration coverage and scoped layer-row styling. Verification is source-level only; test execution, release checks, build and browser/mobile QA remain pending.
- No changes to Simple Editing, Advanced Visual Editing, legacy editor, production or Supabase.

---

## Professional Editing — safe section ordering (12 November 2026)

- Added a validated `move-section` operation to the shared Professional edit contract. It moves one registered section up/down in the existing Site Document `sections` array, rejects unsupported directions/fields, and treats document boundaries as no-ops.
- Added selected-section up/down controls to the Professional Layers panel. Controls are disabled during save/publish, stale-revision conflict, or uncommitted inspector input. Reordering uses the existing validated document/history/save lifecycle; no CSS positioning or arbitrary layout properties are introduced.
- Added tests for ordering, undo restoration, invalid operations, boundary no-ops and Site Studio workspace integration.
- This is structural page ordering, not freeform element positioning. Individual element geometry remains read-only until package-supported layout fields and renderer behavior are versioned.
- Verification: tests authored but not executed. Full Site Studio suite, release checks, Vite build, browser/mobile QA and Preview deployment remain pending. No production/Supabase changes and no Simple/Advanced/legacy editor changes.
- Files: `editing-contract.js`, `ProfessionalEditorWorkspace.jsx`, `professional-editor.css`, Professional contract tests, Advanced integration tests and continuity documentation.

---

## Professional Editing — read-only canvas geometry foundation (12 November 2026)

- Added `canvas-geometry.js` with pure, validated helpers for measuring registered renderer elements relative to the Professional canvas and converting browser pointer coordinates into canvas-local CSS pixels.
- The Professional workspace now measures the selected registered element and refreshes its read-only X/Y/width/height values using ResizeObserver plus window resize. The inspector explicitly labels these as measurements only; no geometry is written to the Site Document.
- This is an intentional safe foundation, not drag/resize functionality. The current template package manifests do not define a shared persisted layout schema for arbitrary element geometry. No CSS transforms, arbitrary style fields, or package-unsupported theme/layout controls were introduced.
- Added unit coverage for relative bounds, rounding, invalid/zero dimensions and pointer coordinate conversion, plus workspace integration assertions for live measurement and the absence of persistence transform operations.
- Files changed: `src/site-studio/professional-editor/canvas-geometry.js`, `ProfessionalEditorWorkspace.jsx`, `professional-editor.css`, `tests/site-studio/professional-editor-contract.test.js`, `tests/site-studio/advanced-editor-integration.test.js`.
- Verification status: tests have been authored but not executed; full Site Studio suite, release checks, Vite build, browser/Android QA and Preview deployment remain pending. No production, Supabase, Simple Editing, Advanced Visual Editor or legacy editor changes were made.

---

## Professional Editing — element selection source review (12 November 2026)

- Follow-up source review corrected whitespace normalization for visible element-layer labels. The renderer-path inventory and section-scoped selection remain read-only and use the renderer's existing data-av-path contract.
- Latest implementation correction: 0fb4d5a961554ed85f5572fb23f30e5616884726.
- The branch still requires runtime Node tests, full Site Studio tests, release checks, Vite build and browser/Android QA. None are claimed as executed in this checkpoint. No Preview deployment was triggered.

---

## Professional Editing — renderer element selection milestone (12 November 2026)

- Added a Professional-only element-selection inventory sourced from the active registered renderer's visible data-av-path nodes. Each layer entry is scoped to a real section ID in the active validated document and deduplicated by section plus renderer path.
- Clicking a registered canvas element selects its section and element path. The matching element receives a scoped selection outline; clicking an item in the Professional Elements layer list selects and scrolls the canvas target into view. Selecting a page section clears the element selection.
- The Inspector identifies the selected renderer path and explicitly states that positioning/resizing are not yet enabled. This milestone is selection/navigation only: it does not mutate the document, infer arbitrary CSS, add fake theme tokens, or change persistence/publish behavior.
- Hidden/aria-hidden nodes and elements without a registered document section are excluded from the element inventory. The selection system relies on renderer-authored data-av-path attributes; no template renderer, package manifest, Simple Editor, Advanced Visual Editor, legacy template, production branch, Supabase project or deployment configuration was changed.
- Files changed: src/site-studio/professional-editor/ProfessionalEditorWorkspace.jsx, src/site-studio/professional-editor/professional-editor.css, tests/site-studio/professional-editor-contract.test.js, and the four project documentation files.
- Regression coverage authored for visible renderer-path discovery, section scoping, canvas selection markers, element layer navigation, selection reset and scoped styling. Test declarations are not executed passes. Runtime Node tests, complete Site Studio tests, release checks and Vite build have not been run; browser/Android QA have not been performed.
- No deployment or build was triggered. Preview status remains unverified for the current branch head.
- Implementation/test commits: 7d60a80ad1efc21366919168ea162e0afe6f6d33, 37b48572f01506a7ffa3b913d1fcb7db16c83c4b, ea01ed21d9f6ddfcc53d36b7ce58eb957566eaed, 0caef35fe324bff58ac188219d6aa59fa735941f, 4d09dcebc86d58dac228721c4edb919a8acccdc3, 5605553098b5cfa97d49b8e0846bff1b6340824d.

---

## Professional Editing — canvas section selection milestone (12 November 2026)

- Added a Professional-only canvas selection layer. Clicking a rendered element resolves its nearest registered section root (id="sec_*") and selects the matching document section; the existing contextual inspector follows that selection.
- Canvas selection is limited to section IDs present in the active document. Unregistered renderer roots are ignored. Clicked anchors are prevented from navigating away from the editor canvas.
- The selected section receives a scoped data-professional-selected marker and visible outline. The registered renderer remains unchanged; no renderer or manifest changes were required.
- Added a regression source assertion for registered section selection, capture-phase wiring and the selected outline.
- Files changed: src/site-studio/professional-editor/ProfessionalEditorWorkspace.jsx, src/site-studio/professional-editor/professional-editor.css, tests/site-studio/advanced-editor-integration.test.js, and the four documentation files.
- Architecture boundary: this is selection only, not element-level drag/resize/rotation. It does not write document data, change save/publish behavior, invent layout metadata, or enable unsupported design tokens/responsive overrides.
- Tests: one integration regression test authored. Runtime Node tests, full Site Studio suite, release checks and Vite build were not executable through the available repository interface and have not been run. Browser and Android QA have not been performed.
- Isolation: only the Professional workspace module, its scoped stylesheet, its integration test and documentation were changed. Simple Editing, Advanced Visual Editor source, legacy templates, production infrastructure and Supabase were not modified.
- Preview/deployment: no build or deployment was triggered. The latest exact branch head remains unverified in Preview.
- Implementation commit: 9b5ebc608d228b03385fdf51670322cc4147b34b. Documentation checkpoint commits follow this implementation commit.

---

# Professional Editing — editing contract

**Status:** the first safe section-editing workflow is connected to the Professional workspace and existing Site Studio persistence callbacks. Design-system and responsive override controls remain deferred until their document schemas are approved.

## Mode and data boundary

Professional Editing is a third workspace. It does not mount or modify the Simple Editor or Advanced Visual Editor. It receives the active Site Studio draft, registered package manifest, and the same registered React Renderer used by preview and published pages. It does not create a second document format or persistence adapter.

## Allowed operations

The first contract version is intentionally narrow:

- \`set-section-property\`: changes only a property path exposed by a field descriptor in the selected registered manifest section. The resulting complete document must pass the existing strict draft preparation and package document validation.
- \`set-section-enabled\`: changes the existing section \`enabled\` boolean. A manifest-required section cannot be disabled.

Unknown operation types, extra operation fields, unregistered property paths, missing section identities, invalid values and schema violations are rejected. There is no arbitrary HTML, CSS, JavaScript, style-string or document-root mutation operation.

The implementation reuses the existing Advanced Editor document-model property updater for immutable section-property changes. It also reuses \`prepareDraftDocument\` so values must be plain JSON-compatible data and satisfy the registered package schema. This is shared document infrastructure only; Professional Editing does not import or mount the Advanced Visual Editor component.

## Workspace integration

- The Professional inspector renders controls only from the selected section's registered manifest \`editor\` descriptors.
- Text, multiline text, numeric, toggle and explicitly option-backed select fields are supported. Structured array/object fields use JSON text editing and are validated on commit.
- Uncommitted field input is tracked separately; Save and Publish remain disabled until the active field has been successfully committed or discarded. Pending input also participates in dirty-exit protection. Selecting another section or leaving the workspace prompts before invalid/uncommitted field text is discarded.
- Image-asset and theme-token fields remain disabled until their dedicated validated controls and schemas are ready.
- The optional section enabled state is editable; required sections cannot be disabled.
- Save uses the existing Site Studio \`saveDocument\` callback and the active draft revision. Publish is available only when the current document is clean and uses the existing publication callback.
- Dirty-state changes are reported to the host. Leaving the workspace prompts before discarding local edits.
- Undo history is bounded to 50 snapshots. Document controls and exit are locked while save/publish requests are in flight; undo/redo controls are also disabled after a revision conflict.
- The desktop/tablet/mobile canvas selectors currently change preview widths only. They do **not** create device-specific document overrides.

## History and dirty state

- Each accepted document change records the prior immutable document snapshot.
- Undo history is bounded to 50 snapshots; a new edit clears redo history.
- Dirty state is derived by comparing the current document with the last successfully saved document.
- Undoing back to the saved document clears dirty state; redoing away from it restores dirty state.
- Validated documents are detached copies, so caller-owned values cannot mutate accepted editor state after an operation.

## Save and revision contract

- Initial documents must pass the strict draft preparation and package schema before entering the editor state.
- A save snapshot captures both the document and its expected revision.
- The existing registered draft service remains the only persistence path. It validates package identity, package version, schema version and the full document, then calls the existing authenticated optimistic-revision RPC adapter.
- A successful save must return exactly the next consecutive revision. The validated document returned by the existing draft service becomes the saved baseline; if local edits differ from it, the workspace remains dirty.
- A stale revision is not automatically retried. The conflict state preserves the current local document and blocks further edits/saves; the user must return to editing options and reopen the latest saved draft. Do not overwrite the newer server revision.

## Deliberately deferred

The current manifest exposes package-level \`themeTokens\`, but the persisted site document does not yet define a validated theme-token override schema. Therefore global color, typography, spacing-token and reusable-style controls must remain disabled until a versioned, backward-compatible, package-validated document extension is designed. Do not write token overrides into arbitrary metadata.

Responsive layout overrides, reusable components/sections, diagnostics and design-system controls are not enabled by this contract yet. Their schemas and compatibility rules must be designed before adding operations.

## Verification status

The contract currently has 14 authored Node test cases covering registered operations, rejected properties, strict initial-document validation, JSON-safe value handling, immutable detachment, full schema validation, required-section protection, no-op edits, bounded undo history, undo/redo, revision-bound save snapshots, invalid save snapshots and stale-revision preservation. Workspace integration assertions cover manifest-bound controls, shared persistence callbacks, dirty-exit protection and responsive shell behavior. These tests have **not** been executed. Full Site Studio tests, release checks, Vite build, browser QA and Android QA remain required. No Preview deployment is authorized by this checkpoint.


- Structured field draft synchronization uses a stable serialized value signature. An unrelated document edit no longer resets another field's pending JSON text due solely to a new object reference.


Structured text controls determine whether a value is JSON-backed from the registered property schema, not from the current value. This also supports optional structured fields whose initial value is absent.


## Design-token implementation prerequisite

The current packages do not share one token shape: Serene Studio exposes nested color/font/radius/layout tokens and a separate CSS-variable theme file, while Solstice Roastery exposes a flat token palette and defines its CSS variables on the renderer wrapper. Neither package currently reads persisted Professional document overrides. Phase 3 therefore needs explicit package-owned token-to-CSS-variable bindings plus a versioned, package-validated metadata schema before any color/font/spacing controls can safely write overrides.


## Discard and recovery control — 12 November 2026

- Added a Professional-only Discard action that requires confirmation and restores the last locally acknowledged saved document.
- Discard clears undo/redo history and uncommitted inspector input. It does not call the persistence service, change the saved revision, or publish anything.
- If a stale-revision conflict exists, discarding local edits preserves the conflict lock. The user must still reopen the latest saved draft; discard cannot silently clear a server conflict.
- Added regression tests for ordinary discard and conflict-preserving discard, plus a Site Studio integration assertion.
- Runtime tests, full Site Studio suite, release checks and Vite build have not yet been executed for this change. Preview deployment and browser/Android QA remain pending.

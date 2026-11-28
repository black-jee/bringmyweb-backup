# Professional Editing Roadmap

**Project:** Company-001 Site Studio  
**Active branch:** `work/template-factory-foundation-20261111`  
**Latest source checkpoint:** `0812a7066542c09a1931c821eb8eb77d821bff37` (12 November 2026)  
**Checkpoint date:** 12 November 2026  
**Status:** Phase 1 implementation foundation exists; full verification is pending. Phase 3 package-safe layout validation and shared renderer adapter are authored with per-section schema target filtering; runtime and browser parity verification remain outstanding.

This roadmap is the phase gate for the third Site Studio editing experience. It is not a claim that every listed capability is implemented or verified. Update this document whenever a phase changes status.

## Editing-mode boundaries

- **Simple Editing:** preserve the existing beginner-friendly package Editor. Do not redesign it as part of Professional Editing.
- **Advanced Visual Editing:** retain its separate component, state, controls, document metadata and workflow.
- **Professional Editing:** maintain its own workspace, Layers, canvas, Inspector and professional controls. Reuse the shared Site Document, registered renderer, draft adapter, save/publish callbacks and revision protections.

All changes are preview-first. Production, production Supabase, production data, migrations, RLS, auth and storage are out of scope. Do not use GitHub Actions or CircleCI. Do not trigger Vercel deployment unless the user confirms quota availability and explicitly authorizes it.

## Phase 1 — Foundation and Architecture

**Status: Implemented in source; verification pending. Not complete.**

### Existing source capabilities

- Dedicated Professional workspace with Layers, canvas and Inspector.
- Shared registered Site Studio renderer.
- Existing draft save/publish lifecycle and revision-aware persistence.
- Validated editing operations, bounded undo/redo and discard recovery.
- Section and renderer-backed element selection/navigation.
- Section visibility based on the existing `enabled` property.
- Validated section ordering with undo/redo.
- Read-only element geometry measurements.
- Versioned Professional Editing capability declarations for the registered packages:
  - `tpl_serene_studio_v1`
  - `tpl_solstice_roastery_v1`
- Manifest validation rejects unsupported capability declarations.

### Known boundaries

- Geometry is read-only; no geometry is persisted.
- Dragging, resizing, rotation and arbitrary positioning are not implemented by this Professional Editor foundation.
- Desktop/tablet/mobile selectors are preview-width controls, not responsive document overrides.
- Theme-token and responsive-layout overrides remain unavailable until their schemas and renderer bindings are versioned and validated.
- Existing source tests are not evidence of executed tests.

### Acceptance checks

1. Run Professional Editing contract tests.
2. Run the complete Site Studio suite: `npm run test:site-studio`.
3. Run release checks: `npm run test:release`.
4. Run the production build: `npm run build` (its `prebuild` hook repeats release and Site Studio checks).
5. Inspect and resolve genuine failures; do not weaken valid tests to obtain a green result.
6. Verify the three editing modes remain separate.
7. Perform desktop and Android browser/touch QA when an executable environment is available.
8. Record exact command results and commit SHA here and in the continuity guide.

**Gate:** Do not mark Phase 1 complete until the checks have actually executed successfully and browser/device limitations are clearly recorded.

## Phase 2 — Professional Canvas Engine

**Status: Navigation foundation authored; Phase 1 acceptance remains pending. This prework does not waive the Phase 1 gate.**

- **Implemented in source (not runtime-verified):** bounded 40–150% canvas zoom, 10% zoom steps, fit-to-width, Control/Command keyboard zoom shortcuts, Space+drag/middle-pointer panning using the native scroll surface, and a non-interactive eight-point selection frame.
- **Implemented in source (not runtime-verified):** zoom-aware conversion of browser rectangles and pointer coordinates back to document CSS pixels.
- **Implemented in source (not runtime-verified):** Shift/Control/Command additive selection for renderer-registered elements within one section through a pure selection model, selected-element highlighting, a combined selection bounds frame, and a toggleable 20px visual canvas grid. Multi-selection and grid are navigation/visual aids only; no group movement or resizing is exposed.
- **Implemented in source (not runtime-verified):** optional, pointer-transparent horizontal and vertical center-alignment reference lines for the active canvas. These are static visual guides only; they do not infer element alignment, snap elements, or change document data.
- **Remaining Phase 2 work:** actionable selection handles; dynamic alignment and spacing guides; snapping; broader pointer/keyboard interactions; desktop/tablet edge-case coverage; and runtime interaction tests.
- Smooth interactions without accidental document mutations.
- Unit and integration coverage for pointer, zoom, pan, scroll and viewport edge cases.

Phase 2 is an interaction/canvas foundation. Do not persist arbitrary element geometry during this phase.

## Phase 3 — Package-Safe Layout Engine

**Status: Package capability and Site Document validation foundations implemented; fixture and responsive resolver authored; renderer integration not started. Runtime verification pending.**

- Versioned, validated package capability declaration implemented as an optional `professionalEditing.layout` manifest field. Existing packages without the field remain valid and cannot persist layout data.
- Fixed allowlists for flow, width, alignment, gap, columns, registered `props.*` targets, breakpoints and responsive fields.
- Position, dimensions and min/max constraints.
- Padding, margin, alignment, distribution, containers and columns.
- Responsive overrides and breakpoint rules.
- Manifest validation binds every declared element target to at least one registered section property schema. Site Document validation accepts section layout only for opted-in packages and filters targets against the current section schema.
- Pure responsive resolver applies tablet overrides to tablet and tablet-then-mobile inheritance to mobile. Renderer support for fixed trusted CSS tokens remains outstanding.

Never permit arbitrary CSS or unrestricted style properties. Package manifests and the renderer must explicitly support each capability before the editor exposes it.

## Phase 4 — Direct Manipulation

**Status: Not started.**

- Drag/move, resize and rotation only where supported.
- Safe group movement and group resizing.
- Duplicate, copy and paste.
- Keyboard shortcuts.
- Alignment/distribution tools.
- Lock/unlock.
- Validated, undoable transformations integrated with the existing save lifecycle.

## Phase 5 — Professional Layers and Structure

**Status: Not started.**

- Nested layers, expand/collapse and supported renaming.
- Reordering, visibility and lock controls.
- Multi-selection, grouping and ungrouping.
- Search and clear hierarchy/selection indicators.
- Protection for required sections and elements.
- Layer tree must represent the actual document structure.

## Phase 6 — Typography and Design System

**Status: Not started.**

- Package-supported font family, size, weight, line height, letter spacing and alignment.
- Supported text/background colors, borders, radius, shadows and opacity.
- Reusable design tokens and approved presets.
- Only expose fields defined by the selected package's validated capabilities.

## Phase 7 — Responsive Design Studio

**Status: Not started.**

- Desktop, tablet and mobile editing views.
- Validated responsive values and breakpoint management.
- Device-specific visibility where supported.
- Responsive typography, spacing and columns.
- Device preview and overflow warnings.
- Safe fallback behavior that protects other viewports.

## Phase 8 — Asset and Media Studio

**Status: Not started.**

- Image library, upload/replace, crop and focal point.
- Image sizing/positioning and alt text.
- Approved video support.
- Asset search/organization and usage indicators.
- Missing/broken asset detection.
- Respect existing storage contracts and access controls; do not modify production storage.

## Phase 9 — Advanced Content Editing

**Status: Not started.**

- Rich text, headings, paragraphs, links and buttons.
- Repeated collections, cards and galleries.
- Navigation and form content.
- Duplicate content blocks.
- Content validation and reliable preview rendering.

## Phase 10 — Professional Workflow and Productivity

**Status: Not started.**

- Reliable autosave and clear save status.
- Revision-aware recovery and version history.
- Restore previous versions.
- Keyboard shortcuts, context menus and command search.
- Inspector search and recoverable editing sessions.
- User editing preferences and clear conflict/error recovery.
- Reuse the existing persistence lifecycle; do not create an independent save system.

## Phase 11 — Preview, Publishing and Quality Assurance

**Status: Not started.**

- Full-page and responsive preview.
- Link/image validation and missing-content warnings.
- Overflow, accessibility and SEO checks.
- Draft/published comparison and publish-readiness report.
- Confirmation before publishing.
- Revision-aware publishing and post-publish verification.
- Never silently publish invalid or stale content.

## Phase 12 — Commercial-Grade Polish

**Status: Not started.**

- Canvas performance and efficient rendering.
- Large-page handling.
- Keyboard/pointer reliability and mobile Inspector experience.
- Accessibility and consistent design system.
- Error recovery and cross-browser testing.
- Regression coverage and final usability review.

## Current verification record

At the checkpoint above, the repository scripts declare:

- `npm run test:release`: release invariant and related checks.
- `npm run test:site-studio`: Node test suite for `tests/site-studio/*.test.js`.
- `npm run build`: Vite build, preceded by the `prebuild` hook that runs release and Site Studio tests.

**Execution evidence at this checkpoint:** not available. The connected repository interface can inspect and edit GitHub source, but does not provide a local Node/npm shell. No test, release-check or Vite-build pass is claimed. Browser/Android QA is also pending. No deployment is authorized or claimed.

## Next exact task

1. Obtain an executable checkout of the exact branch HEAD and run the Phase 1 acceptance suite; Phase 1 remains open until actual tests/build and browser QA pass.
2. Run the focused Professional Editing tests and full Site Studio suite for the newly added opt-in layout manifest, fixture registry, Site Document validation and responsive inheritance. Do not migrate existing templates until these pass.
3. Inspect both renderers' section composition and create a fixed trusted token mapping. Preview and published routes must consume the same resolved layout output; no arbitrary CSS or style strings.
4. Add renderer parity tests and draft round-trip/revision/undo/publish coverage before exposing Inspector controls.
5. Update this roadmap, `DOCUMENTATION.md` and `docs/PROJECT-CONTINUITY/START-HERE.md` after each meaningful checkpoint.

No deployment is part of this task. Vercel is the only approved deployment platform when a future deployment is explicitly authorized; do not use Cloudflare.

## Change log

- **12 November 2026:** Created the phase-gated roadmap from the existing Professional Editing contract and current repository checkpoint. No application code, persistence, production infrastructure or Supabase changes are implied by this document.


- **12 November 2026 — Phase 1 integration audit:** Fixed the shared browser/Android Back guard so all three editing modes, including `professional-editor`, protect dirty work. If navigation is cancelled, the history entry now restores the actual current editor screen rather than hard-coding Simple Editing. Added an integration regression assertion. Source and test changes are committed; runtime execution remains pending. Phase 1 is still not accepted, and Phase 2 remains gated.


- 12 November 2026 — Behavioral contract test expansion: Expanded the existing Professional Editing contract suite with validation, operation payload, required/optional section, ordering, undo/redo, history-bound, save-revision, conflict and canvas-geometry cases. Commit: 35343f0088089171fd89b7be180f77dcbe2ad5f4. These are authored tests only; execution remains pending because the available local shell cannot retrieve the private GitHub checkout. Phase 1 remains open and Phase 2 remains blocked.


- **12 November 2026 — Professional canvas navigation prework:** Added bounded canvas zoom, fit-to-width, keyboard zoom shortcuts, Space+drag/middle-pointer panning, zoom-corrected read-only geometry measurements and a visual selection frame. Added unit/source assertions. These are authored changes only; no Node test, browser or Android runtime pass is claimed. Phase 1 acceptance remains pending, and this isolated navigation prework does not authorize persisted element transforms or waive the Phase 1 gate.


- **12 November 2026 — Professional canvas multi-selection prework:** Added additive selection for registered rendered elements (Shift/Control/Command click), combined selection bounds, and a distinct dashed group frame. The Inspector explicitly identifies multi-selection as navigation-only. Added unit and source assertions; tests remain unexecuted. No element geometry is mutated or persisted.


- **12 November 2026 — Canvas grid aid:** Added an accessible toggle for a non-interactive 20px canvas grid overlay. The grid is rendered only in the Professional canvas and does not affect the Site Document or published website.


- **12 November 2026 — Selection model isolation:** Extracted additive selection/toggle rules into a pure Professional-only helper and added behavioral tests for add/remove, single selection, invalid paths and cross-section isolation. The model accepts only `props.*` renderer paths. Tests remain authored, not executed.


- **12 November 2026 — Keyboard selection recovery:** Added Escape-to-clear for Professional canvas element selection when the canvas workspace has focus and focus is not inside an editable control. This is a local UI selection change only; it does not alter the Site Document or edit history. Added a source-level regression assertion. Tests remain unexecuted; Phase 1 acceptance and runtime QA remain pending.


- **12 November 2026 — Center alignment reference guides:** Added an optional canvas-center crosshair overlay with an accessible toggle. It is pointer-transparent and never enters the Site Document. It is a visual reference only, not dynamic alignment detection or snapping. Regression assertion authored; runtime tests remain pending.


- **Latest source checkpoint:** `06da7c9ed7c171492c161b821fb119d940fc05b9` (canvas center guide overlay and supporting regression/docs updates). This records the latest Professional Editing work in this checkpoint; verification remains pending.


- **12 November 2026 — Mobile canvas control sizing:** Increased Professional canvas navigation button targets from 23×24px to 28×28px at the mobile breakpoint, and added a source regression assertion. This is a small touch-usability improvement only; runtime Android verification and test execution remain pending.


- **12 November 2026 — Phase 3 layout contract proposal:** Added `docs/PROFESSIONAL-EDITING-LAYOUT-CONTRACT.md` defining package-owned capabilities, a constrained flow-layout vocabulary, registered element targets, responsive inheritance, strict validation, rollout/migration stages, and explicit deferrals for freeform transforms. Design-only; no schema, manifest, renderer, draft service, or document data changed. Phase 3 implementation remains not started.


- **Latest design checkpoint:** `469c3fbd642a8cfc589953feebf35dbad71d0839` (layout contract proposal). Phase 1 verification and Phase 2 interaction/runtime gates remain open.


- **12 November 2026 — Phase 3 validator foundation:** Added isolated `professional-editor/layout-contract.js` with pure validation and detached normalization for package-approved flow values, element target allowlists, column limits and tablet/mobile override fields. Added four authored regression tests. This helper is not wired into Site Documents, manifests, renderers, draft persistence or current templates. Tests remain unexecuted; Phase 3 is still in progress, not complete. Commit: `cce57bc9daa4f97f2b664d01400c5932f7cef3e4` (includes validator and tests).



- **12 November 2026 — Validator hardening:** Tightened the isolated layout validator to accept plain records only, reject symbol-keyed/non-plain objects, and reject prototype-sensitive path segments (`__proto__`, `prototype`, `constructor`). Added an adversarial regression test. All tests remain authored but unexecuted. The validator remains disconnected from live package manifests, Site Documents and renderers. Latest hardening commit: `8b85d9ad97f8accae48236d25f27d9ccc155d909`.



- **12 November 2026 — Package layout capability validator:** Added `validateProfessionalLayoutCapability` to the isolated Phase 3 contract. It validates an exact version-1 capability vocabulary, unique allowlisted values and targets, safe props paths, bounded column limits, breakpoint/field dependencies, dense data-only arrays, and plain data-only records. Layout normalization validates the capability first and rejects accessor-backed responsive objects. Six capability/adversarial regression cases were added. This remains isolated: no registered manifest, Site Document, renderer, draft adapter, or live template was changed. Tests are authored, not executed. Implementation commit: `f8e91d903d3de827870902d4ad69b5fca7d2e1a1`; regression tests: `6fc63315e020ffb59908c1ff01f9ee9f9bbd5d14`; documentation checkpoint: `cca2e3bf609423ee890461a813504371d1145546`.


- **12 November 2026 — Opt-in package layout foundation:** Added optional manifest capability validation, package-schema binding for registered targets, a test-only fixture package, Site Document section-layout validation gated by package capability, responsive desktop/tablet/mobile resolution with tablet-to-mobile inheritance, and regression coverage for unsupported packages, malformed capabilities, target registration and inheritance. No production template manifest or document was migrated. Test execution remains pending because the exact private branch cannot be checked out in the available shell. Source commits: `8018b8da484a83cfd9780dc59331c3b31e642207`, `a81d38f2299b2f3a5009cf15e09091895241ff5f`, `25212b75ae7e22d54d8ef789a91e55919d653d29`, `babaea31dbc878d5fe09ea6e2deba9472a4ea390`, `50c5f5dcd3874080ef91404dc33adc66547135ab`, `adbd8ca556ab02c869a0d67eb87ae12e45a358d8`, `a97301ab640c86199f568fb6c0259323cb7667ec`, `04162715f6126a5631b7ad5f02120494dd3d27a9`, `6aa492e0c68bd4a9db848fc080acc4138bb146e0`.

- **12 November 2026 — Shared renderer adapter:** Added `src/site-studio/professional-editor/layout-renderer.js`. It validates each section layout through the shared resolver, emits fixed token-only declarations for flow, width, alignment and gap, and emits fixed tablet/mobile media queries. Serene and Solstice renderers both include the same adapter output independent of preview/published mode. Neither installed manifest declares layout capability, so existing template output remains unchanged. Added tests for fixed token output, responsive CSS, unsupported package no-op, invalid IDs/values and both-renderer adapter parity. Tests are authored but not executed. Commits: `fe9f5acf9fed42aaffa1fa3be08c5e227aaa4c95`, `8f97a4c71276f685365f18a62414e2847674cef0`, `80a2b4806b479eaca34f6511bab63bb209f26fb0`, `ff756f71573d16b2537f6b7df12b325270949af4`, `8f6064c64c5334d877037401df689af30d383b92`, `a240fc40c86a499c2997a25e5372439c4d1a966e`, and contract doc `cd948e96563f0d4ae671b1882ac2d8f52a8d4d03`.

- **12 November 2026 — Renderer adapter hardening:** The shared adapter now receives the full package manifest and filters every element target against the active section type's own registered props schema before resolving or emitting CSS. Added a regression for cross-section target reuse. Corrected the target-path matcher and updated both renderers/tests to pass package manifests. No installed package capability was enabled. Test execution remains blocked because the shell cannot resolve `github.com`; `git clone` failed with `Could not resolve host: github.com`. Latest source/test checkpoint: `0812a7066542c09a1931c821eb8eb77d821bff37`. Supporting commits: `03dab33fdbff486a43e6479e320a2eeb1bc43faa`, `655848f57c41350e6c6c4a8dbe8182318e4298c2`, `7c19e368c9a12a849389b3f1d7d26ee4a7739476`, `2f8adac250f2bd83b029f922144f2e8997130872`, `6d9e2f75c3080cc7c3a4d24db938b91368e42987`, `4674620ae5d58d39efa15cf6d712a18adfed5c48`, `519435e2e59513b5375a27f3a5608f7b97390843`, `0812a7066542c09a1931c821eb8eb77d821bff37`.
## Vercel Preview deployment — 12 November 2026

- Deployed the current Professional Editing branch to Vercel Preview. Initial deployment attempts exposed two existing release-gate/test-fixture mismatches; corrected the authenticated-theme homepage scope, added the required Professional Editing contract to the schema test fixture, and corrected two test assertions (responsive media-query whitespace and unsupported flow enum), plus the Professional layer visibility regex.
- Final verified deployment: `dpl_9UTEFBXpNuAKRhJ8YCwSJYbpYw2T`, URL `https://company-001-nj84xdpu0-bhavishyacodzs-projects.vercel.app/`, branch `work/template-factory-foundation-20261111`, commit `d96c45ce0d1c22de757c7fd277f001bd968ce843`, state `READY`.
- Vercel build executed the full `prebuild`: release invariant scripts and Site Studio tests. Site Studio Node test runner reported **336 passed, 0 failed**. Vite production build completed in 4.77s; Vercel reported deployment completed. One bundle-size warning remains: main JS chunk 600.22 kB minified.
- HTTP verification of the preview root returned **200 OK** and the expected Company-001 HTML/assets. This verifies delivery of the entry document, not interactive browser QA or authentication flows.
- Preview only. No production promotion, production branch change, Supabase migration, or Cloudflare deployment.
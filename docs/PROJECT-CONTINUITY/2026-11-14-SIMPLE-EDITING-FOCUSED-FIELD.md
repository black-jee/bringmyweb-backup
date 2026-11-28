# Company-001 — Simple Editing Element-Focused Mode Handover

**Date:** 14 November 2026  
**Branch:** `work/public-performance-loading-20261113`  
**Scope:** Registered Simple Editing package editors only.

## Requested behavior

When a user clicks editable content in the live preview, the editor panel should switch into a focused state and display only the corresponding input. All unrelated editor controls should be hidden until the user selects another preview element or chooses **Show all fields**.

## Source changes

- `src/site-studio/editor/simple-editor-focus.js`
  - Adds `focusSimpleEditorField`, `clearSimpleEditorFocus` and `findUniqueSimpleEditorControl`.
  - Refuses ambiguous text matches and unmatched image clicks instead of guessing an unrelated upload field.
  - Marks the selected label, its descendants, its containing section and the section legend as visible.
  - Preserves the focused-edit banner while switching from one selected field to another.
- `src/site-studio/editor/SereneStudioEditor.jsx`
  - Adds a panel ref and focused-field state.
  - Preview clicks use `findUniqueSimpleEditorControl` to match visible text to a unique text input/textarea/select in the corresponding section. Duplicate/ambiguous matches are ignored.
  - Preview image clicks match image alt text to a unique editor upload control. Unmatched or duplicate image matches are ignored; the code no longer falls back to the first file input.
  - Adds a Show all fields action.
- `src/site-studio/editor/SolsticeRoasteryEditor.jsx`
  - Implements the same focused-field behavior, including the enquiry section ID mapping.
- `src/site-studio/editor/editor.css` and `schema-driven-editor.css`
  - Hide every unselected editor descendant while focused and style the focused-edit banner.
- `tests/site-studio/simple-editor-focused-field.test.js`
  - Adds source-contract assertions for the shared helper, both editors and both stylesheets.
- `docs/SIMPLE-EDITING-AUDIT.md`
  - Records the feature, scope and verification status.

## Behavior and known limits

- A matching preview text value selects the corresponding field in the same section.
- A preview image tries to match its alt text to the editor's upload control preview.
- The user can click another mapped preview element to switch the focused field.
- **Show all fields** restores the complete Simple Editing panel.
- If the preview element cannot be matched uniquely to an editor control, the handler leaves the panel unchanged rather than guessing and exposing an unrelated field.
- Matching uses unique rendered text/value equality or containment. Duplicate values are treated as ambiguous and are not guessed. The helper has focused unit coverage using lightweight DOM-like test doubles; complex nested content still needs browser QA. If necessary, improve the mapping with explicit renderer edit-path metadata in a later isolated change.

## Verification status

- Source files and regression assertions have been committed to the active work branch.
- Automated tests have **not** been executed.
- Release checks and Vite build have **not** been executed.
- Browser, Android and tablet interaction have **not** been verified.
- No Preview deployment has been requested or performed.

## Safety boundaries

- Do not deploy Preview without explicit user approval.
- Never deploy Production or merge into `main`.
- Do not modify Supabase, databases, migrations, RLS, storage, auth or user data.
- Do not use GitHub Actions or CircleCI.
- Do not modify Advanced or Professional Editing.
- Do not reconnect the retired legacy template/editor system.
- Preserve existing save/publish/revision safeguards.

## Next actions

1. Verify the actual branch HEAD.
2. Run `npm run test:site-studio`, `npm run test:release`, `npm run build` and `git diff --check` in an authorized local execution environment.
3. Correct any genuine failures without weakening meaningful tests.
4. With user approval, deploy only to Vercel Preview.
5. Test representative text, buttons, collection items and images in both templates; verify switching focused fields, restoring all fields, live updates, save/reload and mobile keyboard/scroll behavior.
6. Improve element-to-field mapping only where browser QA demonstrates missed or ambiguous mappings.


## Follow-up — contextual section focus and visual refresh

- Added focusSimpleEditorSection to the shared Simple Editing focus helper. A click that does not map uniquely to a text/image field now focuses the entire clicked section, including all of its existing controls. This supports Hero-section-only and enquiry-form-only editing rather than leaving the panel unchanged.
- Unique text/image matches still focus one input only; ambiguous values are never guessed. Clicking another mapped element or section replaces the current focus.
- Refreshed editor.css for the registered Simple Editing editors: expanded desktop preview area, more comfortable contextual panel, modern controls/focus banner, and larger mobile/tablet preview.
- Updated tests/site-studio/simple-editor-focused-field.test.js with source-contract coverage.
- Commits in order: a6f1a77f998c8514026fee1dc3ebd9db658c250f, 6de7404072f71ade4d305b0c9d9b364941ba3535, 1ba968176ad77f8f269b0d5f6100661de1e2e1be, cfcdde026932a76af61b4ee5fda0e50b40fe0aae, d81785d44f3546848a3bbace931f628d0d0fe3cc.
- Verification remains pending: run npm run test:site-studio, npm run test:release, npm run build, and git diff --check; then perform browser and Android/tablet QA. The connected GitHub tools do not provide an authorized private-repository Node/Vite runtime, so no tests/build are claimed.
- No Preview deployment was performed. A separate explicit approval is required before deploying this checkpoint. Production/main, Supabase/database/migrations/RLS/storage/auth, Advanced/Professional Editing and the retired legacy template/editor system remain untouched.

## Follow-up — deterministic element-to-field mapping

- Replaced preview click text/alt-text guessing with deterministic renderer-property mapping. Preview elements expose `data-av-path`; matching editor labels expose the corresponding `data-editor-path`.
- Added shared `findSimpleEditorFields` and `focusSimpleEditorFields` helpers. One click can focus a single field (headline), a related pair (button text + destination, image upload + alt text), or a complete section when the click lands on its blank/background area.
- Both Serene Studio and Solstice Roastery now resolve preview paths to editor controls. CTA clicks select text and link settings; image clicks select the corresponding upload and alt-text controls; section changes replace the previous focus.
- Fixed the enquiry section ID mapping (`sec_enquiry` → `enquiry_form`) in both editors.
- Added stable `data-editor-path` markers to Serene hero/CTA, header CTA, enquiry title/description/submit label, service images and gallery images; Solstice's manifest-driven scalar and collection controls receive their schema paths.
- Updated `tests/site-studio/simple-editor-focused-field.test.js` with path-resolution coverage.
- Verification still pending: run `npm run test:site-studio`, `npm run test:release`, `npm run build`, `git diff --check`, then verify actual clicks in desktop and Android browser. No test/build/interaction pass is claimed yet.
- This is shared editor behaviour for the two currently registered template packages. Future packages can inherit the focus engine, but their renderer paths and editor controls must expose matching path metadata; package-specific content fields still need their own mappings. No Production/main, Supabase/database/auth/RLS/migration, Advanced/Professional Editor or legacy template changes.

## Follow-up — scoped path resolution

- Follow-up hardening: renderer-path lookup is scoped to the clicked section before resolving a field. This is necessary because paths such as `props.title` and `props.eyebrow` are intentionally reused in different sections.
- Serene editor controls now carry stable path metadata across its section text, collections, CTA/link pairs, images, enquiry form and footer. Solstice controls use manifest field paths plus stable collection-item IDs.
- Do not mark the change fully verified until the test suite and build run on this latest branch head.

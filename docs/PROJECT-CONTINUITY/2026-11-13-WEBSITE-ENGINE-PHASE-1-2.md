# Website Engine — Phase 1 and Phase 2 work log

**Date:** 13 November 2026  
**Development branch:** `work/website-engine-phase-1-2-20261113`  
**Base:** Production `main` at `56670246f329157c7638d4f207b132eef2771d4f`  
**Approval scope:** Phase 1 (reliable website foundation) and Phase 2 (reusable section-based template engine) only.

## Safety boundaries

- No Production deployment and no Vercel Preview deployment.
- No Supabase project, schema, migration, RLS, Auth, Storage, or data changes.
- No merge to `main`.
- No GitHub Actions or CircleCI runs were started.
- Legacy template/editor code was not changed.
- Existing Simple Editing save/publish callbacks and document format were retained.

## Implemented on this branch

### Phase 1 — website foundation

- Added a shared public enquiry contact validator that mirrors the database phone-length contract (7–30 characters).
- Serene Studio now validates a supplied phone number before submission while still allowing email-only enquiries.
- Solstice Roastery now validates its required phone number against the same 7–30 character bounds.
- Both public enquiry phone inputs expose native `minLength=7` and `maxLength=30` constraints.
- Added direct tests for email-only, phone-only, trimming, missing contact method, too-short and too-long phone numbers, and Solstice's required-phone rule.

### Phase 2 — reusable section engine

- Added a shared immutable section-order operation with an explicit allowlist of orderable section types.
- Fixed shell sections (such as header, announcement and footer) are excluded from reorder operations.
- Added shared accessible up/down controls with disabled boundary states.
- Integrated the controls into the Serene and Solstice template editors.
- Serene already renders content sections from document order; Solstice now renders its main content sections by the saved Site Document order instead of a hard-coded order.
- Solstice keeps its announcement/header/footer shell positions and keeps the enquiry form inside the contact section.
- Added tests for immutable reordering, boundary behavior, fixed-section protection, invalid inputs, editor integration, and renderer order parity.

## Files changed

- `src/site-studio/renderer/enquiry-validation.js`
- `src/site-studio/renderer/SereneStudioRenderer.jsx`
- `src/site-studio/renderer/SolsticeRoasteryRenderer.jsx`
- `src/site-studio/editor/section-order.js`
- `src/site-studio/editor/SectionOrderControls.jsx`
- `src/site-studio/editor/section-order-controls.css`
- `src/site-studio/editor/SereneStudioEditor.jsx`
- `src/site-studio/editor/SolsticeRoasteryEditor.jsx`
- `tests/site-studio/enquiry-validation.test.js`
- `tests/site-studio/section-order.test.js`

## Verification status

**Tests are authored but have not been executed in this session.** The GitHub connector can read and write repository files but does not provide an isolated local Node/Vite runtime here. No build result is claimed. No browser or Android interaction QA is claimed.

Verification path and limitation:

- Do not ask the user to run Termux or terminal commands. No test/build runner has been invoked in this session.
- GitHub source inspection and authored tests are not proof of execution. No GitHub Actions or CircleCI run is permitted.
- Before requesting any deployment approval, obtain a genuine test/build result through an approved non-deploying environment, then complete desktop/Android interaction QA against an approved non-production backend.
- Verify create → edit → save → reload → preview, required/optional section behavior, and valid/invalid enquiry submissions. Publish only after explicit approval.

Do not weaken tests to get a green result. If the Solstice renderer/editor integration fails compilation or runtime checks, fix it on this branch before requesting any Preview approval.

## Remaining work within the approved phases

- Execute the tests and build in an available local environment.
- Verify create → edit → save → reload → preview → publish flow with the user's approved database/environment; do not write to production data as a test.
- Confirm public enquiries are stored and appear in the correct owner inbox.
- Add section-level duplicate/remove/add only after package manifests define safe default documents and required-section constraints.
- Improve the common editor's structured collection controls so beginners do not need to edit JSON.
- Add responsive visual QA and fix real defects found.
- Update the continuity index and this work log after each verified checkpoint.

## Explicitly not started

- New template categories or new template packages.
- Freeform drag/resize/rotation or arbitrary CSS editing.
- Responsive document overrides.
- Database migrations or schema changes.
- Any deployment or merge.


## Repository inspection checkpoint — 13 November 2026

- The prior recorded checkpoint was `d7f08f0f14851cb1bd838c7117b2064d6dbc659c` at 21 commits ahead of `main`.
- A fresh read-only GitHub inspection resolved the active branch to `13d553de82efc28da7f86a74f328f8db21298b39`; comparison is now 23 commits ahead and 0 behind `main`.
- The current comparison still contains the expected 15 changed application, test and documentation files. No migration, Supabase, Vercel project/configuration, or workflow file is changed.
- The latest inspected commit is documentation-only. No test or build was executed by the GitHub connector; do not treat source inspection as runtime verification.
- No PR was opened. No merge, Preview/Production deployment, database change, GitHub Actions run or CircleCI run was performed.


## Section-management foundation checkpoint — 13 November 2026

- Added `src/site-studio/editor/section-management.js` with immutable add/remove/visibility operations and a state helper.
- New sections are cloned from the package starter document, not assumed manifest `defaultProps`; this matters because the Solstice manifest uses empty `defaultProps` values while its starter document contains the actual content defaults.
- Singleton duplication and unsafe/duplicate IDs fail closed. Required sections cannot be removed or hidden. Optional sections can be removed or toggled. Adding an optional section inserts it before the trailing footer while preserving the relative order of existing sections.
- Added `tests/site-studio/section-management.test.js` for defaults, duplicate prevention, required-section protection, immutable changes, and malformed inputs.
- Not yet integrated into either editor. Both editors currently assume every registered section exists; next step is to make editor field lookup and renderer paths tolerate absent optional sections, then integrate controls package by package.
- Tests/build remain unexecuted. This is source-level work only; no deployment, PR, merge, database operation, GitHub Actions, CircleCI, or legacy editor change occurred.


## Simple Editing improvement checkpoint — 13 November 2026

User narrowed current scope to **Simple Editing only**. Advanced Visual Editing and Professional Editing are out of scope for this task.

- Added reusable `src/site-studio/editor/SimpleEditorSectionNav.jsx` and integrated it into Serene Studio and Solstice Roastery Simple Editing.
- Quick navigation jumps to the matching editor fieldset, scrolls it into view, and moves keyboard focus. Responsive styles support horizontal scrolling on small screens and visible focus states.
- Changed only the two Simple Editing components and their editor styles, plus the new navigation component. No Site Document contract or save/publish callback changes.
- No tests, build, or browser/mobile QA have been executed. Do not claim runtime verification.
- Next: improve the Simple Mode collection controls and save/validation feedback, then perform genuine non-deploying verification when an approved route is available.

- Fixed Serene Studio's Simple Editing status line so it explicitly reports **Unsaved changes** when the document differs from its last saved snapshot; the status is announced politely to assistive technology.

- Removed the duplicate Optional sections control group from Serene Simple Editing; each optional section now has a single visibility toggle in its own editing panel, avoiding conflicting duplicate controls.

# Site Studio Easy Editing — Implementation Audit

**Audit date:** 22 November 2026  
**Repository:** `bhavishyacodz/Company-001`  
**Audit branch:** `work/easy-editing-audit-fixes-20261122`  
**Audit type:** source/documentation inspection plus targeted regression-test additions  
**Release status:** Preview READY for branch head `711fc3a8eb4189ab4aeb1a15af6f4e54528823b1`; automated verification passed; authenticated browser/device QA remains pending.

## Current product decision (authoritative)

Easy Editing is the only active customer-facing editor for this project. It consists of one universal editing engine with two panel contexts: **Element** and **Stack**. The six official template packages share this engine.

Simple, Advanced and Professional editing modes remain paused/hidden from the customer-facing experience. Preserve their source and historical documentation; do not reactivate, redesign or delete them as part of this work. Older mode-count statements elsewhere in this repository are historical and are superseded by this decision.

Keep the implementation beginner-simple. Do not add professional typography/layout controls, animation systems, extra editor modes, complex layer tools, or template-specific editing branches.

## Scope and safety boundaries

- Preview/work branch only. Never merge to `main` or deploy Production as part of this audit.
- Do not change Production Supabase or Testing001 Supabase, schema, migrations, RLS, storage, authentication, or customer data.
- Do not modify the legacy editor/template system.
- Preserve all six package identities, layouts, content, styles and renderers.
- Do not use GitHub Actions or CircleCI.
- A READY Vercel deployment or passing source-contract test is not proof of authenticated browser behavior.

## Audit classification

### Works in source / automated contract coverage exists

- One shared `EasyEditingTemplateEditor` component serves the registered design packages.
- Registry/package manifests and starter documents exist for Serene Studio, Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio and Vibe Card.
- Element and Stack panel contexts exist in the same floating panel.
- Schema-driven field definitions and section-aware `props.*` reads exist.
- Existing typed controls include text, textarea, number, link, email, telephone, select, toggle, colour and image asset.
- Collection item add/edit/remove operations exist, with stable IDs and declared item limits.
- Optional section visibility controls exist.
- Document validation, safe field path handling, undo/redo history, save callback and save-before-publish callback exist.
- Canvas click capture prevents template-owned navigation/actions during editing.
- Responsive panel CSS, safe-area spacing, 16px input styling and the viewport meta policy exist.
- Automated tests inspect the six package starter values, path resolution, viewport policy, selection event interception and source-level editor contracts.

These are implementation findings, not a declaration that every workflow has passed manual acceptance testing.

### Partially implemented / needs end-to-end verification

- Every visible heading, paragraph, button label, image, link and collection field must map to the correct declared schema path in all six packages.
- Stack section switching changes panel context; verify the intended section identity and content in real drafts.
- Floating panel pointer movement and viewport-boundary behavior need real mouse and touch verification.
- Android keyboard/visual viewport behavior remains unverified. Preserve pinch zoom; never use `maximum-scale=1` or `user-scalable=no`.
- Image upload, returned asset URL, preview rendering, save and reopen lifecycle need authenticated testing.
- Collection operations need package-by-package verification, including item-level image fields.
- Undo/redo needs multi-step interaction and save-boundary testing.
- Save → refresh/reopen → publish → public render needs an authenticated real-draft test.
- Desktop, tablet and Android responsive behavior needs manual verification.

### Confirmed implementation gaps / risks

1. **Stale collection snapshot risk:** collection field changes and collection image upload completion previously derived a replacement array from the component's captured `document`. A user edit made while an upload was in flight could be overwritten by the older collection snapshot.
   - Targeted correction on this branch: collection updates now run inside the document controller's functional updater and read the latest document snapshot.
   - Regression test added to ensure the collection upload path uses the shared latest-snapshot updater.
2. **Overlapping upload status risk:** a single upload status key could be overwritten by another upload, causing misleading loading state and early unlock.
   - Targeted correction on this branch: image upload controls are disabled while an upload is active; the active field retains its own uploading indicator.
   - Regression source assertions added.

These targeted corrections still require the full test suite and browser verification.

### Missing / not exposed in current simple experience

- Collection reorder UI is not exposed, although a lower-level move helper exists.
- Collection duplicate UI is not exposed.
- A complete media library, image crop/focal-point editor, rich typography panel and advanced layout editor are not part of the current Easy Editing scope and should not be added without a deliberate product decision.
- Explicit visual treatment for unsupported/non-editable content should be assessed during template QA; do not silently invent editing controls.

## Six-checkpoint acceptance plan

| Checkpoint | Required evidence | Current status |
|---|---|---|
| 1. Selection | Each intended visible editable item selects the correct field in all six templates | Automated source contracts pass; authenticated manual matrix pending |
| 2. Panel | Drag, bounds, Element/Stack, desktop/mobile keyboard and stable viewport | Automated viewport/focus contracts pass; mouse/touch/device QA pending |
| 3. Editing | All declared controls, collection operations and image upload behave correctly | 695 Site Studio tests pass; latest-snapshot and upload-lock regression coverage included; real upload QA pending |
| 4. History and save | Multi-step undo/redo, dirty state, save, refresh and reopen | Automated history/save contracts pass; authenticated end-to-end test pending |
| 5. Publishing | Save-before-publish and public output match saved document | Callback contracts pass; authenticated public-site verification pending |
| 6. Customer QA | Beginner workflow works on desktop, tablet and Android across all six templates | Not completed |

## Verification completed on application source commit `e1547ab441ecc3f6874ddc868a851a54f7e597e4`

- Vercel Preview deployment `dpl_7zjdwAMdwqHCn1WWRicJWVQtfp5M` reached **READY** for exact branch head `711fc3a8eb4189ab4aeb1a15af6f4e54528823b1`.
- Preview URL: `https://company-001-iwo25cb4u-bhavishyacodzs-projects.vercel.app/studio`.
- Release checks passed: Vercel SPA routing, Render routing, seven Site Studio theme-isolation checks, and Supabase Edge Function origin/authorization contracts.
- Full Site Studio Node test suite: **695 passed, 0 failed, 0 skipped** (confirmed from the deployment test summary).
- Vite production build: **passed**, 1,772 modules transformed; output completed successfully.
- Gate 1 source-contract review confirmed all six design templates share the universal Easy Editing engine; package schema object-arrays become typed collection controls; stable item IDs and renderer-registered paths are covered by automated tests. Relevant passing tests include all-six-template starter defaults, all-six-template universal editor entry, collection path resolution, stable IDs, image upload identity, and mobile keyboard viewport policy.
- The first deployment on preceding commit `7da8bb48f8c09948563191fc602f67eddb0f3150` failed because an existing source-contract test still expected the old inline collection updater. The test was corrected to assert the new latest-snapshot updater, and subsequent Preview builds passed.
- Automated source tests are not browser/device acceptance tests.

## Required next verification

1. Open the Preview and perform authenticated manual QA with real test drafts on desktop, tablet and Android.
2. Verify selection, floating-panel movement, keyboard behavior, image upload, collection editing, undo/redo and Save → refresh/reopen.
3. Verify Save → Publish → public website content and unpublished draft privacy.
4. Capture actual evidence and fix only confirmed defects.
5. Inspect branch ancestry before creating any PR: GitHub compare currently reports the work branch as diverged from `main` (2,144 ahead / 5 behind). Do not merge or create a PR until this history is reconciled deliberately.
6. Keep the release Preview-only. Do not promote or deploy Production.

## Evidence discipline

Use these labels in future updates:
- **Implemented:** code is present.
- **Automated-tested:** a test actually ran and passed on the stated commit.
- **Preview READY:** Vercel completed deployment for the stated commit.
- **Browser-verified:** a real authenticated browser/device flow was executed.
- **Customer-ready:** all six checkpoints have passed their acceptance evidence.

Never substitute one label for another.

## Follow-up source audit — schema-derived image controls (22 November 2026)

- A generic schema-adapter edge case was found: automatic image-control detection matched assetId / avatarAssetId but not snake-case equivalents such as asset_id / avatar_asset_id.
- Updated controlForSchema to recognize both camelCase and snake_case asset-ID suffixes. Explicit manifest controls remain unchanged.
- Added a regression test that verifies both snake-case properties resolve to the shared image-asset control.
- Preview commit: 244de267e2c8b93f4ca17d138d04c699848d0bde.
- Vercel Preview deployment: dpl_FmW6FvwfNF1GZx88qn5dadgPP8ov, state READY; URL: https://company-001-db9ciorqo-bhavishyacodzs-projects.vercel.app/studio.
- Release checks passed, including all seven Site Studio theme-isolation checks and Supabase Edge Function origin/authorization contracts. The new snake-case regression test passed. Vercel reported Build Completed.
- No production deployment, database operation, Supabase mutation, PR, merge, or branch-history rewrite was performed.
- Manual authenticated upload/save/reopen/publish, two-account isolation, and physical Android/desktop viewport QA remain open. Automated source tests do not prove those live interactions.


## URL-persistent workspace navigation and loading UX — 22 November 2026

- Workspace screens are represented in the URL query (`page`) rather than only in `history.state`; refresh and direct URL entry can reconstruct the selected screen.
- Site-specific routes carry the project ID. On refresh, the workspace re-queries the site and latest draft with explicit `owner_user_id` filters before restoring editor/preview state. Enquiries are reloaded with the same owner scope. Private draft documents are not stored in browser storage.
- Browser Back/Forward reads the URL as the source of truth and retains the unsaved-editor confirmation.
- Added a branded, accessible loading surface for session restoration, workspace loading, password recovery and public-site entry, with reduced-motion support. Existing auth gates and request timeouts remain.
- Regression assertions were added. They require execution on the exact branch head; this source change is not evidence of passing tests or browser QA.
- Preview-only. Production, both Supabase environments, schema/RLS/migrations/storage/auth configuration/customer data, and legacy editor/template systems remain untouched.

## 22 November 2026 — URL route persistence and loading performance checkpoint
- **Verified Preview:** READY — `dpl_Fs2w7PxvHG4N7XgJ7yWPvxbzsTqm`, source `c041c04d14a617c70879ab81c61426b8666c6c4a`, branch `work/easy-editing-audit-fixes-20261122`.
- **Preview URL:** `https://company-001-git-work-easy-editin-8b54a5-bhavishyacodzs-projects.vercel.app/studio`.
- Workspace screen state is now reflected in the URL (`page`); site-specific routes also include the project identifier. A refresh can re-open the same screen and restore the latest owner-authorized saved draft/enquiries.
- Browser Back/Forward uses the URL as the screen source of truth and retains the unsaved-editor confirmation.
- Loading UX now uses a branded accessible status/progress/skeleton surface with reduced-motion support. Authenticated workspace code downloads in parallel with session verification; account-scoped rendering and requests remain gated. Supabase preconnect/DNS warm-up is optional and non-blocking.
- **Release checks:** 711 Site Studio tests passed, 0 failed; 7 theme-isolation checks passed; Vercel SPA routing checks passed; Render route checks passed; Supabase Edge Function contract checks passed; Vite build completed in 4.61 seconds; Preview deployment is READY.
- **Not yet browser-verified:** authenticated direct-route refresh, unsaved-change navigation, and Android/tablet visual behavior require a real signed-in browser session. This Preview is ready for that QA, not a claim of complete live-user QA.
- Preview-only. Production, both Supabase projects, schema/RLS/migrations/storage/auth configuration/customer data, and legacy editor/template systems remain untouched.


## Customer-readiness Phase 1 source review — 22 November 2026

See the detailed [Phase 1 checkpoint](SITE-STUDIO-CUSTOMER-READINESS-PHASE1-CHECKPOINT-20261122.md).

### Confirmed source correction: dirty-editor Back cancellation

- `SiteStudioWorkspace.jsx` previously restored the current destination URL when a customer canceled Back navigation from an editor with unsaved changes. The visible screen could remain the editor while the address bar pointed elsewhere.
- The workspace now stores the last valid workspace URL in `screenUrlRef`, restores that URL on cancellation, and updates it after accepted popstate navigation and normal workspace history pushes.
- Regression assertions were added to `tests/site-studio/workspace-interactions.test.js`.
- Commits: `ad7236165500cd0efe8ab30ff2e61840d5b5a707` (source), `b5d92dbc48fc1cb295e0f00d4d58a678cc243448` (test).

### Security and privacy findings

- The Site Studio asset bucket is public. Public object URLs can be retrieved by anyone holding the URL, including when an asset is referenced by an unpublished draft. This is documented behavior, not an unverified claim that the bucket is accidentally public. Customer disclosure/consent or private staging architecture remains a launch decision.
- The latest database security status says leaked-password protection is disabled. This requires a supported Auth settings review and explicit approval; no Auth configuration was changed.
- Workspace source uses explicit owner filters, and the security status documents owner-scoped RLS/RPC boundaries. However, isolated two-account cross-owner negative tests and live Storage API upload/download/delete tests remain unverified.
- Production schema readiness remains fail-closed. Do not bypass it.

### Verification boundary

- The source and regression test were re-fetched from GitHub after update.
- Full Node test suite, release checks, Vite build, Preview deployment and authenticated browser/device tests have NOT been run for this checkpoint.
- The previous READY Preview does not contain the new navigation correction.
- Do not label this correction browser-verified or customer-ready until the acceptance tests pass.


### Easy Editing color-mode enhancement — 23 November 2026

- Added a toolbar button to switch the Easy Editing workspace between its existing light lavender appearance and an optional dark appearance. The selected mode is stored locally under a dedicated preference key; if browser storage is unavailable, the toggle still works for the current session.
- Dark styling is scoped to the editor shell, toolbar, and editing panel. The customer website preview is intentionally not recolored, so a customer's chosen template palette remains intact.
- Added automated source-contract tests for the accessible toggle, preference persistence, and preview-theme isolation: `tests/site-studio/easy-editing-color-mode.test.js`.
- Work branch: `work/easy-editing-dark-mode-20261123`, based on audit branch commit `3efbd02b1185a45537dc3889f6005cd9f2b6fe51`.
- **Status: implemented, not yet test-executed or Preview-deployed.** Do not describe the dark mode as verified until the exact branch build and browser/device QA pass.
- No customer site document, template manifest, published website, Supabase setting, Production resource, legacy editor, or `main` branch was changed.


### Easy Editing dark appearance — Preview verification (23 November 2026)

- **Feature:** the Easy Editing toolbar now includes a Light/Dark toggle. The preference is persisted locally in the current browser; storage failure falls back gracefully to a session-only setting.
- **Scope:** dark colors apply to the Easy Editing shell, toolbar and editing panel. The rendered customer website is intentionally excluded and retains its selected template appearance.
- **Regression coverage:** tests/site-studio/easy-editing-color-mode.test.js verifies the accessible toggle, preference key, and preview-theme isolation.
- **Exact Preview source:** 5ecd8146e45f790b47fe7cf28999bce8435685f0 on work/easy-editing-dark-mode-20261123.
- **Vercel Preview:** READY — https://company-001-h8gucb5iu-bhavishyacodzs-projects.vercel.app/studio (deployment dpl_CTVsokaRWSp84Q84wUHApTYzrRPT).
- **Automated evidence on this exact deployment:** 714 tests passed, 0 failed; all 7 Site Studio theme-isolation checks passed; SPA/Render routing and Supabase Edge Function contract checks passed; Vite build completed in 4.61 seconds; Vercel reported Build Completed and Deployment completed.
- **Still required:** signed-in visual QA on Android and desktop, including dark/light toggle, panel controls, keyboard behavior and confirmation that the customer preview remains unchanged. Automated source tests do not replace device/browser acceptance testing.
- **Safety boundary:** Preview-only. No Production deployment, Supabase/database/Auth/Storage changes, main branch update, branch merge, or legacy editor/template changes.


### Loading feedback and theme-toggle discoverability — 23 November 2026

- User feedback confirmed the original dark-mode control was not easy to find. The toggle has been moved out of the crowded Undo/Redo/Save/Publish action group into its own labelled toolbar control, with a persistent visible label on narrow mobile widths.
- Added shared StudioLoadingSkeleton and StudioLoadingState components with card and row layouts, accessible status announcements, responsive sizing, and prefers-reduced-motion support.
- Applied skeleton shimmer states to Site Studio auth/workspace opening, public-site record loading, website list loading, enquiries loading, Advanced Editor and Professional Editor lazy-loading fallbacks, and the first-paint app entry screen. Published-site loading already had its own branded skeleton and remains isolated.
- Existing My Sites loading placeholders now use structured preview/title/body/footer skeleton shapes rather than empty animated blocks.
- Added automated coverage in tests/site-studio/loading-skeleton.test.js and expanded tests/site-studio/easy-editing-color-mode.test.js.
- Work branch: work/loading-skeleton-and-theme-ux-20261123, branched from dark-mode implementation and documentation checkpoint b29a96acad56a1113bc72d2d9f64cbc81e4c6313.
- Verification pending: run full release checks, Site Studio test suite, and Vite production build on this exact branch, then create a fresh Vercel Preview. Android/desktop visual QA remains a separate acceptance step.
- Safety boundary: Preview branch only. No Production deployment, Supabase/database/Auth/Storage mutation, customer data change, legacy editor change, or merge to main.


### Loading feedback and theme-toggle discoverability — 23 November 2026

- User feedback confirmed the original dark-mode control was not easy to find. The toggle has been moved out of the crowded Undo/Redo/Save/Publish action group into its own labelled toolbar control, with a persistent visible label on narrow mobile widths.
- Added shared StudioLoadingSkeleton and StudioLoadingState components with card and row layouts, accessible status announcements, responsive sizing, and prefers-reduced-motion support.
- Applied skeleton shimmer states to Site Studio workspace opening, public-site record loading, website list loading, enquiries loading, Advanced Editor and Professional Editor lazy-loading fallbacks, and the first-paint app entry screen. Existing published-site loading remains branded and isolated.
- Added automated coverage in tests/site-studio/loading-skeleton.test.js and expanded tests/site-studio/easy-editing-color-mode.test.js.
- Work branch: work/loading-skeleton-and-theme-ux-20261123, branched from dark-mode implementation and documentation checkpoint b29a96acad56a1113bc72d2d9f64cbc81e4c6313.
- Verification pending: run release checks, Site Studio tests, and Vite build on this exact branch, then create a fresh Vercel Preview. Android/desktop visual QA remains a separate acceptance step.
- Safety boundary: Preview branch only. No Production deployment, Supabase/database/Auth/Storage mutation, customer data change, legacy editor change, or merge to main.


### Loading feedback and theme-toggle UX — Preview verification (23 November 2026)

- Exact deployed source: 05867c4a3989b6e27cdbefd982e17a79f3aee84e on work/loading-skeleton-and-theme-ux-20261123.
- Vercel Preview: READY — https://company-001-8egnpoq1c-bhavishyacodz-projects.vercel.app/studio (deployment dpl_HR1T3FZbM4sM5d5Z6eJa82Dg29NY).
- Build evidence: all release routing/theme-isolation/Supabase Edge Function contract checks passed; 717 Site Studio tests passed, 0 failed; Vite production build completed in 4.69 seconds; Vercel reported Build Completed and Deployment completed.
- Theme control: visible labelled Dark mode / Light mode button now sits separately from the crowded Undo/Redo/Save/Publish group and retains its text on narrow mobile screens. The customer website preview remains outside the dark theme.
- Loading UI: reusable card and row shimmer skeletons are used for workspace opening, My Sites cards, enquiry lists, published-site record loading, editor lazy-load fallbacks, and first-paint app startup. Motion is disabled for reduced-motion preferences.
- Acceptance still required: signed-in Android and desktop visual QA, including actual toggle visibility/behavior and shimmer layout on slow network. Automated tests and READY deployment do not prove authenticated visual acceptance.
- Safety boundary: Preview only; no Production, Supabase, customer data, legacy editor, or main-branch changes.


### Follow-up fix — duplicate loading and mobile theme visibility (23 November 2026)

- Removed the separate legacy first-paint EntryLoading screen and its unused CSS. Authenticated users now see the single shared Site Studio loading state after the app module loads; published-site visitors use the dedicated published-site skeleton.
- Saved-site thumbnail loading now uses the same shimmer language rather than a second text-only “Loading saved website…” state.
- Reworked the mobile Easy Editing toolbar order: the labelled Dark mode / Light mode control gets its own visible row between status and editing actions, including narrow Android widths. Removed the narrow-screen zero-font-size rule that could hide its label.
- Added/updated regression tests for the single loading entry point, thumbnail shimmer, and mobile theme-control placement.
- This source update is not yet deployment-verified. Create/check a fresh Vercel Preview for the latest branch head before calling it ready. Android visual acceptance is still pending.
- Safety boundary unchanged: Preview branch only; no Production, Supabase, customer data, legacy editor, or main branch changes.


### Follow-up Preview verification — unified loading and mobile theme control (23 November 2026)

- Deployed source commit: 78a95cdecd42ab09f293b836a0fc2701146e46f1 on work/loading-skeleton-and-theme-ux-20261123.
- Fresh Vercel Preview: READY — https://company-001-ofz4ly472-bhavishyacodzs-projects.vercel.app/studio (deployment dpl_5PDzXrzdy5i45MJx74vGME3im12S).
- Vercel completed the release checks and Site Studio test command successfully; Vite production build completed in 4.87 seconds; deployment state is READY.
- The old first-paint loading screen and its CSS have been removed. Authenticated Site Studio now owns its loading state; public published websites retain their dedicated public skeleton. Saved-site thumbnail loading uses a shimmer placeholder consistent with the shared system.
- Mobile toolbar placement: the Dark mode / Light mode pill appears in its own row below the status line and above the Undo / Redo / Edit website / Save / Publish actions. On desktop it remains in the top toolbar between status and actions.
- Automated build verification is complete. Actual signed-in Android visual acceptance is still pending; no claim is made that the button has been visually confirmed on the user's device.
- Safety boundary: Preview only. No Production deployment, Supabase/database/Auth/Storage mutation, customer data change, legacy editor change, or merge to main.

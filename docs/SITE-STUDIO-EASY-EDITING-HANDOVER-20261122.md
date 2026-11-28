# New-chat handover — Company-001 Site Studio Easy Editing

Last updated: 22 November 2026
Repository: bhavishyacodz/Company-001
Active branch: work/best-editing-system-20261121
Work area: Site Studio / independent Easy Editing mode
Safety: preview-only; production and Supabase must remain untouched.

## Copy this entire document as the first prompt in a new ChatGPT conversation

You are taking over the Company-001 Site Studio project. Act as engineering manager and implementation owner. The user is Android-first and not a coder; do repository work yourself through connected tools wherever possible. Keep updates concise and direct. Do not ask the user to run long terminal command lists. Before changing code, read continuity documents and inspect the current branch. Make sound engineering decisions; do not blindly implement suggestions or add feature bloat.

### 1. Mandatory first actions

1. Read DOCUMENTATION.md.
2. Read docs/PROJECT-CONTINUITY/START-HERE.md.
3. Read docs/SITE-STUDIO-EASY-EDITING-PLAN.md.
4. Read this handover fully.
5. Inspect current branch HEAD and working tree state before editing.
6. Read Easy Editing runtime, styles, package registry, manifest adapter, selection resolver, save/upload adapters and tests before further changes.
7. Read both references:
   - reference/simple-editing-panel/REFERENCE-PANEL.txt on branch reference/simple-editing-panel-inbox-20261121.
   - reference/easy-editing-mode-inbox/REFERENCE-EASY-EDITING-MODE.txt on branch work/best-editing-system-20261121.

Do not assume this handover's commit or deployment information is still latest. Verify live GitHub and Vercel state.

### 2. Product goal and user decisions

Company-001 Site Studio is a universal website builder. The user wants a beginner-friendly editor, not a crowded professional tool. There are four independent customer-facing editing modes:

1. Simple Editing
2. Easy Editing
3. Advanced Editing
4. Professional Editing

Easy Editing is the fourth mode. Keep it its own experience. Do not merge it into Simple Editing, rename Simple Editing, or alter the other three modes' user interfaces. Shared lower-level services are acceptable (safe document operations, history, uploads, validation, draft persistence and publish lifecycle), but customer-facing workflows stay distinct.

The user has approved two ways to edit inside the Easy Editing floating panel:

#### A. Element Editing
- User taps/clicks one exact editable element in the website preview.
- The same floating panel shows the matching control for that selected element.
- Examples: heading, paragraph, button/link, image, a field in a card or a supported collection item.
- Selection resolves through renderer data-av-path markers and the universal schema/manifest mapping. No per-template element editors.

#### B. Stack Editing
- Stack Editing is NOT a separate sidebar, page, modal, or workspace.
- It is the second tab/mode inside the same floating panel.
- The panel contains horizontally scrollable section pills/tabs derived dynamically from the active template's manifest/document. Examples where available: Header, Hero, About, Services/Menu, Gallery, Testimonials/Reviews, Contact, Enquiry and Footer.
- Tapping a section selects it, scrolls the website preview to that section when an anchor exists, and displays all safe schema-declared controls for that section inside the panel.
- Optional sections expose their supported show/hide toggle. Do not offer unsafe visibility changes to required sections.
- Section names/order come from active package structure and labels; never hard-code a six-template list or branch on template IDs.
- Repeaters/collections retain stable IDs and use existing safe collection helpers. Do not serialize collections into raw JSON textareas.
- Unsupported fields remain preserved and should be clearly reported as not editable until a safe control exists.

#### C. Movable floating panel
- User explicitly wants to reposition the panel.
- Drag its header on desktop and touch devices.
- Keep it within viewport boundaries. Drag must not start when the user taps a button/input/interactive control in the header.
- Keep the preview as the main workspace; no permanent left/right editing sidebar.
- Toolbar action should only open the editor panel (currently labelled Edit website). The actual Element/Stack choice must remain inside the panel.

### 3. Reference code learnings

Simple Editing panel reference:
- Strong patterns: draggable contextual popover, compact overlay, previous/next section navigation, preview peek, section-specific controls, visibility and persistent selection feedback.
- Avoid copying its fixed sample template data and hard-coded section constants.

Easy Editing reference:
- Strong patterns: schema-driven inspector, section pills, active section controls, repeatable item management, image handling and floating panel presentation.
- Avoid copying niche-specific code paths, fixed assumptions, template-specific editing logic, generic sample content, risky auto-rewriting, QR or copy-generation features.

Use references to understand interaction, not as architecture to transplant.

### 4. Current implementation state

Easy Editing exists as a separate fourth workspace/route and is driven by the active package manifest and renderer. Core files:

- src/site-studio/editor/EasyEditingTemplateEditor.jsx — universal Easy Editing runtime.
- src/site-studio/editor/easy-editing.css — Easy Editing-only styling.
- src/site-studio/SiteStudioWorkspace.jsx — four-mode entry/route integration.
- src/site-studio/packages/registry.js — template package registry.
- src/site-studio/editor/simple-editor-manifest-adapter.js — generates safe field descriptors from package manifests.
- src/site-studio/editor/simple-editor-preview-selection.js — resolves renderer path markers to schema fields.
- src/site-studio/editor/useSimpleEditorDocument.js — shared safe document/history hook.
- src/site-studio/schema/validate-site-document.js — document validation.

Six design renderer files:
- src/site-studio/renderer/SereneStudioRenderer.jsx
- src/site-studio/renderer/SolsticeRoasteryRenderer.jsx
- src/site-studio/renderer/BhavishyaResidencesRenderer.jsx
- src/site-studio/renderer/MaisonVelourRenderer.jsx
- src/site-studio/renderer/LumenFolioRenderer.jsx
- src/site-studio/renderer/VibeCardRenderer.jsx

Easy Editing foundation already has schema-based text/number/link/select/toggle/color/image controls where declared, collection editing, image upload callbacks, optional section visibility, click-to-edit selection, undo/redo, Save and Publish callbacks, validation feedback and safe structured-document updates. It does not allow arbitrary HTML.

All six renderers have editable data-av-path markers. The active template owns its own design, section layout, colours, typography, images and responsive identity.

### 5. Latest two-method floating panel implementation

The branch has just been updated with the requested interaction:

- EasyEditingTemplateEditor.jsx has panel-local Element and Stack tabs.
- Element selection from the canvas switches the panel to Element mode and shows the resolved field.
- Stack tab shows horizontal section pills from the active package manifest and renders that section's editor controls in the same panel.
- Section selection scrolls to sec_<sectionType> where a matching anchor exists.
- Optional sections show a visibility toggle.
- The former separate All Content drawer has been removed from this workflow.
- A single Edit website toolbar action opens the same panel in Stack mode; mode selection itself is inside the panel.
- The panel header is the drag handle; pointer movement is clamped to the viewport. CSS supports mobile/touch presentation.
- Code commits recorded at this checkpoint:
  - JSX initial implementation: b3bac8577ff3580102c8c4ebe2ea0f31ee930d5b
  - CSS: f6fa4d19113dc8aa833104d88b5ed0a1c9a6de5b
  - Final JSX refinement: 8a3435a955d35b6c420c2cd2b60141d73a3ec821 (exact collection-child selection and repeat-drag viewport clamping)
- Documentation commits may have advanced branch HEAD after these code commits. Verify exact branch HEAD.

Honesty note: this new panel work has NOT yet been confirmed by a fresh Vercel Preview build or authenticated visual QA. The previous Preview deployment at https://company-001-23j4y30u7-bhavishyacodzs-projects.vercel.app/studio was READY for older app source commit e032c8321c3ccff5372d45e55941d3c764157bf2. It does not prove the new panel changes are deployed. Never describe that older deployment as containing the new panel until Vercel confirms the latest branch head.

### 6. Six templates and universal rule

The six design templates to preserve and verify:
- Serene Studio
- Solstice Roastery & Bakehouse
- Bhavishya Residences
- Maison Velour
- Lumen Folio
- Vibe Card

One shared Easy Editing runtime must work for every template. Template differences belong in manifest/schema/default document/renderer, not template-specific editor components or templateId conditionals.

### 7. Immediate next tasks — in order

P0 — Verify the source compiles and deploys
1. Compare latest branch HEAD to last deployed app source commit.
2. Open/monitor Vercel Preview for work/best-editing-system-20261121.
3. Inspect full build logs. Require release checks, Site Studio tests and Vite build to pass.
4. If auto-preview did not trigger, trigger a Preview deployment from latest branch commit using the existing linked Vercel project. Never target production.
5. Record exact commit, deployment ID, READY/FAILED state and URL.

P1 — Correctness audit
1. Check section labels/order for each template. Header/Footer should be named naturally; use showcase labels where available.
2. Confirm all document sections are represented, including Header/Footer if they exist in the document, not only showcase slides.
3. Ensure section pills never point to a missing section and gracefully handle missing DOM anchors.
4. Confirm stack editing displays all declared safe controls and uses same save/history state.
5. Confirm collection image upload and ordinary image upload work in both modes.
6. Confirm unsupported field structures are not silently changed.
7. Inspect drag handler: mouse/touch drag, pointer capture, viewport clamping, header buttons excluded, panel remains reachable on narrow screens. Fix overflow/scroll issues.

P2 — Regression and six-template QA
For each of the six templates:
- Open Easy Editing from the fourth mode.
- Use Edit website; confirm floating panel opens in Stack mode.
- Switch to Element mode and tap an editable preview element; confirm exact field mapping.
- Switch back to Stack; tap Header, Hero, a middle content section and Footer where available.
- Confirm preview scrolls to selected section.
- Change text and a collection item; test image upload where supported.
- Toggle optional section visibility and restore it.
- Test Undo and Redo.
- Save, refresh, reopen the same draft and verify persistence.
- Test desktop and Android-sized viewport. Do not claim authenticated interaction tests unless actually performed.

P3 — Documentation and handover
- Update docs/SITE-STUDIO-EASY-EDITING-PLAN.md.
- Update DOCUMENTATION.md.
- Update docs/PROJECT-CONTINUITY/START-HERE.md.
- Keep this handover current with commits, tests, deployment URL/status and remaining QA.
- Do not add features until this panel is stable and the user approves it.

### 8. Strict project safety and scope

- Work only on work/best-editing-system-20261121 unless a new isolated branch is explicitly created and its purpose is recorded.
- Preview-first. No production deployment.
- Do not change production branch main.
- Do not modify production Supabase ref zkzgkovwktljfuuuhivk or Testing001 Supabase ref vctyqqzedytovfsayqae.
- No database schema/migrations, RLS, storage, auth, edge functions or customer-data changes.
- Do not alter the old legacy template/editor system.
- Do not redesign or merge Simple, Advanced or Professional mode.
- Do not remove template content/design or add template-specific editing features.
- Avoid GitHub Actions and CircleCI; use existing Vercel Preview workflow.
- No new paid services or budget assumptions.
- Keep DOCUMENTATION.md and docs/PROJECT-CONTINUITY/START-HERE.md current.
- Do not claim a test, deployment, save, refresh or browser check passed unless the relevant tool or actual observation proves it.

### 9. Working style

The user wants the assistant to make technical decisions, keep the experience simple and deliver real working results. Give brief status updates and a concrete preview link when ready. Avoid unnecessary feature proposals. Ask only when a genuine product decision is required.

Current approval gate: implement the movable floating panel with Element and Stack modes, then let the user inspect and approve it before proceeding further.

Start by verifying latest GitHub branch HEAD and current Vercel Preview build. Do not start a new feature.


### 10. Verified Preview checkpoint — 22 November 2026

- Corrected app source commit: 8a3435a955d35b6c420c2cd2b60141d73a3ec821.
- Vercel Preview deployment ID: dpl_FCjqZkhKBrUeaByf3df7ZNKbRDEg.
- Deployment state: READY.
- Preview: https://company-001-l55ipvoqm-bhavishyacodzs-projects.vercel.app/studio
- Exact source branch: work/best-editing-system-20261121.
- Release checks passed, including 7 Site Studio theme-isolation checks and Supabase Edge Function origin/authorization contract checks.
- Site Studio test prebuild completed without test failures; Vite build succeeded in 3.61s; Vercel reported Build Completed and Deployment completed.
- Final JSX includes exact collection-child selection for Element mode and corrected repeated drag clamping.
- Remaining: authenticated visual review on desktop and Android; inspect both modes, all six templates, touch drag, section scrolling, image/collection controls and save-refresh-reopen. The user must approve the visible experience before further feature work.


## Loading reliability fix — 22 November 2026

- Diagnosed a credible indefinite-loading path in `src/site-studio/SiteStudioApp.jsx`: the initial `supabase.auth.getSession()` restore was awaited without a timeout, so a stalled browser auth/storage lock could leave the app on “Opening your workspace…” indefinitely.
- Added `src/site-studio/auth/session-restore.js` with a 12-second bounded restore. On timeout, Site Studio now exits the endless loading state and presents the sign-in screen with a clear session-restore message; the normal access-resolution checks and auth-listener ordering remain intact.
- Added `tests/site-studio/session-restore.test.js` for successful restore, stalled restore timeout, and timeout cleanup. Updated `tests/site-studio/app-contract.test.js` to enforce the bounded auth path.
- Preview deployment **READY**: `dpl_PLL5g8h8H44YAxqgMnDgpPdmJ4T2`, source commit `0f2d13a388f183364ecc5e36d2d17aefd476ad63`.
- Preview URL: https://company-001-25mnfvcr7-bhavishyacodzs-projects.vercel.app/studio
- The first build attempt exposed one outdated source-contract assertion; the assertion was updated to test the new bounded flow, and the final deployment reached **READY**.
- Automated prebuild/release checks and Site Studio test suite completed as part of the successful Vercel build. Authenticated browser/mobile testing still needs confirmation; no claim is made that the user's exact stuck session was reproduced.
- Preview-only code change. No Production deployment, Supabase project/configuration/data, database/RLS/migrations/storage/auth settings, customer data, or legacy editor/template system was changed.

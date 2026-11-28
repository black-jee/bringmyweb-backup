## Legacy navigation alias resolution — 19 November 2026

- Maison Velour internal links that use legacy semantic anchors such as `#sec_hero`, `#sec_enquiry`, and `#sec_creations` now resolve to the matching section's current stable document ID when that section exists.
- This keeps existing starter links working while allowing a section to carry a new stable ID after future composition operations. Custom safe fragment IDs remain accepted; unsupported external URL protocols remain blocked.
- Header brand, navigation links, header CTA, hero CTAs, and creation-card CTAs use the resolver.
- Added regression assertions for the alias resolver and its key link call sites.
- This remains a compatibility prerequisite, not the document-driven renderer. Fixed semantic JSX branches and CSS ordering remain; the contact/enquiry pair remains composite; Maison Velour remains singleton-only. No section duplication is enabled.
- Exact-commit Vercel Preview deployment `dpl_HR3GMPZw5GyzsBAzddiPNjuyZeVU` is **READY** for source commit `f5acf5af050695362f8e51ef67a2e8e3b8177102`: https://company-001-jj5cjfpof-bhavishyacodzs-projects.vercel.app/studio. Vercel confirms READY; build-log retrieval did not provide a reliable test total or HTTP response in this pass, so neither is claimed. Android visual QA remains pending.
- No Production, database, Supabase, RLS, auth, storage, legacy editor, or Simple Editing architecture changes.

---

## Stable document-ID navigation — 19 November 2026

- Maison Velour internal-link validation now accepts safe fragment IDs matching `#[a-z0-9_-]{1,40}`, rather than only the legacy `#sec_...` naming convention. This lets links point to stable document IDs as section composition evolves.
- External URL allow-list remains restricted to HTTPS, mailto, and tel; unsupported schemes still fall back to `#`.
- Added a regression assertion for the safe anchor pattern and external protocol allow-list.
- This does not implement document-driven rendering or repeatable sections. The renderer still uses fixed semantic JSX branches with CSS ordering; the contact/enquiry pair remains a single composite renderer; Maison Velour remains singleton-only.
- Exact-commit Vercel Preview deployment `dpl_UfzKEEXaNvFMZqv4zgDxXHvj41ku` is **READY** for source commit `34f316870f2969d90902bb12813d9f99af164099`: https://company-001-yzx1nc629-bhavishyacodzs-projects.vercel.app/studio. Vercel reports the deployment READY. Build-log retrieval did not return usable test totals or a reliable HTTP status in this verification pass, so those are not claimed. Android visual QA remains pending.
- No Production, database, Supabase, RLS, auth, storage, legacy editor, or Simple Editing architecture changes.

---

## Maison Velour stable public anchor IDs — 19 November 2026

- Every current rendered section root now uses its document section's stable ID as its actual DOM `id`, rather than a hard-coded semantic anchor ID. This includes both conditional header/hero/footer variants and the nested contact/enquiry pair.
- Existing starter IDs such as `sec_hero`, `sec_contact_info` and `sec_enquiry` are unchanged, so existing default navigation destinations remain compatible. Future generated section IDs can provide distinct anchor targets without deriving IDs from section type.
- Added regression assertions for all current section root anchor bindings and for removal of the old hard-coded IDs.
- This is an anchor-identity prerequisite only. The renderer still has fixed semantic JSX branches and CSS-based visual ordering; repeated section rendering is not implemented, and Maison Velour remains singleton-only. Contact and enquiry remain a paired visual block.
- Verification: exact-commit Vercel Preview deployment `dpl_CeTJAGjgiTnK6d2LkiybuXPD5H89` is **READY** for source commit `f54d8524bd6cfcdeaa8f1044cb5a4df523425e34`. The build ran `node --test tests/site-studio/*.test.js`, release checks completed, Vite built successfully in **4.24 seconds**, and `/studio` returned HTTP 200 at https://company-001-o59ct8426-bhavishyacodzs-projects.vercel.app/studio. The available deployment log excerpt did not expose a reliable final test count, so no total is claimed. This is automated build/route evidence, not authenticated browser interaction or Android visual QA.
- No Production, database, Supabase, RLS, auth, storage, legacy editor, or Simple Editing architecture changes.

---

## Section-root identity decoupled from anchor IDs — 19 November 2026

- Maison Velour now marks every existing rendered section root with `data-av-section-root="true"` in addition to its stable section ID and semantic type. This covers all current renderer branches, including alternate header/hero/footer variants and the contact/enquiry pair (13 root nodes across the conditional branches).
- The editor now locates the clicked section through this explicit root marker instead of relying on `id` values beginning with `sec_`. This separates editor selection identity from public-page anchor IDs, which is a prerequisite for safely introducing per-instance anchor IDs later.
- Regression coverage asserts all 13 current root branches and the new selector. This remains an identity/selection foundation only: renderer output is still fixed semantic JSX with CSS ordering; no repeated sections are enabled, and the manifest remains singleton-only. Contact/enquiry remain coupled.
- Verification: exact-commit Vercel Preview deployment `dpl_8PH2hbF4HGrCTruyZat7dV7Ejz89` is **READY** for source commit `dc8b08ab76d34e81ceb484cee7e85515301d82aa`. Build logs confirm **589/589 tests passed, 0 failed**, and Vite completed in **4.28 seconds**. `/studio` returned HTTP 200 at https://company-001-3l447koy7-bhavishyacodzs-projects.vercel.app/studio. This is automated build and route evidence, not authenticated browser interaction or Android visual QA.
- No Production, database, Supabase, RLS, auth, storage, legacy editor, or Simple Editing architecture changes.

---

## Maison Velour stable identity coverage — 19 November 2026

- Completed the missing stable section identity metadata for the combined contact/enquiry renderer block. The contact wrapper now carries the exact `contact_info` section ID/type, and the nested enquiry card carries the exact `enquiry_form` section ID/type. The renderer passes the two section records from the current document into the combined component; existing fixed anchor IDs (`sec_contact_info`, `sec_enquiry`), enquiry submission behavior, visual markup, and the editor's contact/enquiry adjacency rule remain unchanged.
- Extended `tests/site-studio/maison-velour-stable-section-selection.test.js` to cover all ten registered section types, including the two nested contact/enquiry identities.
- This closes the stable-ID metadata gap for click-to-edit selection, but it does **not** make the renderer iterate section instances in document order: the current renderer still emits fixed semantic JSX blocks and uses flex `order` for visual ordering. Contact and enquiry remain a deliberately paired visual block. Do not enable duplicate sections or claim renderer-instance support yet.
- Verification: Vercel Preview build passed release checks and **589/589 Site Studio tests (0 failed)**; Vite production build completed in **5.56 seconds**. Preview deployment `dpl_Bs2y3k8dhV57X78t7gUGZtprHJrc` is **READY** and `/studio` returned HTTP 200. Preview URL: https://company-001-abqcq73zs-bhavishyacodzs-projects.vercel.app/studio. This is automated build and route evidence, not authenticated browser interaction or Android visual QA.
- Frontend-only; no Production, database, Supabase, auth, storage, migration, RLS, legacy editor, or Simple Editing architecture changes.

---

# Site Studio Template Factory — Learning & Source Audit

**Audit date:** 19 November 2026  
**Repository:** `bhavishyacodz/Company-001`  
**Work branch:** `work/bhavishya-residences-template-20261119`  
**Branch HEAD at audit start:** `10cd19ff42bf06128040a3ab29a7d05ff8b5b8ab` (the audit subsequently added documentation-only commits; application source remains unchanged).  
**Latest deployed application source:** `3b936ced1b406102cc98b9983655863e0edf2d68`

## 1. Current verified Preview state

- Vercel Preview deployment: `dpl_4jAT8piV9FsGiz2mregj9HJddKca`
- Preview: https://company-001-lvpfuqqal-bhavishyacodzs-projects.vercel.app/studio
- State: **READY**
- Build logs: release checks passed; **560 tests passed, 0 failed**; Vite build completed in **5.44 seconds** and transformed 1,738 modules.
- The branch is four documentation-only commits ahead of the deployed application source commit. No application code changed after `3b936ced...` in those four commits.
- This is automated source/test/build/deployment evidence. It is **not** authenticated browser QA, Android device QA, visual parity certification, or a completed save/reopen/publish/enquiry walkthrough.

## 2. Architecture understood

### Native template package
The active system is registry-driven. A package is assembled from:
- manifest and schema/editor descriptors;
- validated JSON default document;
- package-scoped CSS and theme tokens;
- dedicated React renderer;
- dedicated editor or shared editor integration;
- registry metadata and public-renderer registration;
- owner-managed asset IDs and URLs;
- package tests and shared validation contracts.

Relevant source:
- `src/site-studio/packages/registry.js`
- `src/site-studio/packages/template-package-contract.js`
- `src/site-studio/schema/validate-site-document.js`
- `src/site-studio/packages/maison-velour/manifest.js`
- `src/site-studio/packages/maison-velour/default-document.js`
- `src/site-studio/renderer/MaisonVelourRenderer.jsx`
- `src/site-studio/editor/MaisonVelourEditor.jsx`
- `src/site-studio/packages/maison-velour/maison-velour.css`

### Draft and asset lifecycle
- The workspace creates drafts through the existing `create_site_draft` RPC.
- Draft loading and saving use the authenticated, session-bound Supabase adapter and the registered package service.
- Saves carry package identity, schema version, and expected revision; stale revisions are rejected rather than silently overwriting a newer draft.
- Image uploads are project-scoped under `site-studio-assets`, use generated opaque asset IDs, and are referenced from the JSON document.
- Public pages resolve the published package and renderer, read through `get_published_site`, and submit real enquiries through `submit_site_enquiry`.
- The public renderer is separate from the authenticated workspace; preview forms remain inert.

Relevant source:
- `src/site-studio/drafts/draft-service.js`
- `src/site-studio/drafts/supabase-draft-adapter.js`
- `src/site-studio/SiteStudioWorkspace.jsx`
- `src/site-studio/SiteStudioPublicApp.jsx`

### Three editing modes remain separate
- **Simple Editing:** package-specific content/theme controls, click-to-select mapping, repeatable collections, section controls, image upload, save/publish.
- **Advanced Visual Editing:** generic renderer-path selection, inline text edit, layers, visibility/lock, groups, drag/resize/rotate, undo/redo, and per-viewport element metadata.
- **Professional Editing:** separate schema-backed editing contract, selection and section operations; Maison Velour currently declares element geometry as read-only.

Simple Editing must remain intact while the other modes are improved.

## 3. Maison Velour source inventory and implementation

The existing source audit records the supplied page as containing:
- announcement bar and sticky navigation;
- hero;
- about/statistics;
- three offering cards;
- three-image gallery;
- testimonials;
- contact details;
- enquiry form;
- footer.

The native package manifest and starter document contain matching section types: announcement, header, hero, about, creations, gallery, testimonials, contact_info, enquiry_form, and footer.

The recorded source audit also notes eight remote image references, Google Fonts, and source-side form JavaScript. The native renderer maps the enquiry to the platform callback rather than executing source JavaScript.

Implemented and source-verified:
- native React package and public renderer;
- five Maison Velour palette presets;
- custom color overrides and heading/body font choices;
- five pre-selection palette choices in the full preview, using a temporary document copy and no draft/database write;
- dedicated Simple Editor with click-to-select, content/collection fields, image upload, section controls, and save/publish callbacks;
- public enquiry form with preview-safe disabled state;
- owner dashboard backed by owner/project-scoped `site_enquiries`;
- client-side enquiry search, creation-type/contact filters, newest/oldest sorting, reset and empty states.

Dashboard limits are intentional and must remain honest: the current persisted contract has no reviewed enquiry status field or order/payment/inventory system. Do not invent those features or make database changes without exact approval.

## 4. Confirmed gaps that prevent completion

### A. Device preview is a width simulation, not a real viewport
The full template preview, Maison Velour Simple Editor, Advanced Editor, and Professional Editor narrow a DOM frame to desktop/tablet/mobile widths. Their package CSS still evaluates viewport-based `@media` rules against the outer application/browser viewport. For example, the Maison Velour package uses an 820px breakpoint.

Consequences:
- on desktop, selecting a 390px mobile frame may not activate the template's mobile media rules;
- on a phone, selecting desktop/tablet may still activate the phone's outer-viewport media rules;
- tablet/mobile comparisons are therefore not reliable.

The gallery thumbnail is a separate fixed desktop iframe and does not solve the full-preview/editor viewport problem. A shared true-viewport preview architecture is required, including a safe selection/edit message bridge for editors.

### B. Advanced Editor geometry is not applied by the Maison Velour public renderer
Advanced Visual Editing stores element transforms/sizes in `document.metadata.advancedEditor` and applies them directly to DOM nodes inside its own editor canvas. The current `MaisonVelourRenderer.jsx` and `SiteStudioPublicApp.jsx` do not read or apply that metadata.

Therefore the persisted geometry metadata is not proven to affect private preview or the published website. The same shared-renderer parity must be reviewed for any package/layout capability that stores editor-only metadata.

### C. Contact and enquiry are separate document sections but one rendered block
The manifest/default document represent `contact_info` and `enquiry_form` separately. The Maison Velour renderer combines both in one `EnquiryForm` block and assigns the outer block's order from `contact_info`. Simple Editing deliberately keeps the form immediately after contact details, but generic Advanced Editor section reordering can move the two document sections independently.

This can make document order differ from visible output. The renderer/editor contract needs an explicit paired-section rule or separate renderable blocks with stable ordering.

### D. Contextual inspector is only partially contextual
Simple Editor maps a clicked `data-av-path` to one editor field path and hides the other fields. Examples:
- clicking a CTA label selects the label field but hides its destination field;
- clicking an image selects its asset field but hides its alt-text field.

There are no complete selected-element groups for related controls such as button label + destination + style, image + alt text + crop/focal position, or heading text + typography. Advanced Editor's inspector is section/schema-oriented rather than a complete Canva-style selected-element control group.

### E. Importer archive has a catalogue-count inconsistency
The Import HTML workspace action and gallery entry are hidden, and `createSite` blocks new imported drafts. The package remains registered so existing imported drafts can still render/reopen. This preservation is intentional.

However:
- the registry metadata still marks `tpl_imported_website_v1` as `active`;
- the gallery manually filters it out;
- My Sites template counts use the unfiltered registry list, so the archived importer is still counted as available.

The archive lifecycle should use one central availability/status rule while retaining `getSiteStudioTemplate` access for existing drafts. Do not delete the renderer/package while existing imported drafts may depend on it.

### F. Shared product contracts are not yet universal
- Maison Velour's palette controls are package-specific; a universal manifest-driven theme contract is not implemented.
- Maison Velour's enquiry dashboard is the first package-specific dashboard, not a reusable manifest-driven owner-dashboard capability engine for all templates.
- The intake MD is an operating specification, not an active automatic HTML/ZIP-to-native-React conversion engine. The HTML importer is paused.
- A formal per-template Conversion Quality Report/automated visual comparison pipeline is not yet implemented.

### G. Exact original-source comparison is still limited
The repository contains a source inventory/audit, but the literal original Maison Velour HTML/CSS/JS source was not available in the current branch or accessible continuation context during this audit. Do not claim exact pixel parity, exact asset identity, or complete interaction parity until the literal source/assets are available for direct comparison.

## 5. Verification coverage gap

The current Vercel build runs Node-based source/contract tests and a production Vite build. For example, `tests/site-studio/maison-velour.test.js` verifies manifest/document validation, registry wiring, source markers, theme CSS scoping, contextual-selection wiring, owner query filters, and safe preview form behavior.

The responsive test checks that a CSS media query exists; it does not verify that a selected simulated viewport actually activates that breakpoint. These tests do not replace:
- browser-level interaction tests;
- authenticated Testing001 draft creation/save/reopen/publish checks;
- real owner-storage image upload checks;
- public enquiry submission checks;
- screenshot comparison at true desktop/tablet/mobile viewport widths;
- Android touch/keyboard/accessibility review.

Do not mark these layers complete without performing them.

## 6. Recommended implementation order after the learning checkpoint

1. Build a true responsive viewport engine shared by full preview and all editing modes.
2. Make Advanced/Professional layout metadata render consistently in editor canvas, private preview, and published public pages.
3. Resolve the Maison Velour contact/enquiry paired-section ordering/rendering contract.
4. Upgrade contextual selection to grouped, element-specific controls, including image alt/crop, CTA destination/style, and typography.
5. Centralize archived package lifecycle/counting without breaking existing imported drafts.
6. Design reusable manifest-driven theme and owner-dashboard capability contracts.
7. Add a per-template Conversion Quality Report and browser/screenshot/interaction verification.
8. Compare against the literal original Maison Velour source and assets before signing off visual fidelity.

Do not start another reference template before Maison Velour has passed the agreed acceptance gates and the user approves the next step.

## 7. Safety and release boundaries

- Preview branch only: `work/bhavishya-residences-template-20261119`.
- Production `main` and Production Supabase remain untouched.
- No Testing001 migration, schema, RLS, auth, storage-policy, or data mutation is authorized by this audit.
- No GitHub Actions or CircleCI.
- The importer remains paused.
- No legacy template/editor changes.
- This audit changed no application code, database, Supabase state, or deployment.


## 8. Learning assessment correction — pre-selection preview and palette exploration

**User requirement clarified during the 19 November learning assessment:** template discovery is an interactive design-exploration step, not merely a thumbnail, passive preview, or a direct "Use template" action. The customer must be able to inspect the complete website and experiment with the supported colour palettes before choosing it.

### Required default customer experience

1. Browse the template gallery and open the complete preview before creating a draft.
2. Render the actual registered template renderer with realistic starter content and assets.
3. Where the package declares supported theme presets, expose those palettes in the full preview. Do not invent palette controls for packages that have no theme contract.
4. Let the customer switch palettes and see the whole rendered website update immediately: page/background surfaces, text, headings, buttons, cards, borders, forms, accents, and other themeable areas.
5. Provide a clear return-to-original/default-palette action.
6. Provide real Desktop, Tablet, and Mobile preview modes. These must use actual viewport semantics; changing only a container width is not sufficient.
7. Keep preview exploration ephemeral. Changing a palette in preview must not mutate the registered default document, create a draft, write to the database, or affect another customer's template.
8. When the customer explicitly chooses **Use this template**, carry the currently selected preview palette into the newly created draft's document. Do not silently revert to the package default.
9. After draft creation, the selected palette must remain editable and must render consistently in Simple Editing, Advanced Editing, private preview, and the published public website.
10. Verify keyboard/touch operation, active-palette indication, readable contrast, and that all palette controls have clear accessible names.

### Source verification and current gap

Source inspected on branch `work/bhavishya-residences-template-20261119`:

- `src/site-studio/SiteStudioWorkspace.jsx` maintains `previewThemePreset`, shows five Maison Velour preset choices in the full preview, and creates a temporary `previewDocument` with the selected preset. This confirms that pre-selection palette experimentation already exists for Maison Velour.
- The same preview toolbar currently exposes Desktop and Mobile only; Tablet is missing.
- The **Use this template** action currently calls `createSite(selectedTemplateId)` without passing the temporary `previewDocument` or selected palette. The draft creation function therefore falls back to the registered `defaultDocument`. The palette the customer tried is not reliably carried into the draft.
- The current preview frame is still a width simulation rather than an isolated true browser viewport. A palette preview can be visually useful while the device breakpoint preview remains inaccurate.

### Status — do not overclaim

- **Implemented in source:** Maison Velour full preview, five palette choices, immediate temporary-document palette rendering, and no draft/database write merely from palette experimentation.
- **Incomplete:** transfer of the selected palette into the created draft; Tablet preview; true viewport behavior; browser/device verification of palette coverage, contrast, and selection-to-draft continuity.
- **Not universal:** palette exploration is currently package-specific to Maison Velour. Future packages should expose palette choices only through a validated package theme contract.
- **Required acceptance test:** choose a non-default palette in full preview, inspect it at Desktop/Tablet/Mobile, press **Use this template**, open the created draft, and verify the same palette remains selected and is consistent in all editing modes, private preview, and published rendering. Also verify that leaving preview without choosing creates no draft and changes no registered starter data.

This requirement is part of the permanent template-conversion learning. A future chat must proactively include it in the intake and acceptance checklist; the user must not need to remind us.


## 9. Bhavishya Residences package — source-fidelity learning checkpoint (19 November 2026)

### Current branch and release evidence

- Branch HEAD when this checkpoint was first written: `bf764927e9f305eeda8ab8f1c252e107c8c2d76f`. The subsequent learning-documentation updates are also documentation-only; current branch HEAD is `aff5507ffede114d68319e5324cffcad4019951e`. Latest application source remains `3b936ced1b406102cc98b9983655863e0edf2d68`.
- Vercel Preview deployment `dpl_4jAT8piV9FsGiz2mregj9HJddKca` is still READY at https://company-001-lvpfuqqal-bhavishyacodzs-projects.vercel.app/studio, built from `3b936ced...`. Build logs recorded 560/560 Site Studio tests and a successful Vite build.
- The native package `tpl_bhavishya_residences_v1` is registered with a manifest, starter document, scoped CSS, React renderer and Simple Editor. Its manifest and starter document validate, and `tests/site-studio/bhavishya-residences.test.js` checks package registration, validation, scoped CSS and source-level editor/renderer contracts.
- These are package/source/test/build checks only. They do not establish browser interaction, source fidelity, exact asset identity, or complete customer-flow behavior.

### What the available original source actually establishes

The original material available in the prior conversation was incomplete rather than a complete HTML/CSS/JS project with all assets. The recoverable fragment described an FAQ accordion and a VIP registration modal with close/backdrop/Escape behavior, name/phone/email/configuration fields, a preview slot, generated `AUR-######` pass ID, confirmation details, dossier email/WhatsApp notifications, and a copy-pass action. The complete original source and asset set were not available for a full section-by-section or pixel comparison.

### What the current native package implements

- The package currently renders announcement/header, hero, vision/about, highlights, residence cards, gallery, FAQ, contact, enquiry form and footer.
- FAQ uses native `details/summary` disclosure behavior.
- The enquiry form calls the platform's real `onSubmitEnquiry` callback, validates the phone field, and shows success only after the callback resolves. In preview it is disabled.
- The package editor exposes structured content fields, collection editing, section visibility/order controls, image uploads and a live renderer preview.
- Package CSS is scoped under `.bhavishya-residences` and includes 900px/600px media queries.

### Fidelity gaps and safe behavior distinction

- The current package does **not** implement the described VIP registration modal, generated VIP pass ID, copy-pass action, dossier email, WhatsApp alert, or preview-slot reservation workflow.
- The current enquiry callback is not equivalent to those original behaviors. Do not describe it as email/WhatsApp delivery, VIP registration, pass issuance or booking confirmation. Do not generate a fake pass or claim an external notification was sent.
- The renderer currently uses fallback remote Unsplash images when uploaded asset IDs are absent; this is not proof that the original site's exact images were preserved.
- The package is a native editable reconstruction from incomplete fragments, not a verified exact HTML-to-template conversion. Do not mark source fidelity complete or use this package as proof that arbitrary supplied websites can be converted perfectly.
- The prior source fragment's original interaction details are part of the intake checklist, but implementation of any external notification or booking behavior requires a real supported integration and explicit product decisions; no database or external-service changes are authorized by this learning checkpoint.

### Learning status

- **Learned:** how this package is registered, validated, rendered, edited, styled, and connected to the existing enquiry callback.
- **Verified in repository/tests:** manifest/document validation, registry wiring, scoped CSS contract, editor/renderer source markers, and the recorded Preview build/test result.
- **Not verified:** visual fidelity against the complete original, exact image matching, real browser/mobile behavior, modal/pass/notification workflow, and authenticated save/reopen/publish/enquiry lifecycle.
- **Pending:** a complete source-and-asset inventory if/when the complete original project is available; a behavior-by-behavior comparison; explicit decisions for any unsupported external-service behavior; browser/device and authenticated lifecycle QA.

This package is separate from the Maison Velour reference-template acceptance track. Do not confuse a successful package build with completion of the universal Template Factory or with exact conversion fidelity.


## 10. My Sites website-cover rendering and Ready-Made Website Parts Library — 19 November 2026

### My Sites cover finding

Source inspection found that the Template Gallery already renders each registered package's real renderer and starter document in a sandboxed iframe. My Sites did not use that mechanism: `StudioSiteCard.jsx` rendered a decorative browser mock-up, while `loadSites` fetched only project metadata (`id,name,slug,status,updated_at`). It did not load a saved draft document for the card. Therefore the My Sites cover could not represent the customer's actual website.

### Source implementation added on the active branch

- Added a lazy, per-card saved-document loader. It queries the latest draft ID scoped by both `project_id` and authenticated `owner_user_id`, then loads the package-validated document through the existing revision-aware draft adapter.
- Resolves the registered package renderer and the project's existing asset URLs; renders the saved document into a sandboxed, non-interactive iframe using the package's registered CSS and approved Google Fonts stylesheet.
- Keeps cards lightweight by loading only when the thumbnail approaches the viewport. Includes loading and unavailable states; it does not substitute a fake site design when loading fails.
- Replaces the decorative My Sites cover with this saved-design preview. The gallery's starter-template preview remains separate and unchanged.
- No database schema, RPC, migration, RLS, storage policy, Production, legacy editor, or deployment changes were made.

Relevant implementation:
- `src/site-studio/SiteStudioWorkspace.jsx` — lazy preview component and owner-scoped latest-draft loader.
- `src/site-studio/refresh/StudioSiteCard.jsx` — saved preview surface.
- `src/site-studio/site-studio-app.css` — isolated cover iframe styling.
- `tests/site-studio/workspace-interactions.test.js` — source-contract regression assertions.

### Verification boundary

- The first exact-commit Preview build exposed a stale regression assertion: the workspace loader existed, but StudioSiteCard.jsx still rendered the decorative cover instead of mounting the preview component. The failing test correctly stopped that build.
- Fixed the card integration by mounting the Preview component inside the existing cover surface and retaining the browser/status overlay.
- The subsequent exact-commit Preview completed successfully: **560 Site Studio tests passed, 0 failed**; release checks passed; Vite production build completed in **5.32 seconds**; Vercel Preview state **READY**.
- Preview URL: https://company-001-h60o6pmnq-bhavishyacodzs-projects.vercel.app/studio
- Deployment ID: dpl_DcGUywMzmK9jnrqCtB7wCysxixJ6
- Deployed source commit: 7737b2bc20ffb79b22f0327e6e9a8c91c040cfb2
- This is automated test/build and deployment evidence. Authenticated browser workflow, actual saved-draft/asset rendering, and physical Android QA have **not** been performed. Keep acceptance pending until those are verified. Do not claim full runtime acceptance from a passing build.

### Ready-Made Website Parts Library — product requirement clarified by the user

The earlier BGMI comparison was only an analogy and is not part of the product requirement. The actual request is a customer-facing library of ready-made website sections and design components. Customers should be able to browse finished options, preview them, add/replace/reorder/remove them on a page, and customize their content and supported settings. They should not need to design every section from scratch or be limited to the exact section layouts bundled with one whole template.

The library should offer ready-made choices such as:

- Header/navigation sections with multiple ready-made layouts.
- Hero sections with different image, text and split-layout arrangements.
- About, features, services, statistics, testimonials, galleries, FAQ and contact sections.
- Product, service, team, pricing and portfolio card/grid layouts.
- Ready-made CTA/button styles and banner strips.
- Background, surface, border and typography style combinations.
- Footer sections and other reusable page sections.
- Instant whole-page preview; add, replace, reorder and remove actions; undo/reset; responsive review.

This must be a **schema-backed reusable section/component library**, not arbitrary HTML injection or uncontrolled CSS. Each ready-made option must declare its type, compatibility, editable fields, required content, responsive behavior, asset slots and renderer support. The customer should be able to preview an option before adding it and see the whole page update immediately. Added parts must become normal editable content in the same safe document model used by Simple Editing, Advanced Editing, private preview and publishing. Existing Simple Editing must remain intact.

**Status:** Requirement captured and architecture learning pending. No reusable ready-made sections library, section-variant catalogue or add/replace/reorder workflow has been implemented by this checkpoint. First map existing manifest/document/renderer/editor capabilities and define a reusable section contract; do not present the feature as already available.


## 11. Ready-Made Website Parts Library — existing architecture assessment

### What the repository supports today

- A template package manifest owns a fixed list of section types. Each definition declares a stable type, required/singleton flags, a props JSON schema, default props and editor field descriptors.
- The current package manifests inspected (Serene Studio and Maison Velour) declare their sections as singleton sections. Repeated content exists inside typed collections such as service cards, gallery items, statistics and testimonials; those are not independent page sections.
- `validateSiteDocument` only accepts section types declared by the active package manifest. It rejects unknown types and duplicate instances unless a definition explicitly declares `singleton: false`. It validates section props against that package's schema and enforces required sections during publish.
- Package renderers are bespoke React implementations. They explicitly select/render known section types and own their markup/CSS. The registry resolves whole template packages (manifest, starter document, renderer and editor); it is not a catalogue of reusable section variants.
- There is no shared section catalogue, section-variant identifier, add-section operation, cross-package compatibility declaration, or library UI in the inspected implementation.

### Architectural conclusion

The current model is **template-package-first**, not **reusable-parts-first**. A customer cannot currently take a hero from one ready-made design, add a feature grid, swap a footer, and combine those pieces as independent choices unless the active package already exposes the exact section types and the renderer knows how to render them. Existing package manifests must not be mistaken for a shared parts library.

### Correct product shape

Treat the feature as two related libraries so the customer can find the exact ready-made part they need:

1. **Sections Library:** complete ready-made page blocks such as Header, Hero, About, Features, Services, Statistics, Product/Service Cards, Gallery, Testimonials, FAQ, Contact, CTA Banner and Footer. Each option is a finished section layout with sample preview and editable content. Customers can add, replace, duplicate where supported, reorder, hide/show and remove sections.
2. **Design Styles Library:** reusable styles for buttons, cards, backgrounds/surfaces, borders, typography pairings and other component treatments. These are applied to a selected supported element/section or to declared theme tokens; they are not incorrectly modelled as full page sections.

Both libraries must update the full page preview immediately. The selected parts become normal validated document data and must survive save/reopen, Simple Editing, Advanced Editing, private preview and public rendering.

### Initial reusable contract — implemented; catalogue and customer UI pending

Target catalogue entries should declare: stable `partId` and version; category; semantic section/component type; visual `variantId`; title/description/thumbnail; renderer key; default document fragment; JSON schema; editable-field descriptors; compatibility requirements/capabilities; required content; asset slots/purposes; responsive behavior; theme-token requirements; and safe migration/version policy.

The first code increment now exists at `src/site-studio/parts-library/part-contract.js`. It validates data-only section/style definitions, semantic type and style targets, versioned IDs, schema-constrained default props, compatibility declarations, and builds a duplicate-safe registry with package-compatibility filtering. Focused tests are in `tests/site-studio/ready-made-parts-contract.test.js`. The current increment intentionally does not execute renderer code or accept HTML/CSS payloads.

Each template package should opt into a declared set of supported semantic section types and style capabilities. The catalogue must filter out incompatible options rather than showing choices that cannot render correctly. A renderer registry should resolve the exact `(semanticType, variantId)` implementation; no arbitrary HTML/CSS strings or remote executable templates are allowed.

Section insertion/replacement/reordering/removal should be implemented as validated immutable document operations with stable IDs, required-section protection, singleton rules, compatibility checks and one-step undo transactions. A section should only be removable if the package contract allows it; required navigation/contact/footer behavior must not silently disappear. Existing packages should opt in incrementally through adapters, not be mass-converted in one risky change.

### Safe implementation sequence

1. Finalize semantic section taxonomy and the distinction between section layouts and design styles.
2. Initial versioned part definition/registry validation and compatibility filtering are implemented and covered by focused tests; review and extend the contract as renderer and content requirements become concrete.
3. Add an explicit allow-listed renderer registry and a small real catalogue, then build a read-only catalogue and isolated part preview against one deliberately selected reference package.
4. Add safe document operations for insert/replace/reorder/remove/duplicate, with unit tests and undo behavior.
5. Add the customer-facing Sections and Styles library UI with instant whole-page preview.
6. Integrate package renderer support incrementally; preserve Simple Editing and the current package contracts.
7. Verify save/reopen, editor parity, private/public rendering, responsive behavior and asset ownership before expanding to other packages.

**Status:** The first validated contract, allow-listed renderer registry, four-part Maison Velour catalogue, isolated part previews, and an additive Sections Library panel in Maison Velour Simple Editing are implemented. Customers can choose Hero, Header or Footer and apply a ready-made variant; the operation changes only the declared `layoutVariant` field and preserves their existing copy, links, uploads, section order and visibility. The selected variant is rendered by the actual Maison Velour renderer and keeps click-to-edit data paths. Exact-commit Preview is READY at https://company-001-7zjqgjc5q-bhavishyacodzs-projects.vercel.app/studio (`dpl_5SVdiEkVwsBiqaJESNtytfmaroCz`, source `739c8bc650e16754ddecd80c446502d55a34f493`). Release checks passed, all 579 Site Studio tests passed, and Vite build completed in 7.47s. This is currently Maison Velour-only. Design Styles library, additional package adapters, undo transaction support, authenticated browser QA and Android visual QA remain pending.

### Follow-up hardening — immutable snapshots and element-style compatibility

The part registry now snapshots catalogue data before storage and deeply freezes the stored snapshot, so later mutation of the source object cannot silently alter a registered part. Element-target styles are hidden unless the package explicitly declares the target under `manifest.partsLibrary.elementStyleTargets`; theme-token styles are checked against declared theme tokens. The focused test file now contains nine tests, including these compatibility and immutability cases.

The first attempt at this hardening exposed a real failing regression test because the intended snapshot implementation had not been applied to the registry storage block. That defect was corrected and the next exact-commit Preview passed. Latest source: `86820ac244c6f1e420167a8013ac28890bf7745f`; Preview READY: https://company-001-jbsgkyjt8-bhavishyacodzs-projects.vercel.app/studio (`dpl_DVGqFLz3zobeWZQeYPAXcs6hwaVV`). Release checks and the Site Studio test command passed; Vite build completed in 4.75s. No exact total test count is claimed from the available deployment log excerpt.


## 12. First usable Ready-Made Sections Library — Maison Velour reference implementation — 19 November 2026

### Implemented in the active work branch

- Added an allow-listed renderer registry in `src/site-studio/parts-library/renderer-registry.js`; catalogue records resolve only application-owned renderer components.
- Added four versioned, schema-validated Maison Velour section parts in `src/site-studio/parts-library/maison-velour-catalogue.js`: Editorial Split Hero, Centered Story Hero, Classic Studio Header and Editorial Footer.
- Added reusable preview renderers in `MaisonVelourPartRenderers.js` and a shared `ReadyMadePartPreview.jsx` wrapper.
- Added declared `layoutVariant` properties to Maison Velour header, hero and footer section schemas. Existing documents without a variant continue using the original renderer markup.
- Added `applyReadyMadeSectionPart` in `document-operations.js`. It validates the part and package compatibility, requires exactly one matching section, changes only `props.layoutVariant`, validates the resulting document and returns a detached copy. Existing content, links, asset IDs, visibility and section ordering are preserved.
- Added a Ready-made sections panel to Maison Velour Simple Editing with Hero/Header/Footer filters, visual part previews and a Use this design action. The existing Simple Editing field controls, save/publish actions and click-to-edit flow remain available. Variant renderer elements retain `data-av-path` mappings.
- Added contract, renderer, document-operation and editor-integration tests.

### Verification

- Exact-commit Vercel Preview READY: https://company-001-7zjqgjc5q-bhavishyacodzs-projects.vercel.app/studio
- Deployment: `dpl_5SVdiEkVwsBiqaJESNtytfmaroCz`
- Source commit: `739c8bc650e16754ddecd80c446502d55a34f493`
- Release checks: passed.
- Site Studio tests: 579 passed, 0 failed.
- Vite build: passed in 7.47s.

### Still pending — do not overstate completion

- The Sections Library is currently implemented for Maison Velour only; it is not yet a universal catalogue across all packages.
- Design Styles (button, card, background, typography and border treatments) do not yet have a customer-facing library or apply operations.
- No general insert/remove/duplicate/reorder of new semantic sections exists yet. Current action changes the layout variant of an existing compatible singleton section.
- Undo/redo transaction integration, authenticated browser testing, actual saved-draft browser verification and Android visual QA remain pending.
- No production deployment, Supabase schema/RLS/auth/storage change or legacy editor change was made by this feature work.


## Safe section composition foundation — 19 November 2026

## Ready-Made Section Composition Foundation — 19 November 2026

- Added `src/site-studio/parts-library/section-composition.js`: a package-scoped adapter and immutable, schema-validated insert, replace, duplicate, remove and reorder operations.
- The adapter reads registered package manifests and starter documents, preserves stable section IDs, remaps nested collection IDs on insert/duplicate, preserves asset references on duplication, protects required sections and caps documents at 40 sections.
- Repeatability is opt-in only: a package section must explicitly declare `singleton:false`. Maison Velour currently declares all sections singleton and its renderer resolves sections by semantic type, so adding/duplicating sections remains deliberately disabled until renderer/editor integration is completed.
- Added focused coverage in `tests/site-studio/ready-made-section-composition.test.js`. The code is committed on the isolated work branch for Preview verification; no local test run or deployment is claimed yet.
- The operations return detached document snapshots (or the original document for a no-op), which supports a later undo transaction layer. Undo/redo itself is not implemented.

- Added `applyReadyMadeSectionPartToSection(document, sectionId, part, manifest)` so a package that supports repeated sections can apply a design to one instance by stable ID. The existing semantic-type helper remains backward-compatible for Maison Velour Simple Editing.
- Added a targeted-application regression test using a repeatable test manifest; this does not enable repeated Maison Velour sections in production.


## Stable section targeting follow-up — 19 November 2026

Maison Velour now carries stable section identity metadata from rendered section roots into the editor selection state. The editor's section field updates, nested collection updates, visibility/order actions, and ready-made design variant application resolve the selected section by ID, avoiding broad same-type updates. A regression test guards these contracts.

This is not the completed renderer refactor. Maison Velour's current renderer still composes one fixed instance per semantic type, and the package manifest remains singleton-only. Repeated sections must remain disabled until the full renderer iterates document sections in order, per-instance content and IDs flow through each renderer, the enquiry/contact relationship is preserved, and all preview selection/editing tests pass. Full test suite/build and visual/browser/mobile QA are pending.


---

## 13. Maison Velour deep audit — renderer, editor, preview and saved-site lessons — 19 November 2026

### Defects confirmed and corrected

- **Visibility parity:** the native renderer did not consistently honor the Header enabled flag, Contact Details and Enquiry Form were coupled, and Gallery/Testimonials still used inline controls rather than the shared visibility control. The renderer now conditionally renders each visible section independently, and Simple Editing has a visibility control for all ten semantic sections.
- **Ready-made hero content loss:** both ready-made hero renderers previously omitted the customer's uploaded Hero image; the variants also omitted some secondary CTA/badge content. The renderers now receive the asset URL map and fallback image, display the stored artwork and alt text, and retain optional CTA and badge content.
- **Ready-made navigation truncation:** the classic header rendered only the first three navigation items despite the schema allowing up to twelve. It now renders the complete collection and wraps navigation at narrow widths.
- **Ready-made footer mismatch:** the editorial footer previously ignored the customer's `paletteVisible` setting and theme tokens. It now receives the active palette and respects the saved visibility option.
- **Single-card contact layout:** independent visibility could leave a single visible contact/enquiry card in one column of an otherwise empty two-column grid. The renderer now applies a centered single-column layout when only one card is enabled.
- **Stable internal links:** ready-made components previously accepted legacy section anchors without resolving them through the document's actual stable IDs. They now receive the section list and resolve legacy anchors through semantic type to the stable section ID.
- **Pre-selection palette handoff:** the full preview allowed the customer to select one of five Maison Velour palettes, but draft creation discarded that choice and used the package default. The chosen palette is now included in the document passed to draft creation.
- **False mobile preview:** narrowing the preview frame did not activate viewport-only CSS breakpoints when the editor itself was open on a wide desktop. Maison Velour now declares a named inline-size container and mirrors its responsive rules with container queries; full Template Preview also exposes Tablet in addition to Desktop and Mobile.

### Reusable template engineering rules learned

- Build a field-to-renderer coverage matrix for every section and every ready-made variant. A schema field or editor control is not enough; confirm that the public renderer actually displays it.
- Do not silently truncate schema-supported collections. Either render all valid items or declare and explain a matching product limit.
- Preview width must drive responsive layout. A narrow CSS frame without viewport/container-responsive behavior is only a scaled desktop mock-up.
- Preview selections that should become part of the user's new site must be passed into the create-draft operation and tested for persistence.
- All renderer variants must use the same stable-anchor resolver for internal navigation.
- Test visibility both as a single enabled section and in combinations where neighboring/paired sections are hidden.
- Keep semantic section instances singleton-only until every renderer and editor operation supports multiple stable IDs. Maison Velour's Contact Details and Enquiry Form remain a paired ordering composition even though visibility is now independent.
- Avoid brittle source assertions tied to exact JSX spacing. Assert component props, data contracts, actual behavior and document preservation.

### Verification checkpoint

- Source commit: `e7134d963f74585e25de670bc9e154626b95b976`.
- Vercel Preview deployment: `dpl_EWoDzqaWZ86hrswJe4g49vjamzwr` — READY.
- Preview URL: https://company-001-h72vdiepe-bhavishyacodzs-projects.vercel.app/studio
- Release checks: 5 passed.
- Site Studio tests: 616 passed, 0 failed.
- Vite production build: passed in 5.00s.
- No authenticated browser walkthrough, actual saved-owner-site inspection, owner inbox interaction, or Android/desktop visual QA is claimed.
- No Production, Supabase, database, RLS, auth, storage, migration, or legacy editor change was made.

### Remaining Maison Velour acceptance work

1. User inspects the signed-in My Sites card for the actual saved `My Maison Velour` site and opens Edit, Preview and Dashboard.
2. Verify the latest saved document and project-scoped images render correctly in the saved-site thumbnail and private preview.
3. Exercise every section's visibility, order, contextual selection, text update, collection add/remove, image upload/replacement, theme selection and save/reopen behavior.
4. Exercise Desktop/Tablet/Mobile preview at actual frame widths and inspect the published renderer only after a separately authorized Preview workflow.
5. Keep the owner dashboard scoped to the existing enquiry model; do not invent order/payment/status features.
6. Keep repeated sections disabled until a full per-instance renderer/editor conversion is tested.

The user has explicitly chosen Maison Velour as the learning reference. Do not begin another template until the user has reviewed this Preview and approves the next step.

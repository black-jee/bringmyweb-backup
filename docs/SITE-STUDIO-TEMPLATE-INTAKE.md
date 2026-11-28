## My Sites Rename — 19 November 2026

- Added a Rename action to each My Sites card. It validates a non-empty name up to 80 characters and updates only the matching `site_projects` row scoped by both project ID and the signed-in owner's user ID.
- The operation changes only the website display name. It does not change the public slug/URL, saved draft content, enquiries, or publish status. The UI updates the local list only after the owner-scoped update is confirmed.
- Added a regression test for the owner filter, name-only update, local list refresh, and card action wiring.
- Exact-commit Vercel Preview deployment `dpl_9dvuzAo1GpzD3RSQQmxHNVEzM9cW` is **READY** for source commit `b6b8799c47779cfb77caf0aa6a1ba7a017cb33c7`: https://company-001-n8jter8wb-bhavishyacodzs-projects.vercel.app/studio. Release checks and Site Studio tests completed; Vite production build passed in 4.22s. No test count is recorded here because the retrieved build-log window did not expose the final aggregate.
- This verifies source contracts, automated build/tests and Preview deployment—not a live rename against the user's real site. Signed-in browser QA remains pending.
- Preview branch only. No Production deployment/promotion, Supabase/database schema, RLS, auth, storage, migration, legacy editor or other template changes.

---

# Site Studio — Permanent Template Intake & Delivery Contract

**Purpose:** This is the permanent operating instruction for adding any customer-supplied website design to Company-001 Site Studio. Read this document before starting template work. The user should be able to provide source code and say: **"Here is my template. Read the Template Intake MD and start the work."** Do not ask them to explain this workflow again.

 
## NON-NEGOTIABLE: SHOW COLOUR PALETTES BEFORE TEMPLATE SELECTION

This requirement applies to every template that offers more than one supported colour theme. It is a release blocker, not an optional editor enhancement.

- On the **Templates gallery card itself**, show the available named colour palettes and their real colour swatches before the user clicks **Full preview** or **Use template**.
- Do not hide palette choices exclusively inside Full preview, the editor, a settings panel, or after a draft has already been created.
- Each palette choice on the gallery card must update that card's actual live website showcase immediately. Swatches must represent the exact tokens used by the renderer, not decorative or approximate colours.
- The selected palette must be visibly active and named. The selected palette must also be passed into **Use template** so the newly created draft opens with that palette already applied and saved in its document metadata.
- Full preview must expose the same supported palette choices and render the same selected theme. Returning to the gallery must not silently reset a user's choice during that card visit.
- Use one shared source of truth for palette definitions across the editor, public renderer, and gallery preview. Never maintain disconnected copies that can drift.
- A template without real renderer palette support must not display fake or non-functional palette controls. Mark palette support explicitly and only expose options that are actually implemented.
- The gallery must remain usable on Android/mobile: swatches are tappable, labelled, keyboard accessible, and do not accidentally trigger the card's Full preview or Use template actions.

**Mandatory acceptance checks for every new or updated template:**
1. Open Templates gallery. Confirm palette names and swatches are visible on the template card before selecting the template.
2. Tap each swatch. Confirm the actual showcase changes immediately, not just the swatch's active border.
3. Confirm the swatch colours match the renderer's real canvas, surface, text and accent tokens.
4. Tap Use template directly from the card after choosing a non-default palette. Confirm the resulting draft opens with that exact palette.
5. Reopen the draft and verify the palette persists; verify Full preview shows the same theme.
6. Repeat on desktop and Android/mobile. Add automated regression coverage for visibility, selection, live preview document wiring and selected-palette draft handoff.

A template is **not ready for customer selection** if any supported palette can only be discovered after the user has already selected or created the template.

**Cover separation is also mandatory:** palette names, swatches, selected-state borders, and palette-control backgrounds must render only in the card content area below the cover. They must never appear inside, overlap, or be composited into the website cover/thumbnail. The cover region must contain only the real template artwork/showcase plus its small preview label and showcase navigation/action indicators. Keep the cover and content in isolated stacking contexts, and add a regression test that checks both DOM order and the visual-layer CSS. Verify this on narrow Android widths as well as desktop.


**Current reference package:** Maison Velour (package ID: tpl_maison_velour_v1) remains the first reference for the complete target experience. The user has now explicitly authorized Lumen Folio (package ID: tpl_lumen_folio_v1) as an additional template to repair. Work on Lumen Folio does not replace Maison Velour as the reference or imply that either template is customer-ready until its own acceptance gates pass.

**Status discipline:** Requirements in this document describe the target contract, not proof that each feature is already implemented. Check the current code, tests, deployments, and continuity notes before claiming completion. Keep "implemented", "partially implemented", "planned", and "verified in browser" separate.

---

## 1. User's one-step intake instruction

The user's intended future handoff is:

> Here is my website code. Read the Site Studio Template Intake MD and start the work.

Accept the supplied source without asking the user to restate the workflow. Supported inputs may include:
- HTML, CSS, and JavaScript source files;
- a ZIP containing the website and its assets;
- separate image, font, icon, and other asset files;
- a design reference plus any available source.

Inspect the supplied material first. Ask only for a missing file, asset, credential-free configuration detail, or important behavior that cannot reasonably be inferred. Never request passwords, API secrets, or production credentials in template source.

## 2. Mandatory intake inspection

Before implementation, inspect and record:
- all pages, sections, navigation, anchors, footer, and content hierarchy;
- desktop, tablet, and mobile layout rules and breakpoints;
- fonts, font weights, color tokens, gradients, shadows, borders, radii, spacing, and image crop/aspect ratios;
- every image, icon, logo, video, font, and local asset, including its source path and intended placement;
- buttons, links, menus, tabs, accordions, sliders, galleries, animations, and other interactions;
- forms, their fields, validation, success/error states, and intended destination;
- repeated content collections (cards, products, properties, testimonials, FAQs, gallery items, etc.);
- external services and any behaviors that depend on credentials or server-side services.

Create an intake inventory before building. Preserve supplied copy and visual hierarchy. Do not silently omit, replace, simplify, or invent sections, content, assets, or interactions. If something cannot be reproduced safely or technically, record the exact limitation and propose the closest faithful alternative for the user's approval.

## 3. Native Site Studio package — required approach

Build a native React Site Studio template package using the existing package registry and shared document/editor/renderer contracts. Do not revive or depend on the retired HTML-importer workflow. Do not deliver a static HTML page masquerading as an editable Site Studio template.

Follow the current package conventions and verify the exact contract in source before implementation. Expected package responsibilities normally include:
- package manifest and schema/field descriptors;
- validated default document containing the template's editable content and settings;
- scoped package CSS and any package-specific theme tokens;
- dedicated renderer for public, preview, and editor rendering;
- dedicated editor or shared editor integration for contextual editing;
- package registry entry and public-renderer lazy-loader registration where required;
- asset handling through the existing Site Studio upload/storage contract;
- focused tests for manifest, document validation, renderer, editor behavior, and package registration.

Do not assume file names or APIs are unchanged; inspect neighboring active packages and current adapters first. Keep styles scoped to the package so they cannot contaminate other templates or legacy areas.

## 4. Required customer journey

The finished template experience must support this journey:

1. **Browse:** Customer sees the template in the Site Studio gallery with accurate name, category, description, and real template artwork.
2. **Full working preview before selection:** Customer can open and explore the complete website before choosing it. Preview should use the actual package renderer and realistic sample content, not only a screenshot or card thumbnail.
3. **Safe demo behavior:** Preview interactions should be demonstrable. Demo forms must not create real customer records, send real messages, charge money, or mutate a real owner's data. Clearly explain when an action is demo-only or requires a published site.
4. **Choose/use template:** Only after previewing does the customer choose the template and create their own draft through the existing Site Studio flow.
5. **Customize:** Customer edits the website with contextual, Canva-style editing and live theme controls.
6. **Manage:** Customer receives an owner dashboard tailored to the capabilities of that template.
7. **Publish and operate:** Public website and owner dashboard use the same persisted site configuration and authorized data flows.

Preserve the existing Preview and Use template actions unless a deliberate, tested improvement is needed. Previewing must not create a customer draft or modify existing sites.

## 5. Canva-style contextual editing requirement

The editor should behave like a visual design tool:
- Clicking an element in the rendered preview selects that exact element or its owning editable field.
- The editing panel shows only the controls relevant to the current selection, not every setting for the whole template.
- Examples: heading selection shows text/typography controls; image selection shows image/alt/crop controls; button selection shows label/destination/style controls; collection item selection shows that item's fields.
- Selection should be visibly indicated in the preview and remain synchronized with the editing panel.
- Provide a clear way to exit selection or select another element.
- Keep structural controls (section visibility/order, global settings, etc.) in their appropriate separate context.
- Every editable control must update the preview immediately and participate in the existing validated save/revision flow.
- Preserve accessibility, keyboard operation, focus visibility, and mobile usability.
- Do not break or replace Simple Editing. Keep editing modes separate where the existing product requires it.

## 6. Live colour palette requirement

The customer should be able to access the colour palette directly in the live preview experience. Selecting a palette must visibly update the whole template immediately, not just one button or a small isolated area.

The palette system should:
- provide curated, template-appropriate palettes;
- apply consistently to page backgrounds, surfaces, text, headings, buttons, borders, cards, forms, and other themeable elements;
- allow safe individual color adjustments where supported;
- include a reset-to-preset/default action;
- preserve readable contrast and visible interaction states;
- persist the selected palette and overrides in the site's document;
- render the same palette in editor, preview, and published website;
- use validated theme tokens/CSS variables rather than scattered hard-coded colors.

Maison Velour already has package-specific theme presets and custom color controls. Verify their current behavior and extend/refactor carefully. Do not claim that its implementation is already a universal theme engine for every package. A reusable, manifest-driven theme contract for future packages remains a separate foundation requirement unless the repository now proves otherwise.

## 7. Template-specific owner dashboard requirement

A template is not complete merely because its public website renders. Each template must define the owner operations implied by its actual features, and Site Studio must provide a connected owner dashboard for those operations.

Examples:
- event/registration template: registrations, participant records, status and supported payment information;
- restaurant/cafe template: menu/content management, orders or enquiries only where those features are implemented;
- real-estate template: property listings and leads/enquiries;
- portfolio template: projects/content and contact messages;
- shop template: products, orders, and customer-related operations only when a supported commerce backend exists.

Rules:
- derive dashboard modules from the template's real manifest/capabilities, not from a generic invented list;
- show only supported features; do not display fake modules or pretend a backend exists;
- connect each dashboard action to authorized, persisted data and the correct site owner;
- enforce server-side authorization and existing privacy boundaries;
- keep private customer/participant/payment data out of public renderers and preview;
- provide loading, empty, error, retry, and success states;
- make the dashboard responsive and understandable to a non-technical small-business owner;
- clearly identify features that require a future backend integration instead of simulating them as complete.

For Maison Velour specifically, inspect the actual enquiry form and existing enquiry inbox/data model. Its first owner dashboard should manage the supported cake/custom-order enquiries and their relevant details/status. Do not invent an order/payment system if the current template and backend only support enquiries.

## 8. Fidelity and quality acceptance criteria

Before calling a template ready, compare the supplied source against the native result across:
- section order, content, typography, colors, dimensions, spacing, image selection/crops, and responsive behavior;
- links, navigation, buttons, form fields, validation, and success/error states;
- all repeated content and optional sections;
- editor selection mapping and contextual controls;
- palette changes across the full design;
- save, reload/reopen, and publish consistency;
- owner dashboard capabilities and access boundaries.

A passing unit test or successful build is not equivalent to visual or authenticated end-to-end verification. Report each verification layer honestly:
1. static/source checks;
2. focused package tests;
3. full Site Studio/release tests;
4. production build;
5. Preview deployment status and exact URL/commit;
6. authenticated browser workflow;
7. desktop and Android/mobile visual QA.

Do not claim layers 6–7 unless actually performed with an available authorized browser/device workflow.

## 9. Safety, environment, and change boundaries

- Work on the active approved work branch. Check the actual branch head and working state before editing.
- Preview-first. Do not deploy to or promote Production.
- Never modify Production branch main or Production Supabase project zkzgkovwktljfuuuhivk.
- Testing001 Supabase project vctyqqzedytovfsayqae is preview-only. No schema migrations, RLS changes, auth changes, storage changes, or data mutations without the user's explicit approval for the exact operation.
- Do not create fake customer records or use real customer data in demo previews.
- Do not use GitHub Actions or CircleCI for this workflow. Use the currently approved Vercel Preview path when deployment is appropriate.
- Do not revive the retired HTML importer or link new template intake to it.
- Do not alter legacy template/editor systems while implementing the new native package workflow.
- Avoid unnecessary manual work for the user. Handle repository inspection, code, tests, documentation, and Preview deployment directly where connected tools permit.

## 10. Required completion report and continuity

For every template, report:
- source files/assets received and intake inventory;
- package ID/version and files created/changed;
- sections and interactions preserved;
- editable fields and contextual editing coverage;
- theme palette behavior;
- preview-before-selection behavior;
- owner dashboard modules and their real data source;
- tests/build results;
- Preview URL, deployment ID, and source commit if deployed;
- anything not implemented or not verified;
- confirmation that Production and protected Supabase resources were untouched.

Update all applicable continuity documents after meaningful work:
- DOCUMENTATION.md;
- docs/PROJECT-CONTINUITY/START-HERE.md;
- this intake contract when the standard itself changes;
- relevant package-specific or architecture documentation.

### Maison Velour implementation status at the time this contract was written

- Existing native package: tpl_maison_velour_v1.
- Existing implementation includes a dedicated renderer/editor, editable content collections, image upload integration, save/publish callbacks, preview viewport controls, and package-specific palette presets/custom color/font controls.
- A Vercel Preview checkpoint was previously recorded in docs/PROJECT-CONTINUITY/START-HERE.md; always verify the current branch/deployment before relying on that link.
- The contextual selection model needs to be checked against the full Canva-style requirement above; do not assume the panel already exposes only the selected element's controls.
- Full template preview before choosing exists as a gallery flow in the repository history; verify the current implementation and ensure interactions are safe demo interactions.
- A complete Maison Velour owner dashboard is a required product outcome, not something proven complete by the existing public enquiry form or generic inbox.
- The live palette currently belongs to Maison Velour; universal theme support is not proven.
- Authenticated end-to-end and Android/desktop visual QA must be reported separately from automated tests.

**This document is the default instruction. Do not ask the user to repeat these requirements on each upload.**


---

## Maison Velour — first complete customer workflow implementation checkpoint

**Work branch:** work/bhavishya-residences-template-20261119  
**Checkpoint date:** 19 November 2026

### Existing functionality verified in source
- The template gallery's full-preview route renders the selected package's actual registered React renderer with its starter document before draft creation. The customer must separately choose "Use this template" to create a draft.
- The full preview uses preview mode; Maison Velour's enquiry inputs and submit action are disabled in preview and show a clear published-site notice.
- Maison Velour already exposes five complete theme presets directly above its live editor preview. Theme selection updates the document metadata and renderer CSS variables; the same stored theme is used by the public renderer.

### Implemented in this checkpoint
- Maison Velour canvas clicks now store the selected renderer path and owning section, visibly outline the selected canvas element, and filter the Simple Editing panel to the selected field or collection item. A clear-selection action returns to the full editor controls. Theme controls remain available when no canvas element is selected; the compact preset palette remains in the preview.
- The published-site management action is now labelled **Dashboard** and is available for both draft and published site cards.
- The owner dashboard resolves the current site's registered package from its owner-scoped draft. For Maison Velour it presents a template-specific custom cake enquiry dashboard, including total enquiries, customer contact count, website status, requested creation, celebration date, customer requirements, and direct email/phone links.
- Dashboard data is read from the existing `site_enquiries` table with both `project_id` and `owner_user_id` filters. The displayed enquiry fields are parsed from the message format already submitted by the public Maison Velour form.
- Dashboard access does not create fake orders or payments. No status-update action is shown because the existing enquiry record contract does not provide a reviewed persisted status field.

### Still not claimed complete
- The contextual inspector needs authenticated browser verification for every supported element type, including images, repeated cards, navigation items, and mobile interactions.
- Maison Velour's dashboard currently manages the actual supported enquiry flow. It does not claim a full order, inventory, checkout, or payment management backend.
- A reusable manifest-driven owner-dashboard capability contract and universal theme contract for future packages remain foundation work; this checkpoint wires the first Maison Velour experience.
- Full authenticated save/reopen/publish/dashboard verification and desktop/Android visual QA remain outstanding unless a later checkpoint explicitly records them.

### Change boundaries
- No database migration, schema, RLS, auth, storage-policy, or data mutation was performed.
- Production branch `main` and Production Supabase remain untouched.
- Testing001 was not mutated.
- No GitHub Actions or CircleCI workflow was introduced.


**Current implementation checkpoint:** Treat the implementation status above as a dated checkpoint. Re-check source and deployment before relying on it.

---

## Maison Velour implementation — Vercel Preview verification checkpoint

- Branch: `work/bhavishya-residences-template-20261119`
- Source commit: `98611f8235618e68ee2d0f57115a152f97dd8330`
- Vercel Preview deployment: `dpl_6Puckmdvb8kTkbC3XxFbaFBzDRwz`
- Preview URL: https://company-001-g9l3gsna6-bhavishyacodzs-projects.vercel.app/studio
- Deployment state: READY.
- Build log reports the release checks passed, **557 Site Studio tests passed (0 failed)**, and Vite completed successfully in 5.75 seconds.
- The test suite initially exposed two stale inbox-screen assertions and one spacing-sensitive preview assertion; the tests were updated to assert the new dashboard behavior and flexible JSX spacing. Final deployment passed.
- The source-level changes add contextual selected-element controls for Maison Velour, selected-element canvas highlighting, and an owner dashboard tailored to the template's existing enquiry form. Full template preview before choosing and the live five-preset preview palette were already present and retained.
- Owner dashboard data is read from existing owner-scoped `site_enquiries` records. The existing schema does not provide a persisted status field or commerce/order tables, so this implementation does not claim status management, orders, payments, or inventory.
- No authenticated browser walkthrough, live save/reopen/publish test, or desktop/Android visual QA is claimed. The Preview URL is available for the user's review.
- No database/schema/RLS/auth/storage-policy changes, Testing001 data mutations, Production changes, or Production deployment occurred.

**Next review:** User inspects Maison Velour Preview and teaches the next desired improvements. Do not start another template before the user approves Maison Velour as the reference experience.


## Pre-selection preview customization

- When a package provides theme presets, consider exposing safe theme choices in its full Template Preview before draft creation.
- Preview-only choices must be local and ephemeral: render a copied starter document, never mutate the registered default document, create a draft, or persist a choice before the customer selects “Use this template”.
- Only render controls supported by that package's registered theme contract. Do not expose Maison Velour's palette controls on unrelated packages.


### Verification — Vercel Preview READY

- Final application/test source commit deployed: 007719da03926d3bee3c0edd160f257e1b80ab4b.
- Vercel Preview deployment: dpl_CoBPjBzFunsw7ASotPXL3aTg7Zr8.
- Preview URL: https://company-001-iibmuxlv5-bhavishyacodzs-projects.vercel.app/studio
- Deployment state: READY. The configured release checks passed, the Site Studio test command completed successfully (559 tests reported), and Vite completed the production build in 4.86 seconds.
- Build verification is not a substitute for signed-in interactive QA. The palette still needs a direct desktop/Android visual interaction check; no authenticated save/publish flow was tested as part of this change.
- Documentation-only updates may follow this deployed source commit; they do not change the deployed application bundle.


### Owner dashboard intake requirements — Maison Velour checkpoint, 19 November 2026

- The first dashboard enhancement adds client-side enquiry search, creation-type filtering, contact-availability filtering and date sorting over the existing owner-scoped enquiry response.
- Do not add dashboard actions that imply a backend capability the package does not have. Current persisted enquiry status is not part of the reviewed schema/contract.
- Any future persisted status workflow must be specified and reviewed separately, tested against Testing001 only, and must not proceed until the user explicitly approves the database change.
- This inbox enhancement does not require a migration, RLS change, storage change, auth change or Production access.


### Verification — Maison Velour owner inbox usability

- Application and regression-test source commit: 3b936ced1b406102cc98b9983655863e0edf2d68.
- Vercel Preview deployment: dpl_4jAT8piV9FsGiz2mregj9HJddKca.
- Preview URL: https://company-001-lvpfuqqal-bhavishyacodzs-projects.vercel.app/studio
- Deployment state: READY. Vercel build logs confirm the configured release checks passed, Site Studio tests reported 560 total / 560 passed / 0 failed, and Vite completed the build in 5.44 seconds.
- An earlier build exposed two pre-existing inbox source-contract assertions that still expected the unfiltered enquiry array. Both tests were updated to assert the filtered list while preserving the loading/error/empty-state checks; the subsequent full build passed.
- This is source/test/build verification, not signed-in browser QA. Actual dashboard interaction with real owner enquiries on Android/desktop remains pending.
- No database, migration, RLS, auth, storage, Testing001 or Production change was made. Production deployment and legacy editor remain untouched.


---

## Current implementation audit pointer — 19 November 2026

The permanent requirements above remain the governing intake contract. Their implementation status and confirmed gaps are recorded separately in [SITE-STUDIO-FACTORY-LEARNING-AUDIT.md](./PROJECT-CONTINUITY/SITE-STUDIO-FACTORY-LEARNING-AUDIT.md). In particular, do not infer true responsive preview from a narrow frame, complete Canva-style controls from basic click selection, universal theme/dashboard support from Maison Velour's package-specific implementation, or visual parity from passing Node tests/builds. The HTML importer remains paused; this intake contract describes the native React package workflow and is not itself an automatic conversion runtime.


---

## Learning reinforcement — pre-selection preview is a design-exploration step

This requirement is mandatory for every future template package that supports theme presets:

- Before the customer chooses a template, they must be able to inspect its complete rendered website and experiment with the package's supported colour palettes.
- Palette switching must update the complete design immediately, not only the palette swatches or one isolated component.
- The preview must offer Desktop, Tablet, and Mobile modes backed by true viewport behavior.
- Preview changes are temporary and must not create a draft or mutate package defaults.
- When **Use this template** is pressed, the exact palette currently selected in preview must be included in the new draft document. Reverting to the default palette after the customer explicitly chose another one is a conversion/selection defect.
- The chosen palette must remain consistent in Simple Editing, Advanced Editing, private preview, and the published website.
- Provide a reset-to-default action, accessible palette names/states, and readable contrast.
- Do not expose palette controls for a package unless that package declares supported theme presets/tokens.

### Current Maison Velour source finding — 19 November 2026

The full preview already renders five Maison Velour palette choices using a temporary preview document. However, the current **Use this template** handler calls `createSite(selectedTemplateId)` without passing the selected preview document, so the new draft falls back to the package default document. The preview toolbar also has Desktop and Mobile only, while the shared device-preview architecture is still a width simulation. These are explicit open acceptance gaps, not completed behavior.

See [the learning audit](./PROJECT-CONTINUITY/SITE-STUDIO-FACTORY-LEARNING-AUDIT.md#8-learning-assessment-correction--pre-selection-preview-and-palette-exploration) for source evidence and the required acceptance test.


---

## Bhavishya Residences — source-fidelity rule (19 November 2026)

The current `tpl_bhavishya_residences_v1` package is a native editable reconstruction from incomplete source fragments, not a certified exact conversion. The available fragment described an FAQ accordion and a VIP registration modal with Escape/backdrop close behavior, contact/configuration fields, preview-slot information, generated `AUR-######` pass ID, copy-pass action, dossier email and WhatsApp notification. The current package has an FAQ disclosure and a real platform enquiry callback, but it does not implement VIP pass issuance, copy-pass, email delivery, WhatsApp notification or preview-slot reservation. Never represent the enquiry callback as those services, and never show fake success for them.

The package's manifest/default document, scoped CSS, renderer and editor are registered and covered by source/contract tests; this does not prove exact visual/source fidelity or browser lifecycle behavior. Fallback Unsplash imagery is not proof of original asset preservation. A complete source-and-asset inventory and behavior-by-behavior comparison are required before marking fidelity complete. Keep this customer package separate from Maison Velour's reference-template acceptance track. See [the learning audit](./PROJECT-CONTINUITY/SITE-STUDIO-FACTORY-LEARNING-AUDIT.md#9-bhavishya-residences-package--source-fidelity-learning-checkpoint-19-november-2026).


---

## My Sites saved website covers

My Sites cards must show a real thumbnail of each customer's latest saved website, not a generic browser illustration and not merely the package's original starter preview. Resolve the latest draft ID with authenticated owner and project scoping, load it through the registered package/draft contract, and render the saved document using its registered renderer, package CSS, fonts and project-scoped asset URLs. Keep the preview isolated, sandboxed and non-interactive; lazy-load cards as they approach the viewport; show honest loading/unavailable states. Never silently replace a failed saved preview with a different template's thumbnail. Verify all supported packages, uploaded assets, archived/missing package behavior and mobile card layout on an exact-HEAD Preview before acceptance.

**Implementation and automated verification:** the saved-draft loader and iframe preview are connected to the My Sites card on the active branch. The first Preview build caught the card still using its old decorative cover; this was fixed. Exact-commit Preview dpl_DcGUywMzmK9jnrqCtB7wCysxixJ6 is READY at https://company-001-h60o6pmnq-bhavishyacodzs-projects.vercel.app/studio; 560 Site Studio tests passed and Vite build completed. Authenticated browser QA, per-package saved-draft/asset rendering, and Android visual QA remain pending.

## Ready-Made Website Parts Library

The user wants a customer-facing library of ready-made website sections and components—not a BGMI feature and not merely a full-template gallery. Customers should browse finished section designs, preview each option, add it to a page, replace/reorder/remove sections, and customize the content and supported settings. Initial library categories should include:

- Headers and navigation layouts.
- Hero/banner layouts and image/text arrangements.
- About, features, services, statistics, testimonials, gallery, FAQ and contact sections.
- Product/service/team/pricing/portfolio cards and grids.
- CTA strips, button styles and promotional banners.
- Background/surface treatments, typography pairings and footer layouts.

Every option must be a validated reusable schema-backed section/component with declared compatibility, editable fields, required content, responsive behavior, asset slots and renderer support. The customer must see the whole page update in a live preview. Added sections become ordinary persisted document content and must work consistently in Simple Editing, Advanced Editing, private preview and published rendering. Support safe undo/reset. Do not use arbitrary HTML/CSS injection, and do not damage the existing Simple Editing mode.

**Status:** Requirement clarified and documented. The reusable parts library, section catalogue, and add/replace/reorder UI are not implemented yet. Existing template manifests define the sections belonging to individual packages; they are not a shared ready-made section library.


## Ready-Made Website Parts Library — architecture findings

The current Site Studio architecture is template-package-first: each package manifest declares its own fixed section types, JSON schemas, defaults and editor fields; package renderers explicitly render their known types; validation rejects section types not declared by the package. The inspected Serene Studio and Maison Velour manifests use singleton sections, with repeatable cards/images/testimonials represented as collections inside those sections. The whole-template registry is not a shared section catalogue. There is currently no cross-template parts library or add-section operation.

The feature should contain two related libraries: (1) complete Sections such as Header, Hero, About, Features, Services, Gallery, Testimonials, FAQ, Contact, CTA and Footer; (2) Design Styles such as button/card treatments, backgrounds, borders and typography pairings. Styles should apply to supported elements/theme tokens rather than being misrepresented as page sections. Each catalogue item needs a versioned schema-backed part definition, renderer key, defaults, editable fields, compatibility/capability requirements, responsive behavior, asset slots and content requirements. Add/replace/reorder/remove/duplicate actions must be validated immutable document operations with stable IDs, singleton/required-section protection, undo and parity across Simple Editing, Advanced Editing, private preview and published rendering. No arbitrary HTML/CSS injection.

**Status:** Architecture assessment and proposed direction only. No shared parts registry, catalogue or customer-facing library UI is implemented. See Section 11 of the learning audit for the full assessment and phased implementation sequence.

## Ready-Made Website Parts Library — first code checkpoint

The first isolated implementation increment is now committed:

- `src/site-studio/parts-library/part-contract.js` validates versioned data-only section/style definitions, schema-constrained default properties, semantic section types, style targets, compatibility declarations and duplicate-safe registry construction.
- `tests/site-studio/ready-made-parts-contract.test.js` adds seven focused validation/compatibility/registry tests.
- Exact-commit Vercel Preview is READY at https://company-001-h0ul5b2h8-bhavishyacodzs-projects.vercel.app/studio (`dpl_EAm92o5T7Dbhr9eqDZBZYukhWXmt`, source `fad0ea68bb2e3ba2a118f96983bbac0eac7fb887`). Release checks passed, the Site Studio test command completed successfully, and Vite built in 4.39s.

This is foundation code only. No real part catalogue entries, renderer allow-list/registry, preview cards, add/replace/reorder/remove operations or customer-facing UI exist yet. No existing package manifest or Simple Editing flow was changed. Browser/Android QA remains pending.

### Latest contract hardening and Preview — 19 November 2026

The registry stores a deep-frozen JSON snapshot rather than retaining mutable caller-owned objects. Element style targets are only compatible when the package explicitly declares them under `manifest.partsLibrary.elementStyleTargets`; theme-token style targets must exist in `manifest.themeTokens`. Nine focused tests now cover the initial contract, schema defaults, compatibility filtering, duplicate IDs, immutable snapshots and element-target gating. The exact source commit `86820ac244c6f1e420167a8013ac28890bf7745f` passed the release checks, Site Studio test command and Vite build (4.75s); Preview is READY at https://company-001-jbsgkyjt8-bhavishyacodzs-projects.vercel.app/studio (`dpl_DVGqFLz3zobeWZQeYPAXcs6hwaVV`). The customer-facing library remains unimplemented.


## Ready-Made Sections Library — first usable Maison Velour implementation — 19 November 2026

The first customer-facing implementation is now additive to Maison Velour Simple Editing. The Sections Library currently offers four designs: Editorial Split Hero, Centered Story Hero, Classic Studio Header and Editorial Footer. The customer can switch between Hero/Header/Footer categories, preview each design and apply it to the matching existing section. Applying a part updates only the package-declared `layoutVariant`; it preserves the user's existing copy, links, uploaded asset IDs, section visibility and order. The actual Maison Velour renderer uses the selected allow-listed application component, and variant text elements preserve click-to-edit paths.

Core files:
- `src/site-studio/parts-library/part-contract.js`
- `src/site-studio/parts-library/renderer-registry.js`
- `src/site-studio/parts-library/maison-velour-catalogue.js`
- `src/site-studio/parts-library/MaisonVelourPartRenderers.js`
- `src/site-studio/parts-library/ReadyMadePartPreview.jsx`
- `src/site-studio/parts-library/document-operations.js`
- `src/site-studio/editor/MaisonVelourEditor.jsx`

Verification: Preview READY at https://company-001-7zjqgjc5q-bhavishyacodzs-projects.vercel.app/studio (`dpl_5SVdiEkVwsBiqaJESNtytfmaroCz`, source `739c8bc650e16754ddecd80c446502d55a34f493`); release checks passed; 579 Site Studio tests passed; Vite build 7.47s.

This is not the finished universal parts library. It currently supports Maison Velour only. Design Styles, universal package adapters, general add/remove/duplicate/reorder section operations, undo transactions and authenticated browser/Android QA remain pending.


---

## Maison Velour reference-template audit — 19 November 2026

**Exact application source:** `e7134d963f74585e25de670bc9e154626b95b976`  
**Vercel Preview:** `dpl_EWoDzqaWZ86hrswJe4g49vjamzwr` — READY  
**Preview URL:** https://company-001-h72vdiepe-bhavishyacodzs-projects.vercel.app/studio  
**Automated verification:** 5 release checks passed; 616 Site Studio tests passed, 0 failed; Vite build passed in 5.00s.

### Confirmed and fixed in the reference package

- Header visibility now follows its section's enabled flag.
- Contact Details and Enquiry Form visibility are independent; either can be hidden without forcing the other to remain visible.
- All ten Maison Velour sections expose a visibility control in Simple Editing.
- Ready-made Hero variants now render the saved/uploaded hero image and retain the image alt text, secondary CTA and badge content rather than silently dropping these parts of the customer's document.
- Ready-made Header now renders all registered navigation items instead of truncating the list to three, and its content wraps at narrow widths.
- Ready-made Footer now retains the optional palette preview.
- When only Contact Details or only Enquiry Form is enabled, its card uses a centered single-column layout instead of occupying one side of an empty two-column grid.
- Ready-made internal links resolve legacy `#sec_<type>` targets through the actual stable section IDs.
- The selected Maison Velour palette from the pre-selection full preview is now carried into the newly created draft; preview palette selection remains temporary until the customer chooses the template.
- Full template preview now offers Desktop, Tablet and Mobile widths. Maison Velour uses container queries so its mobile/tablet layout responds to the preview frame width even when the editor itself is open on a wide desktop viewport.

### Reusable lessons for every future template

1. A field existing in the document/schema is not proof that every renderer variant displays it. Audit each variant against every property it receives; preserve customer copy, links, image assets, alt text, optional CTAs, badges and footer options.
2. Never truncate a collection in a renderer unless the editor/schema explicitly communicate that limit. If the schema permits twelve navigation items, the renderer must not silently show only three.
3. A mobile preview frame that is merely narrowed is not a real mobile preview when package CSS relies only on viewport media queries. Use a true isolated viewport or container-aware responsive rules and test the actual frame widths.
4. Preview choices that the customer makes before creating a draft must be passed into the draft-creation operation. Otherwise the preview and resulting website disagree.
5. Every internal anchor must resolve against the document's stable IDs, including in ready-made renderer components—not only in the default renderer.
6. Independent section visibility requires checking both the renderer's conditional roots and the layout behavior when one sibling is absent.
7. Stable section IDs and semantic section types must be preserved through renderer roots, canvas selection, field updates, image replacement, ready-made variant application and section actions.
8. Tests should assert user-visible contracts and semantic behavior, not brittle exact JSX whitespace. When renderer props intentionally change, update integration assertions to verify the full new contract.

### Remaining verification limits and open decisions

- The active branch still treats Maison Velour sections as singleton-only. Do not enable repeated semantic sections until the renderer iterates document instances and every edit/selection/upload/reorder path targets the chosen instance by stable ID.
- Contact Details and Enquiry Form remain a deliberately paired ordering block because they share one visual composition. Their visibility is independent, but the current editor does not offer separate reorder controls for the two cards.
- Source, package, editor, dashboard and My Sites saved-preview code paths were inspected. The signed-in user's actual saved `My Maison Velour` record was not opened or changed through an authenticated browser session. Authenticated save/reopen/publish, actual owner inbox interaction, and desktop/Android visual QA remain pending.
- The owner dashboard remains an enquiry inbox; no order, payment, inventory or persisted enquiry-status workflow is claimed.
- The exact-commit Vercel Preview is READY. Earlier Cloudflare Workers/Pages checks separately reported failures without accessible underlying logs; no Cloudflare deployment success is claimed.
- No Production deployment, Production Supabase, Testing001 database/storage/auth/RLS, migration, or legacy editor change was made.

**Do not start another template as the reference until the user has inspected Maison Velour and confirmed the next step.**


---

## Maison Velour follow-up fixes and verified Preview — 19 November 2026

**Source commit:** `7ed526140c38395e3c3e277904b1c0f26734dbe4`  
**Vercel deployment:** `dpl_HwLy7RPs6F5bKGaL6cCphk9ELzxr` — **READY**  
**Preview URL:** https://company-001-34aclcgwp-bhavishyacodzs-projects.vercel.app/studio  
**Build:** Vite production build passed in 4.22s. Vercel's prebuild completed the release-contract checks and `node --test tests/site-studio/*.test.js` before the build.

### Additional bugs found and fixed

- Centered ready-made Hero now receives the current section list for both CTA links. Previously its links could not resolve legacy `#sec_<type>` aliases against the document's stable section IDs.
- Both ready-made and default renderers now map legacy internal aliases to the actual stable section IDs and safely fall back to `#` when the target section is missing/disabled. Direct hash links are also accepted only when they match an enabled section ID. This prevents dead links after a section is hidden.
- Ready-made Hero, Header and Footer now inherit Maison Velour's active theme CSS variables instead of forcing the default rose palette. The chosen preview palette therefore carries through to ready-made parts as well as the standard renderer.
- Added regression checks for the centered-hero CTA context, theme-variable inheritance, and missing/disabled internal-link fallback. Updated the existing stable-section test to match the safer behavior.

### Current verification truth

- Exact source commit `7ed5261...` has a **READY** Vercel Preview. Automated release checks, Site Studio Node tests and Vite build passed.
- GitHub Cloudflare Pages check is **success** for this branch head.
- Cloudflare Workers Builds checks for `company-001` and `company-001-preview-test` still report **failure**. Their underlying logs are not available through the connected repository tools; do not claim those Worker builds succeeded.
- Authenticated inspection of the user's saved `My Maison Velour` site, saving/reopening/publishing, owner enquiry inbox interaction, and actual desktop/tablet/Android browser visual QA remain outstanding. Source-path inspection is not a substitute for those real-user checks.
- No Production deployment/promotion or Supabase, database, RLS, auth, storage, migration, or legacy editor change was made.

### Intake rules added from this follow-up

1. Pass the enabled section collection to every renderer variant that creates internal links.
2. Resolve legacy semantic anchors against stable IDs and never leave a link pointing to a hidden or absent section.
3. Every ready-made part must inherit the selected template theme tokens; do not hard-code a default palette in variant renderers.
4. Test both the default renderer and every ready-made variant independently. A passing default path does not prove the ready-made path works.
5. A Vercel Preview being READY verifies build/test completion for that commit; it does not prove authenticated saved-site workflows or mobile visual quality.


### My Sites / saved-draft source-path audit

The following paths were reviewed in the current Site Studio workspace source:

- **My Sites card:** `StudioSiteCard` renders `SiteCardLivePreview`, not a generic static template placeholder. The preview lazily loads the latest saved draft, resolves that draft's package and image assets, renders package-owned static markup, and isolates it in a sandboxed iframe. It is intentionally a non-interactive cover preview; it is not proof of the live published page.
- **Open/Edit:** `openSite` resolves the latest draft for the selected project with both `project_id` and `owner_user_id` filters, then loads the registered package draft and its asset URLs.
- **Preview:** `openPreview` follows the same owner-scoped latest-draft lookup and passes the saved document plus resolved assets to the package renderer.
- **Save/Publish:** the editor validates before saving; the registered draft service saves with the current revision, and publishing receives the saved revision. Revision conflict handling remains in the adapter/service path.
- **Owner enquiry inbox:** `openEnquiries` scopes both draft lookup and `site_enquiries` query to the selected project and current owner. It remains an enquiry inbox, not a full order-management system.

### Remaining Maison Velour product/QA boundaries

- The Contact Details and Enquiry Form cards are still one shared composition for desktop layout and are moved as a paired block. Visibility is independent, but independent reordering is not implemented.
- Maison Velour sections are singleton-only. Repeatable sections need end-to-end stable-instance support before being offered.
- Image uploads can be stored before the user saves the document. A user who uploads and then abandons the edit may leave an unused asset; add safe orphan cleanup only with a reviewed ownership-aware lifecycle, not an eager client-side delete.
- My Sites thumbnail rendering is static and sandboxed. Test the authenticated saved-site record separately from the cover card and separately from the actual public published route.
- The connected repository/deployment tools do not provide an authenticated interactive browser session for the user's saved My Sites account. Do not claim that the actual `My Maison Velour` record was opened, visually checked or modified until the user performs that signed-in check or an authorized browser session is available.


---

## Maison Velour enquiry contact capture + current verified checkpoint — 19 November 2026

**Latest source commit:** `9a376d1a8c5562be97a3493521e819c4e3a901fe`  
**Vercel Preview:** `dpl_F6HpeKx6iyoTXV6nCsfbFUWudFZx` — **READY**  
**Preview URL:** https://company-001-hm6y8ij5j-bhavishyacodzs-projects.vercel.app/studio  
**Automated verification:** 618 Site Studio tests passed, 0 failed; Vite build passed in 3.71s. Release-contract checks ran as part of the Vercel prebuild and completed successfully.

### Additional customer-facing defect found and fixed

- The enquiry submit handler already read `email` and persisted it as `sender_email`, but the public form had no email input. The inbox therefore could never receive a customer's email address from Maison Velour.
- Added an optional, HTML email-validated field to the enquiry form, a schema property and editor label, and a default label. Phone remains required as before; this change does not relax or alter the existing phone contact validation.
- Added regression assertions covering the manifest property, starter default, rendered email input, submit payload mapping and editor label.
- The first verification run correctly caught a test-fixture scoping error (`manifest is not defined`); the test was corrected, then the complete suite passed on the latest source commit.

### Current check status

- Cloudflare Pages: success.
- Vercel Preview Comments: success.
- Vercel exact-commit Preview: READY.
- Cloudflare Workers Builds for `company-001` and `company-001-preview-test`: failure. Their underlying build logs are not available through the connected tools, so their failure causes remain unresolved. Do not claim Worker deployment success.
- Production remains untouched. No Supabase, database, RLS, auth, storage, migration, or legacy editor changes were made.

### Remaining acceptance checks

The source/build work is verified, but actual signed-in My Sites checks remain pending: open the saved `My Maison Velour` card; inspect its thumbnail; open Edit and Preview; test save/reopen, every section's visibility and content controls, image replacement, theme changes, and enquiry submission/inbox on a permitted Preview environment; then inspect desktop, tablet and Android mobile layouts. The connected tools do not provide the authenticated interactive browser session required to truthfully claim those user-account actions are complete.

---

## Reusable intake rule — preview surfaces must inherit the active theme

Audit theme parity across every surface independently: the primary editor canvas, ready-made part catalogue cards, full template preview, My Sites saved-site cover, Advanced/Professional editor canvas, and public published renderer. A preview that renders outside the package's theme root must explicitly receive the same resolved theme tokens and supported font pairing, including validated per-token overrides. Do not assume the main renderer's theme styles cascade into isolated preview cards or sandboxed iframes.

Maison Velour follow-up: Simple Editing ready-made part previews now resolve the current document theme and apply the full palette/surface/text/border/font CSS-variable set to their wrapper. Regression coverage includes custom token overrides and supported non-default fonts. Source/test commit `a1986403ddc6423ff8d4704a91917e7c8fbccdbd`; Preview build/test verification pending. The change is presentation-only and preserves all customer content and assets.

---

## Reusable intake rule — saved-site thumbnail lifecycle

Test My Sites covers as a separate renderer surface, not as a static image: owner-scoped latest draft lookup; correct package/version resolution; package CSS and font inclusion; uploaded asset URL resolution; sandboxed iframe rendering; explicit loading, loaded and failed states; refresh after saves and after returning from editing; desktop/tablet/mobile crop and scaling. Do not mark a thumbnail ready when only `srcDoc` generation has completed—the iframe must finish its load event. A successful My Sites refresh must invalidate the cover preview even if the parent project timestamp is unchanged.

Maison Velour follow-up: added preview revision invalidation on successful list reload, iframe `onLoad`/`onError` handling and a visible rendering placeholder. Source `e7637eef0bad7156f75f9a1acf11ae726876d49e`; test `31c5065ab2da6a6bdf4d9c2897bb924ca8c3e614`. Signed-in Android visual confirmation remains required.

## Reusable intake rule — My Sites lifecycle actions

A production-ready site manager should support clear, permission-checked Rename, Duplicate, Archive/Restore and permanent Delete flows. Duplicate must create a new private draft with fresh project/draft IDs and must not copy customer enquiries, publication state or owner-private submission data. Archive should be reversible. Permanent deletion must be a separately confirmed final action after foreign-key dependencies, published versions and enquiry-retention rules are reviewed; never implement deletion by directly cascading through unknown customer records. Keep Unpublish distinct from Archive and Delete.

## PageSpeed audit validity rule

Before using Lighthouse/PageSpeed numbers as an application baseline, confirm the final URL remains on the actual application origin and route. If Preview authentication redirects to a provider login page, discard those scores and diagnostics as app metrics. Use a public Preview deployment or authenticated browser audit; do not tune third-party login assets.

---

### Maison Velour saved-site cover fix — verified build checkpoint

- A first build revealed a missing test import (`resolveMaisonVelourTheme is not defined`); corrected in `eb2c41b76ad6e104e0ee589a5e1a45ea886f6f70`.
- Vercel Preview `dpl_HPN3uckoMJJiDbcR1fqfX1fTvqBS` reached READY for that exact source commit. Release checks passed; Site Studio suite: **620 passed, 0 failed**.
- Preview URL: `https://company-001-goi0q6pif-bhavishyacodzs-projects.vercel.app/studio`.
- Acceptance still requires signed-in visual checks of the real Maison Velour card on desktop and Android. A protected Preview redirect to Vercel login is not a valid PageSpeed app measurement.


## Dashboard card badge learning — 19 November 2026

For absolute-positioned status pills layered over website thumbnails, never leave both vertical anchors active. The My Sites badge had an inherited `top` plus a later `bottom`, which stretched the pill and obscured thumbnail content. Fix: explicitly reset `bottom:auto`, retain a single top/right anchor, cap width to the parent inset, use `box-sizing:border-box`, and ellipsize overflow. A regression assertion now protects this contract. Source commit `f681585b985f42ba160988fd80e14a18f090809f`; Preview deployment is pending verification.


Verification update: Vercel Preview deployment `dpl_AVojdjsnSri3JWB7ZMeUxofNxwNi` is **READY** for source commit `f681585b985f42ba160988fd80e14a18f090809f`: https://company-001-5ct2l1y98-bhavishyacodzs-projects.vercel.app/studio. Build logs confirm **622 tests passed, 0 failed** and Vite completed successfully in 4.01 seconds. This is automated verification only; authenticated visual QA on the user's device remains pending. Production remains untouched.

## Maison Velour customer-readiness learning — 19 November 2026

Template intake rules reinforced by this pass:
- Never ship fabricated address, phone, email, business credentials, numeric performance claims, prices, or testimonials as if they were real. Starter content must be neutral, clearly replaceable, and must keep testimonial sections opt-in until genuine reviews are supplied.
- Every header design needs usable mobile navigation, not just hidden desktop links. Test both viewport media queries and embedded preview container queries.
- Do not special-case a particular customer headline word; render arbitrary customer copy without truncation or dropped suffixes.
- Optional contact channels must not render empty labels or broken `tel:`/`mailto:` links.
- Date-based enquiries need a local-date minimum and submit-time validation.
- Image controls should include focal positioning as well as upload/replace, and saved positions must be reflected in every renderer variant.
- Automated source tests are not proof of authenticated browser behaviour. Keep release checks, public-site enquiry verification and real Android QA as separate gates.

Implemented in the active Maison Velour work branch; release test/build and Preview verification pending.

- Include non-blocking WCAG contrast warnings for customer-customized foreground/background pairs; avoid silently allowing unreadable combinations.
- Check very narrow mobile widths, not only tablet/desktop breakpoints; let CTA controls wrap rather than overflow.


Verification checkpoint: Maison Velour customer-readiness source contracts passed in the Site Studio suite (**626 passed, 0 failed**); Vite build completed in 4.49s; Preview deployment `dpl_92VvXWzYz1dJ77tnKe23X9cRhNSs` is READY for `32d6c9549acdafbc241559f9bdf07b9276596271`. Real browser/device and enquiry workflow checks are still required.


---

## Next template exercise — source HTML to native Site Studio package

**Purpose:** Demonstrate the learning from Maison Velour by converting the user's supplied original HTML/CSS/JavaScript website into one native, reusable Site Studio template. Do not invent a different business, design, or source website.

### Start condition
- Wait for the user to attach or identify the exact source HTML (and any companion CSS, JS, image/font assets, or ZIP).
- Do not substitute the unrelated `company-001-logo-preview.html` asset or guess which earlier HTML was intended.
- Once supplied, inspect the complete source and all linked local assets before implementation. Record the source filenames and asset inventory.

### Required intake and conversion workflow
1. **Source audit:** identify page structure, every section, layout hierarchy, responsive breakpoints, typography, colors, spacing, imagery, image crops, links, forms, interactions, animations, and external dependencies.
2. **Design preservation:** create a source-to-native mapping for every visible section and interaction. Preserve the original visual identity and content; do not redesign it without approval. Note any behavior that cannot be represented safely.
3. **Native document model:** define validated package manifest/schema, starter document, stable section IDs, semantic section types, content fields, theme tokens, image/alt-text/focal-position fields, CTA destinations, and independent visibility controls.
4. **Reusable parts:** identify genuinely reusable header, hero, content, gallery, feature, testimonial, contact, form, footer and other source-specific patterns. Make parts composable and editable without flattening the original page into one image or one giant HTML field.
5. **Editor parity:** every customer-visible property must have a clear Simple Editing control; preserve Simple Editing behavior and keep Advanced Editor separate. Support section visibility and, only where end-to-end instance handling exists, safe add/remove/duplicate/reorder and repeated sections.
6. **Renderer parity:** implement native React rendering using safe structured data—never arbitrary customer HTML execution. Ensure default and every ready-made variant preserve all supplied text, links, assets, alt text, CTA, badges, theme tokens and optional content.
7. **Responsive/accessibility:** validate narrow phones (320/360/390px), tablet and desktop; mobile navigation; keyboard/focus; semantic labels; touch targets; contrast warnings; reduced motion; overflow and image cropping.
8. **Customer readiness:** no invented business facts, fake reviews, unsupported claims, dead anchors, empty contact links, broken form fields or misleading success messages. Forms must use the existing approved preview-safe workflow; do not alter production backend/data.
9. **Tests:** add package/schema tests, renderer contract tests for every variant, editor-control tests, responsive/CSS contract tests, link/visibility tests, asset/focal-position tests, and regression tests for each discovered mismatch between source and native output.
10. **Documentation and proof:** update the intake with source-specific lessons, package README/manifest notes, `DOCUMENTATION.md`, and `docs/PROJECT-CONTINUITY/START-HERE.md`. Report source-to-native coverage, known deviations, tests/build, exact commit and Preview URL. Distinguish automated verification from authenticated visual/device QA.

### Acceptance gates
- No section or interaction silently omitted; any unavoidable deviation is listed and explained.
- Source design is recognizably preserved at desktop and mobile widths.
- Every editable field is schema-validated and visibly connected to the renderer.
- All preview surfaces inherit the active theme and resolve uploaded assets.
- Save/reopen/preview/publish paths are source-audited; authenticated flows are not claimed unless actually exercised.
- Exact-commit Preview is READY before sharing it as deployed.
- Production branch, Production Supabase, migrations, RLS, auth, storage, data, and legacy template system remain untouched.

**Current readiness:** Lumen Folio source has been received, audited and converted into a native Site Studio package. Automated verification and exact-commit Preview build are complete; authenticated and device QA remain pending.

## Latest intake exercise — Lumen Folio (19 November 2026)

**Source received:** standalone HTML with Tailwind CDN, inline SVG artwork, Google Fonts and a clipboard-email interaction.  
**Intended creator identity:** Bhavishya Namdeo. Aarav Mehta and the supplied email/domain/phone/social examples are demo placeholders, not verified owner details.

**Learning record:** `docs/SITE-STUDIO-TEMPLATE-LEARNINGS/LUMEN-FOLIO-SOURCE-AUDIT.md`

**Native package:** `tpl_lumen_folio_v1` (Portfolio & Creators, free, v1.0.0).

Implemented in the current work branch:
- Native package manifest and starter document.
- Native React renderer preserving all six source sections and four inline SVG project artwork variants.
- Package-scoped responsive CSS; no Tailwind CDN or global CSS.
- Accessible mobile navigation, clipboard feedback and reduced-motion handling.
- Collection-aware Simple Editing for projects, services and metrics, plus click-to-edit preview paths and desktop/tablet/mobile preview sizing.
- Package registration and focused package tests.

**Verification:** Vercel Preview deployment for commit `e04dcfa2bfb9896e564f9f312f79df3bf8ed6207` reached READY. The release checks passed and the Site Studio suite reported **634 tests passed, 0 failed**. Vite production build completed successfully.

**Preview:** `https://company-001-4l9nxv2sh-bhavishyacodzs-projects.vercel.app/studio`

**Still not verified:** authenticated end-to-end draft creation/save/reopen/publish, live browser visual QA and Android device QA. No Supabase migration or database change was applied; package release activation in Testing001 remains a separate approval-gated step. No Production or legacy template/editor changes were made.

**Next action:** open the Preview, inspect Lumen Folio in the Template Gallery and run authenticated end-to-end QA only after the required preview package-release activation is explicitly approved.


## Lumen Folio editor completeness follow-up — 20 November 2026

- Added six live palette presets (Indigo Studio, Graphite, Coastal Blue, Forest Green, Creative Violet, Warm Ember), individual colour overrides for canvas/surface/text/muted/border/accent, heading/body font selectors, and reset-to-default. Theme settings persist in `document.metadata.theme` and the renderer applies them through package-scoped CSS variables.
- Added a Page sections manager with show/hide and move-up/move-down controls. Renderer already respects `enabled:false` and renders sections in document order, so these controls operate on the saved native document rather than a visual-only state.
- Added regression tests for palette/font controls, theme application and section management.
- Important: the Testing001 `site_package_releases` table was read-only inspected and confirmed to have no active `tpl_lumen_folio_v1` release. Its `create_site_draft` RPC explicitly raises `site_package_unavailable` when the release is missing. No release record has been inserted; awaiting explicit user approval for that Testing001-only registration. Production was not queried or changed.
- Automated tests/build and exact-commit Preview are pending this follow-up. Authenticated draft lifecycle and Android/desktop visual QA remain unverified.


### Lumen Folio controls verification — 20 November 2026

- Final source commit: `bfc29e50fcaf27474075779a1ab0d8586e6a37a6`.
- Vercel Preview deployment `dpl_2kJXt1s81me6jewAiugq8m9DQXBv` is **READY**: https://company-001-4q9wqw2al-bhavishyacodzs-projects.vercel.app/studio
- Release checks passed; Site Studio test suite: **639 passed, 0 failed**; Vite production build passed in 3.02s.
- Added six curated palettes, custom theme colour controls, heading/body font selection, reset, and section show/hide/reordering. Only projects/services/stats are optional; header/hero/contact remain required to keep the page structure valid.
- The Preview route returns HTTP 200 and serves the expected SPA shell. This is not an authenticated visual/browser QA result.
- Still blocked: draft creation reports `site_package_unavailable` until the `tpl_lumen_folio_v1` active release is registered in Testing001. Await explicit user approval before any write to Testing001. No Production, database schema, RLS, auth, storage, or legacy template changes.


### Lumen Folio package activation — 20 November 2026

- User explicitly approved registering the package in Testing001 only.
- Inserted and verified active release row in Testing001 (`vctyqqzedytovfsayqae`): `tpl_lumen_folio_v1` / `1.0.0` / schema `1` / `is_active=true`.
- Verification query returned `release_is_active=true` and exactly one Lumen Folio release row.
- This resolves the specific backend release-registration prerequisite behind `site_package_unavailable`. Authenticated Use Template → create draft → save/reopen/publish has not yet been exercised; do not claim the full lifecycle until tested in the signed-in Preview.
- No schema, RLS, auth, storage, migration, or Production changes. Production Supabase was not modified.


### Lumen Folio package activation — 20 November 2026

- User explicitly approved registering the package in Testing001 only.
- Inserted and verified active release row in Testing001 (`vctyqqzedytovfsayqae`): `tpl_lumen_folio_v1` / `1.0.0` / schema `1` / `is_active=true`.
- Verification query returned `release_is_active=true` and exactly one Lumen Folio release row.
- This resolves the specific backend release-registration prerequisite behind `site_package_unavailable`. Authenticated Use Template → create draft → save/reopen/publish has not yet been exercised; do not claim the full lifecycle until tested in the signed-in Preview.
- No schema, RLS, auth, storage, migration, or Production changes. Production Supabase was not modified.


## Reusable rule — colour palette preview before template selection

Customers must be able to try a template's supported colour palettes in the full website preview **before** choosing "Use this template". This is a gallery/preview capability, not an editor-only control.

- The full preview should show a template-specific palette chooser whenever that package opts into the preview-theme contract.
- Palette definitions and swatches must come from the package's own supported theme presets; never show a generic palette that the renderer cannot apply.
- Selecting a palette updates the complete rendered preview immediately through the package's validated theme metadata/CSS tokens.
- Preview changes are temporary and must not create or mutate a saved draft. If the customer chooses "Use this template", carry the selected supported preset into the newly created draft.
- If a package has no registered palette adapter, omit the chooser and retain its default appearance. Do not show non-functional controls.
- Keep the selected preset and the preview renderer in sync; reset/clear custom overrides when choosing a curated preset.
- Add tests for palette availability, live renderer document application, draft handoff, unsupported-package fallback, and mobile layout.
- Treat this as a reusable package opt-in contract. Adding a new template requires registering its palette adapter only after its renderer and theme resolver support the same preset IDs and token names.

**Current implementation checkpoint (20 November 2026):** The shared adapter currently exposes Maison Velour's five presets and Lumen Folio's six presets in the full preview-before-selection. The selected preset is applied to the temporary renderer document and is carried into the draft on "Use this template". Other packages remain on their default palette until they opt in. Automated tests and a new exact-commit Preview build are required before calling this deployed or browser-verified.


### Palette preview regression assertion correction — 20 November 2026

- The first exact-commit Preview build exposed one stale source-contract assertion in `workspace-interactions.test.js`, which still expected the old Maison-specific preset lookup. Updated it to assert the package-aware palette lookup.
- This was a test expectation mismatch caused by the intentional shared adapter refactor, not a runtime compilation error. The first build is recorded as **ERROR** and must not be represented as deployed.
- Corrected source commit: `108de5b305adb3e491d81679542e80b42c6cd3cf`. A fresh exact-commit Preview build is required.


### Pre-selection palette test migration — 20 November 2026

- The next release run exposed a second stale test that asserted the old Maison Velour-only implementation. Replaced its single-template assertions with coverage for Maison Velour's five and Lumen Folio's six registered palettes, shared live-preview application, and no draft writes before the explicit Use action.
- The failed run is not a passing verification. Updated test source commit: `c6d1042c6a98f2f1284a15b55f6d8e3d4345a7d3`. Fresh exact-commit Preview build required.


### Legacy Maison preview assertion migration — 20 November 2026

- A further existing Maison Velour package test also asserted the former inline Maison-only preview document expression. Updated it to assert the shared package-aware palette adapter while retaining the Maison-specific renderer safety checks.
- Previous run failed on that stale assertion; no passing status is claimed. Corrected source commit: `e49f1655e2073080a1b83ac253776859e328374b`. New Preview build required.


### Pre-selection colour palettes — Preview verification checkpoint — 20 November 2026

- Final implementation deployment: `dpl_2NxZYPbgrFigYp4Xp9XMGLrKxBnF` — **READY**.
- Preview URL: https://company-001-7ndcij1qh-bhavishyacodzs-projects.vercel.app/studio
- Deployed source commit: `7db5c1d95e18bb887c17b343527a80bb84529821` on `work/bhavishya-residences-template-20261119`.
- Vercel ran `npm run test:release`, `npm run test:site-studio`, and `npm run build`. The test commands completed successfully (Vite build began afterward); the aggregate test count was not present in the available final log window, so no count is claimed. Vite production build completed successfully in 4.10s and deployment reached READY.
- Maison Velour now shows its five curated palettes in the pre-selection full preview; Lumen Folio shows its six. Choosing a preset updates the live preview; **Use this template** carries the selected preset into the new draft. Other packages without an explicit adapter keep their default and show no inert palette controls.
- Automated source/build verification is complete. Authenticated customer-flow and Android/desktop visual confirmation remain pending; please inspect the Template Gallery, open Maison Velour or Lumen Folio full preview, and try the palette choices.
- Preview-only deployment. Production branch, Production Supabase, Testing001 schema/data, and legacy template/editor remain untouched. No GitHub Actions or CircleCI workflow was added.

## User clarification — exact clicked-part inspector rule (20 November 2026)

This is a mandatory interaction rule, not an optional editing preference:

**When the customer clicks any editable part in the live website preview, the editing panel must switch to that exact part and show only the controls belonging to that part.**

Examples:
- Click a heading or paragraph → show that text element's own content and applicable typography controls only.
- Click an image → show that image's replace/upload, alt text, crop and focal-position controls only.
- Click a button or CTA → show that button's label, destination and supported style controls only.
- Click one card, project, service, testimonial, gallery image or other repeated item → show only the selected item and its fields, not the entire collection or other cards.
- Click a navigation item → show that selected navigation item's label and destination controls only.
- Click a section background or section container → show only the settings/content that belong to that selected section.

### Required selection-to-panel behavior
1. Every visible editable target must have a stable mapping from the rendered element to its exact document field, collection item, or owning section.
2. A click on a nested child must resolve to the most specific editable target. If the child itself is not independently editable, select its nearest explicitly defined editable owner; never guess a different field.
3. The preview selection indicator and inspector heading/content must identify the same selected target.
4. On selection change, replace the previous target's inspector immediately. Do not append controls, retain stale controls, or leave the previous part's settings visible.
5. Hide all unrelated element, collection, and section controls while a specific part is selected. Do not show the whole-page form as a substitute for contextual editing.
6. Provide a clear way to exit selection and return to the appropriate page/section overview. Global theme and page-level settings belong in a separate, clearly labelled context; they must not be mixed into an unrelated element inspector.
7. Selecting a different part must always switch the inspector to that new part. Repeated items must retain their own item identity so editing one card cannot accidentally edit another.
8. If a clicked visible element has no supported editing mapping, do not silently open an unrelated inspector. Record it as an editor-coverage gap and either add the correct mapping/control or clearly mark it non-editable.
9. Every control must update only its mapped document value, update the live preview, and use the existing validated save/revision flow.
10. Verify the behavior for text, images, buttons, navigation, section containers, and individual repeated items, including selection changes, clearing selection, narrow mobile layouts, keyboard/focus behavior and reopening saved drafts.

### Acceptance test
A reviewer should be able to click any supported part of the rendered page and immediately see an inspector dedicated to that one part. No unrelated fields should remain visible. Clicking another part must replace the inspector with the newly selected part's controls. This must be verified per template; passing a generic editor test or merely highlighting the clicked element is not sufficient.

**Learning note:** The required experience is not simply "click-to-edit" or "highlight the selected section". It is exact, one-target-at-a-time contextual inspection and editing. Treat this as a reusable Site Studio editor contract for every future template, while preserving existing Simple Editing behavior and keeping Advanced Editor separate.

## Permanent requirement — complete editability of every customer-visible part (20 November 2026)

A template is not editor-ready merely because its main headings and a few images can be changed. **Every customer-visible part that represents customer-owned content or a supported design choice must be selectable and fully editable from its own contextual inspector.** This applies to Maison Velour now and every future template.

### Complete element coverage
Build and maintain a source-to-editor coverage inventory for every rendered element, including:
- Brand/logo, announcement text, each navigation link, header CTA, mobile-menu labels and destinations.
- Every hero eyebrow, heading, paragraph, CTA label and destination, hero image, image description, focal point/crop, badge and decorative content that is intended to be customer-controlled.
- Every section heading, subtitle, paragraph, stat, icon/image, card, card title/description/price/caption, card CTA and destination.
- Every gallery image and caption, testimonial quote/author/occasion, contact detail, social/contact link, footer brand/tagline/copyright and any visible theme element.
- Every enquiry-form heading, description, field label, option, required/optional setting, submit label and success/help message. Runtime-only form inputs must remain safe and must not submit real enquiries from preview.
- Every ready-made part/layout variant: its visible editable text, links, images, image alt text and image positioning must remain mapped after the variant is applied.

### Required controls by element type
- **Image/logo:** upload or replace using the existing Site Studio asset service; show the current image; edit alt text; adjust focal position/crop; provide a safe remove/reset-to-template-image action where supported. Persist opaque asset IDs, never arbitrary executable markup or untrusted URLs.
- **Text:** edit the exact selected text, with the appropriate single-line or multiline control and validated length. Expose supported typography controls (font, size, weight, alignment, line-height and color) through safe package/theme tokens where available.
- **Button/link/navigation:** edit label and destination together; validate safe destinations; keep each repeated navigation item/card CTA independently addressable.
- **Repeated item/card:** select one stable item ID and expose only that item's fields and asset controls. Add/remove/reorder only where the document schema, renderer and save flow all support the operation.
- **Section/container:** expose the selected section's supported content, visibility, layout variant and safe background/style controls. Section order and visibility remain structural controls in their clearly labelled section context.
- **Form:** edit every displayed label, option and customer-facing message, while keeping validation, privacy and preview-safe submission behavior intact.
- **Decorative element:** if it is customer-configurable, provide a mapped safe control; otherwise mark it intentionally non-editable in the coverage inventory rather than implying it is editable.

### Contextual inspector behavior
1. Clicking any supported visual part selects the exact stable document path and owning section/item ID.
2. The panel shows the complete set of controls belonging to that logical part (for example image + alt text + focal position, or CTA label + destination), and hides controls belonging to every other part.
3. Selecting a different part replaces the inspector immediately; stale controls from the previous selection must not remain visible.
4. Clicking a repeated item must never edit a different item with a similar title or array position; use stable item IDs.
5. Nested clicks resolve to the most specific editable child. A non-editable decorative child resolves only to its explicitly declared editable owner.
6. The selected preview outline, inspector title and document path must all refer to the same target.
7. Every control updates only its mapped document property, updates the preview immediately, validates against the package manifest and participates in the existing revision-aware save/publish flow.
8. Uploads must preserve the intended target identity across the asynchronous upload. A late upload must not replace an image in a different item after selection changes.
9. Provide clear selection/reset-to-overview behavior. Global theme controls must remain in their own context and must not appear as unrelated element controls.
10. No dead controls, fake upload success, inert clickable elements, unsupported fields or controls that edit a different visual part.

### Mandatory verification
- Create a renderer-to-editor mapping matrix for every template section and every ready-made variant.
- For each mapped part, test click → exact inspector → edit → immediate preview update → save → reopen, including each image, CTA, navigation entry, repeated card and form label/option.
- Test upload failure, invalid file, replacement, focal-position persistence, stable item identity during asynchronous upload, and removal/reset where supported.
- Test selection switching, clearing, keyboard/focus access, narrow Android layouts, and no unrelated controls visible.
- Keep automated tests, authenticated browser QA and real device visual QA as separate evidence. A source assertion or passing unit test alone does not prove the customer workflow.

**Acceptance rule:** A customer must be able to select every supported editable part and complete all relevant edits for that part without hunting through unrelated section-wide fields. A template cannot be called fully editable until its entire visible-element coverage inventory is mapped, implemented and verified.

### Maison Velour — first complete-part inspector implementation pass (20 November 2026)

**Implemented in source (not yet test-run or Preview-deployed):**
- Selecting a section image exposes its asset upload/replacement, alt-text and focal-position controls together.
- Selecting a repeated collection image exposes those same image controls for the selected stable item ID only.
- Selecting header/hero/card CTA labels exposes the corresponding destination field in the same inspector.
- Selecting a navigation item's label exposes that same item's destination.
- Selecting the enquiry form's visible Name, Phone, Email, Creation Type, Date and Details labels or Submit button resolves to their matching editor fields.
- Selecting the Creation Type label exposes its options collection in the same form-control inspector.
- Added focused source-contract regression tests for image/CTA/navigation grouping, enquiry label mappings, option collection visibility and selected repeated-item visibility.

**Source files touched:**
- `src/site-studio/editor/MaisonVelourEditor.jsx`
- `src/site-studio/renderer/MaisonVelourRenderer.jsx`
- `tests/site-studio/maison-velour-contextual-inspector.test.js`

**Still open before claiming complete editability:**
- Add a full renderer-to-editor inventory and inspect every visible element at every ready-made layout variant.
- Add explicit section/container selection and safe section-level background/layout controls where supported.
- Verify all visible contact, footer, navigation, CTA, image and collection paths, including keyboard and touch selection.
- Confirm upload failure/replacement and asynchronous stable-item identity behavior.
- Run the focused test, full Site Studio/release suites and production build; deploy the exact tested commit to Vercel Preview.
- Complete authenticated save/reopen/publish and Android/desktop visual QA.

This checkpoint is a partial implementation only. Do not describe Maison Velour or future templates as fully editable until all visible editable parts pass the acceptance tests in this contract.


### Maison Velour — section canvas and footer selection follow-up (20 November 2026)

**Implemented in source; execution and Preview verification still pending:**
- Added a validated optional six-digit hex `backgroundColor` property to every Maison Velour section schema.
- Clicking a section's non-text canvas/background now resolves to that section's background inspector instead of being ignored.
- Added a contextual section-background colour control to each section inspector; changing it updates the selected section only.
- Applied the selected background to standard section renderers and the ready-made header, hero and footer part frames.
- Added the missing live-preview selection path for the default footer tagline.
- Added source-contract regression assertions for section background selection/application and footer tagline selection.

**Additional audit finding:** The section canvas/background is now selectable, but this does not yet constitute a full style editor. Per-element typography, spacing, border, overlay, responsive layout and every decorative sub-element still need explicit inventory and supported controls. Verify background contrast/readability, all ready-made variants and the combined contact/enquiry layout before acceptance.

**Current verification state:** source changes only. Focused tests have been authored but not executed; full Site Studio/release tests, build, exact-commit Preview, authenticated save/reopen and Android/desktop QA remain pending. Do not claim customer-ready completion.


### Maison Velour — first Vercel test run and assertion correction (20 November 2026)

- The first Vercel Preview build reached the Site Studio test suite but failed: 641 tests passed and the `maison-velour-contextual-inspector.test.js` file failed.
- Investigation found the newly added source-contract assertions were over-escaped and did not match the source strings. Replaced those brittle regular-expression checks with direct source-string assertions.
- Correction commit: `062c8b034dc480b998a92754b400a41d2c9251b2`.
- A fresh exact-commit Preview build is required. Do not treat the failed run as verification, and do not claim the corrected assertions pass until the next build confirms it.


### Maison Velour — repeated-item test matcher correction (20 November 2026)

- The second Vercel build showed that the new footer/background assertions passed, but an older repeated-item visibility assertion in this test file still failed because its regex did not match the current JSX source.
- Replaced the brittle matcher with a direct source-string assertion in commit `8e895c1a930a960e7a66853f1345b57607b101ae`.
- This is a test-only correction. A fresh exact-commit build must still confirm all tests and the production build pass.


### Maison Velour — section canvas Preview verification (20 November 2026)

- Exact tested/deployed source commit: `8f555c61ac6ac8aea11e47fb28575feeb24c3a90`.
- Vercel Preview deployment `dpl_BJaPczu5fyvDCApH8f3PLddGxayG` reached **READY** at https://company-001-bm6wx2t9r-bhavishyacodzs-projects.vercel.app/studio.
- `npm run test:release` passed; `npm run test:site-studio` passed with **650 tests, 0 failures**; `npm run build` completed successfully (Vite 3.77s).
- The deployed `/studio` route returned HTTP 200.
- This is automated source/build verification only. Manual authenticated click-to-edit, section background contrast, upload, save/reopen/publish, ready-made variant, and Android/desktop QA remain required before customer-ready acceptance.


## Maison Velour contact-label editability — 20 November 2026

- Added schema-validated editable fields for the visible contact headings: address heading, contact/order-desk heading, phone label, email label and opening-hours heading.
- Each label now has a `data-av-path` selection target in the live renderer and its own contextual inspector control. Clicking a label selects that exact label instead of exposing unrelated contact fields.
- Starter values preserve the existing Maison Velour wording. Renderer fallbacks preserve compatibility with older saved documents that do not yet contain the optional label properties.
- Added a focused regression test covering renderer selection paths, manifest validation descriptors and inspector controls.
- Source changes are on `work/bhavishya-residences-template-20261119`. Exact-commit Vercel Preview deployment `dpl_4jsZt982FFgEDKFwWHNGFD5kTXtQ` is **READY** for commit `e6c0aa0cde050ce223f74e4196fd60eaed222f79`: https://company-001-9qqs334ut-bhavishyacodzs-projects.vercel.app/studio. Release checks passed, Site Studio tests passed **651/651**, and Vite build passed in 3.63s. The `/studio` route returned HTTP 200. This does not verify authenticated customer editing, save/reopen, publish, or desktop/Android visual behavior.


### Intake learning update — Maison Velour contact labels and next coverage pass (20 November 2026)

**New rule learned and now part of the Maison Velour reference implementation:** visible customer-facing labels are content, not decorative hard-coded UI. They must be selectable and editable independently wherever the customer may reasonably need to rename them. This includes small labels/headings such as contact headings, phone/email labels and opening-hours headings—not only large hero or section titles.

**Implemented and Preview-verified:**
- Contact labels: `addressLabel`, `orderDeskLabel`, `phoneLabel`, `emailLabel`, and `hoursLabel` are optional manifest-validated fields with starter defaults and renderer fallbacks for older documents.
- Each label has its own renderer selection path and dedicated contextual inspector control.
- Exact-commit Preview: `e6c0aa0cde050ce223f74e4196fd60eaed222f79`; deployment `dpl_4jsZt982FFgEDKFwWHNGFD5kTXtQ`; state **READY**; URL https://company-001-9qqs334ut-bhavishyacodzs-projects.vercel.app/studio.
- Release checks passed; Site Studio tests **651/651**; Vite build passed; `/studio` returned HTTP 200.

**Do not overgeneralize this result:** it proves the five contact labels have source mappings and automated regression coverage. It does not prove every contact detail, social link, mobile-menu string, form option, form success/error message, decorative element or ready-made variant is editable. Continue the renderer-to-editor coverage matrix one visible element at a time, then verify each target through click → dedicated inspector → edit → preview → save → reopen. Authenticated browser and Android/desktop QA remain open.

**Change boundaries:** Preview branch only. No Production deployment/promotion, Supabase/schema/RLS/auth/storage/data changes, legacy editor changes, GitHub Actions or CircleCI.


## Lumen Folio contextual editing and asset coverage — 20 November 2026

- Extended Lumen Folio's manifest/default content with editable navigation destinations, copy-email button wording, contact eyebrow, and per-project image asset ID, alt text and focal position. Navigation labels expose their corresponding destination control in the same contextual selection.
- Added exact-selection inspector behavior: clicking a rendered text/link/image or repeated project/service/metric item narrows the editor to that element and its directly related controls; unrelated palette/section controls are hidden until selection is cleared. Section context is used to distinguish repeated paths such as section headings.
- Added project image upload controls using the existing Site Studio workspace upload callback and existing asset bucket contract (JPG/PNG/WebP/AVIF, max 5 MB). Uploaded asset IDs are stored in the document; asset URLs are resolved by the existing workspace asset resolver. No bucket, policy or database changes were made.
- Fixed a renderer wiring defect: the Lumen Folio Projects renderer now receives the resolved asset URL map, so uploaded images can actually render. Added editable browser/search title and description fields in website details.
- Focused tests were extended for contextual selection, metadata, upload integration and project asset URL propagation. These are source/test changes only at this checkpoint; full suite/build and Preview verification have not yet been recorded.
- Key implementation commits include 3fbaed7387bc636a58c003dc25705b04301974c0, d40fb10e05e3bdf26d4844010666bfca31bd8a5a, e13b8133ceeb0335ea77bbaf310be2a7c5f8d4b1, and e4e49869b5499cd4c38b93844528a28adff85551.
- Remaining acceptance work: verify all visible renderer paths against inspector controls, all section/item variants, responsive and keyboard behavior, real upload→save→reopen, public preview and publish flows. Do not call Lumen Folio customer-ready until these are completed.
- Preview branch only. No Production deployment/promotion, Supabase/schema/RLS/auth/storage-policy/data changes, legacy editor changes, GitHub Actions or CircleCI.


### Intake learning update — Lumen Folio contextual editing and image controls (20 November 2026)

The user explicitly requested that Lumen Folio also be fixed comprehensively. Apply the same exact-element rule learned from Maison Velour: clicking a part of the rendered website must reveal only the inspector controls for that part, with related controls grouped only where they belong to the selected element.

**Implemented in source; verification pending:**
- Section-aware selection disambiguates repeated property names such as `props.title` and `props.eyebrow`.
- The inspector hides unrelated sections and unrelated fields after a canvas selection; customers can clear selection to return to global settings.
- Related controls are grouped for navigation and CTA destinations, social/contact destinations, and each individual project card.
- Project artwork can be replaced through the existing Site Studio image-upload contract; each project also has its own alt text, focal-position, artwork-style and destination controls. Existing inline SVG art remains the fallback.
- Header navigation destinations, website title/description, contact eyebrow and Copy Email label are editable.
- The default email is blank, avoiding a false claim that an example inbox is real. Unverified numeric portfolio claims were replaced with neutral starter copy.
- Regression assertions were added to the Lumen Folio package test file.

**Mandatory next verification:** exact branch-head tests/build and Vercel Preview; then authenticated browser checks for selecting different sections/items, upload/alt/focal persistence through save and reopen, and publish. Verify mobile menu, keyboard and touch behavior, responsive desktop/tablet/narrow Android layout, reduced motion, focus and contrast. Do not claim customer-ready until all visible rendered paths are mapped to the correct inspector control and manually verified.

The original source does not contain a contact form or enquiry inbox. Do not invent or imply a live owner inbox. Preview-first and all existing production/legacy protections remain unchanged.


## Lumen Folio preview/build status correction — 20 November 2026

- Two Preview build attempts were made while integrating the new Lumen Folio contextual editor and project image support. The first exposed a stale focus assertion in the Lumen Folio test; the next exposed a duplicated metadata updater and then a focus-contract mismatch. The source/test corrections are now present on the branch, including a single site metadata updater, renderer asset URL propagation, editor-mode CTA guard, and aligned focus assertion.
- The current branch head after the additional section-background, collection-ordering, metadata and inspector-pairing pass is `2aa96a6e7a5bbb5690b9a5097b5ceaf0d630b320`.
- The latest deployment request was blocked by Vercel with HTTP 402: the team's Vercel API deployment daily limit was exceeded (retry-after 24 hours). Therefore the latest source has **not** received a successful fresh Vercel build, and no current READY Preview URL is claimed. The earlier two deployment attempts are failed builds and must not be used as acceptance evidence.
- Next action when Vercel permits deployments: run the complete release checks + Site Studio test suite + Vite build on the latest branch head, then verify /studio and Lumen Folio in an authenticated browser. Still outstanding: live upload→save→reopen, publish/public output, and desktop/mobile interaction QA.
- No production deployment/promotion or Supabase/database/storage-policy changes were made. Legacy editor and other template packages remain outside this task.


### Lumen Folio coverage extension — 20 November 2026

Additional source-level work now covers independent section background colors for all six main sections, ordered collection editing (move up/down, add, remove), paired label/destination controls for email/WhatsApp/social/navigation/CTAs, and published browser title/meta description. The public Copy Email action is hidden until an actual valid email is configured, while remaining selectable in the editor.

Current branch head: `2aa96a6e7a5bbb5690b9a5097b5ceaf0d630b320`. The first build attempt failed on an outdated test expectation for `field.focus()`; the source now focuses the matching control and the test expects that behavior. A fresh Vercel deployment was blocked by the team daily API deployment limit (HTTP 402, retry-after 24 hours). There is no current READY Preview for this branch head. No test pass or customer-ready claim is made until a fresh exact-commit build and manual customer-flow QA succeed.


### Lumen Folio inspector isolation refinement — 20 November 2026

When a customer selects one specific project/service/metric field, do not leave collection-level Add/Remove/Reorder actions mixed into that element's inspector. Lumen Folio now hides those actions while a specific element is selected; clearing selection restores collection management. The brand name now pairs with its own editable home destination. Project title, artwork style and destination remain independent; only selecting the artwork itself exposes the image-related fields and its linked destination. Regression assertions cover these rules. Fresh test/build/Preview and authenticated interaction QA remain pending.


### Lumen Folio element-level follow-up — 20 November 2026

The project image control now supports both upload/replace and removing the uploaded asset reference to restore the chosen built-in artwork. The brand name and home destination are paired in the inspector. Collection management actions are suppressed while a single element is selected, keeping the inspector focused on the selected part. Regression assertions were added. Current source checkpoint: `220310730898a35926d45662a57b682bb4f26298`. This has not yet been rebuilt or browser-verified; the previous Vercel daily deployment quota rejection is still the blocker.


### Inspector precision correction — 20 November 2026

The project image removal action now appears only in the corresponding image inspector (or the unfiltered section view), not while another field in the same project card is selected. A regression assertion was added. Source checkpoint: `5e172a430fbe9a93d7afd695e59a3f0360c59e23`. The previous Preview is READY for the preceding commit; this final small correction requires a new exact-commit Preview before visual verification.


### Regression assertion correction — 20 November 2026

The image-removal inspector visibility change remains in source. The first exact-commit Preview failed because the new test regex omitted the literal `@` in the stable repeated-item path; this was a test-pattern issue, not a runtime JSX/build syntax error. The assertion now uses an exact source substring including the stable item ID expression. The failed deployment is `dpl_9sRa7LjRrrfVEHQx1kwUde7Vco5f`; do not treat it as a passing Preview. Current source checkpoint: `5b191e48512ab33bbdd07ffca68ad5ef30fe7e36`. A fresh exact-commit build is required.



### Exact-commit Preview verification — 20 November 2026

- Vercel deployment: `dpl_36pcuFokW9jwAroSEA5kVB8XMMw1`
- Preview: https://company-001-fj7auvq9r-bhavishyacodzs-projects.vercel.app/studio
- Vercel state: `READY`
- Deployed branch: `work/bhavishya-residences-template-20261119`
- Deployed commit: `412e74fad50f6a17c98d237ec0a0d0cade17ca92`
- Full Site Studio tests: 651 passed, 0 failed
- Release checks: passed
- Vite production build: passed (3.21s)
- `/studio`: HTTP 200

The earlier deployment `dpl_9sRa7LjRrrfVEHQx1kwUde7Vco5f` failed only because its newly added test regex omitted the literal `@` in the repeated-item path. The assertion was corrected, and this subsequent exact-branch build passed. The READY Preview proves the source/build checks and route response; it does not prove authenticated customer click/edit/save/reopen/upload/publish interactions or manual responsive visual QA. Those remain open.


## Factory-wide learning protocol link — 20 November 2026

The reusable learning, source-tracing, exact-element editing, regression, and evidence rules now live in [SITE-STUDIO-TEMPLATE-LEARNING-SYSTEM.md](./SITE-STUDIO-TEMPLATE-LEARNING-SYSTEM.md). Read and apply that protocol before every new template intake or repair. Do not treat an already implemented but unverified feature as missing; classify it as an acceptance task first.

For the current Lumen Folio checkpoint, substantial implementation and 651 passing Site Studio tests are already recorded. The remaining work is primarily authenticated customer-flow and device acceptance, not rebuilding the feature set.


---

## 11. Mandatory trusted package-release registration gate (added 20 November 2026)

**Critical correction:** A frontend package registry entry does not make a template available for draft creation. The create-draft RPC checks the exact `package_id`, `package_version` and `schema_version` against the active rows in `public.site_package_releases`. A missing row produces `site_package_unavailable`.

For every new template, the intake owner must complete all of these before telling the user to create a site:

1. Add the native package manifest, default document, renderer, editor, CSS and registry entry.
2. Add a timestamped, idempotent SQL migration in `supabase/migrations/` that registers the exact package identity in `public.site_package_releases`.
3. Add a package regression test that reads the migration file and asserts the exact package ID, package version, schema version and active flag. Do not rely on visual registry presence as proof of database registration.
4. Apply the release migration to **Testing001** for Preview only. Record the resulting migration version.
5. Query `public.site_package_releases` and confirm the exact identity exists with `is_active = true`.
6. Run release checks, all Site Studio tests and the production build; deploy the exact branch commit to Preview.
7. Test actual draft creation, edit, save, reload and publish using a Preview account before calling the intake complete.

**Do not** fix this error by changing the draft RPC, weakening the allowlist, allowing client-side inserts into the release table, or repeatedly redeploying the frontend. Diagnose the exact package identity and missing/inactive database row first.

### Vibe Card incident record

- Error: `site_package_unavailable` while creating a Vibe Card draft.
- Root cause: `tpl_vibe_card_v1` / `1.0.0` / schema `1` existed in the frontend registry but had no row in Testing001's trusted package-release table.
- Tracked migration: `supabase/migrations/20261120164414_register_vibe_card_template_release.sql`.
- Applied Testing001 migration: `20261120164414_register_vibe_card_template_release`.
- Post-apply SQL verification returned exactly one matching row with `is_active = true`.
- Added a Vibe Card regression assertion requiring the matching release migration and exact identity.
- No Production Supabase, Production branch, customer data, RLS policy, schema definition, or legacy template/editor change was made.


---

## 12. Mandatory editor and live-palette acceptance gate (added 20 November 2026)

A template is **not intake-complete** merely because it has a dedicated React editor component or a live renderer. The package must deliver a usable editing experience and a persisted theme system, and both must be tested in the actual template preview.

### 12.1 Editing system — required for every new template

Before marking any package ready, verify and record:

1. **Correct editor wiring:** the registry points to the package's intended editor, and the actual Use template → draft → Edit flow opens that editor. A component existing in the repository is not proof it is wired or reachable.
2. **Preview-to-editor mapping:** selecting/tapping a visible heading, paragraph, image, button, social link, or collection item in the rendered preview selects the correct owning field/item. The inspector must not silently map every child to an unrelated section-level field.
3. **Contextual inspector:** show controls for the selected element or selected section, not an overwhelming dump of every field at once. Provide clear section navigation and a way to choose another field.
4. **Immediate feedback:** editing text, links, images, visibility, or collection items updates the preview immediately.
5. **Real asset controls:** image upload uses the approved Site Studio asset/storage adapter, displays the returned asset in preview, and prevents save/publish while upload is in flight. No fake local-only success.
6. **Collection controls:** add/edit/remove/reorder items with validation and stable unique IDs. Raw JSON editing may be an advanced fallback, not the only beginner-facing collection editor.
7. **Persistence:** save, reload/reopen, and publish must preserve the same values and asset references, with existing revision/conflict protections intact.
8. **Responsive/accessibility:** inspector is usable on Android/mobile and desktop; controls have labels, keyboard focus, and accessible selection state.
9. **Regression tests:** cover registry wiring, preview selection mapping, selected-field editing, image upload, collection behavior, save/reload, and publish callback contracts.

Do not claim Canva-style editing from a whole-page form with no preview selection mapping. Do not claim a collection editor is beginner-friendly if the only way to manage items is to type raw JSON.

### 12.2 Live colour palette — required for every new template

1. Provide several curated, template-appropriate palette presets.
2. Provide safe custom colour controls for the important tokens supported by that design (at minimum page background, text, accent and card surface).
3. Selecting a preset must update the entire live preview immediately: page background, cards, typography, borders, badges, buttons, links, forms, gallery surfaces and hover/focus states where applicable.
4. Palette and custom overrides must be stored in the site's document metadata using a validated allowlisted token contract.
5. Renderer CSS must consume theme variables. Do not leave important visual regions hard-coded to the original palette.
6. Provide reset-to-preset/default behavior.
7. Verify save → reload → editor → published render consistency; the selected palette must not reset when the page is reopened.
8. Check contrast, focus/hover states, and responsive rendering for every preset.
9. Add tests for every palette preset, token validation, live renderer application, persistence contract, and reset behavior.

A static colour swatch or a palette picker that only changes the editor chrome does not satisfy this requirement. The customer's website itself must change.

### 12.3 Template release sign-off matrix

Every template's intake report must explicitly mark each item **implemented / partially implemented / not implemented / verified in browser**:

- registry and correct editor wiring;
- preview click-to-edit and contextual inspector;
- text/link/image/collection editing;
- upload, save, reload and publish;
- curated palette presets and custom overrides;
- palette persistence and public-renderer consistency;
- desktop and Android/mobile visual QA;
- trusted database package-release registration;
- exact Preview deployment commit and end-to-end draft creation.

Automated tests and successful deployment do not substitute for authenticated browser verification. If any required editing or palette item is missing, keep the template in **incomplete intake** status and disclose the gap; do not present it as a finished customer-ready template.

### Vibe Card editor and palette checkpoint

- Added preview click-to-edit selection using renderer `data-av-path` metadata and a contextual inspector with section navigation and one selected field at a time.
- Added five curated palettes (Violet Studio, Soft Lavender, Calm Ocean, Fresh Mint, Warm Blush), custom page/text/accent/card colour controls, and reset-to-default.
- Palette choice and overrides are persisted in `document.metadata.theme` and applied by the public/preview renderer through package CSS variables.
- Added focused source-contract tests for preview selection, contextual inspector, theme persistence, renderer variables, and reset control.
- Current limitations to close before calling the editing system fully complete: link/gallery collections are still edited as validated JSON arrays rather than beginner-friendly add/edit/remove cards; click-to-edit currently selects the owning field and does not yet expose precise image crop/position, typography, or per-element style controls. These must remain visibly marked as partial until implemented and browser-tested.
- Build, full test suite, Preview deployment and authenticated editor/palette workflow QA are pending for this checkpoint.


## Vibe Card editor/palette verification — 20 November 2026

- Source commit tested and deployed: `1e5cc5d34badf6b18ce7e44c07015e92770964d7`.
- Render Preview deployment: `dep-dc07mqvcd8ss73aang7g` — **LIVE** at https://company-001-familiar-flow-preview-7bdg.onrender.com/studio.
- Full release/Site Studio test command: **712 passed, 0 failed**. The Vibe Card contextual editor/palette test and dedicated registry wiring test both passed.
- Vite production build completed successfully (`built in 3.40s`).
- The trusted Vibe Card package-release record is active in Testing001 from the previously recorded migration. No further Testing001 change was needed for editor/palette work.
- Authenticated browser/Android visual QA, real tap-to-edit behavior, and save/reopen/publish palette persistence are not independently verified by this automated build.
- Remaining editor limitations: link/gallery collections still use JSON array editing; image crop/position and per-element typography/style controls are not yet implemented. Keep these marked partial.
- Production and legacy template/editor systems remain untouched.


## Vibe Card contextual editor + palette final source checkpoint — 20 November 2026

- Latest source commit with direct social-link field mapping and the matching regression assertion: `bd4587d61be7f2c91d855b07e4c334c2a580d079`.
- Render Preview deployment `dep-dc07o2pm7unc73drf68g` is **LIVE** for that commit: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio.
- Release/Site Studio test run: **712 tests, 712 passed, 0 failed**. Vibe Card contextual editor/palette contract, dedicated registry editor wiring, social link field mapping, and WhatsApp validation passed.
- Vite production build succeeded (`built in 3.44s`).
- This verifies source contracts, automated tests, build, and Render platform deployment. It does not prove authenticated browser interaction, visual parity, save/reopen/publish persistence, or Android QA.
- Known partials remain: link/gallery collection management is still a validated JSON editor rather than beginner-friendly item cards; crop/position and per-element typography/style controls are not built. Palette contrast across every real browser state still needs visual review.
- No new Testing001 changes for this editor/palette enhancement. The earlier trusted package-release registration remains active. Production and legacy template/editor systems remain untouched.


## Vibe Card Collection Editor 2.0 + palette token checkpoint — 20 November 2026

- Replaced link/gallery raw JSON editing with beginner-friendly collection item cards.
- Link and gallery items now support add, edit, remove and reorder operations while retaining stable IDs and schema limits (5 links, 3 gallery tiles).
- Link item fields: title, description, URL and small label. Gallery item fields: title, description and URL.
- Preview item path `props.items.@<id>.title` selects the matching collection item in the contextual inspector.
- Added mobile-friendly item-card controls and regression contracts for CRUD/reorder and item-level selection.
- Applied persisted theme variables to core renderer surfaces that previously retained fixed colours, including cards, profile, avatar, social controls, spotlight copy, secondary actions, link hover, contact empty state and footer.
- Source commit: `f0f493d443e6845efbaa3d63d6a00703892b16d1`.
- Render Preview deployment `dep-dc07ta95efls73b2rqi0` is **LIVE**: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio.
- Release checks passed (7 theme-isolation checks; Supabase Edge Function production-origin/authorization contracts passed). Site Studio suite: **714 passed, 0 failed**. Vite build succeeded in 3.20s.
- Still partial: authenticated browser testing of collection operations and save/reload/publish; Android QA; gallery item image asset rendering/upload; crop/position; per-element typography/style controls; full palette contrast review.
- Preview-only. No Production, Supabase, customer data, auth/storage/RLS, or legacy editor/template changes.


## Template-gallery palette visibility correction — 20 November 2026

- Root cause: the preview-theme adapter only exposed Maison Velour and Lumen Folio. Vibe Card's five palettes existed only in the contextual editor and were therefore invisible on its Templates gallery card before selection.
- Added a shared Vibe Card palette source used by the editor, public renderer and gallery preview adapter.
- Template cards now show named, selectable colour swatches before Full preview / Use template. Choosing a swatch updates the card's actual showcase.
- Use template from the card now hands the selected themed document into draft creation; it no longer silently falls back to the default palette.
- Added regression coverage requiring palette visibility, Vibe Card adapter support, live preview document wiring, shared palette definitions and selected-palette handoff.
- Source branch: `experiment/familiar-flow-full-site-20261120`. The application is deployed to Render Preview and automated checks passed. Authenticated browser and Android/mobile visual QA remain open.


## Deployment verification — 20 November 2026

- Render Preview service: `company-001-familiar-flow-preview`.
- Preview URL: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio
- Deployed application commit: `49ec22c163e2beba47a717a1ef51752fa03441f5`.
- Render deployment: `dep-dc085um7bikc73fk0aog` — **LIVE / successful**.
- Automated Site Studio suite: **715 passed, 0 failed**.
- Vite production build: successful, 3.76 seconds.
- Palette visibility and live-themed-preview regression tests passed.
- Remaining validation: authenticated browser QA and Android/mobile visual QA, including manual confirmation that selecting a palette updates the visible gallery showcase and Use template opens the draft with that palette.
- No Production promotion or Supabase/database/RLS/storage/auth/customer-data changes. Legacy template/editor remains untouched.


## Universal Simple Editing engine requirement — 21 November 2026

- Every future template must use the shared Universal Simple Editing engine by default; a package-specific full editor is not the default.
- Template intake must declare the versioned `simpleEditing` capability: section labels, typed field descriptors, typed collections, renderer path mappings, and approved extension identifiers.
- Arrays/objects must use typed collection/object controls. Never expose structured data through a plain textarea or silently convert it to a string.
- Shared engine owns the frame, section navigation, contextual preview selection, inspector, dirty/save/publish state, validation, undo/redo, accessibility and responsive/mobile behavior.
- Package-specific extensions (e.g. palettes or imported-tree inspection) must live inside the shared shell and use shared document/history/save state.
- Before a package is marked ready, test field coverage, click-to-edit mapping, collection CRUD/reorder, upload failure safety, save/reload/publish, undo/redo, revision conflicts, desktop/tablet/Android and accessibility.
- Architecture and phased migration: `docs/SIMPLE-EDITING-UNIVERSAL-ENGINE.md`.
- This is a required future-template contract, not a claim that the universal engine is already implemented. Existing package editors remain registered until the shared replacement passes migration gates.


---

## Universal Simple Editing Engine requirement — 21 November 2026

Every new template must use the shared, manifest-driven Simple Editing capability by default. Do not create another package-specific full editor just to expose template content.

- Declare a versioned `simpleEditing` capability with `contractVersion: 1`, one friendly section-navigation entry for every manifest section, and renderer bindings that map stable `data-av-path` values to exact manifest field IDs.
- Use typed collection descriptors for repeated cards, links, services, products, testimonials, gallery items, FAQs and other repeated content. Never store an array/object in a text field or use JSON text editing as a beginner-facing fallback.
- Every collection item requires a stable ID. Item fields must map to the real item schema; the stable ID cannot be edited. Collection limits cannot exceed the package schema.
- Renderer paths for collection items use the explicit `props.<collection>.@{itemId}.<field>` contract. A preview click must resolve the correct section, field, stable item ID and item field. Do not use text matching or open an unrelated inspector when the mapping is missing.
- The shared inspector must narrow to the selected field/item and offer a clear way back to all section settings. Collection item selection should focus/highlight that exact item field.
- Unique package behavior must be a declared, safe extension inside the shared editor frame. Extensions cannot replace shared save/publish, validation, history, responsive behavior, accessibility, or navigation.
- Existing package-specific editors must remain in place until each package has a verified adapter and passes its own renderer-to-editor coverage matrix. Do not switch the registry wholesale based on fixture-only tests.
- Keep Simple Editing separate from Advanced/Professional Editing. Do not reconnect the archived legacy editor/template system.

**Current foundation status:** The versioned contract validator, typed collection schema validation, collection-card control, and generic preview-path resolver now exist on `work/universal-simple-editing-phase1-collections-20261121`. The generic fixture covers the contract. The exact code commit `9aeb9d7d49bb7fd3a6ab81bf94cff84f68c22213` is READY on Vercel Preview (https://company-001-eomdc5xlv-bhavishyacodzs-projects.vercel.app/studio); release checks passed, Site Studio tests **765/765**, and Vite build passed in **4.65s**. Serene Studio's manifest has now opted into this contract and declares typed collection fields and renderer mappings, but its registry still uses the existing package-specific editor. This is manifest adoption only; the editor has not been switched. Every package must be migrated package by package only after its unique features are preserved as shared-engine extensions. Authenticated desktop/Android QA remains mandatory before adoption.



## Universal Simple Editing rollout checkpoint — 21 November 2026

- All six schema-backed design templates now register the same `UniversalSimpleTemplateEditor` entry point from the package registry. The shared editor owns the preview-first canvas, preview-click selection, anchored floating inspector, hide/reopen behavior, mobile bottom sheet, All Sections drawer, save/publish and undo/redo integration.
- Package differences are handled by manifest schemas and shared extension slots: `UniversalReadyMadePartsExtension` preserves compatible ready-made section libraries; `UniversalThemePaletteExtension` preserves supported theme palettes, custom colours and font options. These extensions stay inside the shared inspector, not separate editor layouts.
- `ImportedWebsiteEditor` remains the only registry exception because imported HTML has a distinct editable document/tree model. Do not force it into schema-driven section editing without a dedicated safe tree adapter.
- Registry contract test enforces six shared-editor registrations and the imported-site exception. Shared editor/extension tests and manifest-adapter tests are included.
- Vercel Preview: **READY** — https://company-001-rllspixp8-bhavishyacodzs-projects.vercel.app/studio
- Deployment `dpl_GQGp5Zn6AUSSKRz37en5xtqw5abz`; tested source commit `46920ab6d1fcd7ce881c79dfaba6b886a49ce78e`; branch `work/universal-simple-editing-phase1-collections-20261121`.
- Verification: release checks passed; Site Studio tests **788 passed, 0 failed**; Vite production build succeeded in **5.02s**. Automated build success does not replace authenticated desktop/Android interaction testing, nor save/reopen/publish persistence QA.
- New-template rule: schema-backed templates must register `UniversalSimpleTemplateEditor`; package-specific differences belong in schemas and shared extension data/components. Do not create another template-specific editor layout.
- Production, Supabase, Advanced/Professional Editor, and legacy editor/template systems remain untouched.

# Stack Mode — implementation audit and staged plan

**Date:** 23 November 2026  
**Repository:** `bhavishyacodz/bringmyweb`  
**Work branch:** `work/dimw-universal-business-template-20261123`  
**Base:** `main` at `071f854af03e684129f55ceb174e76d2c8c88354`  
**Audit scope:** current native Site Studio package registry, active Easy Editing runtime, document/schema validation, section controls, reusable part infrastructure, carousel-related components and current verification records.

## Product interpretation

Stack Mode is now specified as a distinct structural editing experience beside Easy Editing. It must reuse the existing package registry, safe document model, renderers, asset resolver, validation, history, save/revision and publish services. It is not a new website builder and must not replace Easy Editing.

This new product requirement supersedes the older documentation statement that Element and Stack are merely two contexts inside Easy Editing. That older behavior is the baseline to preserve while the new Stack Mode is introduced separately.

## Current implementation findings

### Implemented in source

- The package registry routes the schema-backed DIMW Universal Business package through `UniversalSimpleTemplateEditor`, which wraps the shared `SchemaDrivenTemplateEditor`. Package differences are supplied by schema/manifest data and native renderers.
- The active schema-driven editor renders the actual registered template renderer against the current document and supports preview selection through stable `data-av-path` bindings.
- The current editor has an All Sections drawer and a contextual inspector. The section inspector provides Move Up / Move Down where the package declares section ordering.
- Optional sections can be shown/hidden by toggling the section's `enabled` value. Required sections are not offered the same visibility control.
- Typed schema-backed fields include text, textarea, number, link, email, telephone, select, toggle, colour and image-asset controls. Object arrays with stable IDs are adapted to typed collection controls.
- Collection operations include add, edit, remove and lower-level move/reorder helpers. Stable item IDs and item-count constraints are validated.
- Shared document history exposes undo/redo and dirty-state information. The schema-driven editor invokes the existing save callback and save-before-publish callback.
- The document validator checks package-defined section/property schemas, safe identifiers, asset references and unsafe markup. The native package system does not require arbitrary HTML or JavaScript in section data.
- DIMW's current schema declares the native business sections and section-ordering capability. Its renderer exposes stable section and field markers for supported preview selection.
- Existing template-showcase carousels and the form-design preset carousel exist, but serve different purposes from a customer-added website carousel section.

### Partially implemented — not completion evidence

- Section order can be changed with explicit Move Up / Move Down controls. The current drawer is driven primarily by manifest section definitions, not a full document-ordered structural stack with drag-and-drop.
- Section selection and editing work through schema/renderer bindings, but there is no general nested component tree that lets a user independently select every supported child component.
- Collection item move helpers exist, but complete beginner-facing collection reorder/duplicate UX is not uniformly exposed.
- Section visibility exists for optional sections. A first-class hidden/locked state model and corresponding visual states in a dedicated stack are not present.
- Existing responsive editor styling includes mobile layouts, safe-area handling and touch-aware panel behavior. Physical Android/tablet acceptance has not been completed.
- Undo/redo, dirty state, save and publish callbacks are implemented in the shared editor path, but authenticated save → reload/reopen → publish behavior and revision-conflict recovery have not been proven through a real browser workflow on this branch.

### Missing for the requested Stack Mode

- A separate Stack Mode entry/switch that preserves Easy Editing and safely carries the same in-memory unsaved document/history between modes.
- A dedicated document-ordered Stack panel with drag-and-drop reordering, touch-friendly reorder controls, selected/hidden/locked states and collapsible rows.
- A native Add Section library with categories, visual previews, descriptions, insertion position and package compatibility filtering.
- Registered section definitions that safely create new schema-valid document sections with stable IDs and template-appropriate native rendering.
- Safe duplicate/delete/reset actions, confirmation and protection for required/singleton sections.
- A validated lock state and lock/unlock UX, if lock is retained as a product feature. It must not be confused with authorization or security.
- A general section/component hierarchy with independently selectable supported components and parent/child-safe operations.
- A reusable carousel/slider section contract and registered renderer, including the nine requested content variants (image, hero, product, service, testimonial, portfolio, logo, team and generic card).
- Carousel slide add/remove/reorder/edit, asset replacement, link/button editing, responsive visible-card settings, spacing, aspect ratio/image fit, navigation, pagination, autoplay controls, transition presets, reduced-motion, keyboard and touch behavior.
- Preview-before-apply for carousel design presets and preservation of slide content when switching presets.
- Actual template-package integration and regression coverage for all structural operations and carousel variants.

## Verification status

- The DIMW branch's recorded release checks, Site Studio test suite and Vite build passed for its documented source checkpoint; its Vercel Preview reached READY.
- This audit is a source/documentation inspection. It did not run a new build or tests on the current branch head.
- No authenticated browser workflow, physical Android interaction, real image upload, save/reload/publish flow or carousel touch/accessibility test was performed as part of this audit.
- A READY deployment or source-contract test is not evidence of customer-ready Stack Mode.

## Staged implementation plan

### Stage 0 — audit baseline
- Preserve this evidence-based audit and the updated product decision in repository continuity docs.
- Keep the existing Element/Stack Easy Editing behavior intact until the separate mode is wired and tested.

### Stage 1 — safe structural document operations
- Add a versioned, data-only Stack Mode capability contract to package schemas.
- Implement pure, validated operations for reorder, duplicate, add, hide/show, lock/unlock, reset and delete.
- Enforce required/singleton rules, stable IDs, allowed section definitions, schema validation and immutable updates.
- Add focused tests using the real DIMW package and representative existing packages. Do not change persisted draft identity or existing section content.

### Stage 2 — registered section library
- Add an allow-listed section-definition registry. Each definition supplies compatible package IDs/capabilities, safe default properties, category, display metadata and a native renderer binding.
- Build Add Section with insertion-before/after and preview-before-insert. Never accept user-supplied HTML/JS or arbitrary renderer names.

### Stage 3 — dedicated Stack Mode workspace
- Add a separate mode entry and responsive three-area UI: live canvas, document-ordered stack, contextual editing panel.
- Reuse the current document controller, undo/redo, dirty-state, save/revision and asset-upload services. Preserve unsaved changes when switching between Easy Editing and Stack Mode.
- Implement pointer/touch/keyboard reorder and explicit Move Up/Down fallbacks. Keep touch targets accessible and prevent horizontal overflow.

### Stage 4 — component-level editing
- Extend schema/renderer metadata to describe supported child components and stable parent-child paths.
- Allow independently selecting and editing registered child components without detaching or corrupting their parent section.

### Stage 5 — reusable carousel/slider system
- Register one safe carousel section contract and shared accessible renderer.
- Support the nine requested content variants through data/schema presets, not nine unrelated slider implementations.
- Add slide management, visual presets, responsive settings, touch/keyboard support, lazy image loading, reduced-motion and pause-on-interaction behavior.

### Stage 6 — verification and rollout
- Run focused tests, complete Site Studio suite, release checks and Vite production build.
- Deploy an exact-commit Vercel Preview without Actions/CircleCI.
- Verify real package drafts, selection, all structural operations, carousel editing, save/reload, conflict recovery, desktop/tablet and Android touch/keyboard behavior.
- Keep all work Preview-only. Do not touch Production or either Supabase environment unless a separate explicit authorization is given.

## Non-negotiable boundaries

- Easy Editing remains intact and independently usable.
- Keep native template package IDs, versions, schemas, renderers, visual identities and existing drafts compatible.
- No arbitrary HTML/JavaScript execution or bypass of the package registry.- No Production deployment or Production Supabase/database/RLS/migration/Storage/Auth/customer-data changes.
- No legacy template/editor reactivation.
- No GitHub Actions or CircleCI.
- Report implemented, automated-tested, Preview READY and browser-verified as separate evidence levels.

## Carousel ready-made parts — first implementation slice

**Source files added:**
- `src/site-studio/parts-library/carousel-parts.js`
- `tests/site-studio/carousel-parts.test.js`

**Registered part catalogue:** Image Carousel, Hero Slider, Product Carousel, Service Carousel, Testimonial Carousel, Portfolio Carousel, Logo Carousel, Team Carousel and Custom Card Carousel. Each definition includes category, short description, native preview key, compatible package allowlist and typed starter slide fields.

**Registered visual presets:** Minimal, Modern, Elegant, Editorial, Creative, Full-width and Compact cards.

**Safe data operations:** `listCompatibleCarouselParts` filters by package ID; `createCarouselSection` creates a data-only section from a registered part and preset, with stable slide IDs and conservative defaults (autoplay off); `applyCarouselDesignPreset` changes presentation metadata while preserving slide content and settings.

**Important status:** This is the catalogue/data-operation foundation only. It does NOT yet register a carousel section in the DIMW package schema, render a carousel on the customer website, expose the visual part-picker UI, upload slide images, or provide slide editing/reordering. The preview keys are identifiers for the future native preview renderer, not a claim that previews are already rendered. No automated tests or build have been executed for these new commits in this checkpoint.

**Next:** define the `carousel` section schema and default document shape, implement one shared accessible native renderer, then connect Add Section preview/apply and slide controls to the shared editor operations. Keep package compatibility and existing drafts intact.

## Carousel package renderer and preview picker — implementation slice

**Added:**
- Registered a non-singleton `carousel` section in the DIMW package schema, with nine variant values, seven design preset values, typed slide data and responsive/accessibility settings.
- Marked the section `stackModeOnly: true` and updated the existing Easy Editing manifest adapter to exclude Stack-only sections from Easy Editing controls. The carousel remains schema-validated and native-rendered without changing existing starter documents.
- Added the shared native carousel renderer to the DIMW template. It uses native horizontal scrolling/snap for touch, keyboard arrow support, labelled previous/next and pagination controls, lazy image loading for non-initial slides, reduced-motion checks and autoplay disabled by default.
- Added responsive styling for desktop/tablet/mobile card counts and all seven preset visual treatments.
- Added `CarouselPartLibrary.jsx`, a package-filtered preview-first part picker with nine selectable layout thumbnails and seven preset choices. It calls a parent `onChoose({partId,presetId})` callback; it does not mutate or save a draft itself.
- Added tests for the catalogue, safe section factory, preset content preservation, DIMW schema validation, renderer safeguards and Easy Editing isolation.

**Not yet complete:** the part picker is not yet mounted inside a dedicated Stack Mode Add Section flow. Its thumbnails are layout previews, not an interactive full-size live template preview. The new carousel section is not yet inserted into an existing draft by a customer-facing flow. Slide management controls are schema-backed but need the Stack Mode panel; image upload, reordering, add/remove UX, and full visual acceptance remain pending. The current renderer supports the slide transition only; other transition effects are intentionally not exposed.

**Verification:** regression tests have been authored but not executed in this checkpoint. No Vite build, Vercel deployment, authenticated browser test or Android device test is claimed.

## Carousel implementation verification checkpoint

- First Preview build attempt exposed schema-contract issues (unsupported numeric enums, an unsupported collection link control, missing Simple Editing metadata coverage, and a nested-settings test assertion). These were corrected in subsequent commits.
- The next build completed the Site Studio test command, including the new carousel tests, but the Vite compile failed on literal escaped newline characters in the carousel renderer. That source issue was corrected in commit `7260488050dce054d82ea3a071005e0efe0f2394`.
- Responsive numeric bounds were then added to the carousel schema in commit `e0974eb89fd2c1ee475951a3b9769dad2bb4980b`.
- A new Preview deployment for the corrected head could not be created: Vercel returned HTTP 402 `api-deployments-free-per-day` (resource limit, retry after 24 hours). No CLI fallback was available in this session.
- **Current exact source head:** `e0974eb89fd2c1ee475951a3b9769dad2bb4980b`.
- **Current verification:** the test suite passed on the immediately preceding source before the final renderer newline/schema-bound corrections; the final head has not yet been rebuilt. No READY Preview or browser/device verification is claimed.
- Next action: after the Vercel deployment quota resets, create a Preview from the exact current head, resolve any remaining build errors, then wire `CarouselPartLibrary` into the dedicated Stack Mode Add Section flow. Existing Easy Editing remains protected by the `stackModeOnly` adapter filter.

## Stack Mode + ready-made carousel integration checkpoint

**Now implemented on the preview work branch:**
- Dedicated Stack Mode entry in the existing schema-driven editor; the existing All sections / Easy Editing entry remains separately available.
- Stack Mode panel lists the document's sections in order and supports moving sections up/down, hiding/showing optional sections, protecting required sections from hide/delete, and deleting optional sections.
- Carousel Add Section flow opens a package-compatible, preview-first picker with 9 registered carousel part types and 7 design presets.
- Adding a carousel inserts a safe data-only section into the existing site document; no arbitrary HTML is accepted.
- Carousel sections render through the DIMW native package renderer with responsive card counts, swipe/scroll snapping, keyboard arrow navigation, dots/arrows, lazy image loading, reduced-motion handling and autoplay disabled by default.
- Stack Mode includes carousel heading/subtitle/style controls, slide add/remove/reorder, typed text fields and image upload through the existing upload callback. Image references remain asset IDs, not raw image URLs.
- Carousel sections are marked Stack Mode-only and filtered out of the Easy Editing manifest. The original Easy Editing All sections controls are retained.
- New regression tests cover the package contract, section registration, picker presence and Easy Editing isolation. Tests/build/browser acceptance have not yet been run.

**Known limitations before this is customer-ready:**
- Section reordering is currently via explicit up/down controls, not drag-and-drop.
- Carousel image upload depends on the existing workspace upload callback and must be verified with an authenticated account.
- Browser rendering, actual uploaded images, save/reload/reopen/publish, responsive Android touch behavior and revision-conflict handling still require Preview QA.
- Stack Mode currently offers direct controls for carousel slides; generic nested child-component selection and complete per-section structural operations are still future work.
- Do not mark complete or merge to production until automated tests and Preview acceptance pass.

## Deployment and verification gate

- Vercel account discovery shows the existing `company-001` project is linked to `bhavishyacodz/Company-001`, not this active repository `bhavishyacodz/bringmyweb`.
- A Preview lookup for this branch therefore returned **no linked Vercel project**. No deployment was created, and no build/test result is being claimed.
- Do not change the existing `company-001` Git connection or deploy this branch through that project as a workaround; that could build the wrong repository.
- Before Preview QA, connect the correct Vercel Preview project to `bhavishyacodz/bringmyweb` or establish the intended project/repository mapping. Keep production untouched.

## Latest Stack Mode refinements

- Added desktop drag-and-drop section reordering while retaining explicit up/down controls for touch and keyboard users.
- Header and footer stay anchored in their renderer-defined positions; only content sections reorder among themselves.
- New carousel sections are inserted before the footer, matching the visual page order.
- New slides use fresh defaults for their selected carousel type instead of copying customer content from the previous slide.
- Slide image uploads now show the uploaded image in the Stack Mode slide editor. Uploaded references remain opaque asset IDs.
- Carousel starter layouts now default to one visible slide for Hero Slider and four for Logo Carousel, with responsive fallbacks.
- Automated tests remain unexecuted; Vercel Preview is still blocked by the repository/project link mismatch recorded above.

## Carousel editor controls and regression coverage — latest checkpoint

- Stack Mode now exposes desktop/tablet/mobile card counts, card spacing, image aspect ratio and fit, autoplay enable/speed, arrows and pagination dots.
- Slide editing includes eyebrow text, variant-aware headings, testimonial quote/author/role, product/card price, image alt text, links and button labels.
- Adding a slide now uses fresh defaults for the chosen carousel type; it no longer copies the previous slide's text or customer data.
- Fixed section up/down movement so the header and footer remain anchored, matching drag/drop behavior.
- Hero Slider defaults to one visible card; Logo Carousel defaults to four on desktop.
- Added tests for all nine registered parts, preset changes preserving slide content, responsive settings, section drag/drop, image upload entry point and Easy Editing isolation.
- Source review found and corrected accidental escaped line-break sequences in the two editor JSX files and the Stack Mode test. The test suite/build have still not been executed; do not treat source inspection as a passing build.

## Picker preview fidelity

- The carousel part library uses distinct, responsive visual thumbnail treatments for Hero, Image, Product, Service, Testimonial, Portfolio, Logo, Team and Custom Card parts.
- The picker labels these accurately as static style previews; they are not a live render of the final customer website. The actual selected part is rendered by the native package renderer after insertion.

## Native Add Section library — latest checkpoint

- Added a second preview-first library for the package's registered native optional sections, grouped into Home, Business, Media and Trust categories.- The library only lists optional singleton sections that are currently absent from the document. Required sections and carousel parts cannot be inserted through this generic path.
- New sections are constructed from package-owned `defaultProps`; arbitrary markup or user-supplied schema is not accepted.
- Stable section IDs are generated and IDs in default collection items are refreshed before insertion.
- Added tests for category filtering, absent-section availability, safe creation, and rejecting required or unregistered sections.
- Carousel parts remain in their dedicated ready-made carousel library with separate slide and responsive behavior controls.

## Native library guard and test assertion correction

- The native section factory now enforces that only registered, optional, singleton, non-Stack-only definitions can be instantiated. This duplicates the picker filter at the factory boundary so callers cannot bypass the safety rule.
- Corrected the Stack Mode test to match the actual customer-facing Carousel & slider control label.
- The native-section test uses a copied optional package definition with a non-empty sample collection to verify generated IDs are refreshed.
- Important verification status: these tests are authored and source-reviewed only. They have not been executed in a Node environment, and there is no linked Preview deployment for this repository yet.


## Latest Preview build correction — 23 November 2026

- A Preview build from commit `328a0460da8a8b526a27ac9871a73c0fd7962c27` ran all 744 automated tests successfully, then Vite reported a JSX parse error in `StackModePanel.jsx` where two non-testimonial slide fields were returned as adjacent siblings without a fragment.
- Corrected the conditional branch by wrapping the eyebrow and description fields in a JSX fragment.
- Fix committed as `9fc3e981b9c2e23ba0706bc19e56b28dd26776d5` on the work branch.
- A fresh Preview deployment was started for that exact commit. Its final build/READY result is pending; no browser or Android acceptance is claimed.
- Previous deployment URL from the failed build must not be used as the verification target. Verify the new deployment only.


## Latest Stack Mode Preview verification — 23 November 2026

- Fixed JSX parse error in the non-testimonial carousel slide editor by wrapping its two fields in a fragment. Commit: `9fc3e981b9c2e23ba0706bc19e56b28dd26776d5`.
- Vercel Preview deployment `dpl_6NqxjFZhEUaUzQXWUSmikNRBmRCq` reached **READY** for that exact source commit. Preview URL: `https://company-001-ce9djasvl-bhavishyacodzs-projects.vercel.app`.
- The deployment ran all **752 Site Studio tests: 752 passed, 0 failed**, all release checks passed, and Vite production build completed (`1788 modules transformed`, build completed in 16s).
- This is automated verification and a READY Preview only. Authenticated browser workflow, visual checks, real upload/save/reopen/publish, revision-conflict recovery and physical Android acceptance remain outstanding.
- No production deployment, Production Supabase change, Testing001 migration, GitHub Actions or CircleCI was used for this verification.


## Product clarification — modular website assembly studio (23 November 2026)

The user's intended Stack Mode is broader than a section list plus a carousel picker. It should behave like assembling a custom build from a library of interchangeable website parts: choose a part category, compare multiple genuinely different ready-made designs for that part, preview the selected design, add or replace it, then arrange and customise the assembled page.

### Required customer experience
- A single discoverable Parts Library, organised by website role (for example Hero, About, Services, Products, Pricing, Gallery, Portfolio, Testimonials, FAQ, Contact, Enquiry, Header and Footer where safe).
- Each supported part category should offer multiple materially different layout/design variations, not just one thumbnail or colour preset. Variations should be clearly named and visually distinguishable.
- Preview a variation before applying it. Where possible show it using the current site's content and images, not only a generic wireframe thumbnail.
- Add a new part or replace the design of an existing part. Replacement must preserve compatible customer-authored text, images, links, collection items and stable IDs; show a clear fallback for content that cannot map safely.
- Assemble the page by reordering, hiding/showing, and removing eligible optional parts. Required structural parts remain protected. Header/footer placement follows package rules.
- Keep the workflow beginner-friendly, responsive, accessible, and usable on Android touch devices. Easy Editing remains a separate, unchanged editing experience.

### Evidence from current source inspection
- CarouselPartLibrary.jsx is mounted by StackModePanel.jsx; it currently offers 9 carousel content types and 7 carousel visual presets. The presets mostly describe presentation tokens; they are not seven wholly different website-section structures.
- NativeSectionLibrary.jsx lists registered optional native sections and provides one generic thumbnail/design choice per section type. It currently filters out section types already present in the document, so it does not yet provide a replace-existing-design workflow.
- The current native-section-library.js catalog has one metadata entry per supported section type. The existing package renderer has some section-specific layout properties (for example Hero layoutVariant), but there is not yet a consistent, package-validated multi-variation contract across all section categories.
- Therefore, current Stack Mode is a useful foundation, not the complete modular assembly studio described above. Do not describe the broader variation library or content-preserving replacement as implemented until source, tests and Preview prove it.

### Implementation sequence
1. Define a package-owned, allow-listed part-variation registry: category, variation ID, display name, compatibility, preview renderer, supported content mapping and safe defaults. Do not accept arbitrary HTML/JS or customer-supplied renderer names.
2. Audit each native renderer/schema to identify real layout variation capabilities. Add variations incrementally by category, beginning with Hero and About, then Services/Products, Gallery/Portfolio, Testimonials/FAQ and Contact/Enquiry.
3. Build one Parts Library experience with category navigation, distinct design cards, selected-part preview and Add/Replace actions. Keep carousel/slider choices inside the relevant categories as part types, not as the entire parts system.
4. Implement safe content-preserving replacement and stable-ID rules, including explicit handling for unmappable fields and confirmation before destructive changes.
5. Add focused schema, renderer, migration/compatibility and interaction tests. Verify Easy Editing isolation and existing draft compatibility.
6. Run release checks, complete Site Studio tests and Vite build; then deploy an exact-commit Preview and perform authenticated desktop plus real Android touch QA, including add/replace/reorder, uploads, save/reopen and publish-preview parity.

### Scope and release boundary
- Preview/work branch only. Do not merge to main or deploy Production as part of this work.
- Do not modify Production or Testing001 Supabase, Auth, Storage, RLS, migrations or customer data for this UI feature.
- Preserve the existing Simple/Easy Editing workflow, retired legacy templates, and the user's paused dark-mode decision.
- A static thumbnail, passing unit test, or READY deployment alone is not customer acceptance. Report implementation, automated verification, Preview deployment and human browser/device acceptance separately.


## Implementation checkpoint — first Hero design library slice (23 November 2026)

### Implemented in source on the work branch
- Added `src/site-studio/parts-library/hero-designs.js` with seven allow-listed, materially different Hero layouts: Split image, Centered showcase, Clean framed, Image first, Full image backdrop, Text focused and Compact banner.
- Added a preview-first Hero design picker inside Stack Mode. The picker displays distinct layout thumbnails and lets the customer apply a design to the existing required Hero section.
- Applying a Hero design changes only `props.layoutVariant`; existing customer headline, supporting copy, CTA labels/links, image asset ID and image alt text remain intact.
- Extended the package schema enum/editor options and native renderer allow-list, with responsive layout CSS for the new variants.
- Added regression tests covering the seven registered layouts, safe allow-list behavior, content preservation, schema/document validation, and the Stack Mode picker contract.
- Easy Editing code paths and Simple Editing manifest adapter were not changed.

### Exact source checkpoint
- Branch: `work/dimw-universal-business-template-20261123`
- Latest commit at this checkpoint: `4c0e69dda454b8cbbb8943c2a94602ac1f5190dc`
- This branch is 13 commits ahead of the previous functional Preview source commit `9fc3e981b9c2e23ba0706bc19e56b28dd26776d5`, with no commits behind it.

### Verification and deployment status
- Added automated regression coverage, but the test suite and production build have NOT yet been executed in this session.
- GitHub combined commit status currently reports no checks for this exact commit.
- Vercel deployment lookup reports that no Vercel project is linked to this repository/commit. The previously READY Preview deployment is still for `9fc3e981...`, not this new Hero implementation. Do not present that older URL as containing the new picker.
- Desktop browser, Android touch, authenticated save/reopen, image upload and publish-preview acceptance remain outstanding.

### Next work
1. Run the full Site Studio release checks and build in a verified Preview-capable environment.
2. Establish an isolated Vercel Preview project/repository connection for `bringmyweb` without changing Production or connecting the old `Company-001` repository.
3. Verify the seven Hero designs in a browser at desktop and Android widths, including text/image preservation and existing draft loading.
4. Extend the same variation-registry pattern to About, Services and Products only after the Hero slice passes.

No Production deployment or Supabase change was made.


## Implementation checkpoint — About design library slice (23 November 2026)

### Implemented in source on the work branch
- Added `src/site-studio/parts-library/about-designs.js` with six allow-listed About layouts: Story beside image, Image-led story, Centered story, Framed story card, Wide image feature and Text first.
- Added a preview-first About design picker inside Stack Mode, with distinct thumbnails and an apply action for the existing About section.
- Applying an About design changes only `props.layoutVariant`; customer eyebrow, title, story text, highlights, image asset ID and image alt text remain unchanged.
- Registered the optional layout property in the package schema with a backward-compatible `split` default; older About documents without the property continue to use the renderer fallback.
- Added responsive renderer styles and regression tests for the design allow-list, customer content preservation, picker presence and package/document validation.
- Easy Editing code paths, Simple Editing manifest adapter, Production and Supabase were not changed.

### Exact source checkpoint
- Branch: `work/dimw-universal-business-template-20261123`
- Latest branch head: `0e1f5a0df69fa58e438af62690945178ff4e5e52`
- This checkpoint includes the earlier seven-design Hero library and the new six-design About library.

### Verification and deployment status
- Regression tests have been authored but have NOT been executed.
- Vite build and release checks have NOT been executed.
- No browser or Android acceptance testing has been performed.
- No isolated Vercel Preview project has been created; explicit user approval is still required. The previous READY Preview does not contain this checkpoint.
- Authenticated save/reopen, image upload and publish-preview acceptance remain outstanding.

### Next work
1. Obtain approval for an isolated Vercel Preview project, or use another explicitly authorized Preview runner.
2. Run the full release checks and build, then fix any failures before adding more part categories.
3. Verify Hero and About pickers at desktop and Android widths, including customer content and asset preservation.
4. After these slices pass, extend the registry pattern to Services and Products.

No Production deployment or Supabase change was made.


## Implementation checkpoint — Services design library slice (23 November 2026)

### Implemented in source on the work branch
- Added `src/site-studio/parts-library/services-designs.js` with six allow-listed Services layouts: Classic service cards, Icon-led list, Image showcase, Numbered steps, Featured service and Minimal columns.
- Added a preview-first Services design picker to Stack Mode with visual thumbnails and a direct apply action for the existing required Services section.
- Applying a Services design changes only `props.layoutVariant`; the section heading, subtitle, service collection IDs, titles, descriptions, labels, metadata, links, image asset IDs and alt text are preserved.
- Registered the optional Services layout property with a backward-compatible `cards` default, and added responsive renderer styling for all six variants.
- Added regression tests for the registry, invalid layout rejection, customer content preservation, picker wiring and package/document validation.
- Easy Editing code paths and the Simple Editing manifest adapter remain separate and unchanged. Production and Supabase remain untouched.

### Exact source checkpoint
- Branch: `work/dimw-universal-business-template-20261123`
- Exact source checkpoint after this audit refresh: `55507dfd8661fa3c0a71a22fecf76f9aa6ebb7d7`.
- Services source, schema, renderer, Stack Mode picker, responsive CSS and tests are saved in the branch.

### Verification and deployment status
- Tests are authored but have NOT been executed.
- Vite build and release checks have NOT been executed.
- No desktop browser or Android device acceptance has been performed.
- No isolated Vercel Preview project has been created; explicit approval is still required.
- Authenticated save/reopen, image upload and publish-preview acceptance remain outstanding.

### Next work
1. Validate the complete Hero, About and Services source with automated release tests/build in an authorized Preview runner.
2. Complete browser and Android interaction checks for all three design pickers.
3. Extend the same safe design registry pattern to Products only after the current slices are verified.

No Production deployment or Supabase change was made.

 
## Isolated Vercel Preview deployment checkpoint (23 November 2026)

### Project and deployment
- Created isolated Vercel project: `dimw-stack-preview`
- Project ID: `prj_4rHmBBrEJ7aNdF6pIpfVRWb2560B`
- Linked repository: `bhavishyacodz/bringmyweb`
- Successful work-branch deployment ID: `dpl_7484aNfzhLsjGBQyFWjo7YmVDpvP`
- Preview URL: `https://dimw-stack-preview-5hhr199mx-bhavishyacodzs-projects.vercel.app`
- Branch: `work/dimw-universal-business-template-20261123`
- Exact source SHA: `af8c37ea6c6a6a83c66e10e508de191e5800f0ae`
- Deployment state: `READY`
- Preview alias: `dimw-stack-preview-git-work-dimw-2aa6ed-bhavishyacodzs-projects.vercel.app`

### Preview environment isolation
- Added only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the new project's Preview target.
- Both values were taken from the existing `company-001` Preview configuration explicitly labelled Testing001-only.
- The new project has no Production-target Supabase environment variables.
- No Production Supabase credentials were copied; no Supabase project settings, database, schema, storage, auth or data were changed.
- Existing `company-001` Vercel project was not modified.

### Build verification
- `npm ci` completed.
- `check-vercel-env.mjs` confirmed required Preview configuration is present.
- `test:release` completed: Vercel SPA routing checks passed, Render routing checks passed, all 7 Site Studio theme-isolation checks passed, and Supabase Edge Function origin/authorization contract checks passed.
- `test:site-studio` ran in the build prebuild chain. The available build log exposes 54 passing test lines and no failing test lines; prebuild proceeded to Vite, so the test command exited successfully.
- Vite build completed (`✓ built in 4.95s`); Vercel reports deployment `READY`.
- Two earlier initial deployment attempts failed at the environment guard because the new project did not yet have the required variables. The successful branch Preview was created after adding Preview-only Testing001 values. The initial main-branch attempt belonged to this isolated project and did not modify the existing Company-001 project.

### Still outstanding
- Human desktop browser and Android acceptance of the actual interface.
- Confirm the protected Preview URL opens for the owner account; the Vercel SSO protection remains enabled.
- Authenticated draft save/reopen, upload, and publish-preview end-to-end acceptance.
- The 7 Hero, 6 About and 6 Services choices are source-registered; the successful deployment is not a substitute for interaction QA or customer acceptance.
- Do not proceed to Products layout expansion until these checks have been performed.

This successful Preview deployment supersedes the earlier checkpoint stating that no isolated Vercel Preview project existed. No production deployment of the existing Company-001 project was made.

 
## Visibility/integration correction — active editor entry point (23 November 2026)

### Root cause
- The original Stack Mode panel and Hero/About/Services pickers existed in `StackModePanel.jsx`, but were only mounted by the legacy `SchemaDrivenTemplateEditor`.
- The live Site Studio workspace routes the active DIMW Universal Business template through `EasyEditingTemplateEditor`. The older schema-driven route is paused, so the panel could not be reached in the actual active customer flow.
- Therefore, a READY Vercel deployment did not mean the Stack Mode controls were visible. The previous handoff overstated practical availability.


## Product direction update — direct-selection Stack Mode (23 November 2026)

The user has now clarified the exact interaction model. This supersedes the previous side-panel-first presentation direction and the CSS-only motion pass as the target UX.

### Confirmed interaction
- Activating Stack Mode immediately hides Stack Mode-owned sidebars, inspectors, drawers, modal overlays and floating panels.
- The interface enters a clean direct-selection state with the website canvas as the primary surface.
- The user taps a website section; that section expands into a focused, central selection stage.
- A horizontally browsable carousel of materially different ready-made variations appears centrally, inspired by the PS5 home-screen browsing interaction (interaction/presentation inspiration only; no PlayStation branding/assets or exact proprietary UI copying).
- The user swipes or navigates horizontally through variations and taps one to apply it immediately to the selected section.
- The live assembled website preview updates in place; compatible customer content, asset IDs, links, collection IDs and ordering are preserved.
- The user returns to the page and repeats the same loop on another section. Persistent sidebars and overlays must not interrupt this primary flow.

### Required implementation approach
- Redesign the Stack Mode interaction shell around page → focused section → centered variation rail → instant apply → page.
- Reuse the existing safe package-owned variation registry, document/schema validation, renderer, asset resolver, history/undo and save/revision lifecycle.
- Keep Easy Editing separate and unchanged. Do not create a second builder or document model.
- Respect reduced motion, keyboard navigation, visible focus, screen-reader labels and Android touch targets.

### Verification boundary
- This is a confirmed product requirement, not completed code.
- The previous CSS-only side-panel entrance and horizontal picker rails do not satisfy this direct-selection contract.
- Dedicated acceptance criteria are recorded in `docs/STACK-MODE-DIRECT-SELECTION-UX-SPEC-20261123.md`.
- Implementation, regression tests, exact-commit Preview deployment, authenticated browser QA and physical Android acceptance remain outstanding. Do not claim the new interaction is available until each applicable gate is verified.
- Production, Supabase, customer data, legacy template/editor paths and Easy Editing remain out of scope.


## Direct-selection workspace — first implementation slice (23 November 2026)

### Source changes
- Added `src/site-studio/editor/StackModeDirectWorkspace.jsx` and `stack-mode-direct.css`.
- Replaced the active Easy Editing integration's side-panel component with the full-screen direct-selection workspace. The workspace takes over the viewport while active, hiding the ordinary editor toolbar and side panel beneath it.
- Initial state displays the actual current website renderer. Clicking/tapping a section selects it directly; keyboard Enter/Space is supported after section roots are given focus targets.
- Selecting a section switches to a focused preview state and a centered horizontal rail. Hover/focus previews a registered variation; tapping a variation applies it immediately to the current section and returns to the page.
- Registered variation choices are wired for Hero (7), About (6), Services (6), and Carousel presentation presets (7). The existing safe design-application functions are reused; carousel preset changes preserve slide content.
- Added touch-friendly horizontal snap behavior, mobile sizing, and reduced-motion fallbacks.

### Exact source checkpoint
- Branch: `work/dimw-universal-business-template-20261123`
- Commit: `984ad2b5533569cd30c7daf011b40e455f5f3403`

### Verification and limitations
- Regression test source was updated to cover the active workspace integration, section selection wiring, variation application and horizontal/reduced-motion styling.
- The test suite and Vite build have NOT been executed for this checkpoint.
- A Vercel Preview deployment was attempted in isolated project `dimw-stack-preview`, but Vercel rejected the request with HTTP 402 `api-deployments-free-per-day` and a 24-hour retry window. No deployment was created for this commit. Older READY deployments do not include these changes.
- This is only the first direct-selection slice. Hero/About/Services and Carousel have registered variation choices; other section types currently show a transparent “more designs are being added” state. The new workspace does not yet surface the prior section organizer, add-section library, carousel slide manager, hide/delete/reorder actions, or all generic structural operations. Authenticated save/reopen, publish parity, visual browser QA and physical Android acceptance remain outstanding.

### Release boundary
- Preview/work branch only. No Production deployment, Supabase, RLS, migration, Storage, Auth, customer data, Easy Editing or legacy template/editor changes.
- Do not merge to main or claim customer readiness until automated tests/build, exact-commit Preview and authenticated desktop/Android acceptance pass.


### Direct-selection follow-up — source checkpoint refresh
- The direct workspace is now the active Stack Mode mount in `EasyEditingTemplateEditor.jsx`; it receives the existing renderer and shared draft/setter, so variation application continues through the current document state.
- Added native button semantics for design cards and corrected the corresponding regression assertion.
- Latest source/test commit: `1e5d26232c7ba0910ffc19dab0d9aa99e472f676` on `work/dimw-universal-business-template-20261123`.
- No automated test or build result is available yet. Vercel rejected the Preview deployment attempt with HTTP 402 quota exhaustion (`api-deployments-free-per-day`, retry after 24 hours); no new deployment was created. Do not test against older Preview URLs as if they contain this source.
- The new direct-selection path currently offers design rails for Hero, About, Services and Carousel only. Other section variation libraries and the prior organizer/add-section/slide-management controls have not yet been re-integrated into the new full-screen experience. Human browser and Android acceptance remain pending.
- No Production, Supabase, customer-data, Easy Editing or legacy editor changes.


## Expanded direct-selection section library — 23 November 2026
- Extended the new Stack Mode variation registry beyond Hero, About, Services and Carousel. It now also offers ready-made presentation choices for Header, Footer, Products, Pricing, Gallery, Portfolio, Testimonials, FAQ, Contact information and Enquiry form.
- Generic layout choices are applied as data-only `props.layoutVariant` values; the native package renderer exposes the value as `data-layout-variant` and CSS changes presentation only. Existing authored text, images, asset IDs, collection IDs, slides, links and other fields are not rewritten by these layout choices.
- Added distinct small visual silhouettes for the option cards, including separate treatments for list, masonry, strip, featured, centered and compact arrangements. Corrected section-group semantics to use a labelled group rather than a button containing nested controls.
- Latest source checkpoint: `d319ee8019b24724f40210808406a2aea2668924` on `work/dimw-universal-business-template-20261123`.
- Regression test source now checks the additional section registries, renderer layout attributes, presentation selectors and section-group semantics. The suite/build have NOT been executed for this checkpoint.
- A Vercel Preview deployment exists for earlier commit `4c3359843de0f5ae871cf07929b513962c11159d` only. It does NOT include the renderer attributes, presentation CSS, header/footer variations or latest tests. Do not treat that older Preview as verification of this checkpoint.
- Remaining gaps: new workspace still does not expose the full add-section/section reorder/hide/delete or carousel slide manager workflows; carousel's seven entries are presentation presets, not seven new content-part types in this selection rail. Authenticated save/reopen/publish and desktop/Android acceptance remain pending.
- Production, Supabase, customer data, Easy Editing and legacy template/editor paths remain untouched.


### Latest continuation checkpoint — 23 November 2026
- Expanded the selectable design rail to cover Header, Footer, Products, Pricing, Gallery, Portfolio, Testimonials, FAQ, Contact information and Enquiry form, in addition to Hero, About, Services and Carousel.
- Added renderer-facing `data-layout-variant` attributes and presentation-only CSS rules for the new generic variations; the layout operation writes only the registered `props.layoutVariant` value and preserves customer-authored content and asset/collection IDs.
- Added section-specific option-card silhouettes, accessible section group semantics and regression assertions for the expanded registry.
- Latest source + continuity checkpoint: `347b311ca648757fb8aecba0aa9765f66d886ed0` on `work/dimw-universal-business-template-20261123`; branch is 215 commits ahead of `main`, 0 behind.
- Static source-integrity checks passed for all 10 added section registries, matching renderer attributes, imported CSS, reduced-motion support, keyboard selection and test assertions. This is NOT a test-run or build result.
- The latest Preview deployment request was rejected with HTTP 402 `api-deployments-free-per-day` (retry after 24 hours). The most recent READY Preview is still for older commit `4c3359843de0f5ae871cf07929b513962c11159d`; it does not include these later renderer/style/accessibility/test changes. No valid Preview link for the latest checkpoint exists.
- Remaining: run the real test suite and production build when deployment/build quota is available; restore the direct workspace's full add-section, reorder, hide/delete and carousel slide-management workflows; test authenticated save/reopen/publish; complete desktop and Android acceptance. Do not merge to main or claim complete/customer-ready.
- Production, Supabase, customer data, Easy Editing and legacy template/editor remain untouched.



### Direct-workspace structural controls follow-up — 23 November 2026
- The direct workspace now offers inline native section addition; optional sections can be moved earlier/later, hidden, or deleted. Hidden sections remain recoverable through Show controls in the page view. Required sections are protected from deletion and Header/Footer are not movable.
- This restores key structural workflows without reintroducing the old persistent organizer sidebar or modal-based primary interaction.
- Source checkpoint before this audit update: `b4c7666ccfeb79ab6dc817cf426b1b3c6474082a`. Tests/build are still not executed. Slide image upload/change, drag-and-drop reorder, exact-commit Preview and human acceptance remain outstanding.
- No production, Supabase, customer data, Easy Editing or legacy template/editor changes.



### Carousel content-part and desktop reorder follow-up — 23 November 2026
- The focused carousel manager now exposes the nine registered `CAROUSEL_PARTS` content types, clearly separate from the visual preset rail. Existing slide IDs and authored field values are preserved when a content type changes; missing fields are filled from the selected part's defaults.
- Added desktop drag-and-drop reorder for movable canvas sections. Header and Footer are protected; mobile/touch retains Move earlier/later controls.
- Added source-level regression assertions. Automated tests/build remain unexecuted, so behavior is not yet verified in a running browser.
- Carousel image file selection/upload remains outstanding; current controls do not upload or select image assets. Exact-commit Preview, authenticated save/reopen/publish and desktop/Android QA remain pending.
- No production, Supabase, customer data, Easy Editing or legacy template/editor changes.


### Stack Mode carousel image upload integration — 23 November 2026
- Connected the full-screen direct-selection workspace to the same existing `onUploadImage` asset service used by Easy Editing. The callback is passed through the active Easy Editing editor; successful uploads add the returned public URL to the shared asset URL map.
- The focused carousel manager now accepts JPG, PNG, WebP and AVIF files up to 5 MB, validates the service response (`assetId` and `publicUrl`), and updates only the targeted slide's `imageAssetId` after upload success. Failed/invalid uploads leave the previous saved asset reference unchanged. Existing image preview is shown when its URL is available.
- Added a regression assertion for callback wiring, validation and success-before-replacement ordering.
- Source commits: `9ef646eb04057195451e2c351091154a388135a2`, `b8ce8410f21faa85c02327cb1f3a1aced09acc04`, `4c73b1199bfbf1b15b8893595ab9bac95c897ba3`, `df3222b856eaf0567e377fc78bbbb42caa9bba80`; styling/docs follow-up follows this checkpoint.
- This is source implementation only. Automated tests and build have NOT been run; exact-commit Preview deployment and browser/Android upload acceptance are not verified. Existing deployment quota issue may still block Preview.
- No production, Supabase, customer data, Easy Editing workflow, or legacy template/editor behavior was intentionally changed; Easy Editing only supplies its existing upload callback and receives the returned URL.


### Exact source and Preview status — 23 November 2026
- Latest continuity checkpoint: `24bb89cbe42c8d2e0ecc158c21cfbee0ea83a184` on `work/dimw-universal-business-template-20261123` (the branch head when this note was written).
- GitHub source-integrity checks passed for the Stack Mode upload callback chain, allowed file types/size, returned asset ID/public URL validation, update-after-success ordering, regression assertion and documentation entries.
- Vercel lookup for this exact SHA in isolated project `dimw-stack-preview` returned **no deployment**. Do not use an older Preview URL as proof of this upload change.
- Automated tests, Vite build, upload in a browser, Android QA and authenticated save/reopen/publish remain unverified. Do not merge to `main` or Production.
- Compare against `main`: branch is 251 commits ahead and 0 behind at this checkpoint. The branch contains a Supabase migration file from earlier work, but no migration has been applied by this task. Production/Supabase/customer data remain untouched.


## React hook-order reliability fix — 23 November 2026
- Source review found that `StackModeCarouselManager` returned before calling its two state hooks when the supplied section was absent or not a carousel. If the component instance remained mounted while its section changed type, React could report a hook-order mismatch.
- Moved both unconditional state hooks above the conditional return and retained the exact DIMW package registry key.
- Added `tests/site-studio/stack-mode-carousel-manager.test.js` to guard hook ordering and the package key.
- Source commits: `67f210eaf0df0128bd77848b4a31e453ac25ca61`, `81edcbaab34b100c60d977cda5a6de4b0ce566c7`, `e67b825bc77703e7350251d15c634961e93315a6`.
- This is a source-level fix plus a regression test. The test has NOT been executed; no build or Preview deployment is claimed. Browser/Android acceptance and authenticated save/reopen/publish remain pending.
- Production, Supabase, customer data, Easy Editing behavior and legacy templates/editors were not intentionally changed.


## Carousel slide reordering — 23 November 2026
- Added per-slide Move up / Move down controls in the focused carousel manager. The controls reorder the existing slide objects in the document array and preserve slide IDs and content; boundary controls are disabled at the first/last position.
- Added accessible action labels, keyboard focus styling and compact mobile wrapping. This provides a touch-friendly alternative to drag gestures.
- Added regression assertions for reorder operation, boundary states, accessible labels and styling.
- Source commits: `8f3c9a06f1d9c72fd922c1d13b1bd0e71d2fe480`, `7f420e26a2cd88f3b1b57a745813ed18d6bcb993`, `befc2176459fa63f5762e53b6cb2bff9832ee1e9`.
- Tests/build remain unexecuted. Exact-commit Preview, browser/Android interaction, authenticated save/reopen/publish and actual asset-upload QA remain outstanding.


### Type-aware carousel slide creation — 23 November 2026
- Source review found that the Add slide action used one generic slide shape. That left variant-specific fields (for example testimonial quote/author, product price, and hero eyebrow) absent on newly added slides, so the corresponding editor controls could not appear.
- New slides now seed from the currently selected registered carousel part's `slideDefaults`, then receive a fresh stable slide ID. Existing 20-slide limit and existing slide content are preserved.
- Added a regression assertion for type-aware defaults and the slide cap in `tests/site-studio/stack-mode-carousel-manager.test.js`.
- Source commits: `d5e5daeb57150529802117c961930339f768af50`, `4d6d2c688700d1f395aeccd4cdc86a4b1ae126be`.
- Automated tests/build and exact-commit Preview have not been run/verified. Browser/Android and authenticated save/reopen/publish QA remain pending. No Production, Supabase, customer-data, Easy Editing workflow or legacy editor/template change intended.


## Follow-up carousel controls — 23 November 2026

A further source audit found that the customer-facing carousel renderer already reads responsive card counts, spacing, image aspect ratio and fit, arrows, slide indicators, autoplay and autoplay interval, but the Stack Mode content manager did not expose those settings. Added a native settings panel to the existing manager. It writes only the renderer-supported settings keys, bounds choices to values accepted by the renderer, keeps autoplay opt-in, and explains the renderer's reduced-motion/interaction pause behavior. This does not alter the Easy Editing workflow or any backend service.

**Source commits:** manager `3f8c52e04b3a30004f2118018085443ba1a8dfc8`; settings regression tests `5bba773ff3b58cfc75c61cfcbd29f6549cf6901d`; responsive settings styling `bb9e32d5bbe431f2aa7d408abce55f86e0e314a7`.

**Verification boundary:** source and regression assertions updated; tests/build/browser behavior have not been executed on this branch head.


### Registered content-type switching — 23 November 2026
- Extracted content-type switching into the pure `applyCarouselContentType` helper in the registered carousel library. It rejects unknown part IDs and non-carousel inputs, fills fields missing from the selected type's defaults, preserves existing customer values (including values from the previous type), preserves stable slide IDs and returns immutable document data.
- Stack Mode manager now delegates type changes to that shared helper instead of keeping its own inline transformation.
- Added a unit test covering testimonial-to-product switching, default product price/title fields, original customer quote/name preservation, stable slide ID, immutability and unknown-part rejection.
- Tests have not yet been executed.


### Carousel upload interaction guard — 23 November 2026
- The upload manager tracks one in-flight upload. All slide file inputs are now disabled during that upload, preventing overlapping requests from overwriting the single in-flight state. The currently uploading slide cannot be removed before its asset reference is committed. Other slide editing and content remain intact.
- Added regression assertions for the single-upload guard and protected removal. Tests/build/browser QA have not been executed.


**Recorded source commits:** content-type helper `08ef5bcf6c1793fc84da43a0baac5f74998469b9`; manager integration `334e2734b551afcc5a13a0ba62e9071b1134be63`; content-type regression test `1d55920dfb6645c4618abd3d7f2082161087f60c`; upload guard `3e53c80c166a77c7cd4a078d1cd207a7f050cd85`; upload guard regression test `5d57a146c869c28d98a4fb4ca123e9e7697801a4`. Documentation commits: audit `395aaf07fc080917840f5d583c3b6b0d289300ec`, continuity `f5b3fa2e7f2d5f0a51f2cf8dd9799c1be6e55a1c`, full documentation `a0130f49e6b31782042b8d3c435ac1c8107329f0`. Latest branch comparison: 294 ahead of `main`, 0 behind. Source was re-fetched from the branch after writes; automated test/build/browser execution is still outstanding.

## Vercel prebuild failure triage and test corrections — 23 November 2026
- Triggered a fresh Vercel Preview deployment for exact source checkpoint `d981c661b8ab4f18bc5af9bf27d064181b07036f`. The deployment reached the prebuild checks: Vercel routing, Render routing, seven Site Studio theme-isolation checks, and Supabase Edge Function origin/authorization contract checks all passed.
- The Site Studio test run exposed three stale/broken assertions (not product runtime failures): a renderer test expected the incorrect `!reducedMotion` expression even though autoplay is correctly blocked when `reducedMotion` is true; a Stack Mode test expected the old inline content-type merge after the logic had been extracted to `applyCarouselContentType`; and an upload wiring test called undefined `readFileSync` despite importing only promise-based `readFile`.
- Corrected those assertions to test the actual reduced-motion guard, shared content-type helper delegation/default merge, and async file reads. Test source commits: `f6627d88ecc4bf2510cf150b32f1d889a116701d` and `bbd87b24f876b94c45710ddf355d3fe5ea52ba55`.
- The corrected test checkpoint has NOT been executed. A second Preview deployment attempt was blocked by Vercel HTTP 402 `api-deployments-free-per-day` with retry-after 24 hours. The first deployment is ERROR and must not be represented as a successful Preview. Its URL is not a READY build.
- Current release boundary: no successful exact-head Preview, no verified post-fix test suite/build, and no authenticated desktop/Android acceptance. Do not merge or deploy Production. No Supabase, migration, Storage, Auth, RLS, customer-data, Easy Editing or legacy template/editor operation was performed.


## Team carousel content contract correction — 23 November 2026
- Final source review found the Team Carousel starter data did not include a team-role field and the renderer did not display it, despite the catalogue describing team member roles. Added `authorRole` to the registered team slide defaults, restricted the manager's role editor to Team Carousel, and rendered the role with the stable editable field binding in the Team renderer.
- Added a regression assertion for the Team role defaults, editor control and renderer binding. Source/test commits: `4e2ca946d0dd984cbabff2a73859203edfadb3cd`, `f59026d8deefdc8a53fefea6a2c96564e8554ed0`, `ebf98ed4c6f2eba3d36115ba5adbcc74b155161d`, `c7854fc38078085b8a0ae27a4c90b04c32ee83bc`.
- This is a source-level fix only. The suite/build have not been rerun because the Vercel deployment quota is exhausted; do not claim the test passed until rerun. No production or Supabase operation was performed.


## Carousel editor/render parity follow-up — 23 November 2026
- Follow-up source review found testimonial slides exposed Link URL and Button label controls even though the testimonial renderer intentionally does not render a CTA. Hid those controls for testimonial carousels while preserving the underlying data when users switch types; other carousel types retain CTA editing.
- Added a regression assertion for this editor/renderer contract. Commits: `803c15b6c7facbf57339d636efe29ad7bc010f61`, `7d702a630b874f0547feb937cae4b27a8d529a82`.
- The assertion and app build remain unexecuted; this is not a verified runtime result. Preview deployment remains blocked by Vercel's 24-hour free daily deployment quota. No production or Supabase changes.


## Independent preview and commit state — 23 November 2026

- Stack Mode's direct-selection workspace now maintains two explicit local state values: committedDesign (the currently applied layout for the selected section) and previewDesign (the transient layout being browsed).
- The live renderer derives its document from the transient preview when present; otherwise it renders the committed/applied design. Hover and keyboard focus update the transient state, and horizontal rail scrolling identifies the card nearest the rail's centre and previews it live.
- Clicking a design commits the current preview into the shared draft document and updates committedDesign; it then clears previewDesign. Browsing alone does not call setDocument and cannot overwrite the applied design. Returning to the page discards the transient state.
- Carousel browsing controls are visually de-emphasized; the active preview card remains fully opaque, and the committed-but-not-active card has intermediate emphasis.
- A source regression test now asserts the separate state variables, scroll/focus/hover preview pathways, explicit commit path and opacity contract.
- This is source/test implementation, not yet an executed test/build or authenticated browser result. Preview deployment and physical Android swipe acceptance must be verified separately.
- No Production, Supabase, customer data, Easy Editing workflow or legacy editor/template changes.


### Exact checkpoint and release gate — 23 November 2026

- Interaction source commit: 848d2f7f07d7a576dba2dde4c1f2dd30cf5b360f. Related CSS and regression-test commits: fcc7bf12dc721c34c116d40bae5de45a3afd041e and 61dc8bcff8c6096e8aabc870b4f6936de207ac46.
- Documentation and continuity were updated, including the full DOCUMENTATION.md file. The branch is 322 commits ahead of main and 0 behind; no merge was made.
- A fresh Preview was requested for the exact documentation checkpoint 10265a6fbf8c0da635a698f5a753c74d8be2ffb5, but Vercel rejected it with HTTP 402 api-deployments-free-per-day (retry after 24 hours). The most recent READY Preview is commit 041633d47baa95bd2d7b572f1dbf18131fa00ecf and does NOT contain this two-state interaction change.
- The new regression test has been added but has not executed. No build, authenticated browser QA or physical Android swipe QA is claimed.


### External draft / undo-redo synchronization follow-up

- The direct workspace now synchronizes committedDesign from the selected section's applied layoutVariant/preset whenever the applied design changes outside the temporary carousel preview. This prevents a stale local committed baseline from masking undo/redo or another draft update.
- A change to the applied baseline clears the transient preview for that selected section, so a stale uncommitted option cannot visually override an external document update.
- Added a regression source assertion for this synchronization rule. Source commit: ffead723a201c4a2be183e4ff173ac42adc71427; test commit: b29b5771fff458734a3e4b16606bd1acd1502e28.
- Source assertions were re-inspected after writing; automated suite/build and browser/Android QA remain unexecuted. Exact-head Preview remains blocked by the previously reported Vercel daily deployment quota.


### Latest deployment retry — 23 November 2026

- Rechecked Vercel against exact branch head `796efa87137fc9debd78f1199272c471219a4707`; no deployment exists for that commit.
- Retried an explicitly scoped Preview deployment for that exact GitHub branch and SHA. Vercel again returned HTTP 402 `api-deployments-free-per-day` with `retryAfter: 86400`.
- No production target, production deployment, project settings, or Supabase resources were changed. Do not present the older READY Preview as containing this work.
- The remaining release sequence is unchanged: run `npm run build:preview` in a real project environment, resolve any failures, deploy this exact SHA to Preview when the quota permits, then complete browser and Android interaction acceptance.


### Inline PS5-style contextual interface — 23 November 2026

- Replaced the separate selected-section screen and isolated preview window with a persistent live website canvas. Selecting a section now opens a floating translucent contextual menu over the same page; the full website remains visible and its layout is not replaced or reflowed by the menu.
- The horizontal design rail remains inside the floating menu. Browsing continues to update only transient `previewDesign`, and the main website renderer receives `previewDocument` so the selected variation is previewed in place. Tapping a design commits it through the existing draft document update.
- Kept section structure controls, add-section access, carousel content management, upload callback wiring, and drag/drop reordering available. Easy Editing and legacy editor paths were not intentionally modified.
- Added a source regression test asserting that the live canvas remains mounted beneath the contextual menu and that the former separate selection screen is absent.
- Source commits: workspace `c16eeaff1b1a7e882a3be1e14b76a02afd18dbf0`; floating glass styling `d19f8efb379dba3e7e24b029fd4c29d6c72bdf1a`; regression test `2f3bdc9db4cb4f5b8e65c3d1a0b8032f14752d04`.
- This is source implementation only. Automated tests have not yet been executed and a Preview build for this exact checkpoint has not yet been confirmed. Physical Android acceptance is still required. Do not merge to Production or claim the interaction is complete until those checks pass.


### Inline contextual Stack Mode verification — 23 November 2026

- Corrected the missing component-closing brace found by the first Preview build. The exact source checkpoint `2f85e1a6be5d06e31daa06e4d3f12161f86c2e78` then passed the repository test command: **777 passed, 0 failed**.
- Render Preview deployment `dep-dc26ulgjo6nc73bt5h8g` for that source checkpoint completed successfully and reported **live**. Preview URL: `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`.
- This verifies automated tests and the production bundle build only. It does not verify real touch behavior, visual fidelity on Android, authenticated save/reopen, or publishing. User acceptance is still required. Production and Supabase remain untouched.

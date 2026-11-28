## Verified Site Studio checkpoint — 22 November 2026

- **Branch:** `work/best-editing-system-20261121`
- **Verified source:** `eb758a5d00bb5e0223c23044e10b5744b5c1abb6`
- **Preview:** READY — [Open Site Studio](https://company-001-lwg8b7hwg-bhavishyacodzs-projects.vercel.app/studio), deployment `dpl_9U9NraVgCcoUvEMzYu2cVZ1nVhWW` (Preview target; not production).
- **Verification:** 692 Site Studio tests passed, 0 failed; release checks passed; Vite build completed successfully (1,772 modules transformed).
- All six design packages now have `Template.jsx`, `schema.json`, `default-data.json`, and `styles.css`. The registry and published-site loader use the native package entrypoints. Vibe Card is now included in the published renderer map.
- JSON compatibility tests verify that the new schema and starter-data files preserve the original manifest/document data and package IDs/versions. Previous JS manifests, default documents and renderer files remain preserved as compatibility sources.
- Fixed Easy Editing's section-property read path so `props.*` values are read from the section's `props` object. Missing field values now fall back to manifest/schema defaults instead of presenting a blank control.
- Stack section selection now changes the floating panel context without automatically scrolling the website preview. The panel is a fixed overlay and uses translation for dragging; the preview has no selection-triggered scale/zoom rule. Mobile form controls retain 16px text to avoid browser focus zoom.
- **Still open:** authenticated browser QA across all six templates on desktop, tablet and Android; actual click-edit checks for every visible text/image/link; and real draft save → reopen → publish → public-site verification. A passing automated suite/build is not a substitute for those manual checks.
- Production, Production Supabase, Testing001 Supabase, database schema, RLS, storage, authentication, customer data and migrations were not changed.

---

Historical entries below record earlier architecture decisions. The current product decision is Easy Editing only; Simple, Advanced and Professional modes are paused, with their source preserved.

## Universal editing parity — 21 November 2026

- Active branch: `work/best-editing-system-20261121`.
- Verified Vercel Preview deployment: **READY** — `dpl_HFNSp3xr3WGG85FCofuecVx5Mzyg`.
- Preview URL: `https://company-001-j17g9kvft-bhavishyacodzs-projects.vercel.app/studio`.
- Deployed source commit: `c1afef07fa65f281fea708f33a2889333d1f1be1`.
- Release checks: **673 passed, 0 failed**; Vite production build succeeded.
- Universal rule: all six schema-backed design templates use exactly three editing modes—Simple Editing, Professional Editing and Advanced Editing. The three modes share their editing shells and document lifecycle; no design template receives a separate editor shell or a special editing-only feature bundle.
- Simple Editing uses the shared `UniversalSimpleTemplateEditor` and `SchemaDrivenTemplateEditor`. Removed template-specific editor modules, ready-made parts/hero editing extensions, palette editor extensions, theme-token selectors and obsolete Simple Editing Lab UI. The adapter normalizes supported theme-token fields to the common color control.
- Professional Editing uses one workspace and the same versioned capability contract across all six manifests: section ordering, section visibility, element selection and read-only element geometry.
- Advanced Editing uses one canvas editor with the selected package's manifest and renderer; no template-specific Advanced Editor branches.
- Template-specific design remains intact: renderer, starter document, content schema, imagery, typography, colors, sections and layout. Those are each website's design/content, not separate editing systems. Gallery palette previews remain available before template selection; they are not editor extensions.
- `Import Your HTML` remains a separate source/tree editor because it is a distinct imported-document workflow. It now reuses the shared editor stylesheet; its workflow remains isolated.
- Desktop/mobile authenticated interaction QA is still open. The successful deployment verifies tests and build, not every live interaction. Next QA: open each of the six templates in all three modes; check click-to-edit, floating inspector, Professional controls, Advanced canvas, mobile sheet/keyboard, save/reopen/publish.
- Production, Production Supabase, Testing001 Supabase, RLS, migrations, storage, auth, customer data and the legacy editor/template system remain untouched.

**Next:** perform authenticated desktop and Android QA across the six templates and three modes, then record findings and any fixes here before promoting anything.

---


## My Sites thumbnail data loading — 20 November 2026

- My Sites now fetches the latest saved draft metadata for all owned site IDs in one owner-scoped query instead of one draft-index query per card.
- Resolved template/document/asset preview data is cached in memory by draft ID plus `updated_at`; concurrent loads share the pending request, failed loads are evicted, and outdated revisions are pruned on refresh.
- This is a data-loading optimization, not an image/screenshot cache. The actual preview still uses the live registered renderer. Persistent screenshot capture, storage, and instant raster-cover loading remain unimplemented.
- No database schema, storage bucket, RLS, production, or legacy editor changes.
- Full tests/build and fresh Preview verification remain pending.

---

## Thumbnail loading performance — 20 November 2026

- Reduced unnecessary preview work: Smart Showcase no longer cycles through sections automatically on initial load. Visitors can still start automatic playback explicitly; manual arrows, pagination and swipe remain available.
- Added a lightweight animated lavender loading surface for the real renderer preview, with a reduced-motion fallback. This is a loading state, not a fabricated website thumbnail.
- The live renderer and iframe preview remain the source of truth. Persistent screenshot capture, storage, cache keys, invalidation after draft edits, and instant cached-cover retrieval are **not implemented yet**.
- Next milestone: design and implement a safe, preview-only screenshot pipeline and cache contract without touching production storage or database configuration. Validate actual image capture and mobile performance before enabling it broadly.
- Verification required after this change: full release checks, full Site Studio tests, Vite build, fresh Vercel Preview, and Android/desktop visual QA. No deployment or visual verification is claimed by this source update.
- Preview branch only. No production, Render, Supabase/database/RLS/migration/storage/auth/customer-data, or legacy editor changes.

---

## Smart Showcase release verification — 20 November 2026

- Corrected stale tests that still expected the old direct-iframe preview implementation. The tests now assert that My Sites supplies the latest owner-scoped saved document and assets to the shared carousel, while the carousel owns section rendering and readiness messaging.
- Added regression assertions for mobile horizontal swipe, vertical page scrolling, accessible pagination, current-slide state, and iframe isolation.
- Vercel Preview for application commit `6e49bb924a7eb0e1dc616e5ac369ba336951fd37` is **READY**: https://company-001-5gk7q9fdq-bhavishyacodzs-projects.vercel.app/studio
- Release checks, the complete Site Studio test command, and the Vite production build completed successfully. The seven theme-isolation checks and Supabase Edge Function origin/authorization contract checks passed.
- Not yet done: interactive Android/desktop visual QA, screenshot generation, persistent screenshot cache, and refresh/invalidation policy. The current showcase is a live renderer-based section preview, not a stored screenshot system.
- No production merge/deployment, Render, Supabase/database/RLS/migration/storage/auth/customer-data, or legacy editor changes.

---

## Smart Showcase test correction — 20 November 2026

- First fresh Vercel Preview build: all release checks passed; Site Studio tests then exposed a stale assertion in `workspace-interactions.test.js` that expected the old iframe-ready callback in the workspace component.
- Updated the My Sites test to verify the new separation of concerns: owner-scoped latest-draft loading and real asset resolution in the workspace; iframe load/readiness and isolated section preview behavior in `TemplateShowcaseCarousel`.
- Added regression checks for mobile horizontal swipe, vertical scrolling, accessible slide pagination, no `allow-same-origin`, actual enabled-section filtering and WhatsApp URL resolution.
- The failed build stopped before Vite production bundling. Re-run the full Preview build after this test correction.
- Screenshot generation and persistent screenshot caching remain unimplemented and separate from the live-renderer carousel.

---

## Smart Showcase continuation — 20 November 2026

- Follow-up audit confirmed the capability resolver and six versioned package contracts are implemented, with actual enabled sections resolved from the saved document.
- The live section carousel is integrated into Template Gallery and My Sites. My Sites loads the latest owner-scoped saved draft; Gallery uses the package starter document.
- Added horizontal mobile touch-swipe navigation and accessible per-section pagination buttons. Previous/next arrows and the live section counter remain. Vertical page scrolling is preserved and autoplay is not enabled.
- The isolated preview remains read-only in an iframe with `sandbox="allow-scripts"`, without `allow-same-origin`, and uses the registered renderer's real markup and package CSS.
- Persistent screenshot generation and caching remain a separate, unimplemented milestone.
- Release tests, complete Site Studio tests, Vite build, real-device/browser QA, and fresh Preview deployment remain pending after the latest change.
- No production, Render, Supabase/database/RLS/migration/storage/auth/customer-data, or legacy template/editor changes.

---

## Smart Showcase verification update — 20 November 2026

- The preview reveal handshake now uses a layout-phase message listener, and slide navigation clears the prior slide's ready state immediately. This prevents the old slide or an unpositioned iframe from being mistaken for the selected section.
- Verified that all seven package CSS files referenced by the six registered package previews exist in the branch (Serene Studio uses two stylesheets; the other five packages use one each).
- Focused isolated Node 22 tests: **7 passed, 0 failed** across the showcase resolver and preview-document tests. The test run exposed and corrected an incorrect WhatsApp test path and an invalid script-escape assertion before passing.
- Parsed the current carousel TSX component with the installed TypeScript parser: no syntax diagnostics.
- Vercel has no deployment record for the latest branch commit checked during this verification. The existing READY URL remains on an older commit and must not be treated as the Smart Showcase preview.
- Still pending: full `npm run test:release`, full `npm run test:site-studio`, Vite production build, browser and mobile visual QA, and a new Vercel Preview. The isolated tests and TSX parse do not replace those checks. Do not merge or promote to production.

---

## Smart Showcase verification refinement — 20 November 2026

- Fixed the preview timing race: the iframe no longer becomes visible merely because its document fired `load`. The isolated preview now locates the selected real section, waits for fonts and two animation frames after scrolling, then posts a narrowly-scoped readiness message to its parent. The parent accepts messages only from the active iframe and only for the active section type.
- If the declared section cannot be found in the actual renderer markup, the preview reports a missing-section result and displays the fallback instead of showing an unrelated top-of-page crop.
- Corrected two focused test defects found during execution: the WhatsApp resolver test now uses the schema's `props.*` paths, and the escaped-script assertion uses a valid JavaScript assertion. Added the malformed alphabetic WhatsApp number regression case.
- Executed the two focused showcase unit-test files in an isolated Node 22 test directory using the current resolver/helper source and current test contents: **7 tests passed, 0 failed**.
- This is a focused unit-test result only. The complete Site Studio test suite, release checks, Vite production build, browser/mobile visual QA, and fresh Vercel Preview deployment have not yet been run. No deployment or end-to-end verification is claimed.

---

## Smart Showcase action fidelity refinement — 20 November 2026

- Tightened WhatsApp capability detection: the saved number must contain only digits and common international-number punctuation, and normalize to 8–15 digits. Alphabetic or otherwise malformed values no longer create a WhatsApp action.
- Added a regression case for an alphabetic/malformed number.
- The carousel action indicator now surfaces the configured WhatsApp message (with truncation in compact cards) instead of merely saying that WhatsApp is available. The resolved action still uses the exact saved message in its encoded `wa.me` URL.
- Test/build/browser execution is still pending; no passing test or deployment claim is made.

---

## Smart Showcase carousel integration checkpoint — 20 November 2026

- Added `src/site-studio/packages/TemplateShowcaseCarousel.jsx` and its focused styles. The carousel renders the actual registered template renderer once from the supplied document, then uses the section resolver to navigate among real enabled sections.
- Integrated the carousel into both preview entry points in `SiteStudioWorkspace.jsx`: Template Gallery uses each package's starter document; My Sites lazily loads the owner's latest saved draft and resolves its real asset URLs before rendering.
- Added previous/next controls, a section label and slide count, lazy mounting near the viewport, responsive scaling, reduced-motion-safe styling, and indicators for resolver-confirmed configured actions.
- The preview iframe uses `sandbox="allow-scripts"` only (no `allow-same-origin`) so the small focus script can scroll to the real section. It remains read-only and pointer-inert; carousel controls remain interactive outside the iframe.
- Imported Website intentionally retains the existing source-driven import explanation in the Template Gallery because its starter document is not a sample website. A real imported saved site in My Sites can still resolve its actual imported-page slide.
- Existing preview surfaces now use the carousel component, but this is not yet a verified visual release. The old thumbnail rendering markup has been replaced in source; tests, Vite build, browser/mobile QA, and a fresh Preview deployment have **not** been run. Do not report the new carousel as tested or deployed.
- Persistent screenshot generation and caching are still not implemented. The current carousel is a live renderer-based section showcase, not a stored screenshot system. No generated or fictional content is used.
- Preview branch only. No `main` merge, production deployment, Render change, Supabase/database/RLS/migration/storage/auth/customer-data change, or legacy editor change.

---

## Smart Showcase rendering adapter checkpoint — 20 November 2026

- Added `src/site-studio/packages/showcase-preview-document.js`, a small document builder for isolated, read-only section previews. It accepts markup produced by the installed package renderer, package CSS, an approved Google Fonts stylesheet, and a section type resolved from the package showcase contract.
- The generated preview document focuses the selected real section after page and font loading. It locates sections by exact `data-av-section-type` attribute comparison and falls back to the existing `sec_<type>` IDs used by older renderers. The section type is serialized safely into the isolated document script.
- Added `tests/site-studio/showcase-preview-document.test.js` for real markup inclusion, section targeting, font URL filtering, and script-value escaping.
- This is a rendering primitive, **not yet the interactive carousel or a My Sites / Template Gallery integration**. The current iframe previews remain unchanged. The eventual iframe integration must explicitly permit only the narrowly scoped preview script in its sandbox (without same-origin privileges), preserve no-referrer behavior, and be verified in browser/mobile QA before replacing existing cards.
- Existing renderers differ: Bhavishya Residences, Maison Velour and Lumen Folio expose section-root metadata; older Serene Studio and Solstice Roastery mostly use stable `sec_<type>` IDs. Imported Website is treated as one source-driven page slide. The adapter accounts for these differences without inventing section content.
- Verification status: helper and tests are committed, but no Node test suite, release checks, Vite build, or browser run has been executed in this environment. No passing status is claimed.
- Preview branch only. No production, Render, Supabase/database/RLS/migration/storage/auth/customer-data, legacy editor, or `main` changes.

---

## Smart Showcase foundation — 20 November 2026

- Added a versioned `showcase` contract to all six installed Site Studio template manifests: Serene Studio, Solstice Roastery, Bhavishya Residences, Maison Velour, Lumen Folio and Imported Website.
- Each contract declares only section types registered by that package. The resolver maps those declarations to actual sections in the saved website document and excludes missing or disabled sections; it does not create placeholder sections, dashboard slides, payment slides, or fictional capabilities.
- Added `src/site-studio/packages/showcase-resolver.js` and contract validation in `src/site-studio/schema/validate-site-document.js`. WhatsApp is declared only by Lumen Folio and is emitted only when its saved contact section has a valid configured international number. Lumen now has an optional editable pre-filled WhatsApp message field; when configured, the resolved `wa.me` link carries that message.
- Added focused resolver and six-package contract regression tests under `tests/site-studio/`. The tests cover real enabled-section matching, missing/disabled sections, invalid manifest references, WhatsApp number validation and pre-filled message encoding.
- This is the **foundation only**. It does not yet render the carousel in My Sites or Template Gallery, replace existing iframe thumbnails, generate persistent screenshots, or deploy a Preview. The current iframe behavior remains untouched until the carousel renderer and capture strategy are separately verified.
- Verification status: source and test files were committed through the GitHub integration, but the Site Studio suite, release checks and Vite build have **not yet been executed** in this environment. Do not report the tests as passing.
- Latest implementation checkpoint before documentation updates: `2065fbb93a3bef116396be3bc51b700c1bb6a57e`. Preview deployment remains pending; the known Vercel daily deployment quota block has not been cleared or rechecked.
- Preview branch only. No `main` merge, production deployment, Render change, Supabase/database/RLS/migration/storage/auth/customer-data change, or legacy template/editor change.

---

## Familiar Flow editor-isolation release guard (20 November 2026)

- Added a dedicated check to `scripts/check-site-studio-theme-isolation.mjs` verifying that the new Familiar Flow editor-chrome stylesheet does not target customer template renderer roots or descendants inside the preview canvas. The Advanced Editor selection overlay remains an intentional product-only accent.
- The theme-isolation release gate now contains **7 checks**. This is source-level coverage only; it has **not yet been executed** against the latest branch source.
- Latest source commit: `fc6b3fef011df2bbeffcb69e12e52a7c6f5c5d9f`.
- The exact latest branch HEAD has no Vercel deployment yet. Vercel's Preview deployment quota remains the blocking dependency; do not treat the older `bb2d02bd27a41f0f70d8178b55be48ff111411c8` Preview as containing this work.

---

## Familiar Flow editor and preview consistency — continuation checkpoint (20 November 2026)

- Continued the same experiment branch after the stylesheet cascade repair. Latest source commit for this phase: `63776e0395a445b1a50674bfbaf84f10c6c1aff1`.
- Added Familiar Flow product-chrome overrides for Template Preview controls, private website-preview banners, and the editing-mode chooser. These rules style the Company-001 interface only; customer template renderer roots remain package-owned.
- Added `src/site-studio/familiar-flow-editors.css` for the Simple, Advanced and Professional editor toolbars, inspectors, panels, fields, status controls and touch targets. It deliberately does not style the customer renderer trees. The Advanced Editor's selected-section indicator is the only renderer-descendant accent because it is an editor selection overlay, not customer website styling.
- Loaded the editor stylesheet after each of the eight registered editor entry points' own CSS: Serene, Solstice, Bhavishya Residences, Maison Velour, Lumen Folio, Imported Website, Advanced Editor and Professional Editor.
- Added `tests/site-studio/familiar-flow-editors.test.js`; updated workspace shell contracts to assert Familiar Flow blue/coral styling instead of the previous purple palette. `package.json` confirms `npm run test:site-studio` runs every `tests/site-studio/*.test.js` file, including the new coverage.
- **Not yet verified:** no Site Studio test suite, release check or production build has been executed for this new source. A fresh Vercel Preview remains blocked by the account API quota (`api-deployments-free-per-day`, HTTP 402, retry after 24 hours). The older READY deployment at `bb2d02bd27a41f0f70d8178b55be48ff111411c8` does not contain these changes.
- Next: deploy exact branch HEAD after quota reset, inspect any failed test/build logs, confirm READY and HTTP 200, then perform authenticated desktop/tablet/Android visual QA. Remaining visual audit still includes all create/preview/editor/auth states and real responsive interaction checks.
- Preview-only source changes. No merge to `main`, Production deployment, Supabase/database/RLS/migration/storage/auth/customer-data changes, GitHub Actions/CircleCI changes, or legacy template/editor changes.

---

## Familiar Flow full-site consistency — cascade repair checkpoint (20 November 2026)

- Continued from the verified Familiar Flow full-site checkpoint `bb2d02bd27a41f0f70d8178b55be48ff111411c8` on `experiment/familiar-flow-full-site-20261120`; did not restart or redesign the approved My Sites page.
- Source audit found the Familiar Flow system stylesheet was imported from `SiteStudioApp.jsx` before later-loaded workspace styles. The later `site-studio-app.css` and `studio-refresh-theme.css` therefore retained older purple Profile/Enquiries/Template Preview accents in places, despite the blue Familiar Flow system rules.
- Moved the product stylesheet import to follow the shared application styles in `SiteStudioApp.jsx`, and to follow the workspace refresh theme in `SiteStudioWorkspace.jsx`. Authentication retains its dedicated stylesheet and receives the Familiar Flow override after the global application refresh styles.
- Added non-My-Sites shared-shell overrides for account-menu hover, avatar, notification dot, updates popover, profile popover and focus accents. These use Familiar Flow blue/coral and neutral borders; the My Sites-only styling remains isolated.
- Added regression assertions to `tests/site-studio/refresh-shell-contract.test.js` for import order, owning entry boundaries, and shared account/notification accents.
- Latest source commit after this pass: `5e501ea7574fc817bdfdd8d8a33342b9b9b5aca8`.
- **Verification pending:** the new regression tests and production build have not yet been executed. A fresh Vercel Preview deployment was attempted against the exact branch commit but Vercel returned HTTP 402 `api-deployments-free-per-day` (more than 100 deployments; retry after 24 hours). The previous READY Preview remains on the older checkpoint and does not include this repair. Do not share it as the updated build.
- Next: once Vercel quota is available, deploy the exact branch HEAD, inspect build logs, confirm READY and HTTP 200, then complete authenticated desktop and Android/mobile visual review across every Site Studio screen.
- Preview-only source changes. No merge to `main`, Production deployment, Supabase/database/RLS/migration/storage/auth/customer-data changes, or legacy template/editor changes. Simple Editing and Advanced/Professional Editor separation remain preserved.

---

## Deployment configuration guard — 20 November 2026

- Added `scripts/check-vercel-env.mjs` to the Vercel `prebuild` gate. It fails the deployment before Vite can publish an app whose Supabase configuration is missing or malformed; local builds skip the Vercel-only check.
- Added `tests/site-studio/deployment-env-guard.test.js` covering local skip, missing-variable failure, valid Testing001-style configuration, and invalid URL rejection.
- The Vercel project-level Preview defaults documented above ensure ordinary new branches inherit Testing001 configuration; this build-time guard catches future accidental removal/misconfiguration instead of letting the generic app-load fallback reach the user.
- No Production environment variables were changed by this guard. Production builds are also required to provide their own correctly scoped Supabase values.

## Permanent Preview-load protection — 20 November 2026

- Root fallback diagnosis: `src/main.jsx` renders “Company-001 could not load” when its lazy-loaded application module rejects. `src/services/supabase/config.js` throws during module initialization when `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` is missing. This is not a reliable indicator of an internet outage.
- Theme D branch had no branch-specific variables. A prior setup had stored the two required variables only on individual branches, so newly created theme branches did not inherit them.
- Permanent Vercel project-level defaults have now been added for **Preview only**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, both pointing to Testing001 (`vctyqqzedytovfsayqae`). These defaults apply to all non-production branches automatically. Existing branch-specific values continue to override project-level Preview defaults, as documented by Vercel.
- Theme D also has explicit branch-scoped copies for `experiment/my-sites-space-command-20261120`. Both variables were verified on that branch.
- Rebuilt exact Theme D source commit `ac8d8878fa9da44e68e71ac0b3bb27a9e131f04b` after adding the configuration. Recovery Preview `dpl_3G8YswCfTPFGEu174cHQG9htSnUq` is **READY** at https://company-001-2416qh929-bhavishyacodzs-projects.vercel.app/studio. Vercel release checks and Site Studio tests: **655 passed, 0 failed**. Vite build completed in **6.58s**; Vercel reported Build Completed.
- Future branch rule: every new Company-001 non-production branch inherits the Testing001 Preview defaults. Only create branch-specific overrides when a branch intentionally needs a different isolated test backend. Never add these values to Production or Development, never use the production Supabase project for Preview.
- Pre-deployment gate for every new branch: verify the two Preview defaults are present, verify branch overrides if any, run the configured release checks + Site Studio suite + Vite build, then confirm Vercel state READY before sharing the URL. Do not report “Preview ready” while a deployment is still building or when the app entry has not been verified.
- No Production variables, production deployment, Supabase schema/data/RLS/auth/storage, or legacy template/editor systems were changed. Authenticated Android click-through is still user-side verification.

## Theme D — Preview verification addendum (20 November 2026)

- Exact source commit: `ac8d8878fa9da44e68e71ac0b3bb27a9e131f04b`.
- Vercel Preview deployment `dpl_2WgHvi8C1NeP1k4uhsxVC9RDma21` is **READY**: https://company-001-mn20cbjik-bhavishyacodzs-projects.vercel.app/studio
- Vercel ran `npm run test:release` and `npm run test:site-studio` through the configured prebuild step. The release checks passed, the Site Studio test command completed successfully (no aggregate test count is claimed because the available event log was capped), and Vite completed its production build in **6.79s**. Vercel reported **Build Completed**.
- An earlier Preview attempt failed on one stale workspace-interaction assertion expecting the old “Big ideas” heading. The assertion was updated to the approved Space Command copy, then the exact latest commit above was rebuilt successfully.
- This is automated verification and Preview deployment only. Authenticated desktop/Android visual QA and customer-account click-through remain pending.
- Preview only. No Production deployment/promotion, Supabase or database changes, production environment changes, or legacy template/editor changes.

## Theme D — Obsidian Space Command (20 November 2026)

- User approved the Space Command concept and selected a warmer luxury palette: obsidian black `#100E0D`, espresso `#241B17`, dark cocoa `#493328`, bronze `#956746`, champagne copper `#C39A70`, and warm ivory `#E9DFD2`.
- Isolated experiment branch: `experiment/my-sites-space-command-20261120`, branched from `work/my-sites-3d-playful-20261120`. Theme A, Theme B and Theme C branches remain separate.
- Reworked My Sites visual language into an obsidian spacecraft command deck: mission-control hero, orbital bronze visual, command metrics, mission website cards, incoming-transmission enquiry affordances, bronze action controls, dark account/navigation surfaces, and responsive mobile navigation.
- Updated overview and card copy/iconography to use mission terminology while preserving the existing create/template navigation, status filters, website search/sort/refresh, edit, preview, rename, enquiry inbox, copy/open public link, and unpublish operations.
- Added `src/site-studio/refresh/space-command-theme.css`, loaded from `SiteStudioWorkspace.jsx`. All new theme rules are scoped to `.studio-my-sites-shell`; the theme must not leak into Template Gallery, customer website previews/renderers, Simple Editing, Advanced Editor, Professional Editor, public routes, or legacy template/editor screens.
- Added Theme D regression tests in `tests/site-studio/my-sites-dashboard.test.js` for copy, retained operations, palette, full-page selectors, mobile breakpoints, reduced motion, and workspace loading.
- Current implementation checkpoint: automated test/build and Vercel Preview verification are pending. Do not claim a passing test count, READY deployment, or authenticated visual QA until verified.
- Preview-only. Do not merge/promote or deploy to Production. Do not change Supabase, database/schema, RLS, auth, storage, migrations, production environment variables, GitHub Actions/CircleCI, or legacy template/editor systems.
- Next: run the configured release checks, Site Studio test suite and Vite production build; correct any regressions; deploy the exact branch commit to Vercel Preview if quota permits; then review authenticated desktop and Android layouts. Stop for user theme comparison before any merge or wider UI rollout.

## My Sites — full dashboard redesign checkpoint (20 November 2026)

- User feedback: the previous change was too small/fragmented; redesign the entire My Sites page as one coherent experience before applying this design language to any other screen.
- Rebuilt the complete My Sites hero and page composition: prominent workspace headline, clear Create a website and Explore templates actions, template-library callout, four summary metrics, dedicated website-library heading and controls, redesigned responsive cards, and a secondary template CTA.
- Replaced the per-card text Enquiries action with a bell/count control. Each card displays the total number of enquiries for that website and opens that website's private enquiries inbox when tapped. The count is a **total enquiry count**, not an unread count; the current data model does not expose read/unread state.
- Counts are retrieved using exact-count, head-only queries filtered by both project ID and the signed-in owner's user ID. No enquiry message/contact data is loaded for the badge. Counts refresh on My Sites load/refresh and after opening that website's inbox.
- Styling stays within `.studio-my-sites-shell` / `.studio-my-sites-page`, uses the established purple/lavender palette, responsive desktop/mobile layouts, 44px mobile controls, visible focus, and reduced-motion handling.
- Updated My Sites and Maison Velour regression contracts for the bell action and redesigned page. Vercel Preview deployment is READY: https://company-001-dkav4ha33-bhavishyacodzs-projects.vercel.app/studio (deployment `dpl_ATNxJHU9ZBxrFhKyJMASKyAVvi6G`, source commit `e8c1fc84887e208699f093aeccb6028f75244b3b`). Release checks and Site Studio suite report 654 passing, 0 failing; Vite production build completed.
- This is Preview only. No Production promotion, Supabase schema/data/RLS/auth/storage/migration changes, or legacy template/editor changes.
- Stop after this My Sites review. User must approve the whole-page direction before extending the same UI/UX reconstruction to Templates, editing screens, inbox, profile, or the rest of Site Studio. Authenticated visual review on the user's device remains pending.

---
## My Sites dashboard preview verification — 20 November 2026

- Final preview source commit: 61cfeabe383d7dc62554486566b06f4c490d7b2a on work/bhavishya-residences-template-20261119.
- Vercel Preview deployment dpl_FcpauNHn4cZVtCv2kT7xtp3j2Wwj is READY: https://company-001-diu6c4b2s-bhavishyacodzs-projects.vercel.app/studio
- The Vercel prebuild release checks, Site Studio Node test suite (including the new My Sites tests), and Vite production build completed successfully. Vite reported a successful production build in 5.74 seconds.
- Previous preview attempts exposed outdated source-contract assertions for the replaced dashboard markup. Those assertions were updated to test the new dashboard contract; the final deployment above is the passing build.
- This is a Preview-only UI review. No production promotion, database or Supabase changes, or non-dashboard UI reconstruction was performed. Visual inspection on an authenticated customer account and mobile browser remains for the user to review.
- Stop here for user approval. Do not continue to Template Gallery, editor, preview/publishing, or other screens until the user approves My Sites.

---
## My Sites dashboard reconstruction — 20 November 2026

- Reworked only the Site Studio My Sites overview and website cards. The overview now uses a clear workspace introduction, a dedicated template-discovery link, and three interactive status metrics (all websites, published, private drafts).
- Website cards now prioritize the saved website preview, publication state, last-updated information, a primary Edit website action, and a secondary Preview action. Less-frequent actions remain available in an accessible More actions menu: open website, copy public link, make private/unpublish, rename, and enquiries dashboard. Preview is also available inside that menu for compact mobile layouts.
- Added responsive lavender styling scoped to the refreshed Site Studio shell; customer website renderers, template gallery, Simple Editing, Advanced Editor, Professional Editor, and backend behavior are not intentionally changed.
- Added tests/site-studio/my-sites-dashboard.test.js for overview semantics, retained card actions, shared colour tokens, and responsive/touch-target contracts.
- Current source branch: work/bhavishya-residences-template-20261119. Source changes are preview-only and are awaiting automated verification and a visual review. Do not continue to the Template Gallery or any other screen until the user approves this My Sites direction.
- No Production deployment/promotion, Supabase/database/RLS/auth/storage/migration changes, or legacy template/editor changes.

---
## My Sites Rename — 19 November 2026

- Added a Rename action to each My Sites card. It validates a non-empty name up to 80 characters and updates only the matching `site_projects` row scoped by both project ID and the signed-in owner's user ID.
- The operation changes only the website display name. It does not change the public slug/URL, saved draft content, enquiries, or publish status. The UI updates the local list only after the owner-scoped update is confirmed.
- Added a regression test for the owner filter, name-only update, local list refresh, and card action wiring.
- Exact-commit Vercel Preview deployment `dpl_9dvuzAo1GpzD3RSQQmxHNVEzM9cW` is **READY** for source commit `b6b8799c47779cfb77caf0aa6a1ba7a017cb33c7`: https://company-001-n8jter8wb-bhavishyacodzs-projects.vercel.app/studio. Release checks and Site Studio tests completed; Vite production build passed in 4.22s. No test count is recorded here because the retrieved build-log window did not expose the final aggregate.
- This verifies source contracts, automated build/tests and Preview deployment—not a live rename against the user's real site. Signed-in browser QA remains pending.
- Preview branch only. No Production deployment/promotion, Supabase/database schema, RLS, auth, storage, migration, legacy editor or other template changes.

---

## Maison Velour section visibility correction — 19 November 2026

- The native renderer now renders the header only when the header section is enabled.
- Contact Details and Enquiry Form are independently conditional inside their shared layout. Disabling one no longer forces it to remain visible because the other is enabled.
- Simple Editing now exposes a visibility switch for every Maison Velour section: announcement, header, hero, about, creations, gallery, testimonials, contact details, enquiry form and footer. Existing text, image, theme and ready-made-part editing flows are retained.
- Added source-contract regression assertions in `tests/site-studio/maison-velour.test.js` for the header guard, independent contact/enquiry rendering and all ten editor visibility controls.
- Changes are confined to `work/bhavishya-residences-template-20261119`. The first Vercel attempt exposed a stale source-contract assertion: Gallery and Testimonials still used inline visibility checkboxes instead of the shared visibility helper. After correcting those controls, a second assertion exposed the contact section's direct ID binding where the stable-section contract expects the optional binding. Both were corrected.
- Exact-commit Vercel Preview deployment `dpl_5zEKFwfBqNkvtHCjLKKML4uz85BK` is **READY** for commit `481362cd2fa16e657b88f065a10fbdc2faf30eca`: https://company-001-gevop27hf-bhavishyacodzs-projects.vercel.app/studio. Vercel completed the release checks, the full Site Studio test command and the Vite build; Vite completed in 4.20s.
- Authenticated browser interactions and desktop/Android visual QA remain outstanding. Cloudflare Workers/Pages checks have separately reported failures; their underlying logs were not available through the current connection, but they do not invalidate this successful exact-commit Vercel Preview. No Production deployment or Supabase/database changes were made.

- Preview-only source work. No Production branch/deployment, Supabase, database, RLS, auth, storage, migration, legacy editor or unrelated template changes.

---

## Preview consistency fix — 19 November 2026

- Made the ready-made hero pickers consistent across Bhavishya Residences and Solstice Roastery: each option now derives its selected state from the current document's `layoutVariant`, exposes it with `aria-pressed`, and displays **Selected design**. Default documents correctly identify their original layouts (`classic` for Bhavishya and `split` for Solstice).
- Added a visible selected border/background and selected-state label, with no change to the apply operation or customer content preservation.
- Extended both package regression tests to assert the selected-state accessibility attribute, label and default-variant fallback.
- Vercel Preview deployment `dpl_9khkuzaJqM8XWp1WEVF62hykEovK` is **READY** for exact source commit `b5409f5242f83b873569829bb049ea1b0b0d2518`: https://company-001-pfq7kvu7f-bhavishyacodzs-projects.vercel.app/studio. Vercel completed the build after the configured release and Site Studio test commands.
- This is automated build/test and deployment verification only. Authenticated browser interaction, Android visual QA and published-site visual QA remain unverified. Preview only; no Production promotion, Supabase/database/RLS/auth/storage/migration changes, or legacy editor changes.

---

## Preview bug-fix verification — 19 November 2026

- Fixed Bhavishya Residences Simple Editing preview selection to locate the nearest `data-av-section-root="true"` element and read its `data-av-section-type`, rather than deriving a section type from a hard-coded `sec_*` ID prefix. This supports stable/custom document section IDs.
- Restricted Maison Velour manifest `layoutVariant` values to the exact registered variants: header `classic-studio`, hero `editorial-split` / `centered-story`, footer `editorial-footer`. Missing optional values remain valid for existing starter documents.
- Added regression coverage for stable-ID preview selection, default-document compatibility, every registered Maison variant, and rejection of unregistered values.
- Exact-commit Vercel Preview deployment `dpl_G1bgva7SoXG2zh3qGYjRsTiwNN7w` is **READY** for source commit `8be24edd21fc82d311aefac9aa6e460bc4086837`: https://company-001-jx7gfm0m1-bhavishyacodzs-projects.vercel.app/studio. Build output reports **610 tests passed, 0 failed**.
- This confirms automated build/test and Vercel deployment only. Authenticated browser editing and Android visual QA remain unverified. Preview only; no Production promotion, Supabase/database/RLS/auth/storage/migration changes, or legacy editor changes.

---

## Bhavishya Residences Ready-Made Hero integration — 19 November 2026

- Added a package-specific ready-made hero catalogue for Bhavishya Residences with two safe, validated layout choices: **Classic Residence Hero** (the existing full-image, left-aligned hero) and **Centered Residence Welcome** (centered copy and actions over the same full-width image).
- The picker is integrated into Bhavishya Residences **Simple Editing → Hero**. It uses the shared catalogue facade, application-owned preview renderers and `applyReadyMadeSectionPartToSection`.
- Applying a choice changes only `props.layoutVariant`. Existing copy, CTA labels and destinations, uploaded hero asset ID, alt text, location line, section ID, order and visibility are preserved. Existing/default sites keep the original classic hero.
- The Bhavishya manifest allow-lists only `classic` and `centered`; the public renderer maps the selected value to fixed package CSS. No arbitrary HTML, CSS or customer-supplied renderer code is introduced.
- Added five regression tests covering package compatibility, preservation of customer content/assets/links, rejection of unregistered variants, Simple Editing integration and renderer styling.
- Verification: Vercel Preview deployment `dpl_Hjri514BPRcjkjgi8Wjf9oG6rZzW` is **READY** for source commit `86cb51510193ba59b7024859cc08c3033d2bc966`: https://company-001-giy0gmm6j-bhavishyacodzs-projects.vercel.app/studio. The full Site Studio test run reported **607 passed, 0 failed**. Vercel build completed in 16 seconds; Vite completed in 4.99 seconds.
- Browser interaction, authenticated editor workflow, public published-site rendering, and Android/desktop visual QA remain pending. This is Preview only.
- No Production deployment or promotion. No Supabase, database, RLS, auth, storage, migration, legacy editor, or unrelated Simple Editing changes.

---

## Solstice Roastery Ready-Made Hero integration — 19 November 2026

- Added a package-specific ready-made hero catalogue for Solstice Roastery with two validated layout choices: **Classic Roastery Hero** (the existing split composition) and **Centered Welcome Hero**.
- The picker is available inside Solstice Simple Editing under the Hero section. It uses the shared package-neutral catalogue, application-owned preview renderers, and the validated `applyReadyMadeSectionPartToSection` operation.
- Applying a choice changes only the registered `layoutVariant` property. Existing headline, copy, CTA labels/URLs, uploaded image asset ID, alt text, stamp, section ID, ordering and visibility are preserved. The default document remains on the original split layout unless the owner chooses another.
- The Solstice manifest allow-lists only `split` and `centered`; the public renderer maps the centered value to fixed application CSS. No arbitrary HTML/CSS or customer-provided renderer code is accepted.
- Added five focused regression tests for catalogue compatibility, content preservation, enum rejection, Simple Editing picker wiring and renderer styling.
- Verification: exact-commit Vercel Preview deployment `dpl_GEtdUmQTdWC4KKxccArQpdgPUU3e` is **READY** for source commit `7f8cabe66edf297fef406dab2b800173630ecace`: https://company-001-38ull7o4n-bhavishyacodzs-projects.vercel.app/studio. Vercel build completed in 13 seconds; Vite completed in 3.94 seconds; release theme-isolation checks and production-origin/authorization contract checks passed. The available build-event window was capped at 101 events and did not expose a reliable full test total; no test count is claimed.
- Browser interaction, authenticated editor workflow, public published-site rendering, and Android/desktop visual QA remain pending. This deployment is Preview only.
- No Production deployment or promotion. No Supabase, database, RLS, auth, storage, migration, legacy editor, or unrelated Simple Editing changes.

---



## Bhavishya stable public section IDs — 19 November 2026

- Bhavishya public renderer now binds every current rendered section root to the matching document section ID, including the enquiry form, rather than relying on hard-coded DOM anchors.
- Safe fragment links accept stable IDs; legacy semantic aliases such as `#sec_hero`, `#sec_residences`, and `#sec_enquiry` resolve through the current section records. The enquiry alias maps to the package's `enquiry_form` section type.
- Header brand/navigation/CTA, hero CTAs, residence-card links, contact links, and footer brand use the resolver. Regression coverage added in `tests/site-studio/bhavishya-residences.test.js`.
- This is identity and navigation compatibility, not document-driven repeated-section rendering. Production and Supabase remain untouched. Preview verification pending.



## Bhavishya public-renderer registration fix — 19 November 2026

- Added `tpl_bhavishya_residences_v1` to the published-site renderer loader map in `SiteStudioPublicApp.jsx`, pointing to the existing native `BhavishyaResidencesRenderer.jsx`.
- Added a regression assertion in `tests/site-studio/bhavishya-residences.test.js` so the package cannot be considered publicly wired without its loader entry.
- Source commits: `516115e95fa453dc38ada5956f4346bd0d4f53c7` (public loader) and `f2bdd8ffed9725808a7c6d901ed480220b4a2979` (regression test).
- This fixes public renderer selection only. It does not implement document-driven rendering or repeatable sections. No Production, Supabase, RLS, auth, storage, migration, legacy editor, or Simple Editing architecture changes.
- Preview deployment for the new commits and full automated test execution are pending verification; do not treat this change as release-signed-off until those checks complete.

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

## Enquiries contact target sizing — 15 November 2026

The inbox email and phone contact links now meet the 44px minimum touch target on desktop and mobile. The inbox test checks the app stylesheet rule. Link behavior and private query behavior are unchanged; full suite/build/visual QA remain pending.

---

## Editing-mode chooser surface consistency — 15 November 2026

The chooser cards for Simple Editing, Advanced Visual Editing and Professional Editing now use shared lavender border/surface tokens and solid primary-purple actions. The change is scoped to page chrome and preserves all three navigation paths and editor implementations. Added a regression test for the visual tokens and choices. Automated suite/build/visual QA remain pending; no deployment triggered.

---

## Enquiries inbox response ordering — 15 November 2026

The authenticated Enquiries inbox now ignores stale asynchronous responses when an owner quickly switches between sites or retries a request. Each request is assigned an incrementing ID; only the current request can write messages, error state, or loading state. Existing owner-scoped data access and inbox presentation are preserved. Regression assertions were added. Full tests/build/visual QA remain pending; no deployment was triggered.

---

## Site Studio workspace interaction semantics — 15 November 2026

- All buttons in the authenticated workspace route component now declare explicit native form behavior (`button` for navigation/actions, `submit` for the password form submit control).
- Added a regression test for explicit button types and for the 44px standalone-route navigation targets and visible keyboard focus rules.
- No template package, manifest, document schema, renderer, editor workflow, save/publish callback, backend, database, Supabase, or legacy system behavior changed.
- Source change committed; automated suite, build, diff check, and visual QA remain pending. No deployment triggered.

---

## Template Gallery — registry-rendered website thumbnails

The gallery card artwork now mounts each registered package's actual renderer with its registered defaultDocument in preview mode. It no longer maintains hand-authored Serene/Solstice thumbnail markup or duplicate sample copy. Each renderer is converted to static markup and displayed inside an isolated 1440px desktop iframe, then scaled to the card viewport using ResizeObserver, preserving the package's own section composition, typography, colors, images and desktop layout at thumbnail scale. The card clips the renderer to its preview window; it is a live rendered miniature, not a screenshot and not the complete page compressed into the card. Interaction and keyboard focus are disabled inside the miniature so it cannot hijack gallery actions. The existing full template Preview and Use template callbacks remain unchanged. Asset IDs without uploaded asset URLs continue to use each renderer's own starter-image fallback. This is presentation-only: package manifests, default documents, renderer implementations, editor behavior, draft persistence, publishing and legacy systems are unchanged.

## Templates Gallery UI — 14 November 2026

The authenticated Templates Gallery is a registry-driven catalogue view, not a source of template definitions. Its UI is rebuilt independently from the My Sites screen while reusing the same workspace visual language (floating charcoal navigation rail, pale neutral canvas, coral accents and compact topbar).

- Search matches registered template name, description and category. Category filters are derived from the currently active registry packages.
- Cards are generated from `SITE_STUDIO_TEMPLATE_REGISTRY`; each card uses the package identity to select its visual thumbnail and displays package metadata.
- Preview continues to select the package and open the existing `template-preview` screen. Use template continues through the existing `createSite(packageId)` draft-creation flow.
- This presentation layer does not alter package manifests, default documents, renderers, editors, draft validation, persistence, publishing or legacy template/editor systems.
- Source-level checks only have been completed. Run release tests, Site Studio tests, Vite build, diff check and browser/Android QA before release. No deployment has been performed.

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

# Site Studio — Template Factory Contract

# Development workflow — mandatory

Before changing the rebuilt template factory, read this contract and `docs/SITE-STUDIO-DEPLOYMENT-RELEASE-CONTRACT.md`. The deployment/release contract contains the required development rules, theme ownership boundaries, change-isolation rules and visual release gates.

Any change to a template package's manifest, document schema, renderer/editor contract, theme tokens, CSS scope, asset flow, or save/publish behavior must update this factory contract and the matching automated tests in the same change. Keep platform styles and package styles isolated; a package palette must never change the Company-001 shell or another template. Do not combine deployment-only retries with unrelated editor or template changes.


**Purpose:** make a short user brief sufficient to create a new, isolated, testable template package without rebuilding the Site Studio platform.

## Current factory boundary

A template is a versioned package, not a branch of the legacy event-template system. Each package must provide:

1. A stable package ID and semantic package version.
2. A validated manifest describing section types, content schemas, editor field descriptors, theme tokens and allowed asset purposes.
3. A complete default document that validates against that manifest.
4. A dedicated React renderer that accepts the standard renderer props.
5. An editor component that accepts the standard editor integration props.
6. Catalog metadata: name, description, category and lifecycle status.
7. Package tests covering default-document validity, section constraints, renderer contract and editor controls.

The package registry is `src/site-studio/packages/registry.js`. The contract and validation are in `src/site-studio/packages/template-package-contract.js`. A new package is not visible in the active catalogue until it is registered with status `active`; draft and preview packages can be inspected explicitly without being shown as selectable.

## Standard component contracts

### Renderer

`Renderer({ document, preview, onSubmitEnquiry, assetUrls })`

- Renders only validated document data.
- Does not import Supabase or access platform tables.
- Does not execute template-supplied HTML, JavaScript, scripts or arbitrary URLs.
- Uses the same component for editor live preview, owner preview and published public rendering.
- Keeps all template CSS scoped under a unique package root class.

### Editor

`Editor({ initialDocument, initialAssetUrls, onUploadImage, onSave, onPublish, onExit, onDirtyChange })`

- Owns template-specific content controls only.
- Uses manifest/schema validation before save and publish.
- Calls platform actions only through supplied callbacks.
- Does not access Supabase, legacy organizer/event records or legacy template components.
- Provides clear validation messages and mobile-friendly controls.

### Document

The document is JSON data only. It must be serializable, bounded in size and validated against its package manifest. Asset references use opaque owner-scoped asset IDs; raw file paths and arbitrary executable markup are prohibited.

## What a short user brief should become

When the user supplies a concept or reference, create:

- Package identity and release metadata.
- Original visual direction, typography, spacing and responsive layout.
- Section map and sensible starter content.
- Manifest schemas and editor field descriptors.
- Default JSON document.
- Renderer and scoped stylesheet.
- Beginner-friendly editor controls.
- Responsive preview and published rendering parity.
- Package-level unit/contract tests and route/catalog integration tests.
- Documentation and a Preview deployment only after the relevant tests pass.

## Release gates for every new template

- Package manifest and default document validate.
- No duplicate package IDs, unsupported editor controls or unknown section types.
- Renderer and editor components exist and satisfy their contracts.
- Preview and published render use the same renderer.
- Save/reload retains the document and package version.
- Publish/unpublish remains on the independent Site Studio data model.
- Assets are uploaded through the owner-scoped Site Studio asset service.
- No imports from legacy templates, OrganizerWorkspace, legacy CSS, or direct Supabase access inside a template package.
- No production deployment or production database operation is part of template authoring.

## Important current limitation

The registry and package contract are the first factory foundation. The current Serene Studio editor, renderer, draft creation and parts of the catalogue are still Serene-specific. The next integration work must route gallery, draft loading/saving, editor selection and preview/public rendering through the registered package metadata before this can be described as a fully reusable, plug-in template factory.

## Reusable schema-driven editor

For templates whose editing needs fit the manifest's field descriptors, use `SchemaDrivenTemplateEditor` from `src/site-studio/editor/SchemaDrivenTemplateEditor.jsx` as the package's `Editor`. The host supplies the selected package's `manifest`, `Renderer`, `templateName`, document, asset URLs and platform callbacks. The editor:

- Builds its controls from each manifest section's editor descriptors.
- Supports text, textarea, number, toggle and image-asset controls; other simple descriptor controls currently fall back to text input.
- Validates the document against the selected manifest before enabling Save or Publish.
- Uses the exact package Renderer for the live preview.
- Uploads assets only through the host's supplied `onUploadImage` callback.
- Contains no Supabase client, legacy organiser imports or direct persistence logic.

Use a dedicated package Editor when the design needs repeatable collections, complex conditional fields, custom ordering, theme controls or interactions beyond the schema-driven controls. The package contract remains the same in either case.


## First independently authored package — Solstice Roastery & Bakehouse

Package ID: `tpl_solstice_roastery_v1` · Package version: `1.0.0` · Document schema: `1`.

The package converts the supplied Solstice HTML design into a native Site Studio package: announcement, navigation, hero, about/story, menu, gallery, testimonials, contact details, enquiry form and footer. The original palette and typography are scoped under `.solstice-roastery`; its CSS does not style the platform or other packages. The package has its own manifest, starter document, renderer and editor, and is registered independently alongside Serene Studio.

Images are rendered through the package's fixed starter-image fallbacks until an owner uploads replacements through the Site Studio asset callback. The document stores opaque Site Studio asset IDs rather than raw image URLs. The enquiry form uses the host's published-site enquiry callback; preview mode does not submit enquiries. The supplied address, phone and `.example.com` email are demo content and must be replaced with the real business details before publication.

The first editor implementation includes text fields, list editing and image upload controls. Package validation tests were added. Do not describe this package as release-ready until the full Site Studio test suite and build pass, and create/edit/save/reload/preview/publish plus the public enquiry flow are checked in Preview.


### Solstice Preview build result — 11 November 2026

Vercel Preview deployment for commit `9af4409954b779d4952cc8a602b81c0c000ce109` reached **READY**: https://company-001-f85f65u3z-bhavishyacodzs-projects.vercel.app . Build output confirms Vite completed successfully and the Site Studio test suite passed **104/104 (0 failed)**, including the new Solstice manifest and starter-document validation tests. One earlier build exposed two manifest path/schema issues; both were corrected before this successful build.

This is a Preview deployment on `work/template-factory-foundation-20261111`, not Production. The public page could not be independently fetched by the available web viewer, so browser-route and authenticated Android click-through are still pending. Still required: verify the Solstice card appears in the live gallery, create a draft, edit/save/reload, test image uploads, preview/publish/unpublish, and submit a real test enquiry into the owner inbox. No Production promotion or database change occurred.


### Site Studio route correction — 11 November 2026

User-visible issue: opening the Vercel Preview showed only a template preview and did not expose the create-draft/edit/publish workspace. Root cause found in `src/main.jsx`: the SPA initialized to the Company homepage regardless of a direct `/studio` or `/site/:slug` URL, and its global auth-restoration gate could block Site Studio before its own Testing001 auth/session handling ran.

Correction committed in `4a663092ed12f4898e0393c6897e356f03d8ac2c`: direct `/studio` and `/site/` paths now mount Site Studio, and the unrelated legacy auth-restoration gate no longer blocks the Site Studio entry. The Preview branch environment is confirmed to use the isolated Testing001 URL `https://vctyqqzedytovfsayqae.supabase.co`.

Vercel Preview deployment `dpl_9KAzeScfgbPMHLHCoPDNygecc5qa` reached READY at https://company-001-p0miqlpez-bhavishyacodzs-projects.vercel.app . Build log confirms 104 tests passed, 1,677 modules transformed and Vite build completed. Tests include direct /studio mounting, package gallery registration, create-draft callback wiring, editor save/publish wiring and public-site routes. Browser-level authenticated create/edit/save/reload/publish has not yet been independently completed; do not claim that full workflow is verified until it is.


## Advanced Editor — rotated resize anchor correction (12 November 2026)

- Found a geometry defect in single-element resize: width/height deltas were calculated in the element's local axes, but west/north handle position corrections were applied directly to parent X/Y. For rotated elements this could move the opposite edge instead of keeping it anchored.
- Added the pure `calculateAnchoredResizePosition` helper. It rotates the local west/north anchor correction into parent coordinates, preserves the unrotated behavior, and clamps the resulting position to the existing safe layout bounds.
- Wired the helper into the single-element resize preview. Added five direct geometry cases covering unrotated west/north handles, rotated west/north handles, a rotated corner, invalid input and bounds, plus an integration-source assertion.
- Source commits: `5edbeaa4f1e72a75235bca6e54eb7a7d63c62357` (geometry helper), `f214d53d30a8474d72ab4e81c3f683d9aed98f41` (editor integration). Test commits: `0ef29ac1c1a884494e9170c7f2a0d750f5f29fb3` (unit cases), `a21266e486ddca4d57bc94508f1cdbbbc8a7743b` (integration assertion).
- Tests are authored but have not been executed in this environment. Release checks, build, browser QA and physical Android QA remain pending. Deployment is intentionally postponed.
- No production, Supabase, legacy template system or Simple Editing changes.


## Advanced Editor — rotated group-resize center correction (12 November 2026)

- Continued the geometry audit after fixing single-element rotated resize. Group resizing also needed each selected element's own rotation when converting its local size change into a parent-coordinate center correction.
- Group-resize entries now carry the saved rotation. The preview calculation rotates each element's half-size change before applying the position correction, so its visual center follows the scaled group center without an extra rotation-dependent drift.
- Added direct geometry coverage for unrotated group scaling and mixed-rotation group scaling, plus an integration-source assertion for passing rotation into the helper. These tests are authored, not executed.
- Commits: group helper/editor updates `5edbeaa4f1e72a75235bca6e54eb7a7d63c62357`, `f214d53d30a8474d72ab4e81c3f683d9aed98f41`, `00117c4d2ec40c64b75dbcfced5708d417ef5c64`, `f801db9f2f09f2a19e59ce401489e7257828ffbe`; tests `4127d0b6893941f93c6c31e94b9153e7605c8794`, `599ef837c911d6074be7a127d42d4fc9baf41858`, `bac27d5603dd28c2088d9a9093fefeee6719c3f4`.
- Release checks, full tests, build, browser QA and physical Android QA remain pending. Deployment is intentionally postponed. No production, Supabase, legacy template system or Simple Editing changes.
\n\n## Advanced Editor — preserve inline-display baselines on cancelled transforms (12 November 2026)\n\n- Pointer-cancel, lost-pointer-capture, Escape and save all use the same transform rollback path. A follow-up audit found that rollback restored inline CSS styles but unconditionally deleted the renderer's existing `data-av-base-display` and `data-av-base-inline-display` markers. For inline elements that were already resized before the gesture, this could lose the original display baseline and make a later reset restore the wrong display mode.\n- Single-element and group transform sessions now snapshot both marker attributes and restore their exact prior values (including whether each attribute was absent) on cancellation. This keeps temporary preview cleanup from corrupting the persistent style baseline.\n- Added an Advanced Editor integration-source regression assertion for both marker snapshots and restoration. The test is authored, not executed.\n- Runtime gesture testing, full Site Studio tests, release checks, build, browser QA, Android touch QA and Preview deployment remain pending.\n- No production, Supabase, legacy template system or Simple Editing changes.\n\n\n## Advanced Editor — history no-op regression assertion correction (12 November 2026)\n\n- During the undo/redo audit, found one stale source-text assertion in the no-op inspector transaction test. The implementation now compares the transaction's initial document against `finalDocument` (including commits recorded during the transaction), but the assertion still expected the older render-closure `document` comparison.\n- Updated the assertion to match the current transaction-aware implementation. This avoids a predictable false failure in the integration test suite; it does not establish that tests have run or passed.\n- Runtime undo/redo behavior and the complete Site Studio test, release-check and build chain remain unverified.\n- No production, Supabase, legacy template system or Simple Editing changes.\n

## Advanced Editor — targeted bug fixes from review (12 November 2026)

- Corrected layer-label whitespace normalization to use the whitespace regex, not a literal backslash sequence.
- Equal-gap snapping now compares the measured viewport-pixel distance directly, matching the regular snap candidate distance; the zoom-scaled 8px threshold remains consistent.
- Rotated single-element resizing now compensates for the changing center of the CSS 50% 50% transform origin, for all edge and corner handles. Geometry regression cases cover rotated north, west, east, south and corner resizing.
- Save buttons now call `save()` without passing the React click event as the options object.
- Removed redundant group-rename focus/transaction-ref handling. The inspector's capture handlers own the transaction; the rename blur commits the single edit. The explicit ref clear was redundant because the parent capture handler already closes the transaction before the child blur handler runs.
- Corrected the collection selector's later flex rule to explicitly restore row direction. Removed superseded duplicate selected-element outline declarations while retaining the active final outline styling. Updated the group overlay comment; its child handles remain pointer-interactive.
- Added source-level regression assertions and geometry test cases. Tests/build/browser behavior have not yet been executed in this environment.
- No production, Supabase, legacy template system or Simple Editing changes. No deployment.


## Professional Editing workspace — architecture decision (12 November 2026)

**Decision:** Professional Editing is a third, separate workspace alongside Simple Editing and Advanced Visual Editing. It gets its own workspace shell, navigation, panels, toolbar and canvas presentation, while reusing the existing Site Studio document model, template registry, renderer contract, validation, asset callbacks and draft save/publish services.

### Mode boundaries
- **Simple Editing:** guided, template-specific content editing for beginners. Keep its current editor component and flow unchanged.
- **Advanced Editing:** direct canvas manipulation and element-level controls. Keep the current AdvancedVisualEditor implementation and interaction model intact.
- **Professional Editing:** a dedicated design workspace for system-level and responsive design controls. It must not fork or duplicate the document/persistence engine.

### Professional workspace capabilities (planned, not yet implemented)
- Workspace shell with left navigation/layers, central canvas, and right contextual inspector; collapsible panels and responsive workspace behavior.
- Design-system controls for global colors, typography, spacing and reusable tokens, subject to the existing document schema and manifest validation.
- Layout controls for grid/flex, section structure, alignment and spacing, with safe schema-backed values only.
- Responsive breakpoint controls and device-specific overrides that preserve desktop defaults unless explicitly changed.
- Reusable components/sections and consistency checks, introduced only after stable identity, compatibility and undo/redo semantics are specified.
- Shared save/publish lifecycle, dirty-state handling, revision-conflict behavior and asset ownership callbacks.

### Architecture guardrails
- Add a separate `professional-editor/` workspace package; do not replace or rename the existing `advanced-editor/`.
- Reuse the same validated site document and template Renderer. No separate website format or parallel persistence path.
- Professional-only metadata must be versioned, validated and backward-compatible; unsupported controls stay disabled rather than writing arbitrary fields.
- Every edit must be undoable, revision-aware and previewable. Device-specific overrides must not silently mutate other breakpoints.
- No arbitrary HTML/CSS/JavaScript injection, no production Supabase changes, and no legacy template-system integration.
- Simple Editing and Advanced Editing are regression boundaries. Any shared-engine change requires explicit tests proving both existing modes still work.

### Delivery phases
1. Architecture and contract: define workspace shell, shared editor adapter contract, schema-backed capabilities and feature gates.
2. Workspace foundation: add a separate Professional entry route and shell with read-only canvas/panels first; prove draft load, exit and error recovery.
3. Design controls: implement tokens, typography and layout controls through validated document operations and one-step undo transactions.
4. Responsive system: add breakpoint-aware editing, viewport switching and device-specific override review.
5. Reusable design assets: sections/components, consistency/accessibility diagnostics and quality gates.
6. Full verification: unit/integration tests, release checks, Vite build, browser and Android QA; only then consider Preview deployment.

**Status:** architecture selected; implementation has not started. Current branch head at decision time: `5f760f4c88577f2c6a5ef4ed46299a4a311bed8c`. No code, production, Supabase, legacy template system or existing editing mode changed by this decision record. Deployment remains postponed.


## Professional Editing — workspace foundation started (12 November 2026)

- Created the isolated workspace entry component at `src/site-studio/professional-editor/ProfessionalEditorWorkspace.jsx` and its independent stylesheet at `src/site-studio/professional-editor/professional-editor.css`.
- Added Professional Editing to the Site Studio mode chooser and connected the `professional-editor` screen route in `SiteStudioApp.jsx`. The route receives the active registered template's manifest, renderer, document and asset URLs.
- Initial workspace shell includes a dedicated top bar, toolbar, page-structure/layers panel, central renderer canvas, contextual inspector, desktop/tablet/mobile preview widths and collapsible side panels with mobile drawer behavior.
- This first milestone is intentionally read-only. Selecting a section only inspects its identity/type; no document mutation, save, publish or database operation is exposed from the new workspace yet. The same registered template Renderer and existing draft remain the source of truth.
- Added source-level integration assertions for the third mode and workspace shell. Tests have been authored but not executed; build, browser and Android QA are still pending.
- Simple Editing and the existing AdvancedVisualEditor implementation remain separate. No production/Supabase/legacy template changes. No deployment.


### Professional Editing foundation — follow-up checkpoint

- Added responsive three-card mode chooser styling and mobile panel drawer positioning/visibility behavior.
- Expanded source-level integration coverage to check the third route, history route registration, read-only renderer contract and mobile panel CSS.
- Latest implementation/test checkpoint before this documentation update: `1c6073666850658f811f5535cb9a7fd62b278a18`.
- Verification boundary remains unchanged: tests are authored but unexecuted; no Vite build, browser/Android QA or deployment has been performed.


## Generated public slug length contract — 13 November 2026

Site Studio project names remain limited to 80 characters. Generated public slugs must also remain within the public enquiry RPC's 80-character input limit. Migration `20261113150000_fix_site_studio_generated_slug_length.sql` caps the normalized name prefix at 71 characters, trims a trailing hyphen, uses `site` when normalization is empty, then appends the separator and 8-character random suffix. Therefore the generated slug is at most 80 characters. The migration preserves the existing authenticated owner binding and package-release checks. Regression source tests are in `tests/site-studio/generated-slug-migration.test.js`; execute them with the complete Site Studio suite before release. The migration has not been applied to any hosted database.


## Website Engine — approved Phase 1 and Phase 2 implementation (13 November 2026)

See [Website Engine Phase 1–2 work log](docs/WEBSITE-ENGINE-PHASE-1-2.md) for the branch, files, implementation details, safety boundaries and exact verification commands.

- New development branch: `work/website-engine-phase-1-2-20261113`, created from `main` at `56670246f329157c7638d4f207b132eef2771d4f`.
- Phase 1: shared enquiry phone validation now mirrors the public RPC's 7–30 character phone rule; email-only Serene enquiries remain supported.
- Phase 2: reusable section-order operations and accessible up/down controls are wired into Serene and Solstice editors. Solstice's main renderer now follows the document's saved content-section order.
- Regression tests are authored but NOT executed. No local Node/Vite runtime was available through the repository connector.
- No merge, Preview/Production deployment, Supabase change, migration, Actions run or CircleCI run was performed.


## Simple Editing audit pointer — 14 November 2026

See [Simple Editing Mode — Source Audit & Improvement Plan](SIMPLE-EDITING-AUDIT.md) before changing package editor controls or the generic schema-driven editor. The audit records the actual registered editors, manifest/renderer boundaries, current correctness findings and test gates. In particular, do not assume `SchemaDrivenTemplateEditor` is the active editor for the currently registered Serene and Solstice packages.

## Template Gallery workspace alignment (14 November 2026)

The gallery screen uses the My Sites workspace shell and shared design tokens/patterns. The gallery-specific hero, collection count, category filters and template cards are scoped under `studio-template-gallery-*`; existing template package rendering, search/filter state, preview navigation and create-draft callback are preserved. Template-specific Serene and Solstice thumbnail art remains unchanged. No legacy template integration or persistence changes.

## Template Gallery parity follow-up — 14 November 2026

On branch `MY-modification`, the Gallery now uses the My Sites workspace updates popover and account dropdown (including profile/security and sign-out), and its brand mark links to Company-001 home consistently with My Sites. Serene and Solstice thumbnail structure/styles are now scoped directly beneath `.studio-template-gallery-card-art`; this restores the miniature layout without wrapping the new screen in the retired `.template-hub` page class. Existing thumbnail art/content was deliberately preserved pending a founder decision about what each card preview should communicate. No deployment, production, Supabase, legacy editor or Simple Editing changes. Full test/build and browser/mobile verification are still required.

### Gallery thumbnail v1 — hero + next-section preview

Founder-approved direction: combine a realistic website hero preview with a glimpse of the next section. Serene shows a services section with Personal Consultation, Guided Session and Ongoing Support. Solstice shows House Favorites with Estate Pour-Over, Fig Tartine and Orange Cold Brew, using starter-document prices. The miniatures are intentionally lightweight, CSS/markup-based previews; the Preview action continues to load the actual registered template renderer. Responsive dimensions were added at desktop/tablet/mobile breakpoints. No deployment or production/Supabase changes. Browser visual QA and full build/test run remain outstanding.


## Live Template Gallery renderer previews — 14 November 2026

The gallery thumbnail is generated from each registered package's actual React renderer and default document inside a sandboxed, non-interactive iframe. Preview stylesheets and Google Font stylesheets are now declared explicitly on each registry package instead of inferring a CSS folder from the package ID. The preview refuses to silently show an unstyled page when a declared stylesheet is missing; it shows a neutral unavailable state instead. Serene uses its theme and template CSS plus Inter/Plus Jakarta Sans; Solstice uses its own stylesheet plus DM Sans/Syne. The iframe uses a fixed 1440px desktop viewport and scales to the card width. This represents the registered starter website, not a user's private customized draft or uploaded media. Regression tests cover the registry-to-stylesheet contract and isolation/scaling source behavior. Runtime tests, production build, and desktop/Android visual QA must still be run in a local/browser-capable environment before treating the gallery as fully verified. No production, Supabase, legacy editor, or Simple Editing changes are part of this work.



## Template Gallery discovery redesign — 14 November 2026

The Gallery content now prioritizes the registered templates' actual React-rendered starter websites: decorative hero artwork was removed, cards use larger live preview areas, and the collection toolbar clearly explains the preview-first selection flow. Category filters show result counts, the current result total is announced accessibly, and cards provide explicit full-preview and create-site actions. The shared My Sites navigation, topbar, profile/update menus, workspace palette and existing template flows remain intact. Desktop uses a two-column preview-first grid; mobile uses a single-column card layout and horizontally scrollable category chips. The live preview remains sandboxed, non-interactive and based on the registered starter document. Tests/build/browser QA have not yet been run; no deployment, production, Supabase, legacy editor or Simple Editing changes.


## Gallery visual consistency pass — 14 November 2026

A follow-up styling pass aligns the Template Gallery with the shared My Sites design language: the same coral accent and soft neutral surfaces, consistent rounded controls, more restrained borders/shadows, aligned heading and result-count hierarchy, and matched card/action typography. The primary Use template action now uses the workspace coral treatment rather than a separate black style; active filters use a soft coral selected state. Card proportions, metadata, descriptions and mobile spacing were normalized while preserving the registry-rendered sandboxed preview and existing actions. Regression assertions were added for these design tokens and responsive rules. Test/build/browser QA remain unrun; no deployment or backend changes.


## Template Gallery lavender and preview improvement — 14 November 2026

- Gallery content now uses the approved My Sites lavender palette: primary #6D28D9, dark #4C1D95, soft lavender #F2EBFF, border #DED0FA and canvas #FAF8FF. This replaces the previous coral Gallery-only override; shared My Sites shell/sidebar/topbar are unchanged.
- Actual registered React renderer previews are preserved. Gallery iframes now mount only as cards approach the viewport, with explicit loading/unavailable feedback, sandboxing, and browser lazy loading.
- Optional package catalog metadata now supports tier, tags and use cases. Existing templates are marked Free; search indexes tags/use cases and the plan filter is derived from registered package metadata. No payment, billing or pricing enforcement was added.
- Full Preview now includes Desktop and Mobile viewport controls using the same registered renderer and its responsive package CSS.
- Mobile filter controls scroll horizontally and Gallery actions have larger touch targets. Reduced-motion behavior is retained.
- Added/updated source-contract tests for lavender colors, lazy previews, metadata filtering and responsive preview modes.
- Scope: Gallery workspace, Gallery CSS, registry metadata/contract, Gallery tests and documentation. Simple Editing, legacy templates/editor, shared My Sites navigation, backend, Supabase, database, auth, storage, RLS, production and other branches are untouched.
- **Verification pending:** automated tests, release checks, Vite build, diff checks, and desktop/tablet/Android browser QA have not been run in this session. **NOT DEPLOYED.**


## Whole Site Studio design-system foundation — 14 November 2026

- Started the approved whole-application visual consistency pass using Template Gallery's lavender palette as the reference: primary #6D28D9, deep #4C1D95, soft lavender #F2EBFF, border #DED0FA and canvas #FAF8FF.
- Added `src/site-studio/site-studio-design-system.css` and loaded it from the Site Studio application entry so the shared tokens are available across authenticated routes, workspace screens, auth screens and editor surfaces.
- First foundation pass aligns application-level auth, profile, standalone template preview, shared buttons/alerts and keyboard focus styling. It sets editor accent/focus tokens while deliberately preserving template/package artwork and editor canvas rendering.
- The full route inventory includes login/signup/forgot/reset, My Sites, Template Gallery, profile, template preview, site preview, inbox, Simple Editing, Advanced Editor and Professional Editor. Public customer websites remain explicitly excluded from application theming.
- This is the foundation only, not completion of the full redesign. Remaining work: apply the design language screen-by-screen to every workspace route and editor panel, verify route-specific CSS precedence, and add regression tests.
- Verification pending: tests, release checks, Vite build and browser/device QA have not been run. Not deployed. Production, backend, Supabase, auth logic, database, RLS and legacy editor behavior were not intentionally changed.

 
### Additive lavender refresh layer — 14 November 2026
- The next visual pass is implemented as a separate stylesheet: `src/site-studio/site-studio-lavender-refresh.css`. It is imported after the shared token foundation from `SiteStudioApp.jsx`.
- This is intentionally additive: existing workspace, gallery, auth, Simple Editing, Advanced Editor and Professional Editor source stylesheets remain present and unchanged. The prior visual implementation remains available as a fallback; no route/component rewrite or feature removal is part of this pass.
- The new layer targets verified application chrome: My Sites navigation/dashboard/cards, Template Gallery filters/cards, profile/preview/inbox surfaces, Simple Editing panels, Advanced Editor toolbar/inspector, Schema editor controls and Professional Editor toolbars/side panels.
- The actual My Sites shell is moved away from charcoal/coral to the Gallery lavender palette: primary `#6D28D9`, strong `#4C1D95`, soft `#F2EBFF`, border `#DED0FA`, canvas `#FAF8FF`.
- Customer website renderer content and editor canvas frames are intentionally not targeted. No backend, Supabase, auth logic, database, RLS, storage, legacy editor or production changes.
- Added `tests/site-studio/lavender-refresh-contract.test.js` to guard the additive import, route selectors, palette and canvas exclusion. Tests/build/browser/mobile QA are still pending; this is not deployed.


## Renovation for Beauty — Phase 2 shell foundation (14 November 2026)

- Active branch: `Renovation-for-Beauty`, based on the newly merged `main` checkpoint.
- Added a separate reusable shell at `src/site-studio/refresh/StudioRefreshShell.jsx` with isolated responsive styling in `src/site-studio/refresh/studio-refresh-shell.css`.
- Migrated the My Sites and Template Gallery application frames to the new shell. Existing dashboard/gallery content, search state, filters, popovers, navigation callbacks, site actions and template actions remain owned by the existing workspace logic.
- The shell owns the sidebar, active navigation state, breadcrumb/topbar slots, error presentation and responsive mobile bottom navigation. It uses the approved lavender palette and reduced-motion support.
- Customer website renderer output and editor canvas components are not wrapped by the refresh shell. Simple Editing, Advanced Editor, Professional Editor and legacy template/editor code are not changed by this phase.
- This is the first Phase 2 component migration, not a completed whole-app redesign. Auth, profile, preview, inbox and editor routes remain to be migrated incrementally.
- Added a source-contract test for shell integration. Tests, release checks, Vite build, browser rendering and Android visual QA have **not** been run in this session. Not deployed. No backend, Supabase, database, auth logic, RLS, storage or production changes.


## Renovation for Beauty — Phase 2 dashboard composition (14 November 2026)

- Added `src/site-studio/refresh/StudioSitesOverview.jsx` and moved the My Sites overview/bento metrics into it. The component receives counts and filter/navigation callbacks from the existing workspace; it does not own or duplicate data fetching.
- Extracted My Sites cards into `StudioSiteCard.jsx` and Template Gallery cards into `StudioTemplateCard.jsx`. Gallery cards continue to receive the existing live rendered website preview component.
- My Sites now composes the shell, overview and site cards; Template Gallery composes the shell and template cards. Filtering, sorting, empty/loading states and all original handlers remain in the workspace.
- Added contract coverage for the overview and both card components. Test/build execution and browser/mobile QA remain pending. No deployment or backend/production changes were made.


## Renovation for Beauty — Phase 2 Gallery controls extraction (14 November 2026)

- Added `src/site-studio/refresh/StudioTemplateGalleryControls.jsx` and migrated the Template Gallery summary/count, category filters and plan-tier filters into the reusable component.
- The workspace supplies the filtered/active package collection and existing React state callbacks. Category and tier counts continue to derive from the full active template collection, while the visible count reflects the current combined filters.
- Existing selected-state accessibility (`aria-pressed`), group labels and filter behavior are retained. Search remains in the shared shell header slot.
- Added a source-contract test for category/tier counting and callbacks. No automated test/build or browser/mobile visual QA has been run. No deployment, backend or production changes.


### Shared workspace account menu — Phase 2

- The My Sites and Template Gallery header actions now use `src/site-studio/refresh/StudioWorkspaceAccountMenu.jsx`.
- This shared component owns account initials, notification count, updates popover, account popover and callback-driven profile/sign-out actions. Parent workspace state remains authoritative.
- Contract coverage is in `tests/site-studio/refresh-shell-contract.test.js`. Execution and visual QA remain pending; this branch has not been deployed.


## Site Studio Gallery plan-filter regression fix — 14 November 2026

- Fixed the Template Gallery plan-tier count to filter the supplied `packages` array. The previous expression incorrectly accessed `templateCategories.packages`, although `templateCategories` is an array of category keys; selecting a non-All plan could therefore throw at render time.
- Strengthened `tests/site-studio/refresh-shell-contract.test.js` to reject the invalid category-array property access while retaining the positive assertion for the correct package-based tier count.
- Scope is limited to the Gallery controls and its contract test. My Sites layout, Gallery renderer/live thumbnails, Simple Editing, Advanced Editor, customer website rendering, package manifests/data, save/publish, backend, Supabase, database, auth, storage, RLS, production and deployment configuration are unchanged.
- Verification status: source-level correction and test assertion reviewed; automated tests, release checks, Vite build, diff checks, and desktop/Android browser QA have not been executed in this environment. Not deployed.
- Branch: `Renovation-for-Beauty`. Next: run `npm run test:site-studio`, `npm run test:release`, `npm run build`, and `git diff --check`; then verify Gallery category/plan combinations and mobile layout in the local browser.


## Renovation for Beauty — Gallery preview and extracted-component test alignment (14 November 2026)

- Testing on the Android/Termux checkout reported 463 passing and 18 failing Site Studio tests. Review showed that several contract tests still expected pre-refactor inline markup, old coral/dark My Sites styling, or old navigation selectors after presentation was extracted into `StudioRefreshShell`, `StudioSiteCard`, `StudioSitesOverview`, `StudioTemplateCard`, `StudioTemplateGalleryControls`, and `StudioWorkspaceAccountMenu`.
- Updated source-contract assertions to inspect the owning components and verify the same callbacks, accessible navigation, live status metrics, filters, sorting, account identity, and site/template actions.
- Found and corrected a genuine live-preview CSS processing defect: the import-stripping regex and stylesheet join string were double-escaped. They now match CSS import whitespace correctly and join package stylesheets with actual newline characters.
- Strengthened preview contracts to guard the CSS processing behavior and aligned responsive layout checks with the actual 980px/700px breakpoints and fixed preview-card heights.
- No My Sites/Gallery presentation markup, template package data, customer website renderer, Simple Editing, Advanced Editor, persistence logic, backend, Supabase, database, auth, storage, RLS, production branch or deployment settings were changed. Only preview CSS string handling and source-contract tests were changed.
- Verification status: source edits are committed to the feature branch; the Android/Termux test suite must be rerun after pulling. Release checks, Vite build, diff checks and desktop/Android browser QA remain pending. Not deployed.

## Phase 2 — My Sites + Template Gallery visual consistency — 15 November 2026

- Added a dedicated `src/site-studio/refresh/studio-refresh-theme.css`, loaded after the existing Site Studio base stylesheet, to bring the refreshed My Sites and Template Gallery components into the approved purple/lavender palette: `#6D28D9`, `#4C1D95`, `#F2EBFF`, `#DED0FA`, and `#FAF8FF`.
- Re-themed the refreshed overview feature/total/metric cards, site cards and actions, gallery cards, category/plan filters, primary actions, account popovers, and focus states. The theme is scoped under `.studio-refresh-shell`; customer website renderers and editor canvases are not targeted.
- Added a source-contract regression test confirming stylesheet order, required palette tokens, coverage of both refreshed screens, and reduced-motion handling.
- No changes to site/template callbacks, gallery filtering/search, real renderer-based thumbnails, draft creation, editors, save/publish, Supabase, database, auth, storage, migrations, RLS, legacy systems, production, or deployment.
- Verification is still pending in a local checkout: run `npm run test:site-studio`, then `npm run build` (which runs release and Site Studio checks through `prebuild`), and `git diff --check`. Browser and Android visual QA are still required. No runtime/test/build pass or deployment is claimed.
- Active branch: `Renovation-for-Beauty`. Latest Phase 2 visual-theme commits: `da894c7731060fde70f6912ba643ebd87c17bd75`, `0f6f371b7b17b79404c16c3ee03a3daa450fa56d`, `a6364f00bc8e634530cc08d1ce2e87ced27da6bc`.

## Phase 2B — Android touch-target polish — 15 November 2026

- Improved mobile usability within the refreshed Site Studio shell: My Sites card actions, Template Gallery category/plan filters, and Preview/Use template actions now have 44px minimum touch targets at widths up to 760px. My Sites card actions wrap into balanced two-column controls; gallery actions share available width without changing their callbacks.
- Added a regression contract for the mobile breakpoint and 44px target sizing. Changes are CSS-only apart from the test.
- Existing template previews, site/template data, handlers, editor behavior, save/publish, and backend behavior are unchanged. No Supabase, database, auth, storage, migration, RLS, legacy, production, or deployment changes.
- Verification still required locally: `npm run test:site-studio`, `npm run build`, and `git diff --check`, followed by Android and desktop visual QA. No tests/build/browser QA or deployment are claimed as completed.
- Active branch: `Renovation-for-Beauty`. Phase 2B commits: `f301f4a8219190c27da3b1627da567e090517d8e`, `3363e9a16b09d4152482e08512736db2e25aa13e`.

## Phase 2C — Mobile shell grid correction — 15 November 2026

- Source review found that the desktop shell grid selector had higher CSS specificity than the mobile one-column override. Updated the mobile media query to use the same three-class selector, ensuring the fixed bottom navigation does not leave a reserved desktop sidebar column on narrow screens.
- Added a source-contract regression test for the specificity-safe mobile grid override.
- Presentation-only change in the Site Studio shell. No customer website renderer, template data, editor behavior, callbacks, persistence, backend, Supabase, database, auth, storage, migrations, RLS, legacy system, production branch, or deployment settings changed.
- Local test/build and Android/desktop browser verification remain required after pulling. Not deployed.

### 15 November 2026 — Purple focus and search consistency

- Scoped refreshed Site Studio heading eyebrow, workspace search focus state, and Template Gallery keyboard focus rings to the approved purple/lavender palette, removing remaining coral focus accents from the refreshed screens.
- Added a regression contract for these presentation tokens. No application behavior, template rendering, data, persistence, backend, or production deployment changed. Local tests/build and visual QA remain pending.

### 15 November 2026 — Account menu mobile touch targets

- Increased refreshed Site Studio updates/profile controls to 44×44px at mobile widths, overriding the older 38px compact header sizing.
- Added a regression contract for the account control dimensions. No account actions or behavior changed; tests/build and device visual QA remain pending.


### 15 November 2026 — Template Preview toolbar touch targets

- Increased the Template Preview viewport toolbar buttons from 40px to 44px minimum height so the desktop/mobile preview controls meet the workspace touch-target standard.
- Added a source-contract regression test for the toolbar sizing. Preview mode switching and renderer behavior are unchanged.
- Source-only change; local tests/build and Android/desktop visual verification remain pending. Not deployed. No backend, database, auth, publishing, or production changes.


### 15 November 2026 — Template Preview navigation touch target

- Raised the Template Preview page's back-to-Templates control to a 44px minimum height, scoped only to that page. The primary Use this template action and preview navigation callbacks are unchanged.
- Added a source-contract regression assertion. Runtime tests/build and visual device checks remain pending; not deployed.


### 15 November 2026 — Profile & Security visual consistency

- Added a page-scoped `studio-profile-page` class and applied the approved purple/lavender palette to the Profile & Security screen: header, headings, form surface, input focus state, primary action and sign-out control.
- Improved form and navigation touch targets while preserving the existing password-update submit handler, controlled inputs, validation/status messages and sign-out callback.
- Added source-contract regression coverage for the page scope, retained actions and key theme rules.
- Presentation-only source change. Runtime tests/build, password-update flow verification and Android/desktop visual QA remain pending. Not deployed; no backend, auth configuration, database, production or account changes.


### 15 November 2026 — Template Preview visual consistency

- Scoped the shared purple/lavender palette to the Template Preview shell, including its header, back control, primary Use this template action, device toolbar and keyboard focus rings.
- Improved mobile header wrapping and toolbar layout without changing preview viewport state, template rendering, or draft creation callbacks.
- Added source-contract regression coverage for the visual scope, touch controls and focus treatment.
- Source-only change; runtime tests/build and Android/desktop visual QA remain pending. Not deployed.


### 15 November 2026 — Private Enquiries inbox visual consistency

- Added an inbox-only visual scope using the shared purple/lavender palette, with clearer enquiry cards, sender metadata, message readability, contact links and mobile spacing.
- Kept the existing private inbox route, loading/empty/error states, message collection, and mailto/tel contact actions unchanged.
- Added source-contract regression coverage for the route scope, retained message/contact behavior and visual tokens.
- Source-only change; automated runtime tests/build and device visual QA remain pending. Not deployed.


### 15 November 2026 — Private Website Preview visual consistency

- Added the page-scoped `studio-site-preview-page` class and applied the approved purple/lavender palette to the private Website Preview application chrome: navigation, back/edit actions, privacy banner, and keyboard focus.
- Improved the mobile header wrapping and raised back/edit controls to at least 44px (46px for the primary action on narrow screens).
- Preserved the private preview route, My Sites return plus reload callback, Edit website navigation, registered template renderer, draft document, preview flag, and asset URL mapping. The theme does not target the customer website renderer.
- Corrected the verified Template Gallery map closing syntax in the branch source while retaining the user's local correction.
- Added `tests/site-studio/site-preview-refresh-contract.test.js` to guard the route behavior and visual scope.
- Automated tests, release checks, Vite build, and Android/desktop visual QA are intentionally deferred until the user requests the testing phase. Not deployed. No backend, Supabase, database, auth, storage, migrations, RLS, publishing, legacy editor, or production changes.


### 15 November 2026 — Editing mode chooser visual consistency

- Added the page-scoped `studio-editor-mode-page` class and brought the Simple, Advanced, and Professional editing-mode chooser into the approved lavender palette.
- Improved card hierarchy, copy readability, responsive three/two/one-column layout, navigation wrapping, keyboard focus and 46px minimum mode actions.
- Preserved all three existing destinations and the shared-draft explanation. No editor component, editor canvas, save/publish callback, draft schema, or editing behavior was changed.
- Added `tests/site-studio/editor-mode-refresh-contract.test.js` for route destinations and visual/mobile contracts.
- Tests, build and Android/desktop visual QA remain deferred until the user requests the testing phase. Not deployed; no backend, Supabase, database, auth, storage, migrations, RLS, legacy editor, or production changes.



### 15 November 2026 — Site Studio loading and access-state consistency

- Added an isolated lavender status-page treatment for workspace loading, password-recovery verification, deployment gating, and blocked-access states.
- Improved the blocked-access and deployment-gate surfaces with clearer centered cards, readable status copy, consistent primary actions, and accessible focus treatment. Loading states now have a lightweight progress indicator with reduced-motion support.
- Preserved existing session resolution, role/access checks, Supabase calls, password-recovery flow, sign-out action, and route destinations. Public customer website rendering and auth form behavior are not changed.
- Added `tests/site-studio/status-screen-refresh-contract.test.js` to guard the route scopes, existing access messaging, design tokens, responsive controls, and reduced-motion behavior.
- Automated tests, release checks, build, and Android/desktop visual QA remain deferred until the user requests the testing phase. Not deployed. No backend, Supabase, database, auth configuration, storage, migrations, RLS, legacy editor, or production changes.



### 15 November 2026 — Professional Editor mobile controls and theme

- Aligned the Professional Editor application chrome with the shared lavender palette while keeping the website canvas and rendered template artwork untouched.
- Raised toolbar, save/publish/discard, history, panel, layer and canvas-navigation controls to 44px minimum touch targets. The narrow mobile toolbar can scroll horizontally instead of compressing controls into tiny buttons.
- Preserved existing save, publish, discard, undo/redo, viewport, inspector, layer and canvas callbacks. No editor document model, renderer, persistence, or publish behavior was changed.
- Added `tests/site-studio/professional-editor-touch-refresh.test.js` to guard existing action controls, palette usage, mobile toolbar overflow, focus treatment and touch dimensions.
- Automated tests, build and Android/desktop visual QA remain deferred until the user requests the testing phase. Not deployed. No backend, Supabase, database, auth, storage, migrations, RLS, legacy editor or production changes.


### 15 November 2026 — Advanced Editor mobile chrome refresh

- Aligned Advanced Editor application chrome, inspector controls, active states and primary actions with the Company-001 lavender palette.
- Improved narrow-screen topbar wrapping, sticky viewport controls, horizontally scrollable device presets, single-column inspector fields and larger touch targets for primary workspace controls.
- Added visible keyboard focus and reduced-motion handling. Styling is scoped to the Advanced Editor application chrome; the customer website canvas, renderer, selection overlay, transform handles, pointer interactions, document model, save/publish actions and editor behavior remain unchanged.
- Added `tests/site-studio/advanced-editor-mobile-refresh.test.js` to guard existing canvas/action wiring, the lavender tokens, mobile layout, touch dimensions and transform-handle styling.
- Automated tests, build and Android/desktop visual QA remain deferred until the user requests the testing phase. Not deployed. No backend, Supabase, database, auth, storage, migrations, RLS, legacy editor or production changes.

## 15 November 2026 — Schema-driven editor lavender refresh

The schema-driven Simple Editing screen now uses the shared Site Studio lavender application-chrome palette: primary purple `#6D28D9`, deep purple `#4C1D95`, soft lavender `#F2EBFF`, border `#DED0FA`, and page background `#FAF8FF`. The refresh is restricted to the editor shell, toolbar, field panels, form controls, quick-navigation chips, status/validation surfaces, and preview frame label. Mobile toolbar layout and compact spacing were refined, controls retain at least 44px touch height, keyboard focus is visible, and reduced-motion preferences are respected.

A contract test was added at `tests/site-studio/schema-editor-lavender-refresh.test.js`. It protects the existing schema validation, document updates, image upload callback, dirty-state callback, save/publish callbacks, and package Renderer live-preview contract. The React component and rendered customer website output were not changed; only the editor CSS and a static contract test were added. This is a presentation-only update.

Verification status: source and test file were committed to `Renovation-for-Beauty`; tests, production build, and device QA have not been run in this step. No deployment was performed. Production `main`, Supabase configuration/data/RLS, package manifests, document schema, renderer behavior, save/publish behavior, and the legacy editor remain untouched.

## 15 November 2026 — Site Studio authentication lavender refresh

The sign-in, account creation, password recovery, and password reset screen now follows the shared Site Studio lavender palette: primary purple `#6D28D9`, deep purple `#4C1D95`, soft lavender `#F2EBFF`, border `#DED0FA`, and background `#FAF8FF`. The refresh updates only visual CSS for the authentication shell, story panel, headings, tabs, buttons, form fields, focus indicators, and compact mobile presentation. Primary actions retain comfortable 52px height and password visibility controls are 40px.

A contract test was added at `tests/site-studio/auth-lavender-refresh.test.js`. It protects the existing Supabase OAuth, email sign-in, signup, password recovery, and password update integration. The authentication React component, redirect handling, callback URL, session persistence, role checks, and Supabase behavior were not changed. No auth configuration or database changes were made.

Verification status: CSS and regression contract test committed to `Renovation-for-Beauty`; tests, production build, and device QA have not been run. No deployment was performed. Production `main` and the existing authentication service configuration remain untouched.

### Follow-up — preview style isolation

The schema-driven editor CSS was further tightened so toolbar and form-control refresh selectors target only the editor topbar and fields panel. They do not target buttons, inputs, or fieldsets rendered inside the package-owned live website preview. The schema-editor contract test now asserts this boundary. No component logic or renderer code was changed.


## 15 November 2026 — Template Preview narrow-screen header correction

- Source inspection found that the Template Preview header retained a single-row desktop flex layout below 680px. Its three controls (back navigation, template identity, and Use this template) could compete for the same narrow row even though the primary action already had a mobile height adjustment.
- Updated only the .studio-template-preview mobile application chrome: the header now wraps, the template identity receives a centered full-width row with safe text wrapping, and the primary action receives its own full-width row. Back navigation retains a 44px minimum target; the primary action remains at least 46px.
- Added tests/site-studio/template-preview-mobile-header.test.js to protect the responsive declarations and the existing back, create-draft, and device-preview actions.
- No renderer, package CSS, template document, preview viewport behavior, editor, draft persistence, save/publish callback, backend, Supabase, database, auth, storage, migrations, RLS, legacy system, production branch, or deployment configuration was changed.
- Regression test is authored but NOT executed. Full Site Studio tests, release checks, build, git diff --check, and Android/desktop visual QA remain pending. No deployment was performed.
- Implementation commits: 824fe45e4c6f783f22c201276de9e7afdaf0bfbe (CSS) and a54ebb644d2c93944a2bbd6bb7bfc1c985caaf4c (regression contract).


## 15 November 2026 — Preview deployment result and build-gate corrections

- Requested Vercel Preview deployment for the Site Studio work on Renovation-for-Beauty. The first deployment attempt (dpl_CCKBUMYrZqzTA4JAJhZAFvKm1JJE, source d71bd420da59b29e3fc9223fff3188d58c40f5d1) correctly stopped at the repository prebuild gate: three source-contract tests failed. Two existing editor tests were asserting obsolete JSX whitespace/static className forms even though the current components retained the expected renderer and controls; the new Template Preview test initially scoped its CSS search too broadly.
- Updated only those test assertions/scoping: Advanced Editor now checks its dynamic rendered-site class expression and current Renderer JSX; Simple Editing checks the current conditional Renderer JSX; the new Template Preview mobile contract scopes itself to the exact mobile media block and checks its existing actions. No application/editor behavior was changed by these test corrections.
- Successful Vercel Preview deployment: dpl_AP4bxipBmeAEr1Q1qzME8S3ABQsk, URL https://company-001-a0gqj8g4p-bhavishyacodzs-projects.vercel.app/studio, branch Renovation-for-Beauty, deployed source commit 42de5d59f97b0d04c13da91075236bfac447c139. Vercel reported READY. The configured prebuild completed both test:release and test:site-studio before Vite built successfully (5.86s); deployment output completed successfully. The new Template Preview mobile header regression test is explicitly present as a passing test in the build log.
- A direct request to the deployed /studio path returned HTTP 200 and the expected SPA entry HTML. This verifies the preview endpoint response, not a full interactive browser or Android visual QA session.
- The deploy was Preview-only. No production promotion, main-branch change, database/Supabase/RLS/migration/storage/auth change, backend change, or infrastructure workflow change was made. Production remains untouched. No GitHub Actions or CircleCI workflow was introduced.
- Note: the successful deployment contains source commit 42de5d59f97b0d04c13da91075236bfac447c139. This documentation checkpoint is committed afterward and is documentation-only; it is not part of that already-ready deployment.


## 15 November 2026 — Preview load-error recovery and database health audit

- Investigated the reported “Company-001 could not load” fallback. The generic message is rendered by the root entry catch in `src/main.jsx`, which hides a rejected app-module import. The active Vercel Preview branch had no branch-scoped `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY`; `src/services/supabase/config.js` throws when either is absent, so the Site Studio module import failed and displayed the generic fallback. This was a Preview configuration issue, not evidence that Supabase itself was offline.
- Added only those two variables to Vercel Preview for `Renovation-for-Beauty`, using the approved Testing001 values. Confirmed the URL targets project `vctyqqzedytovfsayqae`. No Production or Development variable was changed; no secret value is recorded here.
- Recovery deployment: `dpl_5kgwaAgGvrQB8XdUPYLLgs1qFwM9`, URL `https://company-001-f4jtmqe3k-bhavishyacodzs-projects.vercel.app`, branch `Renovation-for-Beauty`, source commit `d81d00d718baa237803724b67db4b72dc7553b15`. Vercel state READY; Vite build completed in 4.17s after configured release and Site Studio test gates passed. Root and `/studio` returned HTTP 200; the emitted app entry JavaScript returned HTTP 200 and included the Testing001 project URL. This confirms Preview configuration and static entry assets, not a signed-in browser/Android interaction test.
- Read-only Testing001 audit (`vctyqqzedytovfsayqae`): ACTIVE_HEALTHY, PostgreSQL 17.11; 22 public base tables, all 22 RLS-enabled, 50 public policies. Site Studio tables and migration history are present. The latest three active-account/account-deletion migrations are recorded (20261113103611, 20261113103616, 20261113103621). Site Studio owner policies scope reads/writes to `auth.uid() = owner_user_id` and enforce active-account checks for writes. Core draft RPCs are SECURITY INVOKER; public published-site/enquiry RPC grants support public website functionality.
- Testing001 advisor follow-ups (not changed): six RLS-enabled tables have no policies (three private internal tables and three demo tables); five SECURITY DEFINER functions are executable by authenticated users and need intended-access review; leaked-password protection is disabled; performance advisor reports three unindexed foreign keys and 21 unused-index candidates. No health advisor findings were returned. Review function bodies and intended access before changing grants, policies, or indexes.
- Read-only former Production/backup audit (`zkzgkovwktljfuuuhivk`): ACTIVE_HEALTHY, PostgreSQL 17.11; 12 public base tables, all 12 RLS-enabled, 32 public policies. It has no Site Studio tables, consistent with backup-only status. Advisors report four authenticated-executable SECURITY DEFINER functions, one private RLS-enabled table with no policies, disabled leaked-password protection, three unindexed foreign keys, and five unused-index candidates. No Production database changes were made.
- Recent Testing001 auth logs included two refresh-token 500 errors on 14 November from localhost (unexpected EOF and context-canceled user lookup); these are not tied to the new Vercel Preview deployment. Production log query returned no matching errors in its queried window. No migrations, SQL writes, data edits, RLS changes, storage/auth setting changes, Production deployment, or `main` branch changes were performed.


## 15 November 2026 — Database security follow-up from deeper function inspection

- Additional read-only review confirmed a high-priority MFA-guard defect in both Testing001 and the former Production/backup database: `private.is_platform_owner_aal2()` simply delegates to `private.is_platform_owner()`, which checks only `profiles.platform_role = 'owner'` and does not inspect the JWT assurance level. Therefore its name overstates its protection. `review_event_publication` and `review_organizer_application` rely on this helper; `review_registration_payment` checks platform-owner status directly. These SECURITY DEFINER review RPCs are callable by authenticated users and should receive a reviewed MFA/authorization correction before sensitive production use. Do not assume the current helper enforces MFA.
- The two draft-provisioning SECURITY DEFINER functions do check signed-in identity, active-account status, organizer role, and explicitly reject platform-owner accounts. The three review functions need separate guard verification. No database changes were made; prepare and review a migration before applying any fix.
- Testing001 `site-studio-assets` bucket is public-read with a 5 MiB file-size limit; authenticated uploads/deletes are scoped to active owners' `site_projects`. Payment-evidence reads remain in a separate owner-scoped policy. Public-read site assets are consistent with published websites, but asset URLs must not be treated as private.
- Current Vercel Production environment metadata and the active deployment-access code configure Site Studio to use Testing001 with the production-schema-ready flag enabled. The former Production Supabase project remains a backup-only database with no Site Studio tables. This is the existing configuration discovered during audit, not a change made in this work.


## 15 November 2026 — Authentication password-toggle touch target

- Increased the authentication password visibility controls from 40×40px to 44×44px, meeting the Site Studio minimum touch-target standard on desktop and mobile.
- Updated the authentication lavender-refresh regression contract to require the 44px dimensions.
- This is a CSS and source-contract-only correction. Password visibility state, password fields, validation, OAuth, Supabase Auth calls, redirects, and session behavior are unchanged.
- Verification in this batch: the source and test edits were committed to `Renovation-for-Beauty` and are pending runtime test/build and browser/device QA. No deployment, backend, database, auth configuration, or Production changes.


## 15 November 2026 — Enquiries inbox error recovery

- Phase 6 review found that a failed private inbox query displayed the generic request error and then fell through to the same “No enquiries yet” empty state used for a successful empty response. This could mislead an organiser into thinking there were no messages when the request had actually failed.
- Updated only the Enquiries route presentation: loading is now announced as a status, query failures receive a distinct error state with a Retry action, and the genuine empty state is shown only after a successful query with no records.
- Retry reuses the existing owner-scoped `openEnquiries(inboxSite)` query; the `project_id` and `owner_user_id` filters, data selection, ordering and contact actions are unchanged.
- Scoped the retry control to a 44px minimum touch height. Added `tests/site-studio/inbox-error-recovery.test.js` to protect loading/error/empty state separation, retry wiring, owner scoping and touch target.
- Runtime test/build and browser/Android visual QA are pending. No database, Storage, auth, publishing, renderer, template schema, Simple Editing, Advanced Editor, Professional Editor, legacy system, Production or deployment configuration changes.


## 15 November 2026 — Profile & Security password-form usability

- Added explicit input IDs and label associations for both password fields, plus a visible minimum-length hint tied to the new-password input.
- Added live confirmation feedback that distinguishes a mismatch from matching values and exposes the mismatch through `aria-invalid`; existing submit-time validation remains in place.
- Kept the existing `supabase.auth.updateUser({ password })` operation, success/error messaging, saving state, and sign-out callback unchanged. Sign-out is explicitly a non-submit button.
- Added scoped profile styles for readable guidance, 48px password inputs, a 44px sign-out touch target, and a narrow-screen layout adjustment.
- Added `tests/site-studio/profile-password-feedback.test.js` for accessible feedback, preserved password-update wiring, and touch-target contracts.
- Automated runtime test/build and browser/Android visual QA are pending. No auth configuration, backend, database, storage, publication, renderer, template, Simple Editing, Advanced Editor, Professional Editor, legacy system, Production, or deployment configuration changes.


## 15 November 2026 — Private Website Preview accessibility and action consistency

The private Website Preview privacy notice is now announced as a polite status. Its Edit website action uses the same solid purple primary treatment as My Sites rather than a gradient, while retaining responsive touch targets and visible focus. The registered template Renderer, private `preview` flag, document/asset inputs, missing-template fallback, and editor-mode navigation are unchanged. Added `tests/site-studio/website-preview-lavender-consistency.test.js`; it is authored but not yet executed. Full tests/build and browser/device QA remain pending. No deployment or backend, database, auth, storage, Production, or legacy-system changes.


## 15 November 2026 — Template Preview primary-action consistency

The Template Preview "Use this template" action now uses the same solid `#6D28D9` primary treatment as My Sites and private Website Preview, with a `#4C1D95` hover state. Its responsive 44px/46px touch targets, mobile header layout, preview-size controls, and draft-creation/back-navigation callbacks remain unchanged. Extended `tests/site-studio/template-preview-mobile-header.test.js`. The test is not yet executed; consolidated test/build and browser/device QA remain pending. No deployment or backend/Production changes.


## 15 November 2026 — Template Gallery primary-action consistency

The Template Gallery "Use this template" action now follows the solid My Sites primary treatment (`#6D28D9` with `#4C1D95` border/hover) rather than a gradient. Registered-renderer thumbnails, filters, plan tiers, tags, card navigation, and responsive layout are unchanged. Extended `tests/site-studio/template-gallery-live-preview.test.js`; execution and consolidated test/build/browser QA remain pending. No deployment or backend/Production changes.


---

## Bhavishya Residences package — 19 November 2026

- Added native React package `tpl_bhavishya_residences_v1` version `1.0.0`, schema version `1`.
- Reconstructed from the visual and functional fragments available in the conversation; not represented as a full-source HTML conversion.
- Renderer includes hero, vision/about, highlights, residence cards, gallery, FAQ, contact and callback-backed enquiry.
- Uses package-specific Simple Editing controls built on the existing save/publish callback and validation contracts, with live renderer preview, collection editing and image uploads. The document remains declarative JSON validated against the package manifest.
- Package CSS is scoped to `.bhavishya-residences`; no legacy renderer, editor or provisioning dependencies.
- The enquiry confirmation follows successful platform callback; no simulated email, WhatsApp, VIP pass, booking or payment success.
- Working branch: `work/bhavishya-residences-template-20261119`. Test/build/browser QA and Preview deployment remain separate release gates.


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


## Pre-selection live theme customization — Maison Velour reference

The full template preview may expose safe, package-owned visual choices before draft creation. Maison Velour is the first implementation: its five registered theme presets appear above the full preview, and selection re-renders the same registered renderer with a temporary copy of the starter document. The selected palette is local preview state only; it is not persisted and does not mutate the registry's default document. Draft creation remains behind the explicit “Use this template” action. Existing editor theme controls continue to work independently. Future packages should opt into equivalent controls through an explicit package theme contract rather than assuming every template has the same palettes.


### Verification — Vercel Preview READY

- Final application/test source commit deployed: 007719da03926d3bee3c0edd160f257e1b80ab4b.
- Vercel Preview deployment: dpl_CoBPjBzFunsw7ASotPXL3aTg7Zr8.
- Preview URL: https://company-001-iibmuxlv5-bhavishyacodzs-projects.vercel.app/studio
- Deployment state: READY. The configured release checks passed, the Site Studio test command completed successfully (559 tests reported), and Vite completed the production build in 4.86 seconds.
- Build verification is not a substitute for signed-in interactive QA. The palette still needs a direct desktop/Android visual interaction check; no authenticated save/publish flow was tested as part of this change.
- Documentation-only updates may follow this deployed source commit; they do not change the deployed application bundle.


### Maison Velour owner inbox filters — 19 November 2026

- The Maison Velour owner inbox now offers local search across customer name, email, phone and enquiry details.
- Added filters for requested creation type and presence/absence of customer contact details, plus newest/oldest sorting.
- Added reset and no-results states. Controls use a responsive grid that collapses for tablet/mobile.
- This is a client-side view over records already returned by the existing owner-scoped query (project_id and owner_user_id). It does not modify enquiry records or the database.
- The current enquiry record contract has no reviewed persisted status field. Status changes, orders, payments and inventory are explicitly not represented as implemented.
- Regression source-contract coverage was added to tests/site-studio/workspace-interactions.test.js; run the full suite and Preview deployment checks before release.


### Verification — Maison Velour owner inbox usability

- Application and regression-test source commit: 3b936ced1b406102cc98b9983655863e0edf2d68.
- Vercel Preview deployment: dpl_4jAT8piV9FsGiz2mregj9HJddKca.
- Preview URL: https://company-001-lvpfuqqal-bhavishyacodzs-projects.vercel.app/studio
- Deployment state: READY. Vercel build logs confirm the configured release checks passed, Site Studio tests reported 560 total / 560 passed / 0 failed, and Vite completed the build in 5.44 seconds.
- An earlier build exposed two pre-existing inbox source-contract assertions that still expected the unfiltered enquiry array. Both tests were updated to assert the filtered list while preserving the loading/error/empty-state checks; the subsequent full build passed.
- This is source/test/build verification, not signed-in browser QA. Actual dashboard interaction with real owner enquiries on Android/desktop remains pending.
- No database, migration, RLS, auth, storage, Testing001 or Production change was made. Production deployment and legacy editor remain untouched.


---

## Template Factory learning audit — 19 November 2026

The detailed current source/architecture review is maintained in [SITE-STUDIO-FACTORY-LEARNING-AUDIT.md](./PROJECT-CONTINUITY/SITE-STUDIO-FACTORY-LEARNING-AUDIT.md). It confirms the native package, schema, renderer, editor, revision-aware draft adapter, asset and public-enquiry contracts, and records the current Preview evidence.

Do not treat the current 560-test/Preview build as visual or authenticated end-to-end certification. The audit records confirmed gaps in true responsive viewport simulation, applying Advanced Editor geometry in public rendering, paired Contact/Enquiry section ordering, complete selected-element control groups, importer archive availability counts, and reusable theme/dashboard/quality contracts. The literal original Maison Velour source was not available in the current branch/continuation context for exact source-to-render comparison. Use the audit's recommended implementation order before calling Maison Velour the completed reference template.


## Maison Velour stable section identity — 19 November 2026

Rendered roots for announcement, header, hero, about, creations, gallery, testimonials, and footer now expose their document section IDs and types. The Maison Velour editor stores the selected section ID and scopes scalar edits, collection edits, visibility/order operations, and ready-made variant application to that ID. A static regression test checks these source contracts.

This does not enable repeated sections: renderer composition remains fixed by semantic type and the Maison Velour manifest remains singleton-only. The next renderer milestone must iterate document sections in document order and render each instance with its own props, stable ID, click-to-edit paths, and compatible section-specific renderer; the contact/enquiry pair needs explicit preservation. No persistence, publishing, database, Supabase, Production, or Simple Editing behavior changed. Automated suite/build and visual QA remain pending.

## Ready-Made Parts Library — verified boundary and next milestone (19 November 2026)

- The shared part contract validates data-only definitions, compatibility, schemas and renderer keys; executable HTML/CSS payloads are not accepted. The Maison Velour catalogue supplies registered preview renderers and a working picker in Maison Velour Simple Editing for Hero, Header and Footer variants.
- Applying a selected variant must be scoped to the selected stable section ID and change only the declared `layoutVariant`; all customer-authored copy, links, uploaded asset IDs, collection values, visibility and ordering must remain intact. Keep the existing Simple Editing workflow intact while extending the library.
- Current limitation: this is **not yet a platform-wide Ready-Made Parts Library**. Serene Studio and Solstice Roastery do not expose the same picker/catalogue. Do not label the feature universal until a package-neutral catalogue adapter and at least one additional package integration are implemented and tested.
- Current package manifests mark sections singleton-only. Repeatable section insertion/duplication and a fully document-driven renderer remain separate future work; do not infer support from the generic contract alone.
- Verification checkpoint: exact-commit Vercel Preview `dpl_AZv78s2R7ZLzxr4yfF8QNNkuDzQh` is **READY** for `fe36b8a69361c0050a95dae2fa826eae361d6fd7`: https://company-001-bhupdnt1h-bhavishyacodzs-projects.vercel.app/studio. Build logs confirm **592/592 tests passed, 0 failed** and Vite completed in **4.36s**. This is automated build evidence; authenticated editing, published-page runtime behavior and Android/desktop visual QA remain pending.
- No Production, Supabase, RLS, auth, storage, migration, legacy editor or production deployment changes.


## Second package integration: Serene Studio Ready-Made Hero (19 November 2026)

The Ready-Made Parts Library now has a package-neutral catalogue facade and a second package catalogue. Serene Studio Simple Editing exposes two validated Hero layouts (Balanced Studio Hero and Centered Welcome Hero). Selecting one changes only the Hero `layoutVariant`; customer-authored text, CTA labels/links and artwork text remain unchanged. Existing documents without a variant retain the original classic layout. The optional manifest field is enum-constrained to the registered variants.

The shared facade currently combines Maison Velour and Serene Studio package registries and filters by the active manifest. This is not yet a universal catalogue across every Site Studio template: Solstice Roastery and Bhavishya Residences still need their own compatible definitions, renderer variants and editor integration. Do not enable arbitrary renderer payloads or bypass package validation. The separate Simple Editing experience remains intact; Advanced Editor is not changed.

Verification: Vercel Preview `dpl_7aPfqxMS8aN1v9ekWDyoMSLDeCqG` is **READY** for `7125680f98aa8acb4af77e0610d3c9c523d38d00`: https://company-001-c30l1ivi9-bhavishyacodzs-projects.vercel.app/studio. Release checks, `node --test tests/site-studio/*.test.js`, and Vite production build completed successfully (Vite 4.72s). This is automated verification, not authenticated browser or mobile QA.

Latest verification refresh: the follow-up Preview build for commit `7125680f98aa8acb4af77e0610d3c9c523d38d00` is also **READY**; Vite completed in 3.94s. The additional checks now cover the Serene editor picker wiring and renderer layout activation. Authenticated editor interaction and visual QA are still pending.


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

## Maison Velour — ready-made catalogue preview theme parity

Ready-made part previews in Simple Editing are separate renderer surfaces from the main website canvas. They must receive the same resolved theme context as the current document. The editor now resolves the active theme (including validated custom overrides and supported font choices) and applies all palette, surface, text, border and font CSS variables to each catalogue preview wrapper. This prevents a non-rose site from showing rose-styled ready-made choices while its live page uses another palette.

Regression coverage verifies complete CSS-variable wiring and theme resolver behavior for a Sage palette with a custom token and non-default fonts. Source/test commit `a1986403ddc6423ff8d4704a91917e7c8fbccdbd`; exact-commit Preview verification pending. The fix does not change document content, ready-made apply semantics, or customer assets.

---

## Maison Velour — My Sites cover rendering and management gap

The saved-site cover now invalidates after each successful My Sites reload and waits for the sandboxed iframe's actual `load` event before removing its rendering placeholder. If the iframe reports an error, the card moves to the unavailable state. This prevents a falsely-ready blank thumbnail and stale cover content after returning from editing. The preview continues to render the latest owner-scoped saved document with the registered package renderer, package stylesheets and resolved uploaded assets. Regression coverage was added in source `e7637eef0bad7156f75f9a1acf11ae726876d49e` and test `31c5065ab2da6a6bdf4d9c2897bb924ca8c3e614`.

My Sites currently lacks Rename, Duplicate, Archive/Restore and Delete actions. Recommended design sequence: owner-scoped Rename while preserving published slug; Duplicate into a new private draft with new IDs and no copied enquiry records; reversible Archive/Restore; permanent Delete only after a reviewed retention/dependency policy. Do not bypass database constraints or delete records directly from the client.

A supplied PageSpeed Insights report for `/studio#` followed a Vercel Authentication redirect to `vercel.com/login`. The displayed scores and diagnostics therefore describe the Vercel login page, not Site Studio. A valid performance baseline requires public Preview access or authenticated Lighthouse measurement.

---

### Preview verification for saved-site cover lifecycle fix

The initial build exposed a missing test import for `resolveMaisonVelourTheme`; the import was added in `eb2c41b76ad6e104e0ee589a5e1a45ea886f6f70`. The corrected exact-commit Vercel Preview deployment `dpl_HPN3uckoMJJiDbcR1fqfX1fTvqBS` reached READY. Release checks passed and Site Studio tests reported **620 passed, 0 failed**. Preview URL: `https://company-001-goi0q6pif-bhavishyacodzs-projects.vercel.app/studio`. This does not replace signed-in browser/mobile QA.


## My Sites card status badge containment — 19 November 2026

Corrected the dashboard saved-site status pill so it cannot stretch over the preview or exceed the thumbnail inset. The final scoped rule explicitly sets `top:12px`, `bottom:auto`, `right:12px`, `max-width:calc(100% - 24px)`, `box-sizing:border-box`, and ellipsis overflow. Regression coverage was added to `tests/site-studio/workspace-interactions.test.js`. Source commit: `f681585b985f42ba160988fd80e14a18f090809f`; Vercel Preview `dpl_AVojdjsnSri3JWB7ZMeUxofNxwNi` is still building at documentation time.


Verification update: Vercel Preview deployment `dpl_AVojdjsnSri3JWB7ZMeUxofNxwNi` is **READY** for source commit `f681585b985f42ba160988fd80e14a18f090809f`: https://company-001-5ct2l1y98-bhavishyacodzs-projects.vercel.app/studio. Build logs confirm **622 tests passed, 0 failed** and Vite completed successfully in 4.01 seconds. This is automated verification only; authenticated visual QA on the user's device remains pending. Production remains untouched.

## Maison Velour customer-readiness implementation — 19 November 2026

The Maison Velour work branch now includes accessible mobile navigation for both native and ready-made headers; starter content no longer claims invented awards, customer reviews, business address, phone, email, hours or fixed prices; testimonials are opt-in and empty by default; blank contact methods are omitted from the public page; the hero headline is rendered literally; enquiry dates reject past dates; and image focal positions are editable for hero/about/creation/gallery images. Regression tests were added. These changes require full release checks and an exact-commit Preview deployment before release status can be updated. Browser QA and real customer enquiry verification are still required.

Additional safeguards: theme customization reports low-contrast combinations against the 4.5:1 text contrast recommendation, and narrow mobile header actions are allowed to wrap without squeezing the brand/menu controls.


Verification: exact-commit Preview `dpl_92VvXWzYz1dJ77tnKe23X9cRhNSs` is READY for `32d6c9549acdafbc241559f9bdf07b9276596271` at https://company-001-iec08bafh-bhavishyacodzs-projects.vercel.app/studio. Release checks passed, **626 Site Studio tests passed with 0 failures**, Vite build completed in 4.49s. Authenticated browser and Android QA remain release gates.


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

**Current readiness:** workflow and acceptance criteria are documented. The exact source HTML is not currently present in the accessible conversation/library files; implementation must begin only after the user supplies that exact source.


## My Sites — Playroom Studio 3D Playful redesign (20 November 2026)

- User selected **3D Playful** as the new visual direction after rejecting the previous purple/lavender identity. The new design system is named **Playroom Studio**.
- Reworked the complete My Sites overview hero, four metrics, website-card presentation, notification bell treatment, library controls, secondary template CTA, workspace topbar/sidebar surfaces, and responsive layouts. Identity: warm ivory, tangerine, cobalt, sunshine yellow, mint and sky accents; bold rounded display typography; tactile outlined panels and dimensional offset shadows; CSS-rendered 3D geometric hero objects.
- Preserved the existing navigation/action callbacks and data: Create Website / Explore Templates, status filters, website search/sort/refresh, edit, preview, rename, inbox navigation, total enquiry count, copy public link, open published website, and unpublish confirmation flow. Enquiry counts remain total counts, not unread counts.
- Scope is limited to the My Sites dashboard route and its dedicated overview/card components plus scoped stylesheet overrides. No template gallery, customer template renderer, Simple Editing, Advanced/Professional Editor, inbox screen, publishing implementation, backend, database, or legacy template/editor redesign is included.
- Work branch: `work/my-sites-3d-playful-20261120`, based on the verified My Sites continuity checkpoint `5b23469edd1b35abc1a7cc2d465356a4112e08d6`. Preview only; do not merge to `main` or promote to Production.
- Automated verification: Vercel release checks passed; Site Studio suite **654 passed, 0 failed**; Vite production build passed in **6.24s**. Exact-commit Preview deployment `dpl_A5y3oC1oyNswiARTPgwTNrAypnc6` is **READY** for source commit `95f51a9604fe7fe10be962bb44528e5006c5b3d2`: https://company-001-gmz8v2nre-bhavishyacodzs-projects.vercel.app/studio. The `/studio` route returned HTTP 200. This is deployment/build verification, not authenticated customer interaction or screenshot-based visual QA; those remain for the user to review. Authenticated browser interaction and Android/desktop visual QA must be reported separately from automated source/build verification.
- No Supabase, production database, migrations, RLS, authentication, storage, or data changes. No GitHub Actions or CircleCI workflow changes. Legacy template/editor system untouched.


## My Sites full-page shell consistency correction — 20 November 2026

- The full-page review found that the first Playroom CSS pass used several obsolete shell selectors, so the hero/cards looked playful while the actual sidebar, topbar, navigation labels, account popovers and some empty/error states still inherited lavender chrome.
- Corrected the stylesheet against the real `StudioRefreshShell` markup: `.studio-refresh-sidebar`, `.studio-refresh-brand`, `.studio-refresh-nav`, `.studio-refresh-topbar`, `.studio-refresh-breadcrumb`, `.studio-reference-header-tools`, and the actual account popover classes.
- Desktop now uses a labeled cobalt navigation rail; tablet collapses it to an icon rail; mobile uses a fixed four-action bottom navigation with labels and safe-area spacing. Search, account controls, notifications, empty/loading/error states and published-link notice now share the Playroom palette and tactile outlines.
- Added regression assertions for the exact shell selectors, desktop rail width, responsive breakpoints and empty-state treatment. Existing My Sites callbacks/data behavior is unchanged.
- Scope remains My Sites only. No Template Gallery, inbox, profile, editors, customer renderers, publishing logic, backend or legacy system changes. No production, Supabase, database, RLS, auth, storage or migration changes.
- Current source branch: `work/my-sites-3d-playful-20261120`. Preview must be rebuilt from the final corrected commit before review. Authenticated Android/desktop visual QA remains outstanding.


## My Sites cascade and responsive audit — 20 November 2026

A deeper selector/cascade audit found why the first full-page pass still looked inconsistent:

1. **Desktop root grid override was losing.** The real shell root is `studio-app studio-reference-shell studio-refresh-shell studio-my-sites-shell`. The previous two-class override had lower specificity than the original three-class `.studio-app.studio-reference-shell.studio-refresh-shell` rule. The desktop sidebar therefore stayed at 84px instead of the intended 214px, and the tablet 76px override could also lose. Replaced with an exact four-class root selector and matching responsive rules.
2. **Mobile search width was constrained incorrectly.** A stale rule capped the actual `.studio-workspace-search` at 48vw. Removed that stale sizing and explicitly make the real search control fill its flexible search slot, without squeezing the notification/profile controls.
3. **The library divider retained the old lavender colour.** It now uses the Playroom dark outline token.
4. **Removed obsolete workspace-shell selectors** that targeted `.studio-workspace-topbar`, `.studio-workspace-sidebar`, and `.studio-workspace-brand`, none of which exist in `StudioRefreshShell`. The styles now target the actual `.studio-refresh-*` components.
5. **Corrected a redundant focus selector** and expanded regression tests to check the exact root selector specificity, desktop/tablet grid widths, mobile search sizing, absence of stale selectors, and the divider token.

The page remains isolated to My Sites. Template Gallery, inbox, profile, both editors, customer website renderers, publishing logic, backend and legacy template/editor system were not changed. No production, Supabase, database, RLS, auth, storage or migration changes.

The updated preview must be rebuilt from the latest branch commit. Build/test status and authenticated Android visual QA are tracked separately; source-level selector tests do not substitute for device review.


## Space Command visual refinement — 20 November 2026

- Refined the My Sites-only Space Command surface with a richer layered obsidian/espresso hero, restrained inset frame, improved copper orbital centerpiece, clearer metric panels, deeper site-card materials, and more legible copy hierarchy.
- Refined action focus states and template-library callout; added a subtle orbital drift animation only when the user has not requested reduced motion. Existing reduced-motion support remains respected.
- CSS-only visual pass in `src/site-studio/refresh/space-command-theme.css`; no behavior, data, editor, template renderer, backend, or navigation changes intended.
- Source commit: `397c1126bd3327164decec468f88909dcafbb094`. Automated tests/build and fresh Preview verification are pending. Do not use the previous READY URL as evidence for this new commit.
- Scope remains Theme D experiment branch only. No merge, Production, Supabase, database, auth, storage, or legacy editor/template changes.


## Theme E — Familiar Flow (20 November 2026)

- Created isolated experiment branch `experiment/my-sites-everyday-hub-refined-20261120` from the latest Theme D visual-refinement checkpoint `26b43f3e24965bf0b5a94a37972a2f1f619a4863`.
- User direction: combine the ease and category clarity of mobile Settings, the visual website-library and preview-first browsing patterns familiar from YouTube, and the notification/activity/account affordances people recognise from Facebook — without copying their screens, logos, names, icons, or exact layouts.
- Original Company-001 direction is named **Familiar Flow**: calm paper surfaces, cobalt navigation, warm coral activity accents, clear status chips, preview-led website cards, plain-language actions, a persistent updates bell/account menu, and a safe-area-aware mobile bottom navigation with visible labels.
- The existing dashboard data, search, status filters, sorting, preview, edit, rename, enquiry, copy-link, unpublish, template browsing, profile and sign-out actions are retained. This pass changes presentation and customer-facing labels only; it does not add new data or alter backend behavior.
- Theme stylesheet `src/site-studio/refresh/everyday-flow-theme.css` is scoped to the My Sites shell. The new theme branch does not load Theme D's `space-command-theme.css`; the other theme branches remain untouched.
- Responsive targets include desktop sidebar, compact/tablet content, two-column metric cards and mobile bottom navigation with safe-area padding. Keyboard focus and reduced-motion preferences remain supported.
- Automated regression tests were updated in `tests/site-studio/my-sites-dashboard.test.js`. Preview build and full release checks must pass before a URL is shared. Authenticated Android visual QA remains pending until the user opens the Preview.
- Scope: isolated Theme E experiment only. No merge, Production deployment, Supabase/database/RLS/auth/storage/environment changes, or legacy template/editor changes.


## Theme E — Preview verification addendum (20 November 2026)

- Familiar Flow source commit verified: `852b703ffa834dd4be346027d677122e86e98993` on `experiment/my-sites-everyday-hub-refined-20261120`.
- Vercel Preview deployment `dpl_1X3kkF8ASVaQeBnYcYvNVTVciJqL` reached **READY** at https://company-001-9rytbdjyc-bhavishyacodzs-projects.vercel.app/studio.
- Exact build commit: `852b703ffa834dd4be346027d677122e86e98993`. Release preflight passed, including the Preview environment guard, Vercel routing, theme isolation and Supabase Edge Function contracts.
- Full Site Studio suite: **660 passed, 0 failed, 0 skipped**. Vite build completed successfully with **1,760 modules transformed**.
- The first attempt exposed one stale Theme D wording assertion in `tests/site-studio/workspace-interactions.test.js`; the test was updated to assert Familiar Flow's approved labels and isolation, then the exact corrected source commit above passed.
- This is a Preview deployment only. Authenticated Android/desktop click-through and visual QA are still pending user review. Vercel SSO/protected access prevents claiming that manual visual QA was completed here.
- No Production promotion/deployment, Supabase/database/RLS/migration/storage/auth changes, production environment changes, or legacy template/editor changes. Keep the theme branch isolated until the user selects it.


## Familiar Flow — refinement pass (20 November 2026)

- Continued the approved Theme E branch only: `experiment/my-sites-everyday-hub-refined-20261120`.
- Refined My Sites hierarchy and usability: stronger workspace/list-heading rhythm, more consistent control transitions and focus visibility, card-grid sizing that avoids narrow overflow, long website-name wrapping, and bounded/scrollable More actions menus.
- Improved mobile behavior for Android-sized screens: single-column website cards, compact two-column metrics on very narrow screens, simplified metric helper copy below 380px, more comfortable list sorting/refresh controls, and a tighter hero illustration.
- Kept the existing navigation, create/template flow, search, status filters, sorting, refresh, edit, preview, rename, enquiry inbox, copy/open public link, and unpublish actions intact. No enquiry semantics or backend behavior changed.
- Added regression assertions for narrow-screen layout, focus handling, menu scrolling and card sizing.
- All new styling remains scoped to `.studio-my-sites-shell.studio-everyday-flow-shell`. Theme A–D, Template Gallery, customer website renderers, Simple Editing, Advanced/Professional Editors, public routes and legacy systems remain outside scope.
- Preview-only. Run release checks, Site Studio tests and Vite build; deploy the exact branch commit to Vercel Preview and confirm READY. Authenticated Android visual QA remains pending. Do not merge/promote or touch Production or Supabase.


## Familiar Flow — My Sites UI/UX audit fixes (20 November 2026)

- User direction: complete and approve My Sites UI/UX before applying this design system to any other page. Do not begin cross-page rollout until explicit approval.
- Audit findings fixed: website-card overflow clipped the More actions popover; mobile bottom navigation gave Sign out equal prominence with primary destinations despite an account menu already providing sign-out; hero Create and Explore buttons duplicated the same Templates destination; enquiry metric used a bell icon and helper text that implied a notification rather than an aggregate inbox count; success notice appeared both inline and in Workspace updates.
- Fixes: allow the site-card popover to escape the card while retaining clipped thumbnail art; elevate the card when its More menu is open; keep mobile bottom navigation focused on My Sites and Templates and use the top-bar account menu for profile/sign-out; simplify hero to one primary create action; use an inbox icon and clarify that the enquiry count is across all websites; show success feedback in Workspace updates rather than repeating it in the page.
- Update count now says “1 update” / “N updates” rather than incorrectly calling transient status messages “new”.
- Added regression tests in tests/site-studio/my-sites-dashboard.test.js for the above contracts.
- Changes remain scoped to Familiar Flow / My Sites. No feature rollout to other pages, no merge, no Production, Supabase, database, auth, storage, or legacy editor/template changes.
- Next gates: run release preflight, complete Site Studio tests, Vite production build, deploy exact branch commit to Preview and confirm READY. Then user performs authenticated Android visual review. This pass does not claim manual device QA.


- Verification limitation for this checkpoint: Vercel deployment creation was blocked by the account's API deployment quota (`api-deployments-free-per-day`, more than 100; retry window 24 hours). The latest READY Preview is still the earlier commit `3613db34123b185c605eabf6a8887c9c523fae9e` and does not contain these audit fixes. Do not share it as the updated page. No production deployment was attempted.


## Render + Testing001 connection audit and public renderer repair — 20 November 2026

- Reconfirmed Render static site `Company-001` is attached to `experiment/my-sites-everyday-hub-refined-20261120`, builds with `npm ci && npm run test:release && npm run build`, and publishes `dist`.
- Explicitly set Render Preview frontend configuration to Testing001: `VITE_SUPABASE_URL=https://vctyqqzedytovfsayqae.supabase.co`, the Testing001 publishable key, and `VERCEL_ENV=preview`. The environment-only redeploy completed LIVE before the source repair. No service-role key was added.
- Read-only Testing001 audit confirmed ACTIVE_HEALTHY status; all six package releases (Serene, Solstice, Bhavishya Residences, Maison Velour, Lumen Folio, Imported Website) exist at version 1.0.0; persisted draft package IDs match those six releases; `site-studio-assets` exists and is public-read with the expected 5 MB image allow-list; Site Studio data tables have RLS enabled; owner-only draft and enquiry policies are present; public published-site column grants and anon RPC grants are present.
- Found a real frontend/backend registry mismatch: `SiteStudioPublicApp.jsx` had renderer loaders for only four of the six installed package IDs. Added lazy loaders for `tpl_lumen_folio_v1` and `tpl_imported_website_v1` and expanded `public-performance-entry.test.js` to assert all six mappings.
- Source commits: renderer fix `cfa78c1c2983bf4151e5c602d556ed903c0c4da0`; regression test `9ad605a0f57a8ce9c485bf98b8a3b1e1c8a509fe`.
- Render deployment `dep-dc00acj0uqgc73blsqdg` is LIVE on exact commit `9ad605a0f57a8ce9c485bf98b8a3b1e1c8a509fe`. Release build completed; Site Studio tests reported 664 passed; Vite build completed in 2.96s. Build output contains both `LumenFolioRenderer` and `ImportedWebsiteRenderer` bundles.
- No Testing001 database/schema/data/RLS/auth/storage/migration changes were made. Production Supabase, Production deployment, `main`, and legacy template/editor systems remain untouched.
- Remaining verification boundary: no authenticated browser session was available to execute a real owner-scoped draft open/save/publish or image upload, and the public URL could not be inspected through the available browser fetch. The exact in-app package-not-installed message is therefore not claimed resolved solely by the public-loader fix. If it persists after the Testing001 environment redeploy, inspect the affected site's returned draft envelope and runtime package ID before changing any data.

## Familiar Flow — Render Preview deployment (2026-11-20)

- Created a separate Render static-site service `company-001-familiar-flow-preview` (`srv-dc01a77lk1mc73c4ji5g`) for branch `experiment/familiar-flow-full-site-20261120`; existing Render service `Company-001` was not changed.
- Preview URL: `https://company-001-familiar-flow-preview.onrender.com`; Studio route: `/studio`. Render reports deployment `dep-dc01atec6qcc73eqf810` as `live` on commit `76450660f7a73d2555ba78315b54bb25e32ca0e2`.
- Build command: `npm ci && npm run build`; publish directory: `dist`; automatic deploys are enabled for commits on this experiment branch.
- Browser build configuration uses Testing001 only (`vctyqqzedytovfsayqae`) via `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. No Production credentials were copied. No Supabase schema/data/RLS/auth/storage changes were made; no changes to `main` or production deployment.
- The initial Render build exposed a stale focus-selector assertion in `tests/site-studio/refresh-shell-contract.test.js`. Updated the test to assert the keyboard `:focus-visible` rule and preserve the canvas-isolation guard. The corrected branch commit built successfully and Render marked the deployment `live`.
- Verification boundary: Render deployment status is `live`, but automated external HTTP inspection of `/studio` was unavailable in this session. Authenticated browser QA and end-to-end owner workflows remain unverified. User should open the Preview link and test sign-in, My Sites, Template Gallery, and editor entry points before treating the branch as approved. Do not merge to `main` without explicit approval.


## Real-section showcase autoplay and preview checkpoint (2026-11-20)

- TemplateShowcaseCarousel now auto-rotates through actual enabled sections from the installed package showcase contract every 5.2 seconds. It does not invent sections or feature actions.
- Added accessible Pause/Play control, pause-on-hover, pause-while-keyboard-focused and automatic opt-out for prefers-reduced-motion. Manual arrows, section dots and touch swipe remain supported.
- Preview iframe remains sandboxed (allow-scripts only), non-interactive and rendered from the package's real React renderer/document and registered CSS.
- Vercel Preview deployment dpl_2ZpeVUswenKyhB4fyRH3KXXSFMwu is READY: https://company-001-arcy5iyyj-bhavishyacodzs-projects.vercel.app/studio. App commit 93e4f8d9e5c0c9eac016f18d1fd9040dd668ece7; 683 tests passed, 0 failed; release checks and Vite build passed.
- Physical-device visual QA and persistent screenshot generation/cache remain open. No production deployment, Supabase changes or legacy editor/template changes.


Latest Preview refresh: Vercel deployment dpl_EFg5qRfFdHZDaSUkfe3GxnJ7ZmJX is READY at https://company-001-40cq3gn57-bhavishyacodzs-projects.vercel.app/studio (branch experiment/familiar-flow-full-site-20261120, commit e6410b4d117f3cdbf5dd526e5729ccdfea14fcee). Autoplay is now gated behind the carousel's lazy-visibility mount, so off-screen thumbnails do not run timers. Latest build: 683 Site Studio tests passed, 0 failed; release checks and Vite build passed. Physical-device visual QA and screenshot cache remain open.


## Template-specific capability showcase — 20 November 2026

- Removed the Gallery's unsupported generic benefit claims (“Easy to customize” and “Responsive design”). Template cards now display capability labels resolved from each package's declared contracts and enabled starter-document sections.
- Added a versioned optional `ownerDashboard` manifest capability. Only Maison Velour currently declares the `custom-enquiry` dashboard, and validation requires a registered `enquiry_form` section plus a title and description. Other templates do not advertise that custom dashboard.
- Added a shared capability resolver. It reports the Maison Velour custom enquiry dashboard, a WhatsApp CTA option only for packages that declare the WhatsApp action (currently Lumen Folio), and enquiry/gallery/portfolio/import capabilities only when the corresponding starter section is enabled.
- “WhatsApp CTA option” means the template supports the feature; the live carousel still displays the actual WhatsApp action only when the saved contact section has a valid configured number. Its configured label and pre-filled message are retained. No WhatsApp delivery is claimed for other templates.
- The generic owner Enquiries inbox remains available from My Sites for every website. This is distinct from the template-specific Maison Velour dashboard; no other template is labelled as having that custom dashboard.
- Regression coverage verifies only Maison Velour declares the custom dashboard, invalid declarations fail validation, disabled starter sections are not advertised, Lumen Folio's WhatsApp option is identified, and generic benefit claims are absent.
- Render Preview deployment `dep-dc04a40u01pc73bdaibg` is LIVE at https://company-001-familiar-flow-preview.onrender.com/studio on application commit `f0a1f40814dd94af038967dce50b97bc3dbf0e43`. Build release checks passed; Site Studio suite reported **686 passed, 0 failed**; Vite production build completed. The latest docs-only commits will trigger a further automatic Render build.
- Vercel Preview remains on the earlier application commit `e6410b4d117f3cdbf5dd526e5729ccdfea14fcee`; the updated code is verified on Render Preview. Do not present the older Vercel URL as containing this capability change.
- No Production deployment, merge to `main`, Supabase schema/data/RLS/auth/storage changes, or legacy template/editor changes.


## Manifest-driven owner dashboard runtime — 20 November 2026

- Completed the owner-dashboard capability beyond a Gallery badge: `SiteStudioWorkspace` now reads the optional `ownerDashboard` declaration from the installed package manifest instead of branching on the Maison Velour package ID.
- The versioned `custom-enquiry` contract now declares its title, description, stable snake-case message-field IDs, customer-facing field labels, source labels, optional multiline rendering, filter field ID and “All” filter label.
- Dashboard enquiry fields and the type filter are rendered from that manifest declaration. Maison Velour is currently the only package declaring this custom dashboard. Other packages continue to use the standard private Enquiries inbox.
- Manifest validation rejects missing/duplicate/invalid field IDs, unknown field properties, invalid labels, invalid filter references, missing enquiry-form sections and unsupported contract versions.
- The dashboard continues to read only the current owner's persisted enquiries; no database, RPC, RLS or Supabase changes were made.
- Latest Render Preview is LIVE: deployment `dep-dc04da6jbj6c73bvlsrg`, app commit `bfb12c6610539a500cf5ae0630ac84bffc5b5595`, URL https://company-001-familiar-flow-preview.onrender.com/studio. Release checks passed; Site Studio suite reported **686 passed, 0 failed**; Vite production build completed in 2.95 seconds.
- Authenticated browser/Android visual QA remains open. The browser inspection endpoint could not load the Render route in this session, so no claim of visual verification is made. Vercel Preview has not yet been refreshed with this newest code.
- No merge to `main`, Production deployment, Production Supabase or legacy template/editor changes.



## Vercel Preview refreshed — 20 November 2026

- Vercel Preview deployment `dpl_FjhtfNwM62JTvizYnjED4g4bMvqj` is **READY** at https://company-001-dsi1dzdu4-bhavishyacodzs-projects.vercel.app/studio.
- Deployed branch: `experiment/familiar-flow-full-site-20261120`; source commit: `305a73a9f2f90d07f997ba1e94ea4c3950fd3b7a` (manifest-driven owner dashboard documentation commit, including the previously verified application implementation).
- Vercel build completed successfully: release checks passed, Site Studio test command ran, and Vite production build completed in 4.80 seconds. Render Preview independently verified **686 Site Studio tests passed, 0 failed** on application commit `bfb12c6610539a500cf5ae0630ac84bffc5b5595`.
- Explicit deployment URL is retained for this exact Preview build. The stable branch alias is also available at https://company-001-git-experiment-famil-f3604e-bhavishyacodzs-projects.vercel.app/studio.
- Authenticated visual QA on Android/desktop remains open. The external browser inspection endpoint returned an internal error for this deployment URL, so do not claim visual inspection was completed.
- No Production deployment, merge to `main`, Supabase schema/data/RLS/auth/storage changes, or legacy template/editor changes.



## Preview link correction and loading optimization — 20 November 2026

- Correct current Vercel Preview URL: https://company-001-l4muzoey1-bhavishyacodzs-projects.vercel.app/studio
- Vercel deployment `dpl_UtRJipvyQJHJe9o71hzj4hUFCHx4` is **READY**, branch `experiment/familiar-flow-full-site-20261120`, source commit `780013ee7b5088f5f82c6d74ce23b7e8809b0728`. This is the current preview, replacing older Vercel URLs in prior handovers.
- Render Static Site Preview is also LIVE at https://company-001-familiar-flow-preview.onrender.com/studio on deployment `dep-dc04n2cipgvc73900dcg`, source commit `780013ee7b5088f5f82c6d74ce23b7e8809b0728`.
- Confirmed Render is configured as a **Static Site**, not a sleeping web service. Do not attribute its loading delay to a cold-start/sleep wake-up.
- Performance investigation found every mounted showcase card was rendering its complete template markup immediately, even before the card entered view; package CSS was also imported eagerly. Changed the showcase so React server rendering and only the required package CSS are loaded asynchronously after the thumbnail becomes visible. This preserves real template content, autoplay, manual navigation and the reduced-motion behavior.
- Build output confirms the SiteStudioWorkspace JavaScript chunk fell from **435.09 kB (117.23 kB gzip)** to **203.84 kB (53.53 kB gzip)** — about a **54% reduction** in that chunk's compressed size. Preview rendering work is deferred until a thumbnail approaches the viewport.
- Latest Render verification: **686 Site Studio tests passed, 0 failed**; all release checks passed; Vite build succeeded in 2.88 seconds. Latest deployment is LIVE. Vercel Preview for the same commit is READY.
- Authenticated physical-device visual/performance QA remains open; no claim that real-device load time has been measured. If loading is still slow after opening the corrected Vercel URL, record whether the delay is before sign-in, after sign-in, or while thumbnails appear, and investigate that exact stage.
- No merge to `main`, Production deployment, Supabase schema/data/RLS/auth/storage changes, or legacy template/editor changes.


## Vibe Card template — 20 November 2026

- Added the isolated `tpl_vibe_card_v1` package to the Site Studio registry as a free **Creators & Bio Links** starter.
- Package includes a validated manifest and starter document, dedicated React renderer, scoped responsive CSS, and a Vibe Card Simple Editing experience for profile, featured spotlight, link cards, mini gallery, and contact options.
- The design follows the supplied mobile-first 540px creator-card composition, using the lavender/violet visual language, avatar, featured resource, social destinations, link stack, gallery tiles, and quick-connect area.
- Social and external destinations are sanitized. WhatsApp actions appear only for a valid international number. Contact is email/WhatsApp link-based; no fake form submission or success message is shown. Demo text and platform-level sample URLs must be replaced by the site owner.
- Added `tests/site-studio/vibe-card-package.test.js` for manifest, starter-document, showcase-section, and required-profile contracts.
- Verification status: source and test files are committed to the Familiar Flow experiment branch. Full release tests, complete Site Studio suite, Vite build, browser/mobile QA, and Preview deployment are still pending. Do not treat this as live in Render/Vercel until a fresh deployment for the latest branch head succeeds.
- Preview-only source change. No production deployment, Supabase/database/RLS/migration/storage/auth/customer-data change, or legacy template/editor change.


## Vibe Card Preview verification — 20 November 2026

- Latest Vibe Card source/test checkpoint: `844762ccc50bae4652f742150e357393aa9a08bf` on `experiment/familiar-flow-full-site-20261120`.
- Render Preview deployment `dep-dc07f27cd8ss73aafc8g` is **LIVE** for that exact commit: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio
- Render build ran the release checks, the full Site Studio test suite (**708 passed, 0 failed**), and the Vite production build. All 7 Site Studio theme-isolation release checks and Supabase Edge Function origin/authorization contract checks passed.
- Vibe Card-specific coverage passed: manifest validation, starter-document validation, registered showcase sections, required profile section, collection JSON/upload save guards, contact destination handling/no fake form success, and package-scoped responsive CSS.
- External interactive browser/Android visual QA has not been completed. The Render platform reports the deployment live, but an external page fetch from this verification session was unavailable; the user should open the Preview link and check the rendered page and editor flow.
- Preview only. No production deployment/merge, Supabase/database/RLS/migration/storage/auth/customer-data mutation, or legacy template/editor change.


## Vibe Card trusted release registration fix — 20 November 2026

- Diagnosed `site_package_unavailable`: frontend registry and Preview bundle contained `tpl_vibe_card_v1` / `1.0.0` / schema `1`, but Testing001's trusted `public.site_package_releases` allowlist had no matching row.
- Applied tracked migration `20261120164414_register_vibe_card_template_release` to Testing001 only.
- Verified the exact row exists and `is_active = true`. The create-draft RPC's existing allowlist check is preserved; no RPC/security bypass was introduced.
- Added repository migration `supabase/migrations/20261120164414_register_vibe_card_template_release.sql` and a regression test requiring its exact package identity.
- Updated the permanent template intake contract: every new template must include an idempotent release migration, a matching migration assertion, Testing001 registration verification, and a real draft-creation check before it is presented as usable.
- This was a narrow trusted-catalog data registration, not a schema/RLS/auth/storage change. No Production Supabase, Production branch, customer data, or legacy template/editor change.
- A fresh Render build is required for the new migration/test/docs commits. Actual authenticated Vibe Card draft creation still needs Preview verification after that build; do not claim end-to-end fixed until it succeeds.


## Vibe Card editor and palette enhancement — 20 November 2026

- Added preview click-to-edit: tapping a rendered element with `data-av-path` selects its owning editable field; section navigation and a contextual one-field inspector replace the previous all-fields-at-once form.
- Added five curated presets (Violet Studio, Soft Lavender, Calm Ocean, Fresh Mint, Warm Blush), custom page-background/text/accent/card-surface colour controls, and reset-to-Violet.
- Theme selection and overrides persist in `document.metadata.theme`; the public and preview renderer applies validated hex tokens through `--vc-*` CSS variables. Palette changes update the website preview itself, not just editor chrome.
- Corrected WhatsApp number validation so optional international `+` and phone characters are parsed as intended.
- Added tests for dedicated registry editor wiring, preview selection/contextual inspector, palette controls, renderer theme binding, token CSS, reset, and WhatsApp validation.
- Updated `docs/SITE-STUDIO-TEMPLATE-INTAKE.md` with mandatory editor wiring, click-to-edit, contextual inspector, collection controls, upload/save/reload/publish, palette persistence, and browser/Android QA acceptance gates.
- Explicit remaining gaps: link/gallery item editing is still raw JSON rather than beginner-friendly item cards; no precise image crop/position or per-element typography/style inspector yet. Do not call these complete. Build, full suite, Preview deployment and authenticated visual QA pending.
- Preview branch only; no Production or legacy template/editor changes. No additional Testing001 database changes in this editor/palette task.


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


## Universal Simple Editing — implementation checkpoint (21 November 2026)

- Shared `SchemaDrivenTemplateEditor` now has a preview-first canvas layout, click-to-open contextual inspector, hide/reopen control, separate All Sections drawer, desktop floating panel, and compact mobile bottom-sheet presentation.
- Shared CSS supplies the panel transitions, translucent high-contrast surface, responsive sizing, and reduced-motion fallback. This is one shared implementation, not duplicated per-template styling.
- Commits: `7bded057404b80b38eab0a0fab4c423a9ef72cc7` (shared editor behavior), `301f8f1418ddfc4d99a0ad766384c7f4cde88886` (shared responsive styling).
- Important limitation: the workspace still routes each package's `Editor` from the registry. Most registered packages still point to bespoke legacy Simple Editing components, and only Serene Studio declares `simpleEditing.contractVersion: 1`. Therefore the new shared UI is implemented in the shared engine but is **not yet active for all templates**. Do not claim universal rollout or preview deployment.
- Next engineering gate: complete a shared manifest/field-control adapter that supports every package's current content model—including typed collections, image assets, section ordering/visibility, ready-made parts and package-specific controls—then switch the workspace route centrally behind contract validation. Keep existing editors as safe fallback until parity tests pass. New packages must use the shared engine by default.
- No deployment or browser/mobile QA has been performed for these latest commits. Production, Supabase, Advanced Editor, and legacy template system remain untouched.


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


## Best Editing System cleanup — 21 November 2026

- Work branch: `work/best-editing-system-20261121`.
- The six schema-backed templates already register one `UniversalSimpleTemplateEditor` entry point; their template-specific editor components are no longer the intended editing architecture.
- Removed the standalone Serene editor HTML/React entry and removed it from Vite's multi-page build. The regular Serene template preview remains available.
- Preserve the three universal editing modes (Simple, Professional, Advanced) and their shared draft/save lifecycle.
- Next cleanup gate: replace stale tests that still assert old per-template editor code, then delete only confirmed-unreferenced legacy editor components/styles/helpers. Keep template renderers, package manifests, theme data, ready-made parts and document models. Imported Website's tree editor remains a compatibility exception until safely adapted.
- Preview build and authenticated interaction QA are pending on this branch.


## Easy Editing focus and template-package standard — 22 November 2026

- Easy Editing is now the only active editing route in the Site Studio workspace. The editing-mode chooser presents Easy Editing only; Simple, Advanced and Professional routes display a paused notice and route users back to Easy Editing. Their source files and saved drafts are retained.
- The shared template-package contract no longer requires a package-owned `Editor` component. A legacy `Editor` is accepted only as an optional compatibility field; new packages must use the shared Site Studio editing experience.
- The agreed target package contract is documented in `docs/SITE-STUDIO-TEMPLATE-PACKAGE-STANDARD.md`: each template's three core files are `Template.jsx`, `default-data.json`, and `schema.json`; central registry metadata remains in the shared registry rather than creating another template-specific editor.
- Migration status is intentionally explicit: the six existing packages still use their current JavaScript manifest/default-document modules and external renderer files. They have NOT yet been converted to the three-file format. That migration must preserve package IDs, versions, saved-document compatibility, styles, assets and visual identity.
- No production deployment, production Supabase, Testing001, schema, RLS, storage, authentication, edge function or customer-data changes were made.
- Automated test execution and browser interaction QA have not yet been performed for this checkpoint. Do not describe the pause gate or package standard as production-verified.

See also `docs/SITE-STUDIO-TEMPLATE-PACKAGE-STANDARD.md` for the approved three-file package contract and incremental migration requirements.


## Easy Editing rebuild — checkpoint verification — 22 November 2026

- Checkpoint 1 complete: the editing chooser now exposes Easy Editing only. Simple, Advanced and Professional screens are blocked by a visible paused state; their implementation files and saved drafts are retained. Browser-history routes to paused editors are also covered by the route guard.
- Checkpoint 2 foundation complete: the three-file package contract is fixed in `docs/SITE-STUDIO-TEMPLATE-PACKAGE-STANDARD.md`, and the package validator no longer requires a package-owned Editor component. A legacy Editor remains optional for compatibility.
- Important boundary: the six installed templates have NOT yet been migrated to `Template.jsx`, `default-data.json`, and `schema.json`. They still use JavaScript manifests/default documents and external renderers. Their migration is the next checkpoint; do not describe the packages as converted yet.
- Verification: Vercel Preview deployment `dpl_H9otM8unQtQR28CVrxyFoc9SsBMf` is READY for commit `8877ad8966d585e21aa399a97e43600bceda5eb0`. Release checks passed; Site Studio test suite reported 686 passed, 0 failed; Vite production build completed.
- Preview URL: https://company-001-kowjk32y6-bhavishyacodzs-projects.vercel.app/studio
- This is automated/build verification only. Authenticated browser interaction, Android touch QA and real draft save/reopen/publish QA remain pending.
- Production, Production Supabase, Testing001 data/schema/RLS/storage/auth, customer data and legacy template system were not changed.


## DIMW Universal Business — current package direction (23 November 2026)

- The single active starter package is tpl_dimw_universal_business_v1 on work/dimw-universal-business-template-20261123.
- Former six design packages and Imported Website are retained as retired compatibility packages; they are not deleted, and existing drafts still resolve through registry.get().
- New template selection should show only the Universal Business package. The active editor remains Easy Editing only, with Element and Stack contexts.
- The package provides reusable business sections and five enquiry form visual styles. It does not own persistence or a custom editor; it uses the shared Site Studio document/save/publish flow.
- This is a source implementation checkpoint only. Full tests, Preview deployment, authenticated browser/device QA and real enquiry delivery verification remain pending.


## LeadFlow — second active template package (23 November 2026)

- Added `tpl_leadflow_digital_agency_v1` as a second active package alongside DIMW Universal Business on `work/dimw-universal-business-template-20261123`.
- The package is purpose-built for digital marketing agencies and lead enquiries, with 14 sections and 47 layout choices across 13 section families.
- It reuses the shared package registry, Easy Editing, asset resolver, draft lifecycle and secure enquiry callback. It does not create another editor or form backend.
- Structural compatibility check found no schema/document/binding issues. Full test/build and Preview deployment remain pending because Vercel's free daily deployment quota is exhausted; no deployment is claimed.

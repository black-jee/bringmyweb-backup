# Site Studio Thumbnail & Cover Pipeline

Status: design documented; screenshot capture is not implemented.

## Goal

Make Template Gallery and My Sites show a real, representative cover immediately, while keeping the existing live Smart Showcase available for interactive section browsing. Covers must come from the registered template renderer and the exact document being represented. Never fabricate a screenshot or use a different template's image.

## Current state

- Smart Showcase renders the registered package renderer into an isolated, read-only iframe and navigates actual enabled sections.
- My Sites batches latest owner-scoped draft metadata and caches resolved preview documents in memory by draft ID and revision timestamp.
- Gallery uses each registered package's starter document.
- These optimizations reduce duplicate data work but do not create a persistent raster image. A cold visit still needs renderer preparation and iframe work.
- No verified screenshot-capture runtime or dedicated preview image store is wired into this branch.

## Architecture decision

Do not attempt to screenshot the existing cross-origin/sandboxed iframe with canvas APIs. Browser same-origin restrictions prevent reliable pixel capture, and a hand-built SVG/HTML approximation would not be a truthful screenshot. Do not add a production bucket, database table, RLS policy, migration, or production environment variable as a shortcut.

The next implementation should use a separately provisioned **preview-only capture service and preview-only image store**, selected only after confirming available hosting/account capability. Capture must use a real browser renderer, support full-page capture, enforce bounded execution time, and accept authenticated server-to-server requests. Storage must be isolated from production and must not be publicly writable.

## Proposed capture contract

1. Input: registered `packageId`, package version, validated document snapshot, and opaque draft revision. Never accept arbitrary HTML or an arbitrary URL from the client.
2. Server: validate package/version and document using Site Studio registry/schema contracts; render only the registered package route in a bounded browser context.
3. Output: optimized WebP (preferred) with bounded width/height, plus dimensions, content type, package version, and revision key.
4. Cache identity: `siteId/packageId/packageVersion/draftRevision`. A changed draft revision produces a new cover; old objects are eligible for later cleanup.
5. Access: only the authenticated owner may request a private My Sites cover. Do not expose private draft contents, signed capture tokens, or storage write credentials to the browser.
6. Failure: preserve the previous valid cover when possible; otherwise show the branded placeholder. Never block editing, publishing, or opening live preview on capture failure.
7. Client: render cached cover with explicit width/height, lazy loading for offscreen cards, and responsive sizing. Keep interactive Smart Showcase separate from the cover.
8. Observability: record capture duration, failure category, image byte size, and revision; do not log document content or personal enquiry data.

## Required safeguards

- Preview resources only; no production Supabase, storage, RLS, database, auth, or customer-data changes.
- Enforce ownership at capture request and image retrieval layers.
- Restrict capture to registered package IDs and known preview routes to prevent arbitrary URL fetching/SSRF.
- Set strict time, memory, page-size, image-dimension, and request-rate limits.
- Use revision-aware invalidation; never show a cover from a different draft revision as current.
- Respect reduced motion and avoid eager loading every card's full live renderer.
- Keep the legacy template/editor system separate.

## Acceptance criteria

- A cold Gallery/My Sites visit paints a real cached cover before interactive preview initialization, when a cover exists.
- A new draft revision generates a new cover; unchanged revisions reuse the existing cover.
- Failed capture falls back without breaking the card or editor.
- Private covers cannot be fetched by another user.
- Mobile network usage is measured; image dimensions and byte size are bounded.
- Android and desktop QA confirms no layout shift and no misleading cover.
- Full release checks, all Site Studio tests, production build, and fresh Vercel Preview pass before considering merge.

## Next gate

Before implementing capture, confirm which isolated preview resources are available: a browser-capable capture runtime and a preview-only object store. Until then, keep the current owner-scoped in-memory document cache and live renderer; do not claim persistent screenshots are available.

## Hybrid cover strategy — 20 November 2026

The selected direction is a hybrid system, not a screenshot-only replacement for Smart Showcase:

- **Registered template covers:** generate one authentic optimized cover for each registered package version from its actual starter document and registered renderer. Reuse it across Gallery cards until the package version changes.
- **Saved-site covers:** generate from the owner's validated saved document and key the result by site ID, package ID/version, and draft revision. Unchanged revisions reuse the cover; a changed revision requests a new capture.
- **Imported websites:** only generate a cover from the actual imported document after it has been safely normalized and rendered. Never substitute a generic template cover for an imported site.
- **Interactive showcase:** retain the current section carousel as a separate on-demand experience. It is not the instant cover and must not be required just to paint the card.
- **Fallback:** keep the last valid cover when it is still appropriate for the same package/revision policy; otherwise use the existing branded loading/placeholder surface. A capture failure must never block editing or publishing.

### Current-code audit

- The registry entries expose real renderer, starter document, and preview stylesheet information, but do not currently define authenticated raster cover assets.
- Gallery previews defer their live renderer until they approach the viewport. My Sites first defers saved-draft loading until the card approaches the viewport, then mounts the carousel without a second visibility gate.
- The My Sites in-session cache stores resolved draft preview data, not image bytes. No persistent raster cover, capture endpoint, or preview-only image store is implemented.
- The current sandboxed iframe remains unsuitable as a canvas screenshot source. Capture must happen in a separate browser-capable runtime against a registered package route.

### Implementation order

1. Confirm a no-cost/approved preview-only browser capture runtime and private image storage. Do not provision a resource that may incur charges without explicit approval and appropriate account authorization.
2. Add a typed cover manifest contract to registered package metadata, with package/version identity and an optional verified image reference. Keep the field absent until a real cover exists; never point it at a fabricated placeholder.
3. Build and verify genuine package-version covers from the registered renderer and starter documents.
4. Add authenticated revision-aware capture for saved sites, with owner checks and private retrieval.
5. Connect Gallery and My Sites to render available covers immediately, retaining the existing live carousel as a separate interaction.
6. Test stale-revision handling, privacy, failure fallback, byte limits, Android and desktop behavior before enabling broadly.

**No capture service, storage store, schema, migration, production setting, or deployment was created as part of this decision.**

## Code foundation — 20 November 2026

- Added `src/site-studio/packages/template-cover-contract.js` with validation and resolution for optional registered-template raster covers.
- Integrated optional `preview.cover` validation into the shared template package contract. Existing packages remain valid with no cover configured.
- Cover metadata is constrained to a package-version match, a local WebP asset path under `/site-studio/covers/`, bounded dimensions (maximum 2400px), explicit WebP content type, and concise alternative text. Remote URLs and unsafe paths are rejected.
- Added contract tests for absent covers, valid cover metadata, stale package versions, remote image URLs, invalid content type/dimensions, missing alt text, and safe resolution.
- No cover image assets have been created or registered yet. This is a metadata/validation foundation only; Gallery and My Sites do not yet render cached cover images.
- Full tests/build and fresh Vercel Preview are required before treating this code as verified.

## Preview verification — 20 November 2026

- Vercel Preview for code and continuity commit `1011cab3cf473a420995ca7f0c79ff56389b7282` reached **READY**: https://company-001-3ej8tokov-bhavishyacodzs-projects.vercel.app/studio
- Vercel ran the configured `prebuild` sequence (`check-vercel-env`, `test:release`, `test:site-studio`) and proceeded to the Vite production build; the build completed successfully in 6.66 seconds and the deployment reached READY.
- Release output confirmed all 7 Site Studio theme-isolation checks and Supabase Edge Function production-origin/authorization contract checks passed. The Site Studio test command completed sufficiently for Vite build to proceed; the deployment log excerpt did not expose a consolidated test count.
- HTTP fetch of the exact `/studio` route returned **200 OK** and the expected SPA entry document. This confirms route delivery, not authenticated visual/browser QA.
- Still pending: interactive Android and desktop QA; actual cover assets, capture runtime, private storage, and Gallery/My Sites cover rendering remain unimplemented.
- Preview only. No production promotion, Supabase/database/RLS/storage/auth/customer-data changes, or legacy editor changes.

## Gallery cover rendering integration — 20 November 2026

- `StudioTemplateCard` now resolves the optional validated package cover manifest. If a genuine versioned WebP cover is present, the card displays it as an image with explicit intrinsic dimensions, alternative text, lazy loading, and async decoding.
- If no valid cover exists, the existing live registered-renderer showcase remains the fallback. Full preview navigation and template creation actions are unchanged.
- The cover image is constrained to the existing card-art frame and object-fit cover; no customer renderer or legacy styles are modified.
- Added a regression test for verified-cover rendering and live-showcase fallback.
- No package currently registers a cover asset. Therefore this integration is dormant by design until genuine renderer captures are created and committed. It does not yet make Gallery covers appear faster on screen.
- My Sites remains on its existing saved-draft Smart Showcase; a revision-aware image cover is not yet connected.

## Verification blocker — 20 November 2026

- A fresh Preview deployment was attempted for the Gallery rendering integration and continuity update, but Vercel returned HTTP 402 `api-deployments-free-per-day` with a 24-hour retry window.
- The earlier READY deployment verifies the cover-contract-only commit, not the later Gallery UI integration. Do not present the Gallery integration as deployed or runtime-tested.
- The new Gallery regression test has been added but has not yet been executed on the updated HEAD. Retry Preview and release checks after the Vercel limit resets; do not change billing or deployment settings automatically.


## Lazy preview activation refinement — 20 November 2026

- Reduced the Smart Showcase viewport observer prewarm distance from 240px to 120px. Gallery cards still prepare their real registered-renderer preview before entering view, but fewer offscreen cards begin the expensive renderer/CSS/iframe preparation at once while scrolling.
- Kept the existing no-autoplay default, real renderer source, and failure fallback unchanged. This is a bounded client-side loading refinement, not a raster-cover implementation.
- Updated the Gallery regression assertion to lock the 120px threshold. Test execution and fresh Preview deployment remain pending; do not claim runtime verification until they pass.
- No capture service, storage, production, Supabase, database, RLS, auth, or legacy editor changes.


## Gallery preview rerender stability — 20 November 2026

- Fixed an avoidable rerender trigger in the Gallery preview wrapper: it previously passed a fresh inline empty `assetUrls={{}}` object on every wrapper render. Since the carousel's renderer-preparation effect depends on `assetUrls`, unrelated parent rerenders could repeat React server rendering and package stylesheet loading for the same template.
- The Gallery now passes one module-level frozen empty asset map, keeping the dependency identity stable. Added a source regression test to prevent the inline-object regression.
- This reduces redundant preview preparation; it does not create raster covers or eliminate the first render cost. The new test and full Site Studio suite still need execution on this HEAD, followed by Preview deployment when Vercel allows it.
- No My Sites saved-draft data, customer records, storage, Supabase, production, or legacy editor paths were changed.


## Bounded Gallery preview preparation — 20 November 2026

- Added a shared two-slot preparation queue for Smart Showcase instances. Multiple cards may become visible together, but only two renderer/CSS preparation tasks run at once.
- Queued work is removed when its carousel unmounts or its preparation effect is replaced. In-flight work is allowed to settle, but the component's existing active guard prevents stale state updates.
- The queue does not change the registered renderer, iframe sandbox, showcase sections, interaction controls, or no-autoplay default.
- Added tests for the concurrency limit, cancellation of queued work, and component integration. These tests and the full suite still require execution on the latest branch HEAD.
- This bounds simultaneous preparation; it does not guarantee a measured Android load-time improvement. Device QA and a fresh Preview remain required.
- No capture runtime, storage, Supabase, database, RLS, auth, production, or legacy editor paths were changed.


## Queue recovery regression — 20 November 2026

- Added regression coverage for a rejected preparation task and invalid concurrency configuration. A failed task must release its slot so later cards are not permanently blocked; invalid limits fall back to the safe default.
- Ran an isolated Node 22 behavioral check against the queue algorithm: concurrency cap, queued cancellation, queue draining, rejected-task recovery, and invalid-limit fallback all passed.
- This is a focused queue check only. The complete repository test suite, production build, Vercel Preview, and physical-device QA are still pending.


## Showcase readiness handshake hardening — 20 November 2026

- The parent message listener is now attached in a layout effect as soon as the iframe is committed, rather than waiting for the iframe `load` event. This removes the race where the section-ready message could arrive before the listener existed.
- Messages are still accepted only from the current iframe window and only for the active section type.
- Added a regression test for listener timing. It has not yet been run on the full repository HEAD.
- This is a reliability fix, not a measured thumbnail-speed improvement. Persistent raster covers, capture runtime, private image storage, and Android performance measurements remain outstanding.


## Latest Showcase and Gallery regression fixes — 20 November 2026

- Fixed the active-slide reset path in `TemplateShowcaseCarousel.jsx`: both the active-index effect and navigation handler now reset the declared `frameLoaded` state via `setFrameLoaded(false)`. The undeclared `setIframeLoaded` calls were removed.
- Updated `workspace-interactions.test.js` to assert the current layout-phase message-listener handshake and ensure the retired iframe setter is absent.
- Corrected `template-gallery-live-preview.test.js` to read `refresh/studio-refresh-theme.css` for Gallery cover styling. Its existing preview-frame assertions continue to read `site-studio-app.css`.
- Verification boundary: the first two Vercel builds exposed these stale source/test contracts. Both have been corrected in source. A subsequent build attempt for the latest test-path correction was blocked before build creation by Vercel HTTP 402 `api-deployments-free-per-day` (`retryAfter=86400`). The latest commit has not yet completed the full release/test/build suite.
- Latest code/test commit before this documentation update: `22e7ea9c90c2794dfdb987185ff17a781556b1b0`. Latest documentation checkpoint: `732343849b8403c95c3db4f21e537032c30f73c7`.
- Last READY Preview is still older and does not include these corrections. Do not promote or claim latest Preview verification until the quota resets and the exact current branch head passes all build gates.
- No production, Supabase, database, RLS, migration, storage, auth, customer-data, or legacy editor changes.


## Follow-up showcase regression correction — 20 November 2026

- Reviewed the latest available Vercel build log. The only reported test failure was a stale expectation for an iframe `onLoad` handler after the component moved to an early `useLayoutEffect` message handshake.
- Updated the regression test to assert the early message listener, ready/missing handshake, and absence of the obsolete `onLoad` event.
- Removed duplicate `setFrameLoaded(false)` state resets from carousel navigation and active-slide reset paths; added a guard against duplicate consecutive resets.
- Latest code/test commit: `2502647078c9762a27db9a96fcc34b3b24404023`.
- A fresh Preview attempt for that commit was rejected before build start by Vercel HTTP 402 `api-deployments-free-per-day` (`retryAfter=86400`). Therefore these latest corrections are committed but not yet build-verified.
- Real raster screenshot covers and persistent revision-aware My Sites covers remain unimplemented; no genuine cover assets are registered. The current live renderer fallback and verified cover contract remain in place.
- No production/Supabase/database/RLS/migration/storage/auth/customer-data or legacy editor changes.

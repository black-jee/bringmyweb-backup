# Public Website Performance — Phase 1

## Scope and safety

- Work branch: `work/public-performance-loading-20261113`
- Base: `main`
- Production, Preview and Supabase have not been changed.
- No deployment is authorized by this work.
- Existing Site Studio editor, authentication and publishing behavior must remain unchanged.

## Confirmed baseline architecture issue

Before this change, `src/main.jsx` statically imported `SiteStudioApp.jsx`. That application statically imported the template registry, Advanced Visual Editor and Professional Editor. The registry also imported both template renderers and their editors. A visitor opening a public `/site/:slug` route therefore entered through the same eager application graph as the full authenticated editor experience.

This is unnecessary for a published-site visitor and is a strong code-splitting opportunity. A numeric bundle baseline has not yet been measured; do not claim a measured speed improvement until a production-equivalent build and browser measurements are available.

## Phase 1 implementation

- Route public `/site/:slug` traffic through a dedicated entry module.
- Keep the authenticated Site Studio application in a separate dynamic import.
- Load only the selected public template renderer after the published document identifies its package.
- Keep enquiry submission and public asset URL resolution behavior equivalent to the existing public page.
- Use a dedicated Supabase client with session persistence disabled so a visitor signed into Site Studio still accesses public publication RPCs as the anonymous role. This addresses the previously observed normal-browser-versus-Incognito role difference without changing database policies or private dashboard authentication.
- Add a branded skeleton loading screen, subtle content entrance, retry action and reduced-motion support.
- Prioritize the Solstice hero image and defer below-the-fold about, menu and gallery imagery; keep image decoding asynchronous.
- Add regression tests that verify route-level and template-level dynamic imports and retained public RPC behavior.

## Validation still required

- Run `npm run test:release`, `npm run test:site-studio` and `npm run build`. The theme-isolation release guard and existing app-entry contract tests were updated for the new split.
- Inspect generated chunks to confirm editor modules are absent from the public entry dependency graph.
- Measure Lighthouse mobile and desktop for a representative published site before and after.
- Test public page in signed-in and signed-out browsers, image loading, enquiry submission, 404/unpublished state, slow network, retry, Android Chrome and reduced-motion.
- Confirm Simple Editing, Advanced Editing, Professional Editing, OAuth, save and publish flows remain unchanged.

## Later phases

1. Optimize image delivery and responsive image sizes without changing published document contracts.
2. Audit font loading, CSS payload, layout shifts and render-blocking resources.
3. Add loading states for dashboard/editor navigation where useful.
4. Re-verify the signed-in-versus-anonymous access fix in real browsers before deployment; the public-only client change is not considered production-verified until that test passes.


## Public website performance — continued code review (13 November 2026)

- Branch: `work/public-performance-loading-20261113`, based on `main`; The branch is based on `main` at `fc9e4254e3501a1241c4e25a952a1f490281002d`. Re-check the live GitHub comparison before merge; the commit count changes whenever continuity documentation is updated.
- Tightened the public loading stylesheet so the body margin reset applies only while a public-site/loading component is present; the dashboard/editor does not receive a broad global reset.
- Added lazy loading and asynchronous decoding to Solstice menu and gallery images. Solstice hero remains high priority; about imagery remains lazy. Serene service/gallery images were already lazy-loaded.
- Added a regression assertion for route-scoped loading styles. The assertion file and changed source have been inspected through GitHub, but tests have **not** been executed.
- No local npm build/test, bundle inspection, Lighthouse run, real-browser check, Preview deployment, Production deployment, merge, or Supabase operation has occurred. Do not claim a measured speedup or verified behavior.
- Next gate: run release tests, Site Studio tests and Vite build in an approved non-production environment; inspect emitted chunks and then measure Lighthouse/browser behavior. Do not deploy until explicitly approved.


## Static contract review — 13 November 2026

A further read-only source review checked 19 contracts across the public entry, dynamic renderer loading, anonymous Supabase client configuration, publication/enquiry RPC wiring, loading/retry UI, image priorities, CSS scoping, reduced-motion behavior, Vercel public-route rewrite, and existing dashboard/auth/template style roots. **19/19 static source checks passed.** This is a manual source-level check only; it is not a substitute for executing the Node test suites or Vite build. No repository test command, browser, Lighthouse run, deployment, merge, or Supabase operation was executed.


## Public error handling hardening — 13 November 2026

- Public published-site loading now maps RPC, renderer-import and other load failures to a generic visitor-safe message rather than rendering raw exception text. This avoids exposing PostgREST/database or internal module-loading details in the public page.
- Added a source-contract assertion for the generic error path and the absence of raw `reason.message` rendering.
- This is a source change only; tests/build remain unexecuted because no authorized runner can access the private repository. No Preview/Production deployment, merge, or Supabase change was performed.


## Static import contract correction — 13 November 2026

- Continued review found a real build-time module error: `SiteStudioPublicApp.jsx` imported `SUPABASE_URL` from `public-client.js`, which does not export it. The app now imports `publicSupabase` from `public-client.js` and `SUPABASE_URL` from `config.js`.
- The same review confirmed `useMemo` is required for memoized public asset URL resolution. It remains imported and a source-contract assertion now guards the hook import/use.
- A regression assertion also guards the correct Supabase config import. These are source-level fixes only; no tests or build have been executed, so further static findings may remain.
- No merge, Preview/Production deployment, or Supabase operation was performed.


## Public performance audit — CSS, fonts and image stability (13 November 2026)

- Replaced the public-route `body:has(...)` margin selector with a route class set before the React entry renders. This avoids a relational selector across the body subtree and keeps the reset limited to `/site/:slug`; authenticated/dashboard routes are not reset.
- Removed the Solstice stylesheet's external Google Fonts `@import`. Solstice now adds the same DM Sans/Syne stylesheet after its renderer mounts, using a non-matching print media value until the stylesheet loads, then switches it to all media. Text can render immediately with the existing sans-serif fallbacks while fonts load. Preconnects are scoped to the selected Solstice renderer and cleaned up on unmount.
- Added intrinsic width/height attributes matching the templates' existing CSS image ratios for Solstice hero/about/menu/gallery/logo and Serene logo/service/gallery images. Existing lazy-loading and async decoding remain on below-the-fold images; Solstice hero retains high fetch priority.
- CSS inventory: Serene's local `@import "./theme.css"` is an internal package stylesheet import; no other CSS `@import`, external font URL or `@font-face` declaration was found in repository CSS. Serene's sticky header retains its existing 12px backdrop blur to preserve appearance; its runtime paint cost needs browser profiling before changing it.
- Added source-contract regression assertions for the route class, asynchronous Solstice font loading, and image dimensions.
- **Validation status:** source files and GitHub commit updates were inspected. The Node test suites, Vite build, emitted chunk graph, Lighthouse, and browser/network tests have not been executed. No performance score or numeric improvement is claimed.
- **Deployment status:** no Preview/Production deployment, merge, or Supabase operation.


## Public CSS isolation follow-up (13 November 2026)

- The stylesheet audit also found several trailing Serene utility selectors that were not rooted under `.serene-studio` (`.ss-brand`, logo, service-image and footer-social helpers). Scoped these selectors to the Serene root so they cannot unintentionally style matching class names on unrelated application routes. Their intended appearance inside Serene is unchanged.
- Added a regression source assertion guarding these utility selectors against becoming unscoped again.
- The Solstice selectors use the template-specific `solstice-` prefix; no broad `body`, `html`, `:root` or generic form selectors were found in the template CSS inventory.
- Runtime visual regression and tests remain pending; this is source-level CSS isolation only.


## Viewport compatibility follow-up (13 November 2026)

- Added a `100vh` fallback immediately before `100svh` for the shared public loading, entry-error and visitor-state surfaces. Browsers supporting small viewport units retain the more accurate mobile viewport behavior; older browsers retain a usable minimum height.
- Added a regression assertion for the fallback declaration order.
- This is a compatibility improvement, not a measured speed improvement. Runtime tests and device verification remain pending.


## Runner availability check — continued session (13 November 2026)

- Re-checked the connected Vercel Git deployment context: the linked `company-001` project is on the Hobby team and remains Git-linked to the private `bhavishyacodz/Company-001` repository.
- Listed existing Vercel Sandbox sessions for `company-001`; none are available.
- Did not create a new Sandbox because that would provision additional compute and may incur usage; the user requires no unnecessary cost. The earlier public-Git/tarball-only sandbox source limitation remains relevant, and no authenticated private clone path has been verified.
- The connected GitHub integration provides authenticated source read/write but not a repository execution shell. Therefore the required Node test suites and Vite build remain blocked pending an already-available, cost-free authenticated runner or user-provided local execution.
- Added a `100vh` fallback before `100svh` for public loading/error surfaces and a source regression assertion.
- No deployment, merge, or Supabase operation.


## Solstice font-loader shadowing correction (13 November 2026)

- A focused source review found that the Solstice renderer receives a prop named `document`, which shadowed the browser global used by the asynchronous font effect. The effect therefore read the published document object instead of the DOM document and could silently skip adding the font links.
- Updated only the effect to use `window.document` via a local `browserDocument` reference. The published document prop and all renderer/document-model behavior remain unchanged.
- Added a regression test that inspects the effect and guards against using the shadowed `document.head` or `document.createElement` references.
- The test was added but has **not** been executed; Node tests, Vite build, browser rendering and font network behavior remain unverified.
- No Preview/Production deployment, merge, or Supabase operation.


## Responsive public-image delivery follow-up (13 November 2026)

- Added responsive `srcSet` candidates and `sizes` hints for the Solstice hero, about and gallery fallback photographs. Mobile browsers can select smaller 360/480px candidates where appropriate instead of always downloading the desktop-sized 700/800/900px fallback.
- The responsive candidates apply only to the built-in Unsplash fallback images. Uploaded Site Studio assets keep their existing public storage URLs and are not rewritten or transformed.
- Existing intrinsic dimensions, hero high fetch priority, and below-fold lazy loading remain in place.
- Added source regression assertions for the responsive candidate declarations and fallback-only behavior. The test has not been executed.
- This is a delivery optimization opportunity, not a measured byte or speed improvement. Actual selected candidate, transfer size, LCP and mobile network behavior require browser testing.
- No Preview/Production deployment, merge, or Supabase operation.


## Bounded public-site loading and cancellation — 13 November 2026

- Added a 15-second upper bound around the public published-site load, covering the publication RPC and selected renderer import. If the load does not finish, visitors receive the existing generic unavailable/retry state instead of an indefinitely running skeleton.
- The publication RPC is connected to an AbortController; timeout and component cleanup abort the request. A stale renderer import is prevented from updating state after timeout or unmount. The timer is cleared after completion and during cleanup.
- Enquiry submission, publication RPC names/arguments, asset URL resolution, renderer selection, and database contracts are unchanged.
- Added a source-contract regression assertion for timeout, abort, cleanup and stale-result protection. It has **not** been executed. Runtime behavior still requires the Node suite, build, slow-network browser testing and Android Chrome verification.
- Source-only change on `work/public-performance-loading-20261113`. No merge, Preview/Production deployment, Supabase operation, or paid runner was used.


## Public-route connection warm-up — 13 November 2026

- The public /site/:slug entry now adds a best-effort preconnect to the configured HTTPS Supabase origin before dynamically importing the public app. This can overlap DNS/TLS setup with JavaScript module loading before the first publication RPC.
- The preconnect is limited to published-site routes, uses only the configured origin (not credentials or query data), skips missing/invalid/non-HTTPS values, avoids adding a duplicate link, and cannot block app startup if URL parsing fails.
- Added a source-contract assertion for route scoping, HTTPS validation and anonymous CORS preconnect behavior. Tests/build and actual connection timing remain unexecuted; no numeric latency gain is claimed.
- No database, storage, auth, merge, Preview/Production deployment, or paid runner change.


## Solstice menu image delivery refinement — 13 November 2026

- The four built-in Solstice menu-card fallback photos now offer 192px and 300px source candidates with a 96px rendered-size hint. This gives high-density mobile screens a suitable 2x candidate while allowing smaller screens to avoid downloading larger gallery-sized assets.
- Customer-uploaded menu assets continue to use their existing public storage URL; the fallback srcSet is omitted whenever an uploaded asset URL exists. Existing lazy loading, async decoding and intrinsic 96×96 dimensions remain intact.
- Added a source-contract regression assertion. It has not been executed; actual network selection and transfer savings require browser/device testing. No measured speed improvement is claimed.
- No publication schema, RPC, storage, database, merge or deployment behavior changed.


## Public entry-chunk loading timeout — 13 November 2026

- The initial public `/site/:slug` application chunk now has a 20-second upper bound. If the browser cannot finish downloading/importing the public app module, the branded entry skeleton transitions to the existing generic connection error and refresh/retry action rather than remaining indefinitely.
- This timeout applies only to public published-site routes. Authenticated Site Studio route loading is unchanged. The timer is cleared when the app chunk resolves or fails.
- Added a source-contract assertion for the bounded import race, timeout fallback and timer cleanup. The assertion is not executed; real slow-network behavior requires browser testing. The underlying dynamic import cannot be cancelled by the browser after a timeout, but its late resolution is ignored by the settled race.
- No Supabase, publication, authentication, editor, database, merge or deployment behavior changed.


## Public performance regression assertion correction — 13 November 2026

- The latest source audit found one stale assertion in `tests/site-studio/public-performance-entry.test.js`: it expected the pre-timeout `load().catch(...)` structure even though the implementation now attaches the visitor-safe error handler to `Promise.race([load(), timeout])`.
- Updated the assertion to match the current timeout-aware promise chain. This removes a known false test failure; it does not establish that the test suite passes because Node tests have not been executed in this environment.
- No runtime source, public RPC, image, authentication, editor, database, storage, or deployment behavior changed.
- No merge, Preview/Production deployment, GitHub Actions, CircleCI, or Supabase operation was performed.


## Above-the-fold public logo loading — 13 November 2026

- Changed the Serene and Solstice header logo images from lazy to eager loading because both are part of the initial visible header. Their small intrinsic 42×34 dimensions and asynchronous decoding remain; this does not elevate them above the Solstice hero's high fetch priority.
- Below-the-fold service, gallery, menu and about images retain lazy loading. Uploaded asset URLs and public document contracts are unchanged.
- Added a source-contract assertion for both header logos. Test execution and browser network-priority verification remain pending.
- No editor, authentication, database, storage, Supabase, merge, Preview, or Production behavior changed.


## Public renderer layout-style memoization — 13 November 2026

- Both Serene and Solstice public renderers now memoize the generated Advanced Element Layout CSS and Professional Layout CSS with React `useMemo`, keyed to the published document object.
- Opening/closing the mobile navigation or changing local enquiry-form state no longer requires regenerating the same layout CSS. When the published document changes, the CSS is recalculated as before.
- No CSS rules, layout contract, manifest, published document shape, editor behavior, or database contract changed. A source-contract regression test was added.
- Runtime performance and test execution remain unmeasured/unverified until the Node suites, production build and browser profiling can run.
- No merge, Preview/Production deployment, or Supabase operation.


## Public performance source-audit checkpoint — 13 November 2026

- Follow-up source audit after the latest renderer and test changes passed **22/22 manual source-contract checks** covering public entry splitting/timeouts, anonymous Supabase client settings, RPC abort/timeout behavior, safe generic errors, image priority/responsive candidates, eager header logos, reduced-motion loading UI, CSS scoping, memoized layout styles, updated regression assertions, and all three continuity documents.
- This is a manually executed source inspection against GitHub file contents, **not** an execution of `npm run test:release`, `npm run test:site-studio`, or `npm run build`. Those commands remain pending because no cost-free authenticated private-repository execution runner is available in this session. No browser, Lighthouse, Android Chrome, or signed-in-versus-Incognito test has run.
- Latest branch comparison: `work/public-performance-loading-20261113` is 120 commits ahead of `main`, 0 behind; comparison base remains `fc9e4254e3501a1241c4e25a952a1f490281002d`. Re-check live before any future merge.
- No merge, Preview/Production deployment, GitHub Actions, CircleCI, Supabase project operation, migration, database/RLS/storage/Auth change, or paid runner provisioning was performed.


## Preview build feedback — 13 November 2026

- First Vercel Preview build reached the project test suite after the release checks passed. It exposed two stale source-contract tests caused by earlier refactors: the workspace entry test expected a removed static import instead of the route-split dynamic import, and the Preview Supabase guard test inspected `client.js` even though environment validation now lives in `config.js`.
- Updated those tests to assert the current architecture. No runtime application code, environment variables, project settings, or Supabase resources were changed to make tests pass.
- The first Preview deployment ended in build error because the stale tests failed. A new Preview build is required to validate the corrections; do not treat the first deployment as a successful release.
- No Production deployment, merge, GitHub Actions, CircleCI, migration, database/RLS/storage/Auth change was performed.


## Vercel Preview deployment verification — 13 November 2026

- Vercel Preview deployment completed successfully: `https://company-001-nhltoug1l-bhavishyacodzs-projects.vercel.app/studio`.
- Deployment ID: `dpl_HuHLFXGp5djJMvMNNDr8cyoQHJAQ`; state `READY`; branch `work/public-performance-loading-20261113`; deployed source commit `3976a64c5478efbc1c7d0011b0df278534023fc8`. Vercel build log confirms the branch clone, test execution, Vite production build, and `Deployment completed`.
- The Site Studio test run reports **395 passed, 0 failed, 0 skipped**. Release prebuild checks ran, including Vercel routing, theme isolation and Supabase Edge contract checks. Vite reports a successful production build in 3.98s; Vercel reports Build Completed in 9s and deployment READY.
- Bundle output included: `SiteStudioApp` 170.70 kB (46.82 kB gzip), public Solstice renderer 23.05 kB (6.26 kB gzip), public Serene renderer 20.21 kB (6.35 kB gzip), and shared client 187.22 kB (58.83 kB gzip). These are build output sizes, not measured page-load timings.
- Build warnings: npm reported an unknown `cache-dir` config and an `esbuild@0.25.12` install script not yet covered by `allowScripts`. Build still completed; review these separately before a future production release.
- Vercel deployment target is Preview (not Production). No production alias, production branch, Supabase resource, migration, database/RLS/storage/Auth configuration, GitHub Actions or CircleCI was changed. Browser/Android real-device QA and Lighthouse remain outstanding.


## Early public hero-image fetch — 13 November 2026

- Source review identified a remaining LCP opportunity: the public renderer's hero image was not discoverable by the browser until after the publication RPC returned and the selected renderer JavaScript chunk finished loading.
- Added a best-effort high-priority image preload after the publication record identifies the selected template, while the selected renderer chunk is downloading. Solstice built-in fallback images use the same responsive source candidates and sizes as the rendered hero; uploaded hero assets use the exact public asset URL used by the renderer.
- Added a source-contract regression assertion in `tests/site-studio/public-performance-entry.test.js`.
- **Validation pending:** the assertion, full Node suites and Vite build have not been executed. Browser waterfall, selected responsive candidate, LCP and duplicate-request behavior have not been measured. This is an implementation hypothesis, not a verified LCP improvement.
- The latest READY Preview deployment still points to the prior commit `dbb234bf8ad6406b00a787d42d8aba293c04763a`; this new commit has not been deployed or tested in Preview. No manual deployment, merge, Production change, or Supabase operation was performed.


## Site Studio sign-in Lighthouse baseline — 13 November 2026

- A user-provided mobile Lighthouse/PageSpeed report successfully measured the actual Site Studio sign-in page (the LCP element is `h1#studio-auth-title`, “Welcome back”), rather than the Vercel login interstitial. This report is for the Site Studio authentication route, **not** a published customer website; do not mix its metrics with public-template LCP results.
- Findings: critical request chain 437 ms; one render-blocking stylesheet 1.7 KiB / estimated 150 ms; unused JS savings 94.3 KiB (SiteStudioApp 35.6 KiB, deployment-environment 30.4 KiB, shared client 28.3 KiB); unused CSS savings 14.8 KiB from SiteStudioApp CSS; one 55 ms main-thread task; total transfer approximately 212 KiB. LCP element render delay was 530 ms. Text compression is applied, document request avoids redirects, DOM has 89 elements, and Lighthouse found no suitable preconnect candidates.
- Source inspection confirms `SiteStudioApp.jsx` statically imports the template registry and both advanced/professional editor components/styles. The registry statically imports both template renderers and editors. This is a concrete candidate for further route/component-level splitting, but the registry is used by authenticated workspace and editor flows; do not simply replace it with asynchronous loaders without preserving synchronous package contracts and all editing flows.
- Planned next implementation: isolate the authentication entry from the authenticated workspace/template registry, then lazy-load advanced/professional editor code and their CSS only when their modes are opened. Preserve password sign-in, Google OAuth callback, signup, password recovery, workspace, Simple Editing, Advanced Editing, Professional Editing, and public `/site/:slug` behavior.
- This is a measurement baseline and source-audit finding only. No application source changes were made in response to this report yet; no test/build/browser rerun or numeric improvement is claimed. Production, Preview deployment, Supabase, database/RLS/storage/Auth, and branch merge remain unchanged.


## Site Studio visual-editor code splitting — 13 November 2026

- The Site Studio app now declares Advanced Visual Editor and Professional Editor Workspace with `React.lazy()` rather than static imports. Their modules are requested only when the corresponding editor screen renders, and each module's own CSS import is therefore emitted/loaded with that asynchronous module by Vite.
- Both lazy components are wrapped in `Suspense` with explicit loading states. Existing editor props, save/publish callbacks, dirty-state handling, error recovery, and editor-mode navigation are unchanged. Simple Editing remains on its existing package editor path.
- Added a source-contract test asserting the lazy imports, loading fallbacks, and removal of the prior static imports / top-level Advanced Editor CSS import.
- **Validation pending:** Node tests, release checks, Vite build, bundle inspection, and browser/Lighthouse comparison have not been run for this change. This does not yet reduce the initial sign-in JS from the template registry or deployment-environment module; that requires a separate auth/workspace boundary and registry-loading refactor. No numeric speed improvement is claimed.
- No Preview/Production deployment, merge, GitHub Actions, CircleCI, or Supabase operation was performed.


## Authentication/workspace bundle boundary — 13 November 2026

- Extracted the authenticated Site Studio workspace and its template registry dependencies into `src/site-studio/SiteStudioWorkspace.jsx`. The auth entry now dynamically imports that module only after the existing access/session gates render the signed-in workspace. It also lazy-loads the legacy in-app public-page fallback from that module; the normal published-site route continues to use the dedicated public application entry.
- Template registry, draft adapter, template renderer/editor packages, and workspace icon/UI code are no longer statically imported by `SiteStudioApp.jsx`. Advanced and Professional editors remain lazy within the workspace module. Simple Editing behavior and all existing workspace callbacks are retained in the extracted component.
- Added contract coverage that checks the auth entry has no static registry/draft/editor imports and that the authenticated workspace still owns the registry. Existing interaction contract tests now read the extracted workspace source as well.
- **Validation pending:** run full Node test suites, release checks, Vite production build, inspect generated chunk graph, and perform browser/mobile + Lighthouse comparisons. Source separation is implemented, but no bundle-size or LCP improvement is claimed until measured.
- No Preview/Production deployment, merge, GitHub Actions, CircleCI, or Supabase operation was performed.


## Authentication entry dependency audit — 13 November 2026

- Re-inspected the current Vite config, application entry, Site Studio auth entry, Supabase client/config, deployment gate, and auth experience after the workspace extraction.
- The sign-in entry still legitimately needs the persistent Supabase client before rendering: it restores the current session, subscribes to auth state changes, handles OAuth/password-recovery callbacks, and performs the existing profile access check. The auth form also needs the same client for password, Google OAuth, signup, and recovery actions. Deferring client construction without an equivalent auth bootstrap would risk changing these flows; no such change was made.
- The deployment-environment module is a small dependency-free fail-closed gate. Its logic is executed before auth/session access, and moving it behind an asynchronous boundary would complicate or delay the security gate. Keep it synchronous unless an emitted-chunk report proves a concrete opportunity.
- The auth experience is the primary signed-out LCP content. Making the auth UI itself lazy would introduce an extra network/render boundary on the critical screen and is not justified by source inspection alone.
- Vite currently has no manual chunk policy. Adding one without a real emitted-chunk graph risks creating extra requests or worse cache boundaries; defer until a reproducible build can be run.
- Branch comparison was refreshed on 13 November 2026: 198 commits ahead of main, 0 behind. This is a point-in-time status; refresh the comparison before any merge decision.
- Next safe gate: obtain a free executable checkout/runner for this exact private branch, run npm run test:release, npm run test:site-studio, and npm run build; inspect actual chunk output before deciding on further splitting. Then compare the exact new deployment and Lighthouse report against the sign-in baseline and separately measure a published /site/:slug page.
- No runtime source changes were justified by this audit. No tests/build/bundle inspection/browser/Lighthouse run, deployment, merge, GitHub Actions, CircleCI, or Supabase operation was performed. No numeric speed improvement is claimed.


## Auth-entry CSS deferral — 13 November 2026

- Source audit found `SiteStudioApp.jsx` still statically imported the full 23.2 KB `site-studio-app.css` even though the signed-out experience uses its dedicated `site-studio-auth.css`. The large stylesheet contains dashboard, template-hub and workspace styles that are not needed for the initial sign-in screen.
- Added a small `site-studio-entry.css` containing only the shell/state styles required while Site Studio checks access or displays a blocked state. The full `site-studio-app.css` remains imported by `SiteStudioWorkspace.jsx`, so it loads with the authenticated workspace module rather than the sign-in entry.
- Added a source-contract test to guard this stylesheet boundary and required entry-state selectors. This is a source-level optimization hypothesis; tests and Vite build have not run, so actual emitted CSS reduction and visual parity are unverified. No numeric savings are claimed.
- No auth logic, Supabase client, access gate, workspace behavior, Simple Editing, or editor mode was changed. No deployment, merge, GitHub Actions/CircleCI, or Supabase operation.


## Authentication stylesheet isolation verification — 13 November 2026

- Follow-up source inspection confirmed the auth/workspace stylesheet split is already present in this branch: `SiteStudioApp.jsx` imports only `site-studio-entry.css`, while `SiteStudioWorkspace.jsx` imports `site-studio-app.css` with the dynamically loaded workspace module.
- The lightweight entry stylesheet is approximately 0.7 KiB of source and contains only the checking/access-blocked shell styles (`.studio-state`, `.studio-empty`, `.studio-primary`). The full workspace stylesheet is approximately 23.2 KiB of source and remains attached to the workspace module. The dedicated auth experience continues to load its own auth stylesheet.
- `tests/site-studio/app-contract.test.js` already includes a source-contract test for this boundary. This is static source confirmation only; no generated CSS chunk sizes or network waterfall have been measured, and CSS savings must not be inferred from source byte counts.
- No additional stylesheet change was needed. Runtime tests, release checks, Vite build, emitted CSS/chunk inspection, browser/Lighthouse comparison and Android QA remain pending. No deployment, merge, GitHub Actions/CircleCI, or Supabase operation was performed.


## Authentication entry CSS isolation — 13 November 2026

- Removed the globally imported `public-loading.css` from `src/main.jsx`. The stylesheet is now imported by the dynamically loaded `SiteStudioPublicApp.jsx`, so Vite can associate public skeleton, visitor-state and published-page entrance styles with the public application chunk rather than the authenticated entry graph.
- Kept the initial loading and entry-error surfaces styled before JavaScript by inlining only their small critical rules in `index.html`, including the public-route body-margin reset and reduced-motion handling. Removed the duplicate entry-shell rules from the route-loaded public stylesheet.
- Added a source-contract test asserting that the authenticated entry does not import public-only CSS and that the public app does. Existing public loading and reduced-motion rules remain in the public stylesheet.
- Files changed: `index.html`, `src/main.jsx`, `src/site-studio/SiteStudioPublicApp.jsx`, `src/site-studio/public-loading.css`, `tests/site-studio/public-performance-entry.test.js`.
- Source commits: `10a58b11a5088d5cd39ee38cf60146b458b038b9`, `dc12f7d3c8c17f5a6646522acce35adf56bcb8ee`, `b4c6bdc0ee7e1de6bbc68f4f0ea6a0b2e7284e2b`, `338e48cc97814285cb3497f22e32467591eb2b7f`, `3486afab0ea19298300f728d901215699ce2ef56`.
- Verification: GitHub source writes completed and will be fetched back for verification. `npm run test:release`, `npm run test:site-studio`, and `npm run build` have **not** been executed. No generated CSS chunk mapping, network transfer, Lighthouse result, or measured LCP improvement is claimed. Visual and reduced-motion checks remain outstanding.
- Deployment status: source-only branch change. No Preview/Production deployment, merge, GitHub Actions/CircleCI, Supabase operation, or database/auth configuration change.


## CSS boundary regression-test correction — 13 November 2026

- Follow-up review found the newly added CSS isolation test used over-escaped regular expressions, which would search for literal backslashes instead of matching CSS selectors and file names. Corrected the expressions to match the actual source text.
- Changed file: `tests/site-studio/public-performance-entry.test.js`.
- Commit: `846c9d8727998689ad270adea2c7e939051ffd48`.
- Validation: fetched source was reviewed; the Node test has **not** been executed. No passing test result is claimed.
- Deployment status unchanged: no Preview/Production deployment, merge, GitHub Actions/CircleCI, or Supabase/database/auth operation.


## Route-aware initial loading copy — 13 November 2026

- Source inspection found the shared initial entry fallback always announced `Preparing your website…`, including on authenticated routes such as `/login`. Updated the fallback to choose accurate accessible status text by route: published sites retain website-preparation copy; authenticated Site Studio routes announce that the secure workspace is opening.
- This is a UX/accessibility correction, not a measured LCP optimization. The fallback still renders before the route-specific application module and no auth/session behavior was changed.
- Files changed: `src/main.jsx`, `tests/site-studio/public-performance-entry.test.js`.
- Commits: `b05f8c6f573bbc98e4244f8efa6d1891e4195fdd`, `664861f5028792abf4ecdcb3fb82af70245b10a8`, `d626332c54b864a6fd38a7bf680612acbfd36dc3`.
- Validation: source fetched back; the route-copy assertion was reviewed and corrected. Tests and build remain unexecuted because no authorized free private-repository runner is currently available through the connected Vercel project. No browser or Lighthouse measurement is claimed.
- Deployment status: no deployment, merge, GitHub Actions/CircleCI, or Supabase/database/auth configuration operation.


## Source dependency graph and runner availability — 13 November 2026

- Re-inspected the active branch's entry and import boundaries. `src/main.jsx` chooses the public or authenticated app using a dynamic import. The authenticated app statically imports only the lightweight `site-studio-entry.css`, auth experience, auth routing, deployment access gate and Supabase auth client; it imports `SiteStudioWorkspace.jsx` dynamically. The workspace owns `site-studio-app.css` and imports the template registry. The registry statically imports both template renderers and editors, so those renderer/editor modules are workspace dependencies once the authenticated workspace is opened, not initial signed-out auth dependencies.
- The public app imports `public-loading.css` and its non-persisting anonymous Supabase client. It selects one renderer through a package-ID dynamic import map. Each renderer imports its own template stylesheet. This source graph supports route-level and renderer-level CSS splitting, but only a generated Vite build can confirm the emitted chunks and runtime requests.
- `vite.config.js` leaves Vite's default CSS code splitting enabled; it does not set `build.cssCodeSplit: false`. It defines three HTML inputs (main, Serene preview and Serene editor). No custom manualChunks rule is configured.
- Vercel project is on the Hobby plan. No existing named sandbox was present. Vercel's connected sandbox creation API supports public Git source URLs or an existing prepared snapshot; the connected GitHub repository is private and no prepared snapshot is available. No sandbox was created because this would require staging private repository source into a new compute environment and confirming included-usage availability first. GitHub Actions and CircleCI remain prohibited. No authorized test/build execution has been found yet.
- Package scripts verified: `test:release` runs three release-contract scripts; `test:site-studio` runs Node's test runner on `tests/site-studio/*.test.js`; `build` invokes `prebuild` automatically, which runs both test suites before `vite build`. Running the requested commands separately therefore repeats the suites during `npm run build`.
- Latest Vercel deployment inspected remains `dpl_3Z4uxVRe9hPRTGFbZzozJE5TQUUT`, built from `dbb234bf8ad6406b00a787d42d8aba293c04763a`, not the current branch head. Its deployment file-tree endpoint returned 404, so it cannot supply the actual generated bundle for this branch. No newer deployment was created or inspected as a substitute.
- Source-only findings; no bundle sizes, emitted CSS asset names, actual network request counts, tests, build, or Lighthouse improvements are claimed.
- No Preview/Production deployment, merge, GitHub Actions/CircleCI, Supabase/database/auth configuration operation.


## Supabase initial-session access check de-duplication — 13 November 2026

- Source inspection found the authenticated app was independently resolving the initial session through `supabase.auth.getSession()` while also accepting Supabase's `INITIAL_SESSION` auth-state event. Both paths could call the same profile-role access lookup during app startup.
- Updated the auth-state listener to handle subsequent `SIGNED_IN`, `SIGNED_OUT`, and `USER_UPDATED` events, while leaving `getSession()` as the sole initial-session resolution path. `PASSWORD_RECOVERY` handling remains unchanged. No optimistic auth rendering, permission bypass, profile query removal, OAuth redirect change, or session persistence change was made.
- Added a source contract asserting the single initial-session path and event allowlist.
- Files changed: `src/site-studio/SiteStudioApp.jsx`, `tests/site-studio/app-contract.test.js`.
- Commits: `ede2982ca0ea1df057515981bb6adfc16a19c0aa`, `77c421344adf0ea4fa590081c706f60c1bd7130a`.
- Expected effect: avoid duplicate profile access resolution when both startup signals would otherwise be processed. This is a code-path expectation, not a measured reduction in network requests or LCP.
- Validation: changed source and regression assertion fetched back and inspected. Tests/build/browser auth-flow tests have not been executed. Must verify signed-out, existing-session, OAuth callback, password recovery, sign-out and user-update flows in a real test run before release.
- No deployment, merge, GitHub Actions/CircleCI, or Supabase/database/auth configuration operation.


## Auth initialization regression coverage strengthened — 13 November 2026

- Expanded the initial-session contract test to verify that the auth-state listener is registered before the initial `getSession()` call, the `PASSWORD_RECOVERY` event branch remains present, and subsequent sign-in/sign-out/user-update events remain handled while `INITIAL_SESSION` is excluded from duplicate access resolution.
- This is a source-level regression guard only. It does not replace runtime testing against the installed Supabase client or real OAuth/password recovery flows.
- File changed: `tests/site-studio/app-contract.test.js`.
- Commit: `52d205d44d74d22374caf69931ce8c16269d89bc`.
- Test suite and build remain unexecuted; no authorized private-source build runner has been established. No deployment, merge, GitHub Actions/CircleCI, or Supabase/database/auth configuration operation.


## Local validation checkpoint — 13 November 2026

- The user ran `npm run test:site-studio` in Termux on `work/public-performance-loading-20261113`: **403 tests passed, 0 failed**.
- The user then ran `npm run build`. Vite 6.4.5 transformed **1,691 modules** and completed successfully in **28.89 seconds**. The build emitted separate chunks for `SiteStudioApp`, `SiteStudioWorkspace`, `AdvancedVisualEditor`, `ProfessionalEditorWorkspace`, `SiteStudioPublicApp`, and the two template renderers. These are emitted asset sizes, not measured network transfer or browser performance.
- Two stale test references were corrected on this branch:
  - `tests/site-studio/advanced-editor-integration.test.js` now reads workspace route assertions from `SiteStudioWorkspace.jsx`, while its authentication assertion continues to read `SiteStudioApp.jsx`.
  - `tests/site-studio/auth-experience-contract.test.js` now expects the subsequent auth event allowlist `SIGNED_IN`, `SIGNED_OUT`, and `USER_UPDATED`; initial session restoration remains owned by `getSession()`.
- GitHub commits: `745b6abfced829893dd42e35f4c6082823d4fb8b` and `5c9869c59a4fd6c8f7dc93c06336753dec69b5bc`.
- Validation evidence is user-reported from the local Termux working tree. The GitHub-connected environment did not execute Node or Vite. The two fixes have now been applied to the remote work branch; rerun the suite after synchronizing the local branch to verify the committed tree exactly.
- The user also reported the preceding `npm run test:release` checks completed with the five Site Studio theme-isolation release checks and Supabase Edge Function production-origin/authorization contracts passing. This checkpoint does not claim additional release tests beyond that output.
- No Lighthouse run, real-browser/network waterfall, Android Chrome QA, visual regression, or measured LCP/CLS/INP improvement has been performed. Bundle chunk emission is confirmed from the local Vite output; actual browser loading remains an open gate.
- `supabase/.temp/` was reported as an existing untracked local directory and was not accessed or changed.
- No merge, Preview/Production deployment, GitHub Actions/CircleCI run, or Supabase/database/auth operation was performed.


## Preview deployment checkpoint — 13 November 2026

- Preview deployment created from `work/public-performance-loading-20261113`, source commit `06e11baa193b03b6d44f6b4544fe52cd56639260`.
- Vercel deployment ID: `dpl_4EhZHN3BjPhtPmGJyYAyzpEVXbKx`; initial deployment state observed as **READY**.
- Preview URL: `https://company-001-ine6omqth-bhavishyacodzs-projects.vercel.app`; Studio entry: `/studio`.
- Vercel build log confirmed `npm run build` invokes `prebuild`, which runs `npm run test:release && npm run test:site-studio`. Release checks passed in the build log, and Site Studio tests ran; the local Termux run separately reported **403 passed / 0 failed**.
- HTTP smoke checks against the deployment returned **200 OK** for `/`, `/studio`, `/login`, `/signup`, and `/site/performance-smoke-check`. These confirm SPA entry routing only; the placeholder public slug was not expected to resolve to a published site.
- This was a non-production branch deployment. No production promotion, production domain assignment, merge, or database/Supabase operation was performed.
- Remaining verification: interactive browser rendering, real Google/email authentication, signed-in dashboard and draft flows, published-site data lookup with a real published slug, Android/mobile visual QA, and Lighthouse/Web Vitals measurement. HTTP 200 is not proof those flows work or that LCP/CLS/INP improved.

 
## Preview deployment and validation checkpoint — 14 November 2026
 
- User approved a Preview deployment from `work/public-performance-loading-20261113`; no Production target was selected.
- Latest READY Preview: `dpl_Aq29bYhHhPoQMoRFEyMRWCZ4rCKm`, source commit `00d718be8714efa35c5189c1dae109a0a8b3ce6b`.
- Preview URL: https://company-001-rgvfysem0-bhavishyacodzs-projects.vercel.app/studio
- Vercel build logs show release checks passed, Site Studio tests **431 passed / 0 failed**, and Vite build completed after transforming 1,694 modules.
- This confirms build/test correctness for that source snapshot, not a measured page-speed improvement. Lighthouse, browser waterfall, mobile visual QA, OAuth and end-to-end public-site enquiry tests remain pending.
- No merge, Production deployment/promotion, GitHub Actions/CircleCI, or Supabase/database/auth changes.

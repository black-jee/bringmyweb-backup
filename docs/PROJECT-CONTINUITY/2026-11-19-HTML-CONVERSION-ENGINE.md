# Site Studio HTML conversion — continuity checkpoint (19 November 2026)

Active branch: `work/bhavishya-residences-template-20261119`.

The user-defined foundation requirement is a reusable system that accepts complete HTML/CSS/JS source and converts it into a visually faithful, fully editable Site Studio template, with supported interactions, responsive behavior, save/reload, preview and publish parity. A manually authored package is not sufficient.

Audit confirmed that current packages are compile-time authored bundles (manifest, default document, React renderer and React editor). There was no full-source importer/compiler.

Work committed:
- `src/site-studio/importer/html-source-analyzer.js` — safe browser-DOM analysis; no script execution; bounded allowlisted DOM tree; metadata, asset, inline-style, external stylesheet and interaction inventory; unsafe inline style filtering; warnings.
- `tests/site-studio/html-source-analyzer.test.js` — focused regression tests using an injected DOMParser fixture.
- `docs/SITE-STUDIO-HTML-CONVERSION-ENGINE.md` — compiler phases, safety rules and readiness acceptance criteria.

Important limitation: analyzer only. It is not yet able to create a complete generated template package. Remaining phases: CSS extraction/compilation and package scoping; content/collection schema generation; generated universal renderer and editor; asset import to owner-scoped storage; supported JS interaction reconstruction; visual screenshot comparison; generated package validation/tests; Testing001 release registration only with separate user approval; end-to-end create/edit/save/reopen/preview/publish checks.

No production or Testing001 database changes, no migrations, no Supabase/storage/auth/RLS changes, no existing template or legacy editor changes, and no Vercel deployment. Tests/build have not yet been run. Do not describe the foundation as complete or ready until the acceptance criteria in `docs/SITE-STUDIO-HTML-CONVERSION-ENGINE.md` pass.


## Follow-up — scoped CSS compilation and Preview verification

- Added `src/site-studio/importer/scoped-css-compiler.js`: conservative rule-block parser, per-template root selector scoping, nested media/supports/container/layer handling, safe declaration filtering and warnings for unsupported at-rules/statements. This is not a standards-complete CSS parser; keyframes and advanced selectors still need broader fixture coverage.
- Added `tests/site-studio/scoped-css-compiler.test.js` and expanded the source analyzer test for safe inline background-image styles.
- Vercel Preview deployment `dpl_7CCNmPEWvQfyerE2csgh27JGFQNw` is READY at `https://company-001-nz66zvocx-bhavishyacodzs-projects.vercel.app` (branch `work/bhavishya-residences-template-20261119`, source commit `9bf9bb98c70d2dec82f4e4c5caefc9f804ba9783`). Build events verify release checks passed, **525/525 Site Studio tests passed**, and Vite build completed. This is a Preview deployment only; no production promotion.
- This remains a compiler foundation milestone, not a complete HTML-to-template converter. No generated package, editor, renderer, upload pipeline, interaction reconstruction, visual-diff test or release registration exists yet. No database or Testing001 mutation was made.


## HTML import compiler intermediate — 19 November 2026

- Added `src/site-studio/importer/html-import-compiler.js`, combining source analysis and scoped CSS compilation into a safe intermediate tree with stable node IDs, editable text/link/style/asset field descriptors, source asset inventory, interaction inventory and explicit review warnings.
- Added `tests/site-studio/html-import-compiler.test.js`. An initial Preview run caught two fixture/validation issues; both were corrected and the subsequent run passed.
- Final validation deployment: `dpl_F5PVpLcFFd2zrKhceoF9aEJZjiAy`, source commit `17ec221569d09ca15d42165bbfcd7942545af200`, READY at `https://company-001-5i2mybi7p-bhavishyacodzs-projects.vercel.app`. Build events verified release checks passed, **527/527 Site Studio tests passed**, and Vite built successfully.
- The importer still produces an intermediate draft only. It is not yet connected to an import screen, universal React renderer, fully generated editor, owner-scoped asset upload flow, persistent draft lifecycle or publish path. Do not ask the user to test this preview as a finished feature.


## 19 November 2026 — Universal HTML import runtime milestone

### Implemented on the isolated work branch
- Safe HTML source analyzer with bounded DOM traversal, allowlisted elements, metadata extraction, inline-style inventory, asset/control inventory, and explicit warnings. Source JavaScript is never executed.
- Conservative CSS compiler with template-root scoping, nested responsive at-rules, import/unsupported-rule warnings, unsafe declaration filtering, and sanitized keyframe declarations.
- HTML import compiler that produces a stable-ID intermediate document, CSS source, editable field inventory, assets, interactions and review warnings.
- Generic tpl_imported_website_v1 package with manifest, default document, React renderer and package-specific editor.
- Renderer recreates the allowlisted DOM structure using React elements, retains safe IDs/classes/ARIA/data attributes and scoped CSS, and blocks unsafe URLs/attributes.
- Editor exposes detected text nodes, links, image uploads, safe inline styles, page title and page CSS. Imported images must be uploaded to owner-scoped Site Studio storage before saving or publishing.
- Authenticated workspace now has an Import HTML website entry from the Templates screen. The flow analyzes pasted HTML, accepts additional CSS, shows a live converted preview and can create a normal Site Studio draft.
- Draft creation accepts a generated document override while retaining the normal package identity, owner checks and revision-aware draft service.
- Asset URL resolution now recognizes IDs stored inside the imported document tree.
- Added a Testing001-only release-registration migration: supabase/migrations/20261119130000_register_imported_website_template_release.sql. Not applied; requires explicit user approval before any Testing001 database change.

### Verification
- Vercel Preview deployment: dpl_Hnbb2nFVNgJyjPDNj2HXb6XnZF7p
- URL: https://company-001-cjyhdzkzp-bhavishyacodzs-projects.vercel.app
- Source commit: 79e6cb2a205551ecda93f810d9b44583e3b88bb6
- State: READY
- Release checks passed; Site Studio tests: 531 passed, 0 failed; Vite build completed in 3.57s.
- Preview only. No Production deployment or promotion. No Production or Testing001 database, migration, auth, RLS, storage or data change was made.

### Fidelity and behavior limits — do not overclaim
- This is a working safe-import pipeline for the supported HTML/CSS subset, not a universal pixel-perfect converter for every website.
- Imported JavaScript is intentionally not run. Script-driven modals, carousels, custom navigation, payment/booking logic and other behavior must be reconstructed explicitly against supported platform callbacks; warnings are shown instead of silently pretending those features work.
- External stylesheets must be supplied as CSS text; the importer does not fetch arbitrary stylesheet URLs.
- Unsupported elements (including video/source and inline SVG) are reported and omitted; they are not yet compiled.
- Image files are not fetched automatically from source URLs. The editor requires the owner to upload image files into the site's private asset workflow before save/publish.
- Visual fidelity has not been certified by screenshot comparison at desktop/tablet/mobile sizes. A green build is not a claim of pixel identity.
- The source supplied for Bhavishya Residences earlier was incomplete fragments, not the full original 3,000-line file. That package remains a reconstruction, not an exact conversion.
- Before the generic package can create a saved draft, its release row must be registered in Testing001 by applying the new migration with explicit approval. Until then the importer can analyze/preview, but the server may reject draft creation with package-unavailable.
- Manual signed-in browser testing, asset upload verification, save/reopen, private preview and publish checks remain outstanding. Do not ask the user to repeatedly test unfinished internals; finish these checks before describing the feature as production-ready.

### Safety boundaries
- Existing Serene Studio, Solstice Roastery, Bhavishya Residences and legacy editor implementations were not edited as part of this generic runtime except shared workspace routing, registry and asset-ID resolution needed for the new isolated package.
- No Production Supabase, Production deployment, legacy template tables, RLS, auth or customer data was changed.


## Follow-up — importer/renderer inline-style allowlist alignment (19 November 2026)

- Found and fixed a mismatch where the analyzer accepted more safe inline CSS properties than `validateImportedTree`. Valid layouts using margin/padding axis properties, row/column gaps, grid placement, flex wrapping, alignment, border color and overflow axes could fail validation after import.
- Added shared `src/site-studio/importer/safe-import-rules.js`; both analyzer and renderer validator now consume the same `SAFE_IMPORTED_STYLE_PROPERTIES` set.
- Added a regression test for representative previously rejected properties and for continued rejection of unsafe `behavior`.
- Source commit: `c0850ed4545ee56c0a231e3ffd4a281bcbf6cb0d`.
- Vercel Preview: `dpl_HK2tieqW9E8pt84vbcMJbWz1x3yz`, READY at https://company-001-mc19ttkno-bhavishyacodzs-projects.vercel.app. Vercel ran the configured release prechecks, Site Studio test command, and Vite build as part of the successful build.
- Documentation follow-up commit: `56d95fe98f92cf41f3f248120c5c50d7d04b1490` updates `DOCUMENTATION.md` and `docs/PROJECT-CONTINUITY/START-HERE.md`.
- This fix improves compatibility between import and render validation; it does not certify screenshot fidelity or complete interaction/editing parity.
- No Production deployment/promotion, database or Supabase mutation, Testing001 migration, or legacy template/editor changes.


## Custom HTML element content preservation — 19 November 2026

- Improved the safe HTML analyzer so unsupported custom-element wrappers (for example, `x-feature-card`) no longer cause all nested readable content to be discarded.
- Custom-element wrappers are represented as neutral `div` nodes. Safe class/style/ID metadata and a `data-imported-source-tag` marker are retained; nested supported headings, paragraphs, links and images continue through normal analysis.
- Custom element behavior is not executed or recreated. The analyzer still emits an `unsupported_element` warning so fidelity review knows the wrapper's original behavior may need reconstruction.
- Dangerous/unsupported embedded elements such as iframes remain dropped, including their subtrees.
- Added a regression test for nested custom-element content preservation and iframe exclusion.
- Implementation commits: `41315c0e78ff48e7f15cb8dfa046e4f1fbd8838d` and follow-up correction `1a321c54fa3c1c7a39bf3fbec2509fd2e49a3744`.
- Preview deployment `dpl_E1reYKcNdmEcndurGc485yBhLst1` is READY at https://company-001-o0p99mko7-bhavishyacodzs-projects.vercel.app. It is built from exact source commit `1a321c54fa3c1c7a39bf3fbec2509fd2e49a3744`; release checks passed, Site Studio test run reported 0 failures, and Vite completed successfully (1,733 modules; 4.75s).
- Preview only. No Production deployment/promotion, database or Supabase mutation, Testing001 migration, or legacy template/editor changes.
- This preserves content but does not restore custom component behavior or certify pixel-perfect rendering.


## Follow-up — custom HTML element CSS selector preservation (19 November 2026)

- Updated `scoped-css-compiler.js` to translate supported custom-element type selectors into attribute selectors matching the `data-imported-source-tag` marker retained on neutral wrapper containers.
- Selector scanning respects quoted strings and attribute-selector contents. It covers simple type selectors, descendant selectors, pseudo-classes and functional pseudo-classes; malformed selectors are rejected with `unsupported_css_selector` warnings.
- Added regression tests for all supported and rejected cases in `tests/site-studio/scoped-css-compiler.test.js`.
- Source commit: `7ab087876c74928fc5677963215c8ea53490b903`.
- Preview deployment: `dpl_6WiX5VMQzMJaQPaiFDTD4tUYCogr`, READY at https://company-001-i1egfrmz8-bhavishyacodzs-projects.vercel.app. Vercel logs verify release checks passed, **535 Site Studio tests passed with 0 failures**, and Vite built successfully in 3.76 seconds.
- No Production deployment/promotion, Testing001 or Production Supabase mutation, migration application, or legacy editor change.
- Limitation: only selector targeting is preserved. Custom-element runtime behavior is still not executed/recreated, and pixel-perfect output is not certified.



## Follow-up — safe inline SVG support (19 November 2026)

- Added an explicit SVG element allowlist to the HTML analyzer and imported-tree validator/renderer: svg, g, path, circle, rect, line, polyline, polygon and ellipse.
- Preserved common safe SVG presentation attributes and mapped their kebab-case names to React SVG properties. Path data, geometry, transforms and paint values are checked; external paint URLs are rejected.
- Added regression tests covering valid icon markup and rejection of external SVG paint references.
- Source commit: `f22f000224023280fff094f317fcc205d8648eff`.
- Vercel Preview deployment `dpl_FoZYFju36hRY3E4u4Yjw6g3d1fBC` is READY at https://company-001-4zp2nendm-bhavishyacodzs-projects.vercel.app. Release checks passed, **538 Site Studio tests passed with 0 failures**, and Vite built successfully in 4.03 seconds.
- No Production deployment/promotion, Supabase or database mutation, Testing001 migration, or legacy editor change.
- Limits: gradients, filters, masks, SVG animation, external references and arbitrary SVG constructs are not yet supported.



## Follow-up — responsive image source preservation (19 November 2026)

- Added safe `srcset` extraction for `img` and `source` elements, retaining supported width/density descriptors. The renderer validates the candidate list and maps it to React `srcSet`.
- Source lists are bounded to 12 candidates and reject data/javascript schemes. Unsafe responsive URLs are rejected during tree validation.
- Added tests for extraction, renderer output and unsafe source-set rejection.
- Source commit: `29979bca5925da4a9bf70e32a79120872eae2546`.
- Vercel Preview `dpl_55puQafBCvYTbxjr1jbFKhKGwC95` is READY at https://company-001-2dzz08ksx-bhavishyacodzs-projects.vercel.app. Release checks passed, **541 tests passed with 0 failures**, and Vite built successfully in 3.22 seconds.
- No Production promotion, Supabase/database mutation, Testing001 migration or legacy editor change.
- Limitation: responsive URLs are retained, not automatically downloaded into owner-scoped storage. Primary image upload remains manual; remote image hosting availability remains external.



## Follow-up — managed imported image source precedence (19 November 2026)

- Fixed an important `srcset` override: after a source image is uploaded, the editor clears its original remote `srcset`, and the renderer refuses to emit any `srcSet` for a node with a managed `assetId`. This ensures browser responsive selection cannot bypass the owner-scoped uploaded asset.
- Added a regression test proving that managed storage URL takes precedence, while unuploaded images continue to preserve safe responsive candidates.
- Source commit: `ef31028aecdd7191016983784e9aa54105db49f5`.
- Vercel Preview `dpl_8doAuC62mdijDykpHpTEjWixHPdk` is READY at https://company-001-4krpd4pnx-bhavishyacodz-projects.vercel.app/studio. Release checks passed, **541 tests passed with 0 failures**, and Vite build completed successfully.
- No Production promotion, Supabase/database mutation, Testing001 migration or legacy editor change. Automated remote asset ingestion remains out of scope; image upload remains manual.


## 2026-11-19 continuation — managed responsive image source fix

- Fixed imported-image rendering so a managed `assetId` resolves to the owner website's uploaded storage URL without also emitting the original remote `srcSet`. This prevents browsers from selecting a remote responsive candidate after the user has uploaded the image into managed storage.
- Updated the imported website editor's image-upload normalization to remove both the old `src` and `srcSet` after a successful upload.
- Added a regression test asserting that managed images render from their resolved storage URL and do not retain the original remote `srcSet`.
- Source/test commits: `bbb67f6cc6d37dcb6bc74e673e787aa615180d14`, `b12ac61a2c9e2da0b3b7a2e2254ddf33d27a8729`, `ef31028aecdd7191016983784e9aa54105db49f5`.
- Preview deployment: `https://company-001-4krpd4pnx-bhavishyacodzs-projects.vercel.app/studio` — deployment `dpl_8doAuC62mdijDykpHpTEjWixHPdk`, state READY, source commit `ef31028aecdd7191016983784e9aa54105db49f5`. Build log confirms 541 tests passed, 0 failed, followed by successful Vite production build and deployment.
- No Production deployment, Supabase mutation, migration, or legacy template/editor change was made.
- Known scope limits remain: original external images are not automatically downloaded; users still upload/replace assets manually. Arbitrary imported JavaScript and unsupported interactive behaviors are not executed/recreated. This remains a safe HTML/CSS content importer, not a universal pixel-perfect or behavior-identical browser clone. Authenticated draft creation/publish must still be verified against the approved Testing001 environment; the prepared registration migration remains unapplied pending explicit approval.


## 2026-11-19 continuation — imported asset inventory and ownership hardening

- Extended HTML asset inventory to include images that provide only responsive `srcset` candidates. Each inventoried source now records its primary source URL, responsive candidate string, original filename, alt text, source element ID and whether the editor can require an owner upload.
- Imported Website Editor now shows original filename, original source URL, responsive candidates, alt text and managed asset ID beside each image's individually-bound file picker. Upload remains bound to the stable imported node ID; no arbitrary file-selection-order mapping is used. The existing upload normalization still clears remote `src` and `srcSet` after a successful owner-storage upload, so image replacement continues to work through the same explicit image control.
- Fixed the srcset-only gap: such images now count as pending owner uploads, and the runtime's `requireManagedAssets` validation rejects them until an asset ID is assigned. Added regression coverage for inventory, managed-upload validation and source-element rendering.
- Responsive `<source>` elements are inventoried and emit an explicit review warning. Their remote `src`/`srcSet` are not rendered, preventing an unowned picture candidate from bypassing the managed fallback image. Art-direction-specific picture sources are therefore a known fidelity limitation until the editor has a dedicated per-source replacement model.
- Batch upload was reviewed but not introduced: the current backend returns one owner-scoped asset per upload, while deterministic matching of multiple files requires a verified original-filename/asset manifest contract. The safe current workflow is one explicit file picker per stable image node, not positional batch mapping.
- External image downloads remain unsupported. No server-side URL fetching/proxy was added; this avoids SSRF and untrusted remote-content risks.
- Source/test commits in this checkpoint: `d1add24e9e45942b8122940064c2621b92cb9e5d`, `09c0c04e74da9847eea87cd0bc081e751f0b14e7`, `20a9bff95feb70c84e596d5113c44bcbd916bd8e`, `13b3c4c481942d589055da833d77ae3eef79b54b`, `0b6193935f99013ccafbf87ff6fb539587d8df89`, `a19690c06093433f08719184193cededf3cce248`, `728910673cc9bf1e18d615cc1e23a9aa64602c22`, `1d2423f3a4161c811d4b5619fe9af25db0aa4488`, `7d2cb559571cb03cb22d1d2abbf8964be7003eea`, `aa592645c5dc354e86a07886aa5311ccd59d5ccf`, `8fe8f516f9c1416e726fe382a50115710d4fb966`.
- Verification status at this documentation update: new regression tests are committed but have not yet been observed running in a Vercel build. Full release checks, Site Studio suite, Vite build, Preview deployment and deployment-log inspection remain pending. Do not treat code-level checks as authenticated Testing001 lifecycle verification.
- No migration was applied; `20261119130000_register_imported_website_template_release.sql` remains prepared only. No Supabase, auth, RLS, storage configuration, Production data, Production deployment, legacy editor or existing template implementation was changed.


## Verification result — responsive asset ownership Preview (19 November 2026)

- Vercel Preview deployment `dpl_5nY8A7Vk4d7aNzPjTmWRd9XkQBsE` is **READY** for branch `work/bhavishya-residences-template-20261119`, source commit `9d24d03339f7587463c2bf8651eca842ea5df3b7`.
- Preview URL: https://company-001-5cvjyrzfa-bhavishyacodzs-projects.vercel.app/studio
- Vercel build events confirm `npm run test:release` completed with all **5/5 theme-isolation release checks passed**; `npm run test:site-studio` completed with **544 passed, 0 failed** (up from 541 before this follow-up); `npm run build` completed successfully. Vite transformed 1,733 modules and built in 4.40 seconds.
- The increase from 541 to 544 includes the three added importer regressions: srcset-only asset inventory, managed-upload enforcement for responsive-only images, and suppression of unowned `<source>` URLs.
- This verifies automated code tests and the Vercel build only. It does not verify authenticated Testing001 create/save/reopen/publish, real storage upload, or visual parity across physical desktop/mobile browsers. No database mutation was made to obtain these results.
- No Production promotion or deployment. The prepared package-release migration remains unapplied. No GitHub Actions or CircleCI were used.


## Corrected implementation status — 19 November 2026

The HTML importer is no longer analyzer-only. The current branch includes the safe HTML analyzer, scoped CSS compiler, intermediate document compiler, registered `tpl_imported_website_v1` package, imported-tree React renderer, field-based editor, workspace import flow, and shared revision-aware draft/save/publish integration. See `docs/SITE-STUDIO-HTML-CONVERSION-ENGINE.md` for the current architecture and exact limitations.

Latest Preview: `dpl_5nY8A7Vk4d7aNzPjTmWRd9XkQBsE`, READY at https://company-001-5cvjyrzfa-bhavishyacodzs-projects.vercel.app/studio, source `9d24d03339f7587463c2bf8651eca842ea5df3b7`; release checks 5/5, Site Studio tests 544/544, Vite build passed. This is automated verification only, not authenticated Testing001 lifecycle or visual-fidelity certification.

The package registration migration `supabase/migrations/20261119130000_register_imported_website_template_release.sql` remains unapplied and requires explicit user approval before Testing001 is changed. Do not apply it without that approval. Remaining acceptance work: approved Testing001 registration, signed-in create/upload/save/reopen/preview/publish verification, browser/device QA, screenshot fidelity comparison, picture art-direction editing and a verified batch-upload contract. No Production changes, no legacy editor changes, and no GitHub Actions/CircleCI.


## Picture art-direction asset replacement — 19 November 2026

- Imported `<source>` elements nested in `<picture>` now receive their own stable-node image upload control in Imported Website Editor.
- A source candidate upload writes an owner-scoped asset ID to that exact source node and removes its unowned remote `src`/`srcset` values. The renderer resolves the managed asset as the source element's `srcSet`, while preserving safe `media` and image MIME `type` descriptors.
- Pending-upload counting and save/publish validation now include picture source candidates as well as fallback `<img>` elements. Unowned source URLs remain suppressed.
- Added two regression tests covering managed picture-source validation/rendering and media/type descriptor preservation.
- Preview deployment: `dpl_C2BTD6w2yGnBryyyt5LvpA3shQXP`, READY at https://company-001-enywpw5v5-bhavishyacodzs-projects.vercel.app/studio, branch `work/bhavishya-residences-template-20261119`, source commit `15044920bd599be97178d682c577a4fc1b209240`.
- Vercel build logs confirm release checks 5/5 passed, Site Studio tests **546 passed / 0 failed**, and Vite production build succeeded (1,733 modules; 5.79 seconds).
- Automated verification only; authenticated Testing001 lifecycle, real owner-storage upload, and browser/device visual QA remain unverified. No migration applied, no Supabase mutation, no Production deployment, no legacy editor changes, and no GitHub Actions/CircleCI.


## Status correction — picture source replacement is now implemented

The earlier notes above describing picture art-direction source editing as unavailable are historical and superseded by the 19 November 2026 implementation recorded in `docs/SITE-STUDIO-HTML-CONVERSION-ENGINE.md`. Picture `<source>` nodes now have stable-node owner-upload controls, managed asset rendering, media/type preservation, pending-upload checks and regression coverage. The remaining image-management gap is a deterministic, safe multi-file batch-upload contract; individual image and picture-source upload controls are supported.

Latest Preview for this implementation: `dpl_C2BTD6w2yGnBryyyt5LvpA3shQXP`, READY at https://company-001-enywpw5v5-bhavishyacodzs-projects.vercel.app/studio, source `15044920bd599be97178d682c577a4fc1b209240`; release checks 5/5, Site Studio tests 546 passed / 0 failed, Vite build passed.


## Latest importer continuation checkpoint — 19 November 2026

- Rechecked Vercel deployment `dpl_C2BTD6w2yGnBryyyt5LvpA3shQXP`: READY, branch `work/bhavishya-residences-template-20261119`, source commit `15044920bd599be97178d682c577a4fc1b209240`.
- Preview: https://company-001-enywpw5v5-bhavishyacodzs-projects.vercel.app/studio
- Confirmed release checks 5/5, Site Studio tests 546 passed / 0 failed, Vite build succeeded.
- Earlier 544-test records are historical; picture art-direction implementation is included in this 546-test deployment.
- No new application source change, migration, Supabase mutation, Production deployment, or legacy editor change was made in this continuation. Testing001 registration and authenticated lifecycle remain blocked pending explicit approval for the prepared migration. Browser/device visual QA remains unperformed because no browser automation capability is available in this workspace.
- Safe multi-image batch upload remains deferred until a deterministic explicit file-to-node mapping contract is designed and tested; the existing per-node uploads remain supported.


### 19 Nov 2026 — imported CSS resource security review
- Hardened `scoped-css-compiler.js`: every CSS declaration containing `url(` is removed and warned, preventing imported CSS from initiating arbitrary browser-side remote/local resource fetches, including font-face sources.
- Added regression coverage for remote HTTPS, protocol-relative, relative cursor and external font URLs.
- Commits: `0a2590f`, `d93fc73`, regex corrections `9824ea5` / `947950a`, and documentation `2ac8325`.
- This is a deliberate safe-subset trade-off: CSS background images and external fonts need a future owner-managed asset mapping path.
- Tests have not been executed in this connector session. Confirm the Vercel Preview build for the latest branch commit before treating the hardening as runtime-verified.
- No migration, Supabase write, Production deployment, legacy editor change, or protected branch change.


### Imported CSS resource hardening — 19 Nov 2026
- The CSS compiler now removes declarations containing ordinary CSS `url(...)` references and CSS-escaped resource-function attempts, preventing imported stylesheet declarations from initiating arbitrary browser-side resource requests.
- The HTML analyzer's inline-style parser and the runtime's document validator apply the same URL/escape rejection. This closes the separate inline-style path as well as stylesheet declarations.
- Regression coverage was added for remote HTTPS, protocol-relative, relative, CSS-escaped resource functions, and inline-style injection.
- Deliberate fidelity trade-off: CSS background/mask/cursor images and external font URLs are not retained. They require a future explicit owner-managed asset mapping flow.
- Code/test commits: `0a2590f`, `d93fc73`, `9824ea5`, `947950a`, `6f95316`, `76db483`, `5afa861`, `6ee566e`, `c179f40`, `13f109c`.
- Verification status: source changes committed to the Preview work branch. A Preview build is being run against the latest source commit; passing build logs are required before calling these changes verified.
- No Production deployment, database/Supabase mutation, migration, or legacy editor change.


### Preview verification checkpoint — 19 Nov 2026
- Latest source commit built: `9e6bedba16ca225a4b6e2c8cae1e2e82496e7fbd` on `work/bhavishya-residences-template-20261119`.
- Vercel Preview deployment: `dpl_BvJpaQ11RPNe9yZ7MQ6z3oKxKLLp`, URL `https://company-001-cb2co83w8-bhavishyacodzs-projects.vercel.app/studio`, state READY.
- Vercel build log confirms Site Studio Node test suite completed with `fail 0`; Vite production build completed successfully and Vercel reports deployment READY.
- Regression cases visible in the build log include: imported inline-style URL rejection, picture source owner-managed asset behavior, responsive image validation, SVG safety, and existing editor/draft contracts.
- No browser/device interaction QA or authenticated Testing001 create/save/reopen/publish cycle is claimed.
- The imported package release row is still absent from Testing001 and its registration migration remains unapplied. This is an explicit-approval gate; no database write was performed.
- Next validation phase: run the user's actual supplied HTML/CSS through the importer, compare output against source, fix fidelity gaps, and repeat the regression/build cycle. The user will supply that source after this foundation checkpoint.


## Maison Velour acceptance source — 19 November 2026

The first supplied customer-style source was the full Maison Velour patisserie HTML/CSS page. The importer supports its semantic sections, anchor navigation, scoped ordinary CSS, theme variables, grid/flex layout, gradients, cards, and responsive media rules. Google Fonts remains external and is not fetched; all eight Unsplash images require owner-managed uploads before saving; form JavaScript is intentionally not executed and the form needs a real Site Studio action mapping. The form's native label associations, required flags, and textarea row count were previously dropped; they are now retained by the analyzer, validated by the imported-tree runtime, and mapped to React attributes. Regression tests were added.

Preview verification: deployment `dpl_8cbS8RzAcY7LR1vZgSSNNK2rX1zV` READY, source commit `0a05014be658ee9f9986576a42000782a2b27f69`, 551 Site Studio tests passed / 0 failed, Vite build succeeded. This is automated verification, not proof of actual signed-in conversion or visual parity. The page has not been imported into an authenticated user draft in this session. No database migration or Production change was made.

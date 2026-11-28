# Site Studio HTML Conversion Engine

## Purpose

The HTML importer is an isolated, registry-backed Site Studio package pipeline. It accepts pasted HTML and supplied CSS, converts supported source into a bounded JSON document tree plus package-scoped CSS, renders that document through a safe React renderer, exposes supported fields in an imported-site editor, and routes draft/save/publish through the existing Site Studio lifecycle.

It is a practical safe importer for a documented HTML/CSS subset. It is **not** a browser engine, arbitrary JavaScript runtime, remote asset crawler, or guarantee of pixel-identical conversion for every website.

## Current implementation

### Source intake and analysis

- `src/site-studio/importer/HtmlWebsiteImporter.jsx` provides the authenticated workspace import flow.
- `src/site-studio/importer/html-source-analyzer.js` parses supplied source with browser `DOMParser`; source scripts are never executed.
- Input is bounded to 1.5 MB, 12,000 nodes and 48 levels of nesting.
- A safe element/attribute allowlist retains semantic layout, text, links, forms/controls as inert content, images, responsive source metadata, common inline SVG, and safe inline styles.
- Dangerous embedded elements (scripts, iframes, objects, embeds, applets and base elements) are excluded. Unknown custom-element wrappers become neutral containers so supported descendants remain available, with an explicit unsupported-element warning.
- Metadata, inline stylesheets, external stylesheet references, assets, forms and interactive controls are inventoried.
- Image inventory includes srcset-only images, source URL, responsive candidates, filename, alt text and source element ID.

### CSS compilation

- `src/site-studio/importer/scoped-css-compiler.js` compiles supported CSS into a template-root scope.
- Supports ordinary selector scoping, nested `@media`, `@supports`, `@container`, `@layer`, keyframe blocks and `@font-face` declarations with conservative handling.
- Custom-element type selectors are rewritten to match neutral imported wrapper markers.
- Unsafe declarations and unsupported at-rules/selectors are removed or reported as warnings.
- `src/site-studio/importer/safe-import-rules.js` centralizes the safe inline-style property allowlist shared by analysis and runtime validation.
- This is intentionally a conservative compiler, not a complete standards-compliant CSS parser. Complex selector grammar, advanced at-rules, CSS nesting, imports, remote font/resource fetching and some CSS features may require manual adjustment.

### Intermediate document and package

- `src/site-studio/importer/html-import-compiler.js` combines analysis and CSS compilation into a stable-ID document tree, CSS source, editable-field inventory, asset inventory, interaction inventory and warnings.
- The registered package is `tpl_imported_website_v1`:
  - `src/site-studio/packages/imported-website/manifest.js`
  - `src/site-studio/packages/imported-website/default-document.js`
  - `src/site-studio/packages/imported-website/imported-website.css`
- The package is registered in `src/site-studio/packages/registry.js` with its own renderer and editor. It does not replace or mutate Serene Studio, Solstice Roastery, Bhavishya Residences, or the legacy editor.
- The document is JSON data. Imported markup is not injected as arbitrary HTML and source JavaScript is not evaluated.

### Rendering and editing

- `src/site-studio/renderer/imported-tree-runtime.js` validates imported trees, URLs, responsive image candidates, SVG attributes and inline styles; it maps approved attributes to React properties.
- `src/site-studio/renderer/ImportedWebsiteRenderer.jsx` renders the allowlisted tree and re-compiles scoped CSS for the imported package.
- `src/site-studio/editor/ImportedWebsiteEditor.jsx` exposes detected text nodes, link destinations, image alt/title values, supported inline styles, page title and page CSS. Supported field changes update the live preview.
- Image controls are attached to stable document node IDs. A successful upload stores an owner-scoped asset reference and removes the original remote src/srcset from that image. Responsive-only image references are included in pending-upload validation.
- Unowned remote `<source>` candidates are not rendered. Picture art-direction `<source>` nodes have individual stable-node upload controls; their owner-managed asset, `media` condition and safe image MIME `type` are preserved.
- This is field-based editing; it does not yet provide click-anywhere selection/editing or a full visual layout editor for every imported node.

### Draft and publish integration

- `SiteStudioWorkspace.jsx` exposes the import flow and connects the resulting document to the existing registered-template draft service.
- The package uses the same draft identity, owner-scoped storage, revision-aware save path and publish workflow as other registered packages.
- The code path is integrated, but authenticated Testing001 create/save/reopen/publish and real storage upload have not been certified in a signed-in browser.
- The package release registration migration at `supabase/migrations/20261119130000_register_imported_website_template_release.sql` was applied to **Testing001 only** with user approval on 19 November 2026. The exact release row is now deactivated (`is_active = false`) as part of the importer archive. Production was not targeted.

## Security and fidelity boundaries

- Never execute imported scripts, inline event handlers, arbitrary HTML, eval, or untrusted React code.
- Never fetch arbitrary source URLs from the server or add a remote-image proxy; doing so creates SSRF and untrusted-content risks.
- External stylesheets must be pasted/provided as CSS source; stylesheet URLs are inventoried but not fetched.
- Images must be uploaded through the owner-scoped asset workflow before saving/publishing. External image downloads are not automatic.
- Imported forms and controls are inert unless separately mapped to supported Site Studio callbacks. No successful submission may be implied without a real callback.
- Unsupported source behavior and CSS must be represented as warnings rather than silently treated as recreated.
- Do not claim pixel-identical output without screenshot comparisons at defined desktop, tablet and mobile viewport sizes.

## Automated verification recorded

Latest verified Preview build (19 November 2026):
- Deployment: `dpl_C2BTD6w2yGnBryyyt5LvpA3shQXP`
- URL: https://company-001-enywpw5v5-bhavishyacodzs-projects.vercel.app/studio
- Branch: `work/bhavishya-residences-template-20261119`
- Source commit: `15044920bd599be97178d682c577a4fc1b209240`
- State: READY (rechecked directly against Vercel)
- Release checks: 5/5 passed
- Site Studio tests: 546 passed, 0 failed
- Vite build: succeeded (1,733 modules, 5.79 seconds)

These are automated test/build results only. They do not certify authenticated Testing001 lifecycle, storage upload, cross-device browser behavior, or visual parity.

## Remaining acceptance work

1. Obtain explicit approval before applying the package registration migration to Testing001.
2. After approved registration, verify signed-in import, draft creation, image upload, save, reload, edit, private preview and publish with the permitted Testing001 environment.
3. Add browser-level tests for the importer and editor, including error and recovery paths.
4. Compare representative source/import screenshots at desktop, tablet and mobile sizes; fix measured differences in the supported subset.
5. Determine and test a safe deterministic multi-image upload contract before implementing batch upload.
6. Expand CSS/HTML fixtures for real templates and document unsupported constructs.
7. Re-run release checks, the full Site Studio suite and Vite build after any code changes; deploy Preview only and record the exact source commit.

## Environment and release rules

- Work only on `work/bhavishya-residences-template-20261119` unless a new isolated branch is explicitly chosen.
- Preview only. Never merge or promote to Production as part of this work.
- Do not modify Production Supabase, Production auth, RLS, storage, migrations, data or deployment.
- Testing001 is the only permitted backend environment for separately approved Preview work.
- No GitHub Actions or CircleCI.
- Keep existing templates and the legacy template/editor system unchanged.


## Picture art-direction asset replacement — 19 November 2026

- Imported `<source>` elements nested in `<picture>` now receive their own stable-node image upload control in Imported Website Editor.
- A source candidate upload writes an owner-scoped asset ID to that exact source node and removes its unowned remote `src`/`srcset` values. The renderer resolves the managed asset as the source element's `srcSet`, while preserving safe `media` and image MIME `type` descriptors.
- Pending-upload counting and save/publish validation now include picture source candidates as well as fallback `<img>` elements. Unowned source URLs remain suppressed.
- Added two regression tests covering managed picture-source validation/rendering and media/type descriptor preservation.
- Preview deployment: `dpl_C2BTD6w2yGnBryyyt5LvpA3shQXP`, READY at https://company-001-enywpw5v5-bhavishyacodzs-projects.vercel.app/studio, branch `work/bhavishya-residences-template-20261119`, source commit `15044920bd599be97178d682c577a4fc1b209240`.
- Vercel build logs confirm release checks 5/5 passed, Site Studio tests **546 passed / 0 failed**, and Vite production build succeeded (1,733 modules; 5.79 seconds).
- Automated verification only; authenticated Testing001 lifecycle, real owner-storage upload, and browser/device visual QA remain unverified. No migration applied, no Supabase mutation, no Production deployment, no legacy editor changes, and no GitHub Actions/CircleCI.


## Security hardening checkpoint — CSS resource loading

- A code review found that the CSS compiler rejected dangerous URL schemes but still retained ordinary remote `url(https:...)`, protocol-relative, and relative resource references. Those declarations could cause a visitor's browser to fetch resources outside the owner-managed Site Studio asset pipeline.
- `src/site-studio/importer/scoped-css-compiler.js` now removes every CSS declaration containing `url(` and emits the existing `unsafe_css_declaration_removed` warning. This also applies to `@font-face` sources and CSS cursor/mask/background resources.
- Added a regression test covering remote, protocol-relative, relative, and font URL references.
- Trade-off: CSS background images and external fonts are not preserved by this safe subset; they must be represented as managed assets or explicitly reconstructed. This is intentional until a safe CSS-asset mapping workflow exists.
- GitHub commits: `0a2590f` (compiler hardening), `d93fc73` (regression coverage), `9824ea5` and `947950a` (regex correction).
- Execution status: source and test were committed to the Preview work branch. This connector session cannot execute the repository's Node test suite locally. A new Vercel Preview build must be checked for the exact latest commit before this change is called verified.
- No database migration, Supabase mutation, Production deployment, legacy editor change, or protected branch change was made.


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


## Maison Velour source audit — 19 November 2026

- First supplied real-world acceptance source: Maison Velour artisanal patisserie landing page.
- Source structure includes announcement bar, sticky navigation, hero, about/statistics, three offering cards, three-image gallery, testimonials, contact details, enquiry form and footer; CSS includes theme custom properties, gradients, grid/flex layouts, card treatments and a mobile breakpoint.
- Expected safe-subset preservation: semantic sections and content tree, ordinary scoped CSS and media rules, local anchor navigation, supported inline styles and remote image references in the initial preview.
- Known fidelity constraints identified from this source:
  - Google Fonts stylesheet URL is inventoried but not fetched; the named font families need a managed font-asset path or supplied local font files.
  - Eight remote image references require individual owner-managed uploads before save/publish. The importer does not download arbitrary remote resources.
  - Form JavaScript is never executed and controls remain inert in the preview until a platform action is mapped.
  - Before this audit, the analyzer dropped label `for`, boolean `required`, and textarea `rows` attributes. These are now retained as safe native attributes, validated by the imported-tree runtime, and rendered with the correct React property names.
- Regression tests added for imported label associations, required flags and textarea row counts. These code changes are on the Preview work branch; they require a fresh Preview build before they are considered deployment-verified.
- No Testing001 migration or database mutation was performed. No Production or legacy editor changes were made.


## Archive status — 19 November 2026

The HTML-to-Site-Studio importer is **paused and hidden** until the user decides to resume it after a few months.

- Removed the importer entry point, gallery action and importer screen route from the authenticated Site Studio workspace.
- New imported-site creation is explicitly blocked at the workspace boundary.
- Deactivated only the `tpl_imported_website_v1` version `1.0.0`, schema version `1` release row in Testing001 (`vctyqqzedytovfsayqae`).
- Preserved importer source, package manifest/default document, renderer, editor, tests, migration and this architecture document in the repository. The package remains registered so existing imported drafts can still be rendered and reopened; do not remove it from the registry while such drafts may exist.
- No imported drafts, project rows, uploaded assets or user data were deleted.
- No Production Supabase project, Production branch/deployment, legacy template/editor, Simple Editing or Advanced/Professional Editor was changed.

**Resume procedure:** review this archive note, inspect the current importer code and tests, re-enable the Testing001 release only after fresh validation, restore the workspace entry points, then run release tests/build and deploy a new Vercel Preview. Do not reactivate Production as part of resumption without a separate explicit release decision.

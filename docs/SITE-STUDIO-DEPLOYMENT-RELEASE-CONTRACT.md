# Site Studio Deployment & Visual Release Contract

**Status:** required for every Site Studio or template-factory Preview deployment.
**Scope:** the rebuilt Site Studio, registered template packages, Company-001 shared application shell, editor workspaces, previews and published-site renderer.
**Production boundary:** this contract does not authorize production deployment, production database changes, or changes to `main`.

## 1. Release principle

A passing JavaScript test suite or successful Vite build is not sufficient evidence that a release is visually safe. Every candidate must pass source-level theme-isolation checks, package contract tests, release invariants, and visual checks on the exact commit being deployed.

## 2. Theme ownership and isolation

- The Company-001 platform uses the approved light cream, white and periwinkle visual system.
- The light platform theme applies to the Company homepage and authenticated platform surfaces. The homepage must not silently opt out and fall back to the legacy dark base theme.
- Each registered template owns its own visual root and package stylesheet.
- Site Studio design tokens must be scoped to `.studio-app`; Serene Studio tokens must be scoped to `.serene-studio`; other packages must scope their tokens to their own renderer root.
- Template styles must not define global `:root`, `html`, `body`, universal theme rules, or unscoped element styling that changes the platform shell.
- Platform shell styles must not override descendants inside a live template preview or published renderer.
- Each renderer must set its own foreground, background, typography and control styling on its root.
- A template must not change the theme of the homepage, account screens, dashboard, gallery, another template, or any editor workspace.

## 3. Mandatory visual routes

Inspect the exact Preview deployment at desktop and mobile widths:

1. Company homepage while signed out.
2. Login and account/profile surfaces.
3. Organizer dashboard and My Sites.
4. Site Studio template gallery.
5. Template preview before draft creation.
6. Simple Editing and its live preview.
7. Advanced Visual Editing and its canvas.
8. Professional Editing and its canvas.
9. Private site preview.
10. Published public site for every active template package.

For each route, verify background, foreground contrast, cards, navigation, form controls, buttons, empty/loading/error states, responsive overflow and browser color-scheme behavior.

## 4. Template package checks

For every active package:

- Manifest and default document validate.
- Renderer root exists and owns its background and foreground.
- Package CSS is scoped to that root.
- No package stylesheet leaks global theme tokens or selectors.
- Editor preview, private preview and published rendering use the same registered renderer and package version.
- A package's colors remain independent from the platform shell and all other packages.

## 5. Automated release gates

The exact candidate commit must pass, in order:

1. `npm run test:release` including `check-site-studio-theme-isolation.mjs`.
2. `npm run test:site-studio`.
3. `npm run build`.
4. Visual desktop and mobile review of the mandatory routes above.
5. Confirm the tested commit SHA exactly matches the Preview deployment SHA.

A failed or skipped gate blocks deployment. Do not weaken a test merely to make a build pass. If a test assertion is stale, prove the implementation is correct before updating the assertion.

## 6. Change isolation

- Deployment-only work must not modify editor behavior, document models, template renderers, manifests or persistence.
- Editor work must be committed and tested separately from deployment configuration work whenever practical.
- No unrelated refactor is allowed as part of a deployment retry.
- Do not change production `main`, production Worker, production Supabase, migrations, RLS, auth, storage or production data during Preview work.
- Preview deployment is permitted only from the approved working branch and only after all release gates pass.

## 7. Regression response

If a global visual regression appears:

1. Stop further deployments and editor feature work.
2. Identify the winning CSS selector and stylesheet import order.
3. Trace the selector to the commit that introduced or changed it.
4. Fix the narrowest owning stylesheet; do not add broad `!important` patches as a substitute for isolation.
5. Add a regression assertion to the automated release gate.
6. Re-run all release gates and repeat the visual route review.

## 8. Mandatory development rules for the rebuilt template system

These rules apply before implementation begins, not only when a deployment is requested.

- Read `docs/SITE-STUDIO-TEMPLATE-FACTORY.md`, this release contract, and the relevant package/document/persistence contracts before changing Site Studio or a template package.
- Treat the rebuilt registry-driven template factory as the source of truth. Do not reintroduce dependencies on the archived legacy template/editor system.
- Keep platform shell, Site Studio chrome, each template renderer, and each editor workspace visually isolated. Never use global theme selectors or package CSS that can alter `html`, `body`, `:root`, the platform shell, or another package.
- Preserve the approved Company-001 light platform appearance. A template may use its own palette only inside its registered renderer root; template palette values must never become platform-wide theme values.
- Any change to package identity, manifest fields, document schema, renderer/editor props, theme tokens, CSS ownership, asset handling, save/publish behavior, or preview/public rendering must update the owning contract and its tests in the same change.
- Do not claim the factory or a template is reusable merely because one package works. Verify every active package against the shared contract and test package-specific differences explicitly.
- Keep feature work, bug fixes, test-only corrections, documentation changes, and deployment-only changes clearly separated. A deployment retry must not be used as an opportunity for unrelated editor or template reconstruction.
- Never change a test expectation just to obtain a green build. First establish whether the implementation or the assertion is wrong; preserve behavioral coverage.
- Before marking work complete, report exactly what files and behaviors changed, what tests actually ran, what was only source-reviewed, and what visual/browser checks remain outstanding.

## 9. Theme and visual regression record — 12 November 2026


The Company homepage root uses `.app.platform-ui.company-home-mode`. The platform theme stylesheet previously excluded `.company-home-mode` from its light-theme selectors, allowing the legacy dark base styles in `src/styles.css` to remain active on that route. The dark global base stylesheet itself was unchanged from the 31 October 2026 version; the theme opt-out was the route-specific reason the homepage did not receive the approved light platform theme.

Correction on the working branch:

- Removed the `.company-home-mode` exclusion from `src/company-brand-colors.css`, so the homepage receives the approved light theme.
- Scoped Site Studio tokens to `.studio-app`.
- Scoped Serene Studio tokens to `.serene-studio`.
- Added `scripts/check-site-studio-theme-isolation.mjs` and wired it into `npm run test:release`.

These are source changes only until the complete release gates and Preview visual review have been run. Do not infer visual QA or deployment success from the source edits alone.

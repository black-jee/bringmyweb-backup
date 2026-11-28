# Serene Studio — First Package Specification Reconciliation

**Package:** tpl_serene_studio_v1  
**Display name:** Serene Studio  
**Package version:** 1.0.0  
**Document schema label:** 1.0.0 (product-facing semantic label); **canonical manifest/database `documentSchemaVersion` / `schema_version`:** integer `1`.  
**Status:** Product brief accepted; implementation contract reconciliation in progress.  
**Isolation:** New declarative engine only. No legacy renderer, CSS, template components, provisioning RPCs or dashboard state.

## 1. Product decision

Serene Studio is accepted as the first new template package. It targets appointment/enquiry-driven local services and independent studios. The visual direction is cream, white, lavender and periwinkle with Plus Jakarta Sans headings and Inter body text. Its nine sections and required/optional visibility rules are defined by the approved product brief supplied on 2026-11-10.

The package may now be built after the shared package/document/component contracts are reconciled. This does not authorize a database migration, deployment, Testing001 operation or Production operation.

## 2. Contract normalization

The supplied example is a product-level example, not yet a valid persisted site document under the canonical engine envelope. Do not store it verbatim.

Canonical engine document shape remains:
- site: title, description, package-approved theme tokens and brand asset references.
- sections: ordered section instances with id, type, and props; enabled state and layout data must be represented only where the canonical section schema allows them.
- registration: reserved for event registration fields only. It must not be overloaded for the website enquiry form.
- metadata: optional allowlisted editor metadata only.

Package identity (package_id, package_version, integer schema_version) remains authoritative in database columns. The package document may expose a renderer-facing semantic schema label only if its exact mapping to the integer database version is frozen. The sample's top-level schemaVersion string, templateId, packageVersion, meta, and theme are normalized into the canonical envelope by package tooling; they are not accepted as an alternate persisted envelope.

## 3. Canonical section mapping

| Product section | Canonical section type | Stable instance ID | Required | Notes |
|---|---|---|---|---|
| Header & navigation | header | sec_header | yes | Brand name fallback; generated anchor links |
| Hero | hero | sec_hero | yes | Required image reference must be supplied before publish |
| About | about | sec_about | no | Optional image; highlights bounded to 3 |
| Services | services | sec_services | yes | 1–12 items |
| Gallery | gallery | sec_gallery | no | 1–12 images while enabled |
| Testimonials | testimonials | sec_testimonials | no | 1–6 items while enabled |
| Contact info | contact_info | sec_contact_info | yes | Address, phone, email, hours |
| Enquiry form | enquiry_form | sec_enquiry | yes | Lead capture, not event registration |
| Footer | footer | sec_footer | yes | Social URLs allowlisted |

The package manifest must use the canonical manifest envelope in SITE-DOCUMENT-AND-PACKAGE-CONTRACT.md (packageId, packageVersion, documentSchemaVersion, rendererCompatibility, sections, themeTokens, assetPurposes, registration, manifestFormatVersion). The supplied second JSON block is a product-level section inventory and must be translated into that envelope; it is not a competing manifest format.

## 4. Enquiry form is not registration

The sec_enquiry visitor form is a general business lead/enquiry capture flow. It is not the existing event-registration workflow and must not write to public.registrations, reuse event registration fields, or use payment-evidence storage.

Before implementing form submission, define a separate privacy-minimized enquiry data contract and authorization boundary. At minimum:
- Store only configured form fields and server metadata required to route/respond to the enquiry.
- Scope every enquiry to the site/event owner and immutable published site version that rendered the form.
- Public submission must use a dedicated rate-limited Edge Function and server-side validation against the current published package/version.
- Organizer reads must be owner-authorized and must not grant access to event participants or payment evidence.
- No public read, list, search or enumeration endpoint.
- Define retention/deletion/export policy and anti-spam controls before database implementation.
- Do not store enquiry messages in registrations.custom_fields.
- No database schema, RPC, Edge Function or deployment is authorized by this reconciliation document.

The product brief's honeypot and in-flight button disable are supplementary only; server-side rate limiting and abuse controls are mandatory. The exact email/phone validation policy must be practical for India and international users, and should not rely on an over-restrictive RFC regex.

## 5. Data-model and schema discrepancies to resolve in package tooling

1. Schema version: package brief uses semantic string 1.0.0; database contract currently models integer schema_version. Freeze a mapping rather than comparing incompatible types.
2. About image alt: document example has imageAlt, but the editing field list does not. Add an optional alt text field when an image is supplied; empty alt is allowed only for explicitly decorative imagery.
3. Hero alt fallback: do not silently auto-fill meaningful alt text from the business name. Require owner-provided descriptive alt text, or an explicit decorative-image setting with empty alt.
4. Gallery alt: require meaningful alt text for informative images. Provide a deliberate decorative toggle if empty alt is supported.
5. Repeater IDs: service/highlight/hour/social IDs must be generated by the editor from a stable safe ID generator; they are not freeform owner text and must be unique within their array.
6. CTA target: replace loosely typed strings with a strict discriminated union: section target, HTTPS URL, mailto, or tel. Section targets must resolve to a currently enabled section. Disallow arbitrary relative paths, protocol-relative URLs and javascript/data schemes.
7. Social URLs: validate HTTPS and platform-specific host allowlists or safe URL policy. Do not permit arbitrary schemes.
8. Enquiry form fields: email optional if phone required / required if phone optional must be an explicit cross-field invariant; at least one reliable contact channel is mandatory.
9. Optional section empty state: enabled gallery/testimonials require minimum item count; editor may keep an invalid in-progress draft with a visible issue, but publish validation must block until resolved or hidden. Do not silently erase or auto-hide user content.
10. Required hero image: default package draft must use an engine-owned immutable starter asset or begin in an explicit incomplete state. Never put invented ast_* strings into a live document as if assets exist.
11. Contact information: phone/email are public business contact data. Provide explicit visibility controls or clearly state they are public when published; no private account details are auto-copied.
12. Testimonials: names, roles and quotes are owner-supplied content. Demo content must be clearly labelled and non-publishable until replaced or confirmed; do not seed fictitious customer claims as real testimonials.

## 6. Rendering and editing behavior

- Desktop/mobile behavior is the visual target, but exact breakpoints and layouts are implemented by trusted local components, not JSON CSS or arbitrary pixel controls.
- Manifest controls use only the engine's static allowlist. All field descriptors map to schema paths.
- Section visibility is represented by the canonical section enabled flag; required sections cannot be disabled or removed.
- Navigation links are derived from enabled sections; no separately editable nav list can become stale.
- Service dropdown options are derived from the same validated services array; no duplicated options are stored in the enquiry form config.
- Layout variants are enumerations in the manifest, not CSS strings.
- Mobile drawer must meet keyboard, Escape, focus return and reduced-motion requirements.
- Form success/error states are UI states; successful submission is reported only after the server confirms storage.

## 7. Asset contract

All ast_* references are opaque identifiers only. The package may declare semantic asset purposes such as brand-logo, hero-image, about-image, service-image, gallery-image and favicon. MIME/size limits are inherited from the private site-assets contract. No external image URL, raw object key, data URI or asset path is accepted.

The required hero image means a starter asset or upload flow must exist before a newly created draft can pass publish validation. Asset delivery remains through site-asset-delivery and only for assets referenced by the current published version.

## 8. Accessibility and visual verification

- Recalculate contrast ratios from exact foreground/background pairs during implementation; do not accept supplied ratios without automated verification.
- Muted lavender text on light backgrounds is not approved solely because it is bold/large; use the contrast checker and fall back to primary text where needed.
- Heading hierarchy, landmarks, skip link, focus indicators, keyboard drawer, reduced-motion behavior and 44px mobile targets are required.
- Verify 360px, 768px and 1440px viewports; test horizontal overflow and form interaction.
- Use real image alt text and semantic buttons/links. Do not use hover as the only way to reveal captions or actions.

## 9. Implementation gates

### May begin now
- Translate the approved section inventory into the frozen manifest envelope.
- Implement package schema and default-document validator.
- Implement the nine trusted section components and responsive rendering in the isolated new renderer.
- Build package preview fixtures using clearly marked demo content and non-production fixture asset IDs resolved by a local test resolver.
- Build generated editor controls from the manifest descriptors.

### Must be designed before form backend implementation
- Separate enquiry storage model, public submission Edge Function, rate limiting, organizer access, retention and deletion.
- Do not couple enquiry capture to event registration or payment evidence.

### Must not happen without separate approval
- Database migration application, bucket creation, Edge Function deployment, Testing001 access, Production changes or public route switch.

## 10. Acceptance for the first package

The package is accepted only when:
- manifest validates against the canonical manifest contract and its SHA-256 is reproducible;
- canonical document validates and contains no alternate envelope keys;
- all nine sections render through the static component registry;
- required/optional section behavior and generated navigation agree;
- service items drive the enquiry dropdown without duplicated state;
- assets resolve only through opaque IDs;
- editor controls are generated from manifest descriptors and use the same validator as save/preview;
- mobile/desktop and accessibility tests pass;
- enquiry form backend remains explicitly out of scope until its separate privacy/security contract is approved;
- no legacy module is imported;
- no Testing001/Production mutation or deployment occurred.


## 11. Separate enquiry backend contract

The dedicated backend/privacy contract is now documented in SITE-ENQUIRY-CAPTURE-CONTRACT.md. It specifies a public POST-only submission boundary, validation against the exact immutable published version, no public read/list endpoint, owner-only access, rate limiting, data minimization and retention decisions. It remains proposed and is not implemented. Retention, delegated access, export and privacy notice decisions remain open.


## 12. Shared validation implementation checkpoint

The isolated foundation now includes:
- src/site-studio/schema/validate-json-schema.js — bounded schema-definition validation and value validation for the agreed primitive/object/array subset.
- src/site-studio/schema/validate-site-document.js — initial package manifest and canonical document validation, duplicate section checks, required section publish checks, editor-path checks, unsafe markup detection and opaque asset-reference checks.
- tests/site-studio/validation.test.js — Node built-in test cases for schema keyword rejection, bounds, unknown properties, manifest descriptors, document root/section rejection, required sections, unsafe markup and opaque asset references.
- package.json exposes test:site-studio.

This is an initial prototype, not a completed validator. The current tests have not been run in a local checkout. Further work is required for recursive asset scanning edge cases, site/registration envelope validation, cross-field rules, section ordering, singleton semantics, canonical manifest hash verification, actual Serene Studio manifest fixtures and renderer integration. No build/test pass is claimed.


## 13. Validator hardening checkpoint

The prototype validator was extended to reject malformed manifest arrays safely, check editor property paths against the declared section schema, require explicit section required flags, reject duplicate singleton sections, recursively inspect nested values for unsafe markup and opaque asset-ID misuse, and detect circular object graphs. Added tests for required sections, nested asset URLs, editor paths and singleton duplication. These tests remain unexecuted; no pass claim is made.


## 14. Serene Studio theme implementation

The first isolated package theme foundation now exists:
- src/site-studio/packages/serene-studio/theme.js exports stable package identity and immutable color/type/radius/layout tokens.
- src/site-studio/packages/serene-studio/theme.css defines package-scoped CSS variables, base typography, focus-visible styles and reduced-motion behavior under the .serene-studio root.
- tests/site-studio/serene-theme.test.js checks package identity and approved palette/layout values.

This is theme infrastructure only. No visual section components, manifest release, asset files, renderer or editor have been completed. Tests have not been executed.


## 15. First visual renderer checkpoint

Implemented on the isolated architecture branch:
- Package manifest: src/site-studio/packages/serene-studio/manifest.js (nine registered section types).
- Default document: src/site-studio/packages/serene-studio/default-document.js.
- Renderer: src/site-studio/renderer/SereneStudioRenderer.jsx.
- Package-scoped styles: src/site-studio/packages/serene-studio/serene-studio.css.
- Standalone preview entry: /serene-studio-preview.html.
- Mobile navigation drawer with Escape handling, focus containment, anchor close and focus return.
- Preview-only enquiry form is deliberately disabled and displays a clear not-yet-connected notice. No fake submission or writes to existing registrations.
- Publish validation rejects empty visible services/gallery/testimonials; optional empty sections can be hidden.

Known gaps before review/deploy:
- No real image assets or asset resolver; hero/about/services visuals are safe CSS placeholders.
- No owner editor/property panel yet.
- Enquiry submission service, anti-spam/rate limiting and secure persistence are not implemented.
- Actual viewport/browser accessibility checks and Node test suite have not run.
- Layout choices, image selection, gallery uploads, testimonial management, service dropdown binding and complete owner-editable field list remain incomplete.

## 16. Preview isolation and deploy gate

Added wrangler.preview.toml with Worker name company-001-preview-test. Root wrangler.toml remains company-001 and is not changed. Added npm run test:site-studio, npm run build:preview (release checks + site-studio tests + Vite build), and npm run deploy:preview (explicit --config wrangler.preview.toml).

Cloudflare Workers Builds should use build command npm run build:preview and deploy command npm run deploy:preview for this branch. Preview environment must supply VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for Testing001 only. This configuration has not been applied to Cloudflare and no deployment has been run. Production Worker and Production Supabase remain untouched.


## 17. Local editor preview and isolation correction

Added /serene-studio-editor.html with a local-state property panel for brand, hero, about, services and contact fields, optional-section visibility toggles, live preview and basic document validation. It explicitly states that changes are not saved; no draft API/database writes exist yet. This is a first editor prototype, not the complete editor spec.

A review of the actual branch exposed a hardcoded Production Supabase client. src/services/supabase/client.js now requires VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and has no Production fallback, while preserving existing exported constants and auth persistence settings. Added tests/site-studio/preview-isolation.test.js to guard against production values and assert preview Worker configuration. The test has not been executed.

Preview deploy script now uses npx --yes wrangler@4 --config wrangler.preview.toml deploy. build:preview gates on release invariants and site-studio tests before Vite build. Cloudflare Workers Builds still must be configured to use Testing001 build variables and the dedicated preview config. No deployment was run.


## 18. Editor and renderer refinements

The editor prototype now supports adding/removing service cards (bounded 1–12), core text/contact editing, optional-section visibility toggles, reset-to-sample and live preview. It remains local-only and does not save drafts. The renderer now exposes separate semantic header, main and footer landmarks, aligns the hero anchor with sec_hero, and retains a single H1 in the hero. Added a validator regression test for null/malformed section entries during publish checks. None of these tests have been executed yet.


## 19. Renderer review — 2026-11-10

The first renderer pass was materially behind the approved product brief. It previously omitted About highlights, contact business hours and gallery item presentation, and the CSS lacked explicit focus-visible treatment and reduced-motion handling. Added basic rendering for highlights/business hours, responsive gallery placeholder cards (not real images), visible keyboard focus, reduced-motion CSS, and a 44px mobile header CTA target. Added renderer contract tests for these expectations.

Remaining known gaps before calling the template specification complete: actual opaque asset resolution (hero/about/service/gallery/logo), actual image alt/asset rendering, full header/hero layout choices and CTA target mapping, testimonials rating/role display, WhatsApp/social links, full service metadata mapping, real enquiry submission and server validation, all editor property controls, persisted draft integration, font loading strategy, mobile/tablet visual QA, axe/Lighthouse audit. Gallery placeholder is explicitly not an image implementation. Tests are written but have not been run in a project runtime.


## 20. Editor prototype expansion — 2026-11-11

Expanded the local-only editor controls to include the hero eyebrow and CTA label, service labels, gallery caption/alt-text placeholders, testimonial quote/name/role fields, and footer tagline/copyright. The renderer now displays testimonial roles and uses the edited header brand in the footer. Added editor contract tests. Gallery controls still create placeholders only; no upload or asset resolver exists. Draft changes remain in component memory and are not persisted. There is no save, publish, enquiry submission, or server integration in this prototype.

The editor remains a review prototype, not the production-ready authoring experience. Runtime compilation/tests remain unverified because no project execution environment is connected to this work session.


## 21. Persistence identity reconciliation — 2026-11-11

The canonical package contract resolves the schema identity: Serene Studio may display the semantic label `1.0.0` in product documentation, but the manifest and adapter use integer `documentSchemaVersion: 1`, matching `public.site_package_releases.schema_version`, `site_drafts.schema_version` and `site_versions.schema_version`. The database column is not a semver string. Package version remains the immutable string `1.0.0`. The implementation manifest must therefore expose integer schema version 1; tests must assert this mapping and reject a string schema version at the persistence boundary.

This is a documentation reconciliation only. No runtime code, database or deployment was changed by this entry.

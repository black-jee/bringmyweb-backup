# Lumen Folio — Source Intake & Learning Record

**Date:** 19 November 2026  
**Source:** User-supplied standalone HTML, Tailwind CDN, inline SVG and JavaScript  
**Intended creator identity:** Bhavishya Namdeo  
**Working branch:** `work/bhavishya-residences-template-20261119`  
**Status:** Native package and contextual editor exist; Lumen Folio editability/upload improvements are in progress. Automated verification and authenticated customer QA for this update are pending.

## 1. Template identity and design intent

- Template name: **Lumen Folio**
- Category: **Portfolio & Creators**
- Intended use: independent designer, developer, creative studio or consultant portfolio.
- The supplied document's Aarav Mehta identity is sample copy. Use **Bhavishya Namdeo** as the requested creator identity in the adapted starter content; do not retain Aarav Mehta's name, email, domain, phone or social identity as real user details.
- Visual language: warm alabaster canvas, charcoal typography, indigo accent, fine stone borders, rounded pill controls/cards, restrained motion and strong typographic hierarchy.
- Fonts: Inter body, Plus Jakarta Sans display, JetBrains Mono metadata.
- Original source uses Tailwind CDN. Native Site Studio implementation must use scoped package CSS and must not load Tailwind CDN or inject global styles.

## 2. Source section inventory

1. Sticky minimal header: brand, Work/Services/Contact anchors, Book a Call CTA.
2. Hero: availability badge, two-line headline, bio, selected-work CTA, copy-email interaction.
3. Selected Work: asymmetric two-column grid of four project cards; each card has a 16:10 inline SVG artwork, category, title, description and arrow action.
4. Services: three capability cards, each with three bullet points.
5. Client proof: three metrics (40+ Shipped, 2–4 Weeks, Direct 1:1).
6. Contact footer: headline, supporting text, email CTA, WhatsApp CTA, social links and copyright.

There are no supplied local image assets. Project artwork is authored as inline SVG and should be preserved as native, safe SVG/React artwork rather than replaced with unrelated stock images.

## 3. Editable content model to preserve

- Global/site: creator name, document title and description.
- Header: brand name, navigation labels/anchors, CTA label/destination.
- Hero: availability text, headline line 1/2, bio, primary CTA label/destination, email address used by copy action.
- Projects: ordered collection, maximum six items; each item needs stable ID, category, title, description, destination and artwork variant.
- Services: ordered collection, maximum three items; each item needs stable ID, title and three capability bullets.
- Metrics: ordered collection, maximum three items; each item needs stable ID, value and description.
- Contact: headline, subtext, email address, WhatsApp/booking label and destination.
- Social: X/Twitter, LinkedIn and work-archive labels/destinations.
- Footer: copyright text/year.

Every rendered editable field must have a matching manifest editor path and a stable renderer selection path. Do not use opaque whole-object editable fields where individual fields can be edited safely.

## 4. Interactions and behavior

- Header links navigate to page sections.
- Header CTA and project actions navigate to Contact.
- Hero primary CTA navigates to Work.
- Copy Email copies the configured email address and provides an accessible success/error state. If clipboard access is unavailable, provide a safe fallback without silently claiming success.
- External social and WhatsApp links open safely with `rel="noreferrer"` when opening a new tab.
- Mobile navigation must be operable; the source currently hides the desktop nav below the medium breakpoint but supplies no mobile menu toggle. Native version must add an accessible mobile menu with expanded state, Escape close, keyboard focus behavior and touch-friendly targets.
- Respect reduced-motion preferences for the pulsing availability indicator and hover transitions.

## 5. Source defects, placeholders and mismatches to resolve

1. **Identity mismatch:** page title and all visible identity/copy use Aarav Mehta. The requested creator identity is Bhavishya Namdeo.
2. **Placeholder email/domain:** `hello@aaravmehta.design` appears in the hero copy action and contact footer. It must be replaced with a clearly editable, non-assumed starter value; do not imply a real inbox exists.
3. **Placeholder WhatsApp number:** `+919000000000` is a dummy destination and must not be presented as a verified contact number. Keep it editable and clearly neutral until the owner supplies a real number.
4. **Placeholder social destinations:** generic X, LinkedIn and Dribbble homepages are not the creator's profiles. Keep editable and avoid claiming they are verified profiles.
5. **Stale availability wording:** “Available for Q4 Projects” is time-bound and unsuitable as a permanent default. Make the badge editable and use neutral starter copy.
6. **Mobile navigation gap:** desktop navigation is hidden on mobile with no replacement control.
7. **Manifest incompleteness:** embedded manifest omits several actual editable values, including hero CTA destination and email, contact subtext, WhatsApp destination, social links, project item structure, service item structure, metric item structure, and footer copy.
8. **Editor path mismatch:** source `data-editable-field="projects.0"` etc. marks entire project objects, while the manifest only declares a generic array. This cannot provide reliable field-level contextual editing.
9. **Non-functional project destinations:** all project card links currently point to `#contact`; each project needs an editable URL and a safe fallback.
10. **No actual contact form:** the source only provides mailto/WhatsApp links. Do not invent a live enquiry backend or dashboard inbox as if it exists. A form and owner inbox require a separately designed, authorized backend capability.
11. **Clipboard fallback:** source falls back to navigating to `mailto:` if clipboard writing fails; this behavior should be made explicit and accessible.
12. **Fixed year:** copyright text hard-codes 2026; make the footer value editable or derive the year safely.
13. **External font dependency:** Google Fonts may fail or be blocked. Provide system fallbacks and ensure layout remains usable.
14. **SVG accessibility:** decorative project SVGs should remain hidden from assistive technology; project cards themselves need accessible names and destinations.
15. **Responsive quality:** verify long creator names, long project titles, large descriptions, card heights, button wrapping and narrow mobile widths; do not assume Tailwind CDN classes alone guarantee robust behavior.

## 6. Native Site Studio conversion rules

- Build a native registered React package; do not use the retired HTML importer.
- Proposed package identity: `tpl_lumen_folio_v1`, version `1.0.0`, schema version `1`.
- Use the existing package registry, manifest schema, default-document, renderer, editor and package-scoped CSS conventions after inspecting active neighboring packages.
- Keep Simple Editing available and ensure every field is backed by manifest schema and validation.
- Add renderer `data-av-path` markers for the exact manifest paths, including collection item IDs.
- Use the existing Site Studio asset/draft/save/publish contracts. Do not invent a parallel persistence layer.
- Preview interactions must not submit real enquiries or mutate customer data.
- Keep the package CSS isolated under a unique root class; no global selectors, Tailwind CDN, global body styles or global keyframe collisions.
- Preserve the original six-section hierarchy and inline SVG art. Any additions such as a mobile menu are behavior/accessibility repairs, not a redesign.
- A portfolio contact inbox/dashboard is not included in this source and must remain marked unsupported until a real backend feature is approved and implemented.

## 7. Verification checklist

- [ ] Manifest validates and package is registered.
- [ ] Default document validates against the manifest.
- [ ] All six source sections render in the original order.
- [ ] Four project cards and three services/metrics preserve supplied content structure.
- [ ] All project/service/metric collection items are editable field-by-field.
- [ ] Brand identity is Bhavishya Namdeo; Aarav Mehta placeholders are absent.
- [ ] No dummy email, phone or social profile is represented as verified.
- [ ] Copy-email behavior has accessible success and failure states.
- [ ] Mobile menu works with keyboard and touch.
- [ ] Preview mode has no live submission side effects.
- [ ] Save/reopen/publish uses the existing draft service and revision checks.
- [ ] Package CSS is isolated and responsive at desktop, tablet and narrow Android widths.
- [ ] Focus states, reduced motion, semantic headings, link names and SVG accessibility pass.
- [ ] Focused package tests, full Site Studio tests and production build pass.
- [ ] Exact-commit Vercel Preview is READY.
- [ ] Authenticated browser QA and Android visual QA are reported separately from automated tests.

## 8. Scope protection

Preview-first only. Do not modify Production branch/deployment, Production Supabase, Testing001 schema/RLS/auth/storage/data, or legacy template/editor systems. Do not use GitHub Actions or CircleCI. Do not claim browser/device verification unless it was actually performed.

**Learning status:** The source structure, intended identity, design system, editable content inventory, interactions, defects and conversion constraints have been identified. This record is an intake artifact, not proof that the native template has been implemented or deployed.


## 9. Native package repair progress — 20 November 2026

The existing native package has been extended rather than rebuilt through the retired HTML importer.

**Implemented in source (not yet release-verified):**
- Canvas selection now scopes the Simple Editing inspector to the selected section and exact field. Repeated generic paths such as `props.title` are disambiguated by the selected section type. A clear-selection action returns to the full settings view.
- Selecting linked controls exposes their paired destination field: header navigation label/destination, header CTA label/destination, hero CTA label/destination, WhatsApp label/number and social label/profile URL.
- Project artwork selection exposes the individual project's upload, image description/alt text, focal position, artwork style and destination controls. Uploads use the existing Site Studio `onUploadImage` / asset storage contract; renderer resolution uses the existing `assetUrls` contract.
- Project artwork keeps the supplied native SVG artwork as the default and switches to the uploaded image when a project asset is present.
- Contact eyebrow and hero copy-email label are now editable. Website title and search description are exposed in a separate global Website details area.
- Default contact email is blank rather than an active-looking example inbox. Unverified quantitative portfolio claims were replaced with neutral starter prompts.

**Code changes:** manifest/default document, renderer, Simple Editor, package CSS and `tests/site-studio/lumen-folio.test.js` were updated. No new backend, bucket, schema, policy or storage configuration was introduced.

**Still open before customer-ready acceptance:**
- Run focused Lumen Folio tests, full Site Studio release tests and production build against the exact branch head.
- Deploy and verify an exact-commit Vercel Preview.
- Verify authenticated click → inspector isolation → edit → preview, project image upload → save → reopen, and publish.
- Check mobile navigation, narrow Android/tablet/desktop layout, keyboard focus, reduced motion, contrast, long text and all visible copy.
- Complete a renderer-to-editor coverage matrix for every visible element and ensure every source interaction has a safe native equivalent.
- The supplied design has no contact form or inbox; do not imply that portfolio enquiries are stored in an owner dashboard.

This progress record is not a claim that Lumen Folio is customer-ready. Preview-only scope remains in force.


## 10. Additional completeness pass — 20 November 2026

Further source-level improvements on the active branch:
- Each of the six main sections (header, hero, projects, services, metrics and contact/footer) has a selectable section background with a validated six-digit hex property and a dedicated contextual color control. Blank-space clicks on a section resolve to its own background control; section type disambiguates the repeated `props.backgroundColor` path.
- Project, service and metric collections support bounded move-up/move-down ordering in addition to field editing, add and remove.
- Related inspector controls now pair Copy Email with the email address, WhatsApp label with its number, social labels with their profile URLs, and navigation/CTA labels with destinations.
- Published-page browser title and meta description use the editable site metadata and restore previous document metadata on unmount.
- The public Copy Email action is hidden until a valid email exists; the editor still exposes the control so a customer can configure it.
- Uploaded project images are passed through the renderer's asset URL contract; the renderer's Projects component receives the resolved asset map.

**Current branch head:** `2aa96a6e7a5bbb5690b9a5097b5ceaf0d630b320`.

**Verification status:** the earlier exact-commit deployment `dpl_CywyXznksVs7AiHV8BRWQoGbYFWK` failed at the Lumen Folio test assertion expecting `field.focus()`; source now focuses the actual matching input control and the test assertion was aligned. A fresh deployment request was rejected with HTTP 402 because the Vercel team daily deployment quota is exhausted (retry-after 24 hours). The current branch head has not been built by Vercel. No READY Preview URL exists for this checkpoint.

Do not mark verification checkboxes or customer-ready status based on source edits alone. When deployment quota is available, rerun the complete release test command, all Site Studio tests and Vite build before authenticated browser, upload/save/reopen, publish and responsive QA.


## 11. Exact-selection and brand destination refinement — 20 November 2026

The next source audit found that collection management controls (move/remove/add) remained visible while a single project/service/metric field was selected. These controls are now hidden while an element-specific selection is active; they return after clearing selection. This applies to project, service and metric collections.

The brand wordmark now has an editable home destination (`brandHref`) paired with the brand name in the inspector. The renderer routes this through the existing safe URL resolver and defaults to `#sec_hero`.

The audit also found two unnecessary related-field mappings: selecting a project title/style or its URL had been exposing the other field. Those cross-mappings were removed. Selecting the project artwork itself still exposes its related image alt text, focal position, artwork variant and linked destination.

Regression assertions now cover the brand destination, collection action visibility and dynamic service/metric/project field paths. This remains source-level evidence only; test execution and a new Preview are still pending due the Vercel team deployment quota.


## 11. Element-level follow-up — 20 November 2026

- Added a customer-facing remove-uploaded-image action for each project card. It clears that card's asset reference and returns the card to its selected built-in artwork variant; it does not delete storage objects.
- The brand name and brand destination are now linked in the contextual inspector, so selecting the brand exposes its home destination.
- Collection-level reorder/remove actions are hidden while an individual element is selected; Add controls remain in the section-level view.
- The regression test covers image removal, brand destination pairing and element-only collection controls.

The current branch head for this extension is `220310730898a35926d45662a57b682bb4f26298`. This is source/test coverage only. No new build or browser verification is claimed because the prior Vercel team deployment quota rejection remains unresolved.


### Inspector precision correction — 20 November 2026

The uploaded-image removal action is now shown only when the selected inspector path is that same project's image asset (or when no element is selected). Selecting a different project field no longer exposes the image-removal action. A regression assertion covers this. Current source checkpoint: `5e172a430fbe9a93d7afd695e59a3f0360c59e23`. The previous Preview is READY for its earlier commit; this correction still needs its own exact-commit Preview build.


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


## Learning extraction and corrected completion assessment — 20 November 2026

The factory-wide reusable rules are maintained in [SITE-STUDIO-TEMPLATE-LEARNING-SYSTEM.md](../SITE-STUDIO-TEMPLATE-LEARNING-SYSTEM.md). Apply that protocol to future packages; this audit retains Lumen Folio-specific evidence.

**Important correction:** most of the listed Lumen Folio feature work is already implemented. Do not restart the package or treat every acceptance checkbox as a missing feature. The exact-commit Preview at commit `412e74fad50f6a17c98d237ec0a0d0cade17ca92` is READY, with 651 Site Studio tests passing, release checks passing, Vite build passing, and `/studio` HTTP 200. Preview: https://company-001-fj7auvq9r-bhavishyacodzs-projects.vercel.app/studio.

**Classify remaining tasks correctly:**
- Implemented/source-covered: contextual exact-element inspector, related label/destination controls, per-project image upload/replace/remove and resolved asset rendering, alt text/focal position, website metadata, section backgrounds, collection operations, theme controls and inspector isolation.
- Automated/Preview verified: the recorded 651-test suite, release checks, production build, exact-commit READY deployment and route response.
- Still requires real acceptance evidence: authenticated click/edit/preview, image upload → save → reopen, draft save/reopen, publish/public output, and Android/tablet/desktop visual interaction QA.

Do not infer that the remaining flows are broken or absent. Verify them first. If a check fails, log the exact element, action, expected result, actual result, reproduction, root cause, focused regression test and commit. Fix only the confirmed defect. Do not mark the template customer-ready until the manual checks pass. Protected production/database systems and the legacy editor remain untouched.

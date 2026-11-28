> **Current product decision — 22 November 2026:** This document contains historical planning language about multiple editing modes. That language is superseded by `docs/SITE-STUDIO-EASY-EDITING-AUDIT-20261122.md`: Easy Editing is the only active customer-facing editor; Element and Stack are its two panel contexts. Simple, Advanced and Professional remain paused/hidden. Preserve their source, but do not reactivate or expand them. Keep the experience beginner-simple and focus only on making existing features reliable.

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

## Mobile editor refinement checkpoint — 22 November 2026

- Extended the responsive pass beyond Easy Editing to shared Simple, Advanced, and Professional editor chrome.
- Advanced: touch-friendly toolbar actions, horizontally scrollable viewport controls, independent canvas scrolling, and a more usable inspector on narrow screens.
- Professional: compact adaptive topbar, horizontally scrollable tool strip, full-height touch-friendly Layers/Inspector drawers, safer canvas scrolling, and mobile status-bar spacing.
- Simple: full-width field controls, phone-sized input text, and preserved preview-first stacked layout.
- Easy: retains its movable Element/Stack panel, with mobile bottom-sheet geometry, safe-area padding, and dynamic viewport sizing.
- All rules are scoped to editor chrome; template/customer website renderers are intentionally not restyled. No data model, save/publish, or production backend changes.
- Validation/deployment must follow this checkpoint before treating mobile behavior as complete.

---

## UI/UX polish checkpoint — 22 November 2026

- Began the visual refinement pass in the shared Easy Editing stylesheet, without changing template renderers or the editing data contract.
- Refined toolbar hierarchy, button/focus states, preview framing, floating panel spacing and elevation, Element/Stack tab clarity, section-pill states, field controls, and mobile bottom-sheet sizing/touch targets.
- Kept the existing movable single panel and its two tabs. Responsive behavior now accounts for dynamic viewport height and safe-area insets; reduced-motion preferences remain respected.
- CSS-only checkpoint: no new product features, no Simple/Professional/Advanced mode changes, no template-specific branches, and no production or Supabase changes.
- Next: review the whole workspace hierarchy, then run the release/test/build checks and verify the six-template experience at desktop, tablet, and narrow mobile widths before deploying Preview.

---

## Easy Editing repair checkpoint — 22 November 2026

- Fixed the Element panel runtime crash by defining the selected field, selected collection item, selected item field, and active element field from the current preview selection.
- Corrected field-path normalization: `props.` is now stripped before writing section properties, preventing edits from being stored under an accidental nested `props` object. Corrected the related human-readable label regexes.
- Fixed cross-template click selection. The editor now resolves the nearest declared section root/data section ID and falls back to legacy `sec_*` IDs. Stack section selection updates the floating panel context without auto-scrolling the website preview; stable section IDs remain the selection contract.
- Stack mode now chooses an existing document section instead of defaulting to a possibly absent first manifest section.
- Collection item fields now use the same safe typed controls as regular fields, including toggles, selects, colors, links, numbers and image uploads.
- Kept Easy Editing in the workspace bundle and bounded existing-draft lookup/loading waits to 15 seconds to prevent indefinite loading.
- Regression checks cover the loading path, Element/collection selection, path handling, Stack selection, typed collection controls, and all six starter renderers.
- Preview deployment `dpl_2g9wn8ryXFT1bhkMW3dFisd3zWXK` is READY for source `b345bab57e9f422a4171be11d2dab6af474194a6`; Vercel release checks and Site Studio tests passed, and Vite build completed.
- This is source/build verification only; authenticated browser interaction and real draft save/publish QA remain to be performed. Production and Supabase environments remain untouched.

---

## Loading reliability checkpoint — 22 November 2026

- Easy Editing is imported directly into the Site Studio workspace bundle rather than loaded as a separate lazy chunk at mode entry, avoiding an indefinite Suspense loading state caused by a stalled chunk request.
- The existing-site path also bounds both owner-scoped draft lookup and registered draft loading to 15 seconds and reports a retry-oriented error on timeout.
- Added regression contract tests for these paths. Vercel Preview is **READY**: https://company-001-o092npuug-bhavishyacodzs-projects.vercel.app/studio (deployment `dpl_59WnPfKXSQF2s57EgGPPS4wBWrBY`, source `d248bd2912f88a9f3f762e1b0c57081cb160233d`). Automated release checks, Site Studio tests and Vite build completed successfully; authenticated Android QA remains open.
- No editing-mode behavior outside the Easy Editing entry/loading boundary was changed. Production and Supabase remain untouched.

## Reliability checkpoint — 22 November 2026

- Fixed the existing-site opening path so both the latest owner-scoped draft lookup and registered saved-draft load have a bounded 15-second wait.
- A stalled read now clears the workspace busy state and reports which stage timed out, with guidance to retry. This does not alter the draft, template manifest, save/publish lifecycle, or any other editing mode.
- Added a regression contract test for both timeout guards.
- Preview build and automated test verification are pending. Production and Supabase remain untouched.

# Easy Editing Mode — Living Plan

- **Status:** Basic independent Easy Editing runtime implemented on the working branch; validation and six-template conformance are in progress.
- **Active branch:** `work/best-editing-system-20261121`
- **Product:** Company-001 Site Studio
- **Mode decision:** Easy Editing is the fourth customer-facing mode, fully separate from Simple, Professional and Advanced Editing. All four remain independently accessible. Do not retire, hide or merge the existing three modes.
- **Last updated:** 21 November 2026

> This is the canonical, continuously maintained planning document for Easy Editing. Every material decision, accepted recommendation, rejected idea, implementation checkpoint, test result, and open question must be recorded here as work progresses. Update this file and the project continuity documents whenever the plan changes.

## 1. Product vision

Build one universal, beginner-first editing experience that works with every current and future Site Studio template. The editor must feel like editing the actual website, not completing a complicated administration form.

The template supplies its visual design and a machine-readable description of editable content. The universal engine supplies all editing behavior. Adding a new template should normally require a compliant package, schema, default data, assets, and renderer—not a new editor implementation.

## 2. Four-mode product policy

| Mode | Availability | Product boundary |
|---|---|---|
| Simple Editing | Available | Existing simple editor remains intact and independent |
| Professional Editing | Available | Existing professional workspace remains intact and independent |
| Advanced Editing | Available | Existing advanced canvas remains intact and independent |
| Easy Editing | **New fourth mode; available as a separate experience** | Its own entry point, UI, state and workflow, powered by one universal template contract |

All four modes edit the same active website draft through the existing safe save/publish lifecycle, but their customer-facing interfaces and editing workflows remain separate. Shared infrastructure is allowed only below the experience boundary (for example, validated document operations, package metadata, draft persistence and asset upload). Easy Editing must not render the Simple inspector/toolbar or alter the other modes' UI.

## 3. Core architecture — four cooperating layers

### Layer 1 — Template View
- Owns the template's visual identity: React renderer/layout, CSS, responsive behavior, section composition, typography, and decorative elements.
- Does not own a template-specific editing UI or editing state machine.
- Must render from the normalized site document through the supported package renderer contract.

### Layer 2 — Template Blueprint
Each template package declares its editable contract:
- `manifest`: identity, version, category, capabilities, assets, compatibility.
- `schema`: sections, stable field paths, labels, control types, validation, optionality, repeaters, and safe editing metadata.
- `defaultData`: realistic starter document matching the schema.
- `Template` / renderer: visual output bound to the document.
- Optional adapter/migration metadata for older package/document versions.

The blueprint describes *what* can be edited. It must not implement *how* the editor behaves.

### Layer 3 — Universal Easy Editing Runtime
Owns all common editing behavior:
- Canvas selection and inline text editing.
- Contextual inspector and responsive panel presentation.
- The reusable control renderer.
- Selection identity, section/item context and focus management.
- Undo/redo, autosave coordination, validation, conflict handling and accessibility.
- Capability checks and safe handling of unsupported fields.

The runtime must not import or branch on template IDs, business niches, template component names, or template-specific field names.

### Layer 4 — User Site Document
- Stores each site's own structured content and settings, isolated by site.
- Contains common fields plus namespaced/template-specific extensions.
- Is the single source of truth for canvas preview, editor state, saved draft, and published output.
- Must preserve unknown/unmapped fields during edits and template switches unless the user explicitly chooses to discard them.

## 4. Data contract and template switching

### Shared core vocabulary
Prefer common concepts where semantically valid:
- `brand`: name, tagline, logo.
- `hero`: badge, headline, subheadline, image, primary action.
- `items`: stable-ID repeatable content entries where the template uses a collection.
- `about`: title, description, highlights.
- `contact`: headline, subtext, WhatsApp, phone, email, address, hours, socials.

These are reusable conventions, not mandatory fields for every template. A portfolio, restaurant, salon, event, and real-estate template have different domain needs. Do not force irrelevant fields into every package.

### Extension model
- Keep template-specific data in a namespaced extension (for example, `extensions.portfolio` or `extensions.restaurant`) or an equivalently explicit versioned structure.
- Schema paths must be stable and validated; array entries must have stable IDs.
- Switching templates maps compatible core concepts, preserves unmapped data in a recoverable extension/original-document payload, and clearly reports fields that cannot be displayed by the destination template.
- Never silently erase source content. Switching back should recover preserved data where feasible.
- Define explicit schema/document versioning and migration rules before changing persisted formats.

## 5. Universal control families

Start with six reusable control families. These are schema-rendered families, not six hardcoded template-specific forms.

| Control | Universal behavior | Important safeguards |
|---|---|---|
| `inline_text` | Click-to-type on the canvas; optional character guidance and optional AI polish | Safe text only; no arbitrary HTML; accessible focus; do not duplicate ordinary text fields in the inspector |
| `image` | Select/upload image, approved presets, focal position (top/center/bottom), alt text | Validate file type/size and URL; preserve existing asset on failed upload |
| `action_link` | WhatsApp, phone, email, maps, or ordinary URL | Validate and normalize destination; safe protocols; preview the actual action |
| `repeater` | Add, edit, duplicate, reorder, remove repeatable entries | Stable IDs, item limits, confirmation/recovery for destructive removal, exact item selection |
| `hours` | Weekly opening hours, closed days, optional special-hours support | Clear timezone/locale display and validation; no assumptions about business hours |
| `toggle` | Section visibility, item availability/sold-out, supported feature switches | Schema declares meaning and scope; visibility must not destroy data |

Future control families may be added only when a real template requirement cannot be represented safely and clearly by these families or their composable field definitions. Avoid premature control proliferation.

### Composable schema features
Support nested groups, reusable field definitions, required/optional fields, defaults, validation, helper text, visibility rules, item schemas, and capability metadata. Do not turn the schema into an executable scripting language.

## 6. Editing interaction contract

### Canvas
- Clicking a heading, subtitle, or paragraph enters direct inline text editing.
- Ordinary text must not also appear as a duplicate inspector textbox.
- Clicking an image opens image controls.
- Clicking an action button/link opens action-link controls.
- Clicking a repeated card selects that exact stable item ID and opens its inspector context.
- Selecting a section background opens section-level settings.
- Selection state must be explicit and usable by touch, keyboard, and pointer; no hover-only functionality.
- Decorative or non-editable elements must not falsely appear editable.

### Contextual inspector
Show only controls relevant to the selected field, item, or section. The inspector is for controls that cannot be edited naturally by typing directly on the canvas: image assets, action destinations, repeatable collections, hours, supported presets, and visibility/settings.

### Responsive behavior
- Desktop: preview-first canvas with a compact contextual floating/docked inspector that does not permanently squeeze the website preview.
- Tablet: adaptive inspector with clear selected state and touch targets.
- Mobile: bottom sheet/mini-sheet, keyboard-aware layout, reachable save/close actions, and no hover dependency.
- Closing the inspector returns focus to the canvas without losing selection or unsaved work.

### Peek / keyboard behavior
Do not reserve Tab for preview/peek. Tab must retain normal accessible focus navigation. If a temporary preview/peek gesture is needed, choose and document a non-conflicting interaction after keyboard and assistive-technology testing; do not assume Alt is universally suitable.

## 7. Data flow — document is the source of truth

1. User selects an element or edits a field.
2. Runtime resolves a schema-approved stable path and selection context.
3. Runtime applies a validated immutable document update.
4. The shared package renderer re-renders from the updated document.
5. Autosave persists the correct site's revision through the existing safe save lifecycle.
6. Preview and publishing consume the same normalized saved document and renderer contract.

Do not directly mutate `[data-edit]` DOM nodes as the authoritative update. DOM attributes may identify/select a field, but the actual update must go through structured document state and the renderer. This prevents a preview that looks changed while saved data remains stale.

## 8. Template package paths

### Path A — Official structured packages (first priority)
A package should contain:
- `manifest.json`
- `schema.json`
- `defaultData.json`
- `Template.jsx` or the repository's equivalent registered renderer
- `assets/`

Use the repository's existing package/manifest/renderer conventions where they already satisfy this contract; do not introduce duplicate package systems just to match these filenames literally.

### Path B — Raw HTML/CSS importer (later, separate milestone)
- Explicit `data-edit`-style attributes may identify candidate editable paths and control types.
- Untagged HTML scanning may suggest candidate headings, paragraphs, images, links, and repeated groups, but must never silently claim 100% editability.
- Generated mappings/schema/default data require a human review/confirmation preview.
- Sanitize imported markup, validate URL protocols/assets, isolate scripts, and reject unsupported active content.
- Convert accepted imports into the same safe package/document contract.
- Keep the current Import Your HTML workflow isolated until a reviewed migration plan proves it can safely share the universal runtime.

## 9. Upload/registry validation gate

A template must not enter the customer gallery as Easy Editing-compatible until it passes:

1. **Schema integrity:** valid schema version, unique stable paths/IDs, supported control types, valid nesting and constraints.
2. **Schema/default-data parity:** required schema fields have valid defaults or explicit safe empty states.
3. **Editable-content coverage:** visible user-changeable content is mapped; decorative/static content is intentionally marked non-editable.
4. **Renderer binding integrity:** every declared path resolves to the intended rendered content; no orphan or ambiguous binding.
5. **Safe empty states:** optional content removal does not leave broken layout, empty wrappers, or invalid spacing.
6. **Asset integrity:** package assets resolve; user asset URLs and uploads satisfy validation.
7. **Responsive integrity:** sections and controls remain usable across supported breakpoints.
8. **Security:** no arbitrary executable schema expressions, unsafe HTML injection, or unsafe link protocols.
9. **Compatibility:** package, schema and document versions have explicit supported ranges/migrations.
10. **Runtime conformance:** the package can be opened, selected, edited, saved, reloaded and rendered by the same Easy Editing engine without a package-specific editor.

## 10. Reliability and lifecycle requirements

- Real autosave states: Saving, Saved, Save failed; no optimistic false success.
- Per-site undo/redo; history must never leak across sites or accounts.
- Group typing into meaningful undo transactions (initial target: approximately 500 ms idle debounce, subject to UX tests); undo should reverse a coherent phrase/edit, not every keystroke.
- Undo/redo must include supported structured changes and preserve stable collection IDs.
- Revision-aware saves; stale writes must be rejected/reconciled, never silently overwrite newer content.
- Refresh/reopen must restore the latest persisted draft.
- Failed uploads/saves must preserve recoverable local edits and explain recovery.
- Preview and published page must use the same saved document/rendering contract.
- Keep owner authorization and existing server-side safeguards intact.

## 11. Existing repository context and constraints

### Verified from this branch's current documentation/source
- Branch: `work/best-editing-system-20261121`.
- Current docs record a READY Vercel Preview at `https://company-001-j17g9kvft-bhavishyacodzs-projects.vercel.app/studio`, deployed from `c1afef07fa65f281fea708f33a2889333d1f1be1`, with 673 release checks passed and a successful Vite build. This is a historical checkpoint; it does not verify future Easy Editing work.
- The package registry already registers `UniversalSimpleTemplateEditor` for the schema-backed design packages inspected. The imported-website package has a separate `ImportedWebsiteEditor` and must be assessed as a distinct import workflow.
- Current documentation describes existing Simple, Professional, and Advanced modes. This plan changes the intended first-launch policy but does not itself change the application.
- Six design-template packages are documented; preserve their renderer, starter content, typography, imagery, colors, section structure, and layout.
- Existing save/publish, package registry, schema/document adapters, renderer, assets, and revision protections must be audited before any removal or migration.

### Non-negotiable safety boundaries
- Work only on the named working branch unless explicitly authorized otherwise.
- Preview-first; do not deploy to production as part of planning.
- Do not touch production Supabase, Testing001 Supabase, database schemas, migrations, RLS, storage, auth configuration, or customer data.
- Do not reconnect the legacy template/editor system.
- Do not remove template designs or user content.
- Do not add GitHub Actions or CircleCI as a required workflow.
- Do not claim browser/mobile interaction QA from a passing build alone.

## 12. Delivery roadmap and exit criteria

### Phase 0 — Current-state audit and decision lock
- Read the repository continuity docs and inspect current package contracts, editor registration, save lifecycle, preview/publish renderer, history, assets, and existing tests.
- Map shared infrastructure versus old Simple/Professional/Advanced UI.
- Identify all six current design packages and any exceptions.
- Record exact files that can be reused, isolated, replaced, or retired.
- **Exit:** reviewed dependency map and agreed target contract; no destructive code changes.

### Phase 1 — Contract and document model
- Define and validate manifest/schema/default-data versions.
- Define common core vocabulary plus namespaced extensions.
- Define stable paths, item IDs, migrations, template-switch mapping, and unknown-field preservation.
- **Exit:** schema fixtures and contract tests prove valid/invalid package behavior.

### Phase 2 — Universal Easy Editing runtime
- Build canvas selection, inline text editing, selection toolbars, contextual inspector and six control families.
- Keep all template-specific knowledge in package metadata/schema.
- **Exit:** at least two materially different templates use the same runtime without template-specific editor branches.

### Phase 3 — Reliability and responsive UX
- Integrate real autosave, per-site undo/redo, revision conflicts, recovery, desktop floating inspector, tablet adaptation and mobile bottom sheet.
- **Exit:** edit/save/reload/undo/redo flows pass on isolated test data and manual desktop/Android QA.

### Phase 4 — Package validation and import path
- Add registry/upload validation and package conformance tests.
- Add reviewed HTML/CSS auto-scan only after official packages are stable.
- **Exit:** invalid packages are blocked with actionable diagnostics; accepted package uses the same runtime.

### Phase 5 — Four-mode release and parity
- Keep all four mode entry points visible and independently routed.
- Verify Easy Editing does not import or render Simple, Professional or Advanced UI components.
- Verify all six current design templates use the same Easy Editing runtime without template-ID branches.
- Verify save/reopen/publish, desktop/tablet/Android, and Preview deployment.
- **Exit:** Easy Editing's basic editing contract passes on all six templates; the other three modes remain separate; production remains untouched until separately authorized.

## 13. Acceptance test matrix

- Solstice Roastery and Lumen Folio (or another visually/domain-distinct pair) use the exact same Easy Editing runtime.
- A third package can be added through its blueprint/renderer without editing engine code.
- Inline text editing updates the document and survives reload.
- Image and action-link edits update preview and persisted data.
- Repeater add/edit/duplicate/reorder/remove uses stable IDs and exact-item selection.
- Hours and toggles validate and render correctly.
- Undo/redo groups typing sensibly and remains isolated per site.
- Stale saves cannot overwrite newer revisions.
- Optional empty fields collapse safely.
- Switching templates maps compatible fields and preserves unmapped data.
- Desktop, tablet and 375px-class mobile interaction/keyboard checks pass.
- Preview, saved draft and published output agree.
- No regressions in the six existing template designs.

## 14. Decision register

| Decision | Current position | Status |
|---|---|---|
| Create a new Easy Editing mode rather than reshape the old Simple UI in place | Preferred | Accepted direction |
| Easy Editing is the fourth independent editing mode | Required product direction | Accepted direction |
| Keep Simple, Professional and Advanced independently available | Required product direction | Accepted direction |
| Preserve old/shared infrastructure until replacement parity | Safety requirement | Accepted |
| Four-layer architecture with a universal runtime | Preferred architecture | Proposed; validate against repository |
| Six reusable control families | Initial control contract | Proposed; refine through audit |
| Common core fields plus namespaced extensions | Preferred data strategy | Proposed |
| Structured official packages before raw HTML importer | Delivery order | Proposed |
| Structured document updates rather than direct DOM mutation | Source-of-truth rule | Accepted architecture principle |
| Automatically tag every untagged HTML text node | Rejected as unsafe/unreliable | Do not implement without review |

## 15. Open questions to resolve during audit

- Which current schema/manifest contract can be extended instead of replaced?
- Which parts of `UniversalSimpleTemplateEditor` are reusable runtime foundations versus old Simple UI that should be retired?
- Which existing save, undo, upload and revision modules are already reliable and covered by tests?
- What are the exact six design package IDs and their schema coverage?
- Which imported-website capabilities must remain separate?
- What is the safest template-switch mapping and user confirmation UX?
- What preview/canvas isolation strategy best supports click selection without allowing template code to mutate editor state?

## 16. Ongoing update log

### 21 November 2026 — Initial plan created
- Recorded the user's console/cartridge analogy, three-layer blueprint idea, six universal control families, structured package path, HTML import path, and phased rollout.
- Refined the proposal into a four-layer architecture with an explicit universal runtime.
- Added common-core-plus-extension data strategy to avoid forcing irrelevant fields into every niche.
- Rejected direct DOM mutation as the authoritative editing mechanism; all edits must update structured document state and re-render.
- Added package security/validation, versioning, unknown-field preservation, autosave/revision/history, responsive UX, and first-launch mode policy.
- No application code, database, Supabase, deployment, or production configuration changed.


## 17. Reference code inboxes

- Existing reference: `reference/simple-editing-panel/REFERENCE-PANEL.txt` on its reference inbox branch (previously identified; re-fetch and inspect its complete contents before relying on it).
- New second reference inbox: `reference/easy-editing-mode-inbox/REFERENCE-EASY-EDITING-MODE.txt` on `work/best-editing-system-20261121`.
- The new file has since been populated with the second Easy Editing reference. It is reference material, not application code.
- Once supplied, inspect the complete reference and compare both references against this plan. Extract useful interaction/design principles; do not blindly copy code or introduce template-specific editor logic.
- Update this living plan with findings, accepted/rejected recommendations, and decisions after review.

### 21 November 2026 — Second reference inbox created
- Added `reference/easy-editing-mode-inbox/REFERENCE-EASY-EDITING-MODE.txt` for the user to paste another editing-mode code reference.
- No editor implementation, application behavior, deployment, or database was changed.


## 18. Product-engineering blueprint checkpoint — 21 November 2026

> **Checkpoint status: captured for safekeeping; proposals are not implementation authorization.** The user supplied two related strategy briefs: (A) four high-leverage production upgrades and (B) a broader “Anti-Ugly, Instant-Launch Business Engine” blueprint. Preserve the ideas below for future instructions. Do not start implementation, change scope, or treat every suggestion as accepted merely because it is recorded here.

### 18.1 Strategic direction

The next major leap is not adding many more form controls. It is strengthening:
1. Architectural isolation and predictable rendering.
2. Safe, bounded layout variety without exposing fragile design knobs.
3. Faster content setup and media handling.
4. Reliable separation of Draft from Published Live.
5. Measurable post-publish value and simple business growth tools.

Product principle: **Anti-Ugly by default** — beginners should have meaningful creative choices while the system protects hierarchy, readability, responsive behavior and layout integrity. Prefer curated choices and validated structured data over arbitrary CSS, pixel sliders or raw HTML editing.

### 18.2 Preview isolation — iframe + narrow message bridge

**Proposal:** Render the live website in a sandboxed iframe, isolated from Studio chrome. Use a small, versioned `postMessage` protocol for selection and data/theme updates.

Candidate messages:
- Preview → Studio: `SELECT_SECTION`, `SELECT_FIELD`, `PREVIEW_READY`, `PREVIEW_ERROR`.
- Studio → Preview: `PATCH_DATA`, `SET_THEME`, `SET_VIEWPORT`, `SET_SELECTION`, `REQUEST_RENDER`.

Required design safeguards before implementation:
- Strict origin/source validation and message schema/version validation.
- Least-privilege iframe sandbox flags; do not enable script/pop-up/navigation capabilities by default.
- Never trust a message's field path: resolve it against the approved package schema and validate values in the parent runtime.
- No arbitrary code execution or unrestricted DOM mutation bridge.
- Handle iframe reloads, stale/out-of-order messages, rejected patches, focus and keyboard/touch selection.
- Test CSP, asset loading, fonts, forms/links, accessibility, and imported-template behavior.
- For authentic responsive CSS, set the iframe's actual viewport dimensions (for example 375px mobile and 1440px desktop), not merely a CSS transform or a shrunken parent div.
- Built-in React packages and imported HTML packages should use a common preview contract where feasible; do not assume the existing renderer can be moved into an iframe without auditing router, auth, asset and build constraints.

**Priority:** Highest architectural candidate. It directly supports style isolation, real media-query breakpoints and safer imported HTML. It is not yet approved for implementation.

### 18.3 Guardrailed layout variety and composable sections

**Section layout variants:** Offer a small number (typically 2–3) of curated variants per compatible section, such as:
- Hero: Split Photo / Full-Bleed / Centered.
- Items: Photo Grid / Clean List / Compact Two-Column.

Variant changes must reuse the exact same content data and stable item IDs. Store the selected variant as validated document configuration; do not duplicate content or hardcode template IDs into the universal editor. A package declares only the variants it supports.

**Section ordering:** Simple Move Up / Move Down actions are preferred over drag-and-drop initially. Preserve stable section IDs, data, visibility and accessibility order. Prevent invalid movement of required/fixed sections and provide undo.

**Composable optional blocks:** Candidate universal blocks include Reviews/Testimonials, FAQ Accordion, Photo Strip/Gallery, Pricing and Contact. Blocks must:
- Follow versioned section contracts and shared theme tokens.
- Be addable only when the package/runtime supports them.
- Inherit the active palette, typography and radius tokens.
- Have safe empty states, mobile layouts, schema bindings and stable IDs.
- Avoid adding empty/irrelevant sections or cluttering the beginner workflow.

Candidate shared contracts mentioned by the user: `hero@v1`, `items-grid@v1`, `reviews@v1`, `faq@v1`, `pricing@v1`, `gallery@v1`, `contact@v1`. Validate against the repository's actual package schema before standardizing names.

### 18.4 Anti-Ugly design intelligence

Candidate safeguards and constrained design controls:
- Fluid typography using CSS `clamp()`, balanced wrapping and bounded line lengths; test long words, multilingual copy and extreme content lengths.
- Readability/contrast guardian using WCAG contrast calculations; adapt text color and/or image scrim when a photo or accent color reduces legibility.
- Curated three-stop design controls rather than unrestricted sliders: Density (Compact / Balanced / Airy), Corners (Sharp / Soft / Pill), and approved section variants.
- Shared CSS design tokens, potentially including `--bg`, `--surface`, `--accent`, `--radius` and `--font-display`, bridged safely to the isolated preview.
- Keep the user's existing visual identity and six current templates intact. Automatic design suggestions must be reversible and must not silently overwrite chosen brand colors or typography.

### 18.5 Smart media and brand automation

**Browser-side image optimization:** Before upload, consider resizing large photos (example target max dimension 1400px) and converting to WebP using browser canvas/offscreen canvas where supported. Requirements:
- Preserve aspect ratio and user-selected focal point.
- Handle transparency, orientation/EXIF, color profiles, unsupported browsers and conversion failures.
- Keep an original or recoverable fallback where quality/format conversion is unsuitable.
- Validate actual output dimensions, MIME type and byte size; do not trust filename or browser-reported input metadata.
- Make optimization status/failure understandable; do not claim a fixed speed improvement without measurement.
- Confirm storage lifecycle, signed upload flow and published asset compatibility before changing upload behavior.

**Logo/photo color matching:** Extract candidate dominant/accent colors client-side and offer a reversible “Match My Logo” suggestion. Generate readable foreground/background pairs using measured contrast, with manual override and preview. Do not automatically force a palette change.

**Direct focal-point editing:** Allow users to reposition an image inside its frame and store normalized `object-position` coordinates (X/Y percentages) in structured data. Support pointer, touch and keyboard alternatives.

### 18.6 First-draft and low-friction content setup

Candidate onboarding/import ideas:
- “Snap-a-Menu” / visiting-card / brochure photo intake.
- Paste a supported public business URL (for example Maps or social profile) for assisted extraction.
- Parse candidate business name, offerings, prices, address, phone and hours into the standard structured site document.

These are suggestions, not guaranteed extraction capabilities. Require user review and confirmation for every extracted value. Do not bypass authentication, scrape private content, or assume third-party APIs are available.

**Smart Paste:** Detect likely phone numbers, Maps links, ordinary URLs and supported media links in the relevant field, then offer a safe typed action. Never silently convert or embed an arbitrary URL. Validate protocols and supported providers; avoid unsafe iframe embeds.

**Natural-language command bar:** Candidate command input (keyboard shortcut and optional voice) maps requests to deterministic, schema-approved JSON patches. Preview proposed changes and allow confirm/undo. Never execute arbitrary code, directly rewrite HTML, or apply ambiguous destructive actions without confirmation.

**Voice/dictation and mobile editing:** Consider browser-native dictation where supported and explicit user activation. Mobile should prioritize a thumb-reachable bottom toolbar/sheet, keyboard-aware controls, touch-friendly selection, and a safe Peek/preview gesture that does not conflict with accessibility navigation. Swipe-to-cycle variants and long-press Peek are exploratory only; test discoverability and accidental activation before adopting.

### 18.7 Bilingual / regional-language support

Offer a visitor-facing language switch (initial example English/Hindi; regional languages may follow) using parallel, structured translations in the site document. Requirements:
- Per-field translation mapping and fallback behavior.
- Preserve the original language and never overwrite it during translation.
- User review/edit of machine-generated translations.
- Correct font coverage, text expansion, line wrapping, accessibility labels, metadata and SEO language tags.
- Test both languages across all supported layouts before exposing the toggle.
- Do not claim “one-click bilingual” until translation creation, review and visitor switching are all implemented.

### 18.8 Draft vs Published Live, snapshots and release safety

For an already-published site, maintain distinct document states:
- **Published snapshot:** immutable version currently served to visitors.
- **Draft working copy:** user's in-progress edits, saved independently.
- Publish Update promotes a validated draft snapshot to live.
- Discard Draft restores the last published snapshot, with explicit confirmation and recoverability.

Required:
- Revision-aware writes, conflict detection, authorization and atomic promotion.
- No half-finished draft leaking to visitors.
- Clear unsaved/saving/saved/failed states.
- Preview must identify whether it shows Draft or Published.
- Discard must not delete historical content without confirmation.
- First publish and later updates must use the same safe lifecycle.

**Named snapshots / time machine:** Candidate labels include “Regular Menu”, “Weekend Special” and “Before Rebrand”. Store version metadata and document snapshots using an audited retention/size policy; do not assume the document is always 5KB or storage cost is effectively zero. Support restore-as-draft and compare/preview before promotion.

### 18.9 Post-publish growth and business utility

**Three-number pulse strip:** Candidate last-seven-days metrics:
- Views.
- WhatsApp / primary CTA taps.
- QR scans.

Show only when real, consent-aware, trustworthy event data exists. Define unique vs total views, bot filtering, attribution, timezone/window, privacy and retention. QR scans may be indistinguishable from ordinary link visits unless tracked with a dedicated redirect/UTM path; never fabricate or imply measurement that is not instrumented. Empty/low-volume states should be calm and useful.

**WhatsApp Quick Cart:** Candidate opt-in feature for eligible repeater-based businesses. Visitors add items and the site composes an order summary for the business's WhatsApp destination. Validate quantities/prices, currency and availability; clearly label that the order is sent as a message and is not a confirmed paid order. No commission or payment processing is implied. UPI QR/payment links are a separate later scope requiring safe validation and clear payment-state language.

**Live Open/Closed badge:** Derive from configured hours, timezone and visitor-local display rules. Support overnight hours, holidays/special hours and missing timezone. Do not infer hours or display a false “Open now” state.

**SEO compiler:** Candidate publish-time output includes canonical/metadata/OpenGraph, sitemap and appropriate LocalBusiness/Person structured data. Validate user-provided fields, escape output, avoid false claims, and measure Lighthouse/Search behavior. A “98+” score is an aspiration, not a guarantee.

**Launch Kit:** Candidate generated assets on publish:
- Printable counter standee/table-tent PDF with QR.
- Instagram Story graphic (1080×1920).
- Verified WhatsApp link-preview card.

Use the actual brand palette and verified published URL. QR must be a genuine standards-compliant encoded QR code and tested by scanning. Generate assets only after successful publish; preview/edit before download/share. Do not promise preview-card verification where the platform's crawler/cache cannot be controlled.

### 18.10 Import/package quality gate and automated linter

For every uploaded or newly registered package, consider automated checks at 375px and larger viewports:
- No unintended horizontal overflow (measure `scrollWidth` against `clientWidth` with documented exceptions).
- Visible user-editable content is mapped to a schema binding; static/decorative content is explicitly classified, not falsely counted as editable.
- Optional-field removal produces clean empty states.
- All schema paths bind to rendered content.
- Accessibility, keyboard/touch selection, contrast and focus checks.
- Asset integrity, safe URLs, script isolation and package sandbox constraints.
- Variant compatibility, section ordering, translations and schema/document version migrations.

A headless linter can catch many issues but cannot prove all visual or accessibility quality; retain manual review and real-device QA.

### 18.11 WhatsApp / local-business time-to-value

The broader product aim is an **Instant-Launch Business Engine**, not merely a form editor. Candidate end-to-end journey:
1. Start from a relevant template and prefilled sample.
2. Import/paste business details or enter a few essentials.
3. Apply a safe visual identity and optimize media.
4. Preview real desktop/mobile layouts.
5. Publish a validated snapshot.
6. Generate a Launch Kit and QR.
7. Show honest, simple engagement metrics and useful next actions.

The beginner path must remain uncluttered. Advanced automation is progressive disclosure, optional and reversible.

### 18.12 Suggested sequencing (proposal only)

| Order | Candidate milestone | Why it leads | Main gates |
|---|---|---|---|
| 0 | Audit current renderer, preview, save/publish, package, asset and analytics architecture | Avoid duplicate systems and unsafe rewrites | Exact source/dependency map and test baseline |
| 1 | Isolated preview (iframe) + secure message protocol + real viewport sizing + anti-break typography | Foundation for imported templates and truthful responsive preview | Threat model, CSP/sandbox, protocol tests, built-in/import parity |
| 2 | Client-side image optimization + focal-point editing + contrast guardian | Immediate speed and visual-quality gains | Asset compatibility, fallback, measured quality |
| 3 | Curated section variants + section ordering + reusable optional blocks | Meaningful layout freedom without fragile controls | Versioned contracts, stable data, all-six-template regression |
| 4 | Published snapshot vs Draft + named restore points | Safe editing after launch | Revision/authorization/atomic publish tests |
| 5 | Smart paste, reviewed content intake, bilingual data model and command suggestions | Reduce setup time | Consent, validation, review UX, locale QA |
| 6 | WhatsApp quick cart + live hours | Useful business actions | Honest order semantics, timezone and price correctness |
| 7 | Real analytics pulse + SEO compiler + Launch Kit | Demonstrate ongoing value | Instrumentation/privacy, real QR, measured SEO and asset QA |

The user's first brief specifically emphasizes iframe isolation and section variants as the first two major upgrades. The expanded brief ranks image optimization/focal handling highly as well. The ordering above is a working proposal only; choose the next milestone after inspecting current code and receiving the user's further instructions.

### 18.13 Decision / risk register

| Topic | Planning status | Guardrail |
|---|---|---|
| Sandboxed iframe preview | High-priority proposal | Security-reviewed, versioned bridge; no unrestricted template access |
| Actual iframe viewport dimensions | Required if iframe preview is adopted | Test real CSS media queries at target widths |
| Section variants | High-priority proposal | Curated, schema-declared, data-preserving |
| Section up/down ordering | Candidate | Stable IDs, required-section rules, undo |
| Universal optional blocks | Candidate | Versioned contracts, theme inheritance, safe empty states |
| Anti-break typography | Candidate | Bounded CSS rules and long/multilingual content tests |
| WCAG contrast guardian | Candidate | Contrast calculations and reversible adjustments |
| WebP optimization | Candidate | Preserve fallback/original where necessary; measure output |
| Logo/photo color extraction | Candidate | Suggest only; no silent brand replacement |
| Focal-point panning | Candidate | Store normalized coordinates in document |
| Snap-a-Menu / URL extraction | Exploratory | User review; no unsupported scraping assumptions |
| Smart Paste | Candidate | Typed safe parsing; no arbitrary embeds |
| Command bar / voice | Later exploratory | Deterministic schema patches, confirm and undo |
| Bilingual mode | Candidate | Parallel translations, fallback, review and locale QA |
| Draft/Live branching | Essential lifecycle requirement | Immutable live snapshot and revision-safe promotion |
| Named snapshots | Candidate | Retention policy, restore-as-draft |
| Views / CTA taps / QR scans | Candidate | Real instrumentation and honest definitions only |
| WhatsApp quick cart | Candidate | Clear message-order semantics; no implied payment confirmation |
| Open/Closed status | Candidate | Correct timezone, overnight and special-hours handling |
| SEO compiler | Candidate | Validated structured data; no guaranteed ranking/score claims |
| Launch Kit | Candidate | Real QR verification and user review |

### 18.14 Explicit non-goals / rejected shortcuts

- Do not add raw margin/padding pixel sliders as the beginner's primary design controls.
- Do not copy either reference implementation wholesale or create a second template-specific editor.
- Do not trust iframe messages, imported markup, pasted URLs or extracted business data without validation.
- Do not mutate preview DOM as the source of truth; all edits remain structured document updates.
- Do not expose arbitrary HTML/JavaScript execution to imported templates.
- Do not claim WebP always yields a particular speed multiplier or that all sites load under one second.
- Do not claim analytics, QR scans, order conversion, SEO scores or Open Graph preview verification without real instrumentation/testing.
- Do not let optional sections, AI/voice controls or automation clutter the beginner-first path.
- Preserve all six current template designs and their distinct visual identities.
- No production, Supabase, database, auth, RLS, storage or customer-data changes are authorized by this planning checkpoint.

### 21 November 2026 — Checkpoint saved
- Captured the user's four-upgrade strategy and expanded Anti-Ugly / Instant-Launch Business Engine blueprint.
- Combined overlapping ideas while retaining their distinctions and recorded security, data integrity, accessibility, privacy, measurement and rollout gates.
- This is a planning checkpoint only. No source implementation, template, database, Supabase, deployment or production configuration was changed.


## 19. User research, time-to-value, product positioning and invisible quality checkpoint — 21 November 2026

> **Checkpoint status: captured in detail for future evaluation. These are product ideas and engineering proposals, not blanket implementation authorization.** Preserve the user's full intent. Validate current source, user needs, browser support, costs and security before choosing work. Do not promise performance numbers that have not been measured.

### 19.1 Validate the product with five real people before adding more features

**Core recommendation:** The highest-value next product-learning activity may be observing five representative people attempt to create and publish a site without coaching, rather than adding another editor capability.

Suggested lightweight usability study:
- Recruit five people who resemble intended users: for example a friend unfamiliar with the product, a freelancer, and local small-business owners. Include people who primarily use ordinary Android smartphones.
- Give each participant a realistic task: start a site for their own business or a provided fictional business, make a few essential edits, preview it on mobile, and find the publish action.
- Stay quiet during the task. Do not explain where controls are or rescue the participant unless they are blocked by a safety/accessibility issue.
- Observe hesitation, repeated taps, backtracking, mis-taps, confusion, abandoned actions, terminology questions and places where the person pauses for roughly three seconds or more.
- Record task completion, time-to-first-personalized-preview, time-to-publish-intent, errors, recovery and confidence. Ask a short retrospective only after the silent task.
- Obtain informed consent before recording screen/audio; avoid collecting unnecessary personal or business information. Use test accounts and fictional/sample data where possible.
- Separate observed facts from interpretations. A single participant's behavior is a signal, not proof of a universal problem.
- Fix repeated/high-impact friction before adding optional features; repeat the test after changes.

Deliverable to consider: a short usability findings log with observation, affected step/device, frequency/severity, evidence, proposed fix, and retest result. Do not claim five-person research has happened until sessions have actually been conducted.

### 19.2 First 30 seconds — Time-to-Magic onboarding

**Product goal:** Let a new visitor see a personalized, high-quality result before asking them to complete a lengthy account-creation flow.

Candidate journey:
1. Let the visitor choose a visual vibe/template or enter a business name immediately.
2. Generate a live preview using that name in the hero and realistic, relevant starter content.
3. Keep the experience clearly in a temporary preview/guest state until the visitor chooses to save or publish.
4. Ask for sign-in/account creation at the meaningful commitment point, such as Save or Publish, with the exact gate chosen after product/security review.
5. Explain what account creation preserves: ownership, draft recovery, editing access and publishing control.

Important safeguards:
- Do not expose a guest's draft publicly or make it discoverable.
- Define temporary draft ownership, expiration, abuse limits, recovery and cross-device behavior before implementation.
- Do not lose work when an account is created; safely attach/migrate the guest draft to the authenticated owner after verification.
- Never publish under an unverified identity or bypass existing owner authorization.
- Offer a clear route to sign in for returning users.
- Measure funnel stages honestly: visit → vibe/business name → personalized preview → edit → save/sign-in → publish. Do not optimize conversion by hiding costs, terms or account requirements.
- Ensure keyboard, screen-reader and low-bandwidth users can complete the same path.

The key metric is time to a meaningful personalized preview, not merely how quickly a page renders.

### 19.3 Ruthlessly curated template gallery and quality bar

**User's product hypothesis:** Five exceptional, coherent templates can create more confidence than fifty average ones. The weakest visible template can lower trust in the entire builder.

Candidate gallery policy:
- Launch with a deliberately small, curated set (five is the user's suggested target, not a fixed technical limit).
- Every gallery card should communicate a distinct use case and design direction without overwhelming beginners.
- Every template must have realistic, tasteful, niche-appropriate starter copy, cohesive imagery, consistent typography, polished spacing and complete responsive states.
- Avoid generic filler, broken image placeholders, inconsistent CTA wording, empty sections and unfinished mobile layouts.
- Ensure preview content looks like a plausible real business while clearly remaining editable sample content.
- Keep template identities distinct; a shared editing runtime must not flatten their visual design.
- Add a template only after design review, mobile review, schema/editability checks, accessibility checks and regression testing.
- Archive or improve weak gallery entries rather than expanding the count for its own sake.

Possible gallery scorecard: first impression, niche relevance, copy quality, image coherence, mobile polish, loading behavior, editability coverage, accessibility, and safe empty states.

### 19.4 Win one niche before claiming to serve everyone

**Positioning hypothesis:** A focused promise can be easier to understand and spread by word of mouth than “website builder for everyone.”

Candidate niches named by the user:
- Home bakers.
- Cafes.
- Salons.
- Solo freelancers.

Potential focused promise: a quick, mobile-first, WhatsApp-ready business website that a beginner can personalize and publish with minimal effort.

Decision process:
- Choose one initial niche based on real user interviews, frequency of the problem, willingness to use/share a site, template quality and ability to support its workflow.
- Define the smallest niche-specific job-to-be-done and the exact outcome the product promises.
- Validate the promise with real participants before committing the gallery, marketing or data model to that niche.
- Keep the underlying schema-driven engine general. Niche-specific starter content, optional sections and capabilities should be package/configuration data, not hardcoded editor branches.
- Expand to adjacent niches only after evidence that the first niche is successful and the same engine can support them without degrading UX.

The user's estimate that adding more niches should become inexpensive is an architectural aspiration, not a guarantee; each new niche still needs content, design, validation, support and QA.

### 19.5 Day-30 retention and effortless return editing

Design for the owner who returns weeks later to change a price, add an item, or update weekend opening hours—not only the first-time launch.

Candidate return journey:
- Smooth, secure sign-in and account recovery.
- Immediate dashboard access to the user's live-site card(s), with clear Draft/Live status.
- A direct “Edit” entry point that opens the correct site and restores the last saved context.
- Common quick edits (price, phone/WhatsApp, availability, hours, announcement) should be discoverable and achievable in a few clear actions.
- Show a trustworthy save state and recover work after network loss or tab closure.
- Make previewing the published site and editing the draft distinct and obvious.
- Do not make users repeat onboarding or reselect their template to make a small update.
- Mobile-first touch targets, keyboard-aware panels and short paths matter especially for repeat tasks.

Candidate measures: day-1/day-7/day-30 return rate, repeat-edit completion, time to complete common updates, save failures, and support requests. Define cohorts and privacy-safe measurement before drawing conclusions.

### 19.6 Persisted document schema versioning and safe migrations

**Strong data-integrity requirement:** Every persisted site document should carry an explicit schema version, with the user's proposed initial marker:

`schemaVersion: 1`

This version belongs to the saved site document contract (and must be reconciled with any existing package/manifest/document version fields rather than creating conflicting version systems).

Requirements:
- Define the exact document envelope and distinguish document schema version from template package version, renderer version and database row revision.
- Validate version on every load/save boundary.
- Maintain explicit, deterministic migrations from older supported versions to the current version.
- Migrations should be pure or otherwise safely repeatable, tested with real historical fixtures, and preserve unknown/unmapped user data.
- Never silently rewrite a published site merely because a new editor version is deployed.
- Prefer migration on a draft/read path with validation and controlled persistence; retain rollback/recovery strategy.
- Reject unsupported future versions safely and show an actionable recovery path rather than corrupting data.
- Test idempotence, missing fields, malformed documents, partial migrations, stale revisions and rollback.
- Record migration provenance where useful (source version, target version, migration identifier and timestamp).
- Ensure the live published snapshot remains renderable while a draft is being upgraded.

The literal `schemaVersion: 1` is the proposed starting value; confirm existing repository conventions before adding it to avoid duplicate or incompatible version markers.

### 19.7 Infrastructure cost protection and lightweight delivery

**Cost-control principles:**
- Keep image resize/compression client-side when supported, with safe server-side validation and fallback. Do not trust client-reported MIME, dimensions or byte size.
- Serve published pages through an appropriate lightweight edge/cache architecture where it fits the existing deployment and data model.
- Cache immutable published snapshots/assets aggressively where safe; use explicit cache keys, versioning, invalidation and stale-while-revalidate only where consistency semantics are understood.
- Keep draft/editor data private and owner-authorized; never let public cache rules expose drafts, signed URLs or private media.
- Add gentle, observable rate limits to upload and text-polish/AI-like actions, with per-user/IP controls, abuse handling and clear retry feedback.
- Set file-size, dimensions, request-body, concurrency and daily usage limits appropriate to the product's actual cost envelope.
- Add timeouts, retries with backoff, idempotency where needed, and graceful failure states.
- Track storage, bandwidth, image transformation, edge requests, AI/text-polish usage and cache hit rates before setting budgets.
- Prefer no-cost or low-cost architecture only where reliability/security requirements are met; do not introduce a second datastore or platform without a clear need.

Do not assume edge KV is strongly consistent or suitable as the sole source of truth. Evaluate current Cloudflare/Vercel/Supabase architecture, consistency requirements, cache invalidation and operational cost before selecting an edge store. Do not promise a sudden traffic spike can never affect service; design limits, monitoring and degradation behavior.

### 19.8 Published site URL, speed and brand trust

Treat each published URL and its loading experience as part of the customer's storefront.

Candidate requirements:
- Clean, readable, stable public URLs and predictable slug rules.
- Avoid confusing or excessively long URLs; handle collisions, reserved words, rename redirects and ownership.
- Keep published pages lightweight and resilient on patchy mobile networks.
- Prioritize critical content, responsive images, dimensions/aspect-ratio reservation, font loading strategy and cache behavior to reduce layout shifts.
- Use appropriate image formats and sizes, lazy-load below-the-fold media, and avoid shipping editor-only JavaScript to public pages.
- Monitor real-user performance where consent/privacy rules permit; test throttled networks and lower-end Android devices.
- Provide a tasteful, quiet footer credit only if product/business rules permit; make branding behavior transparent and avoid deceptive removal/payment claims.
- Verify metadata, social previews, canonical URLs and share behavior against actual crawlers/platform behavior.
- Measure Core Web Vitals and real page performance; do not guarantee a particular score or “instant” load without repeatable tests.

### 19.9 Ultra-smooth editor interaction — selection overlay and motion

**Gliding selection overlay proposal:**
- Avoid changing the selected template element's own border/outline in a way that changes layout or conflicts with template CSS.
- Consider a single editor-owned overlay layer above the preview/canvas that tracks the selected element's measured rectangle.
- Animate position/size using transform-based updates (for example translate3d) and an appropriate easing/spring-like curve.
- Keep overlay outside the template layout flow; it must not intercept editing clicks or obscure content.
- Recompute on scroll, resize, content changes, iframe viewport changes and selection changes; use ResizeObserver/scroll observers appropriately and clean them up.
- Handle nested scroll containers, transformed ancestors, zoom, device pixel ratio and iframe coordinate conversion.
- Avoid unnecessary synchronous layout reads/writes and batch measurements/updates to prevent forced reflow.
- Respect reduced-motion preferences and provide a stable non-animated fallback.

The suggested easing `cubic-bezier(0.22, 1, 0.36, 1)` is a visual starting point, not a mandated curve. “120fps” is an aspiration; actual refresh rate depends on device/display/browser and should be profiled. Transform-only animation does not by itself guarantee zero jank.

### 19.10 Cursor-safe inline text editing

**Problem identified:** A controlled React `contentEditable` can cause cursor jumps or selection loss when rerenders replace the active DOM contents.

Candidate approach:
- Keep the actively focused editing surface stable during typing; avoid rewriting its text node on every React render.
- Track the current value in a ref and commit structured document updates on a carefully designed debounce/blur/transaction boundary.
- Hydrate from external document state only when the editor is not actively focused, or when an explicit operation (undo/redo, remote update, template switch) requires reconciliation.
- Preserve selection/caret where reconciliation is necessary.
- Handle IME composition, Hindi/regional input, emoji, autocorrect, paste, accessibility and mobile keyboards.
- Ensure the final pending edit is flushed on blur, save, navigation, publish and visibility/page lifecycle transitions.
- Undo/redo must remain coherent; no keystrokes may be lost because a debounce was pending.
- Keep structured document data as the source of truth; uncontrolled DOM is only an input surface, never the persisted source of truth.
- Test rapid typing, slow devices, concurrent save, undo during typing, switching selected fields and network loss.

### 19.11 Mobile virtual-keyboard awareness

**Proposal:** Use `window.visualViewport` where supported to understand the actually visible viewport when the mobile keyboard opens.

Candidate behavior:
- Observe visual viewport resize/scroll and clean up listeners.
- Reposition the floating micro-toolbar or bottom sheet above the visible keyboard region.
- Scroll the active field into a comfortable visible region without repeatedly fighting the user's scroll.
- Preserve selection and caret position while the panel moves.
- Account for browser chrome, safe-area insets, orientation changes, split keyboards and browsers without VisualViewport support.
- Avoid layout loops caused by resizing the panel in response to its own viewport changes.
- Keep Save/Done/close controls reachable and ensure they do not cover the text being edited.
- Test on real Android devices and supported mobile browsers, not only desktop emulation.

### 19.12 FLIP / View Transitions for structural changes

Consider native View Transitions API where supported, with a FLIP-style transform fallback, for:
- Desktop ↔ Mobile preview viewport changes.
- Section reordering.
- Approved layout variant changes.
- Inspector/panel transitions where motion clarifies continuity.

Requirements:
- Feature-detect API support and keep a no-animation fallback.
- Animate only when it helps explain continuity; avoid motion on every keystroke.
- Respect `prefers-reduced-motion`.
- Preserve focus, selection, scroll position and stable section identity.
- Prevent transitions from delaying input, autosave or publish.
- Test interactions during an in-flight transition and avoid conflicting animation ownership.
- Do not promise a universal smooth result across every browser.

### 19.13 Optional micro-haptics and immediate undo feedback

Candidate mobile haptics:
- Use `navigator.vibrate` only after explicit user interaction and only where supported; treat it as optional enhancement, not a required interaction.
- Keep vibration subtle and respect browser/device support and user expectations.
- Do not make vibration the only signal for an action.

Candidate destructive-action toast:
- For reversible actions such as hiding a section, removing a repeater item or resetting text, show a short-lived, accessible toast such as “Item removed · Undo”.
- A four-second display is a proposed starting point; validate timing and accessibility.
- Undo must execute a real inverse document transaction, not just dismiss the toast.
- Ensure toast Undo and global undo history stay consistent and do not apply to the wrong site/selection.
- For irreversible operations, do not imply that a short toast can restore data; require confirmation and a recovery policy.
- Announce status accessibly and keep the action reachable by keyboard/screen reader.

### 19.14 Local-first draft persistence and offline recovery

**Proposal:** Persist edits locally (for example IndexedDB) before attempting background synchronization, so temporary network loss or tab suspension does not immediately lose work.

Required architecture decisions:
- Define local draft keying by authenticated user/site and a secure guest-draft identity; prevent cross-account leakage on shared devices.
- Store only the minimum necessary data; assess sensitive business details, local device access and logout cleanup.
- Use IndexedDB transactions and schema versioning; handle quota errors, eviction, private browsing and unavailable storage.
- Track local revision, server revision, pending operations and sync state.
- Reconcile stale/conflicting edits safely; do not blindly overwrite a newer server document.
- Flush on online events and page lifecycle events where possible, but never assume the browser will always run background work.
- Show clear states such as “Saved on this device”, “Syncing”, “Synced”, “Offline” and “Needs attention”.
- On another device, server-synced state remains authoritative; local IndexedDB is device-local, not cross-device storage.
- Provide explicit recovery/export or retry when storage/sync fails.
- Test Android tab discard, process kill, offline/online transitions, quota exhaustion, logout/login and simultaneous edits.

“0ms restore” and guaranteed zero data loss are not realistic guarantees. IndexedDB improves resilience but browser storage can be evicted or unavailable; server sync and clear recovery remain essential.

### 19.15 Paste sanitization for clean text editing

**Problem:** Rich content copied from chat apps, social media, word processors and PDFs can carry unwanted markup, fonts, colors and backgrounds into editable fields.

Candidate policy for ordinary text fields:
- Intercept paste and prefer plain text extraction where rich formatting is not an explicitly supported feature.
- Normalize line endings and whitespace carefully; do not blindly strip meaningful paragraph breaks.
- Insert text through a selection-aware, standards-based editing path and update structured state consistently.
- Avoid relying on deprecated `document.execCommand` as the only insertion mechanism; test Selection/Range or supported editing APIs with browser differences.
- Sanitize any rich-text-capable field with a strict allowlist and never trust pasted HTML.
- Preserve caret/selection and support IME, screen readers and mobile paste menus.
- Validate length/character constraints and show clear feedback when content is truncated/rejected.
- Test paste from WhatsApp, Instagram, Word, Google Docs and PDFs on Android and desktop.
- Plain text fields must never accept executable HTML, style injection or event handlers.

### 19.16 Fast publishing architecture — target, not a promise

**User's proposal:** Avoid a full static rebuild for every small content change if the architecture can safely publish a compact structured site document to an edge-backed serving layer.

Candidate model:
- Save a validated, immutable published snapshot separate from the draft.
- Publish by atomically promoting a snapshot/version pointer after authorization and validation.
- Serve the public route through a lightweight runtime/edge cache that renders the approved package from the published document.
- Cache immutable versioned content and assets; invalidate or switch pointers safely on publish.
- Keep draft content private and uncacheable publicly.
- Ensure rollback to a previous published snapshot is possible.
- Preserve canonical URL, metadata, analytics and package compatibility.
- Keep the existing server-side ownership checks, revision protections and audit trail.

Evaluate possible Cloudflare KV, existing Supabase-backed storage, edge cache or another compatible store only after checking current infrastructure. Do not assume KV consistency semantics fit atomic publish. A “<300ms worldwide” publish target is an aspiration requiring measured end-to-end tests across regions; it cannot be guaranteed by skipping a build alone. Publishing must never trade away authorization, validation, consistency or rollback.

### 19.17 Pre-publish Design Doctor — local quality checks

Consider a browser-side, low-cost validation pass before publish. Show only actionable warnings and one-step fixes; avoid overwhelming beginners with technical diagnostics.

**Image resolution warning:**
- Compare actual image dimensions to its rendered role/target pixel density.
- Warn when a small source (the user's example is a 300px thumbnail) may appear blurry in a large hero.
- Offer replace/crop/continue choices and preserve the current asset until replacement succeeds.
- Account for DPR, responsive srcset, compression and image focal position; avoid simplistic fixed thresholds.

**Link and phone validation:**
- Validate action type and allowed URL protocols.
- For WhatsApp, normalize a number only when country context is known or explicitly selected. The user's example is auto-prefixing +91 for a 10-digit Indian number; do not silently assume India for every user or ambiguous number.
- Validate country code/number plausibility without claiming to verify ownership.
- Detect missing/empty CTA destinations and show a direct fix.
- Normalize https links only when safe and unambiguous; do not rewrite arbitrary input silently.
- Test actual click destinations in preview.

**Long-copy / mobile readability nudge:**
- Detect unusually long hero subheadlines or text blocks and show an optional “Shorten for Mobile” suggestion.
- A 120-word hero subheadline is an example threshold, not a universal rule; use layout/character/line-length context.
- Any AI rewrite must be optional, previewable, reversible, and preserve original copy. Avoid sending private content to an external service without clear consent.
- Never auto-truncate or publish a rewritten version without user approval.

### 19.18 Blur-up image placeholders and layout stability

**Proposal:** During browser-side image optimization, optionally create a tiny low-quality preview placeholder (LQIP), such as a 16px-wide encoded thumbnail, and store it with the asset metadata/document only if the storage model supports it safely.

Requirements:
- Confirm whether the existing asset/document schema should store placeholder data or whether a separate asset metadata record is better; avoid bloating every site JSON with base64 strings.
- Validate encoded size, MIME type and decoding; avoid accepting arbitrary data URLs.
- Preserve image dimensions/aspect ratio in the renderer to reserve layout space.
- Render placeholder then cross-fade to the full image with a reduced-motion fallback.
- Avoid exposing sensitive original image data in public metadata.
- Measure actual perceived performance and Cumulative Layout Shift; a placeholder alone does not guarantee CLS = 0.
- Ensure fallback behavior if placeholder is missing, corrupt or unsupported.

### 19.19 Curated motion presets for published sites

Candidate beginner-facing Style setting:
- Still.
- Gentle Fade.
- Editorial Glide.

Implementation direction:
- Use a small, shared motion system driven by approved theme/package tokens.
- Consider IntersectionObserver to trigger entrance effects and animate only compositor-friendly opacity/transform properties.
- Avoid animating layout properties such as top, margin or dimensions for routine entrance motion.
- Honor `prefers-reduced-motion`, user/browser settings and accessibility.
- Avoid hiding critical content until animation triggers; content must remain readable without motion or JavaScript.
- Ensure no repeated animation on scroll that distracts visitors.
- Test low-end Android, reduced-motion mode and real published pages.
- Motion is optional and restrained; it must not make the website feel slower or less accessible.

### 19.20 Private draft feedback / preview link

**Proposal:** Let an owner share an unpublished draft for feedback through a “Copy Preview Link” action, without making the draft public or indexed.

Security and lifecycle requirements:
- Use a high-entropy, unguessable token with limited scope, expiration, revocation and optional password/access controls if justified.
- Token grants read-only preview access to one specific draft snapshot; never grant editing, owner account access or access to other sites.
- Keep drafts out of search indexing and normal public discovery; apply noindex and suitable cache/security headers.
- Define whether preview link shows a fixed snapshot or latest draft; snapshot semantics are safer and clearer.
- Provide revoke/expire controls and show when a link is active.
- Avoid leaking tokens in analytics, referrers, logs or third-party resources; use appropriate referrer policy and minimal page dependencies.
- Make clear that anyone with the link may be able to view it until it expires/revokes; do not describe it as fully private if possession of the URL grants access.
- Do not create a public preview link by merely hiding the route in the UI.
- Test expiry, revocation, unauthorized access, caching, link forwarding and token leakage.

### 19.21 Cross-cutting performance, accessibility and reliability gates

The smoothness proposals above must be treated as a coherent quality program, not independent animations or tricks.

Required checks:
- Profile real devices and browsers; record interaction latency, frame drops, long tasks, layout shifts, memory and network behavior.
- Use performance marks around selection, input, autosave, preview render and publish.
- Avoid claiming 120fps, 0ms, zero data loss, CLS=0 or sub-300ms globally without reproducible evidence and defined test conditions.
- Respect reduced motion, keyboard navigation, screen readers, touch, high zoom, text scaling, contrast and IME.
- Test Android devices on slow/unstable mobile networks, including browser tab discard and keyboard opening.
- Keep editor-only code out of published pages where possible.
- Add error boundaries, telemetry that respects privacy, graceful fallbacks and actionable recovery.
- Maintain one structured document source of truth; DOM overlays and local caches are presentation/input mechanisms, not authoritative saved content.
- Every destructive or publish action must have explicit state transitions, undo/recovery where feasible and correct authorization.

### 19.22 Consolidated priority hypothesis

This is a candidate order for evaluation, not an approved implementation schedule:

| Priority | Candidate focus | Reason | Evidence / exit gate |
|---|---|---|---|
| 0 | Five-person silent usability sessions + current-state audit | Discover actual friction before building more | Observed task recordings/notes with consent; ranked findings |
| 1 | Time-to-Magic onboarding + curated gallery | Deliver value in first 30 seconds | Time-to-personalized-preview and task completion tests |
| 2 | Universal editor reliability: cursor stability, paste sanitation, mobile keyboard, undo feedback | Remove daily interaction papercuts | Real-device tests, no lost input, accessible recovery |
| 3 | Local-first draft persistence + schemaVersion/migrations | Protect user work and future compatibility | Offline/reopen/conflict/migration fixtures and tests |
| 4 | Preview selection overlay and responsive viewport transitions | Improve precision and perceived smoothness | Profiling, iframe/coordinate tests, reduced-motion QA |
| 5 | Design Doctor + image optimization/LQIP | Prevent common quality problems before publish | Validated warnings, measured assets, no layout regression |
| 6 | Published snapshot/edge delivery optimization | Improve publish and public page speed | Authorization, cache invalidation, rollback, regional performance tests |
| 7 | Draft feedback links + restrained motion presets | Collaboration and polished public output | Token security tests, accessibility and mobile QA |
| 8 | Day-30 return workflow + niche validation | Retention and focused positioning | Repeat-task studies, cohort metrics and niche interviews |

The earlier checkpoint's iframe isolation, curated section variants, Draft/Live lifecycle, smart media, bilingual support, business tools, SEO and Launch Kit remain in Section 18. This new checkpoint adds user research, onboarding, gallery/niche/retention strategy, schemaVersion, cost protection, public URL/speed, micro-interaction reliability, local-first behavior, Design Doctor and private draft review. Keep both sections intact; do not collapse their distinct details.

### 19.23 Explicit non-goals and cautions

- Do not implement every idea at once or turn the beginner editor into a control-heavy professional tool.
- Do not claim five-person usability research has occurred before conducting it.
- Do not force account creation before showing a meaningful preview without first testing the product/security trade-offs; do not permit anonymous publishing or public draft leakage.
- Do not reduce gallery quality to hit an arbitrary template count.
- Do not lock the product permanently to one niche without validation.
- Do not claim a universal schema makes new niches/templates cost-free.
- Do not add `schemaVersion` without reconciling existing package, document and revision version contracts.
- Do not rely on browser storage as the only copy of a user's work.
- Do not assume IndexedDB survives browser eviction, private mode, logout or device loss.
- Do not use deprecated editing APIs as the sole paste path.
- Do not assume VisualViewport, vibration, View Transitions or a specific refresh rate is universally supported.
- Do not claim 120fps, zero jank, 0ms recovery, zero data loss, CLS=0 or global <300ms publish without measured evidence.
- Do not store large base64 placeholders in site JSON without measuring document/storage impact.
- Do not trust client-side validation as a replacement for server-side validation.
- Do not expose private drafts through guessable or permanent share links.
- Do not make motion essential to content comprehension.
- Do not allow cache rules to expose private drafts, signed assets or owner-only data.
- Preserve all six existing template designs and all production/Supabase protections.

### 21 November 2026 — Checkpoint saved
- Captured the user's complete usability, onboarding, gallery, niche positioning, Day-30 retention, schema versioning, infrastructure cost, published URL/performance and ultra-smooth interaction strategy.
- Preserved the specific technical proposals: floating selection overlay, cursor-safe editing, VisualViewport keyboard handling, FLIP/View Transitions, optional haptics and Undo toast, IndexedDB local-first drafts, paste sanitation, edge publishing, Design Doctor, LQIP, motion presets and private preview links.
- Added implementation cautions where proposed numerical guarantees or browser APIs need validation.
- Planning only: no application code, template, deployment, production configuration, database, Supabase or customer data was changed.


## 19. Complete Easy Editing Mode — product decisions and build checkpoint — 21 November 2026

> **Status: product direction checkpoint.** This section selects and organizes the useful ideas from the user's latest product/engineering brief into one coherent target for a universal Easy Editing Mode. It is not evidence that a feature already exists and does not authorize implementation by itself. Before coding, audit the current branch and classify every capability as Existing, Partial, Missing, Unsafe, or Not applicable.

### 19.1 Product decision — what we are building

Build one complete, universal, beginner-first editing mode that works across all six existing design templates and future compliant templates. A beginner should be able to choose a design, see their own business name/content in a live preview, tap the exact thing they want to change, make the change without learning website terminology, and safely publish. Returning users should be able to reopen their site on a phone and make a small everyday update quickly.

The editor is one connected workflow, not a pile of unrelated tools:

1. **Start and personalize:** choose a curated template/vibe or enter a business name; show a personalized preview before asking for an account where a safe temporary-preview flow is possible.
2. **Edit visually:** select visible content, edit text in place, and use one universal contextual floating inspector for controls that need a panel.
3. **Protect the design:** keep typography, contrast, spacing, images and responsive layouts within approved quality boundaries.
4. **Save and preview reliably:** preserve recoverable edits locally where safe, sync with revision-aware backend persistence, and show truthful save status.
5. **Publish and return:** authenticate when required, publish a validated immutable snapshot, and make later edits/re-publishing straightforward.

Universal means no template-ID-specific editor logic, no duplicate editing runtime, and no template-specific controls hardcoded into the editor. Each package declares editable fields, supported section variants, capabilities and constraints in its versioned blueprint. The shared runtime interprets those declarations.

### 19.2 Must-have for a complete first usable mode

These capabilities define completion of Easy Editing. Verify or implement them before optional growth features.

#### A. Universal visual editing and contextual panel
- Tap/click the actual visible heading, paragraph, image, button, card or section to select the corresponding schema-backed field, item or section.
- Text edits happen directly on the canvas where practical; do not show a duplicate text box in the inspector for ordinary text.
- One universal floating/docked contextual inspector opens for image, link, collection, hours, visibility, style preset and section-level controls.
- The inspector must not permanently squeeze the preview. It adapts to desktop, tablet and phone; on mobile it uses a reachable bottom sheet and keyboard-aware placement.
- Selection is stable, obvious and accessible through pointer, touch and keyboard. It must not depend on hover.
- Every selection resolves to a stable schema path and, for repeated content, a stable item ID.
- Selection decoration must not alter template geometry. A separate overlay is a promising implementation, but must be tested with scrolling, resizing, zoom, transforms and iframe coordinates.
- Support the six universal control families already defined in section 5: inline text, image, action link, repeater, hours and toggle. Add a control only when a real package requirement cannot be expressed cleanly with these families.

#### B. Reliable text editing and paste
- Typing must preserve cursor position, selection, composition/IME behavior and accessibility. Avoid controlled contentEditable implementations that reset the caret.
- A focused editing surface must not be overwritten by unrelated renders. Commit validated text changes to structured document state without losing the active caret.
- Paste should default to plain text for simple text fields, preventing copied font/background/HTML styling from contaminating template design.
- Preserve intentional line breaks and support undo; avoid deprecated or fragile editing APIs without a compatibility decision.
- Test Android keyboards, autocorrect, dictation, Hindi/regional input, emoji, long text and composition events.
- Any rich-text field must have an explicitly constrained schema and sanitizer rather than silently accepting arbitrary HTML.

#### C. True responsive preview and mobile ergonomics
- Preview must show actual responsive template behavior at selected viewport widths, not merely scale a desktop page visually.
- Keep preview visually isolated from Studio chrome/styles. A sandboxed iframe with a narrow, versioned, validated message bridge is the leading option from section 18, subject to architecture and security audit.
- If iframe isolation is adopted, validate origin/source, message version and payload; use least-privilege sandbox/CSP; resolve field paths through the approved schema; never expose arbitrary code execution or unrestricted DOM mutation.
- Selection overlays and inspector placement must track scrolling, resizing, zoom, viewport changes and iframe coordinate transforms without causing layout shift.
- Mobile keyboard handling should keep the active field and contextual controls visible using supported viewport APIs with safe fallbacks. Do not scroll users unexpectedly or trap focus.
- Motion must remain restrained, use transform/opacity where appropriate, and respect reduced-motion preferences. Do not promise 120fps; define smoothness through real-device profiling and no-jank acceptance tests.
- Haptics are optional progressive enhancement only; feature-detect, respect platform/user settings and never make vibration necessary for feedback.

#### D. Universal design safety / Design Doctor
- Keep template-specific visual identity intact while providing safe, curated options such as supported density, corner and section-layout variants.
- Fluid typography, line-length bounds and long-content handling should prevent obvious mobile breakage.
- Provide actionable contrast/readability warnings and reversible suggestions; never silently recolor a user's brand.
- Validate empty headings, very long text, missing CTA destinations, invalid URL protocols, phone number format and missing required content.
- For Indian phone numbers, offer +91 normalization only when input is clearly a 10-digit Indian number and the user can review it; do not blindly rewrite international numbers.
- Warn when an image is likely too small for its display role; use actual dimensions and display size, not assumptions from filenames.
- Offer optional, reversible “Shorten for Mobile” assistance for overly long copy. Never silently rewrite user content.
- Optional sections should collapse cleanly; required sections and package-specific constraints must be respected.
- Publish readiness should show actionable issues and distinguish blocking errors from optional recommendations.

#### E. Images and assets
- Provide upload, replace, alt text and focal-point positioning in the universal inspector.
- Client-side resize/compression (including WebP where supported) is a strong cost/performance candidate, but must preserve transparency where needed, orientation, acceptable quality and a fallback/original when conversion is unsuitable.
- Validate actual output MIME type, dimensions, byte size and upload response. Keep failed uploads recoverable and never lose the existing image on failure.
- Reserve image space to prevent layout shift. Blur-up/LQIP is optional polish only after measuring payload/storage cost and real perceived benefit; do not put large base64 assets into every site document by default.
- Ensure the same approved asset references work in editor preview and published rendering.

#### F. Undo, recovery and honest autosave
- Undo/redo must cover text, images, links, repeaters, section order/visibility, supported variants and style changes as coherent user actions.
- Destructive actions need immediate undo/recovery. An Undo toast is useful, but it must be backed by the same history system, not a fake timer-only action.
- History must be isolated per site/account and preserve stable IDs.
- Persist a recoverable local draft before/while network sync where feasible. IndexedDB is a candidate local persistence layer, not a guarantee of 0ms restoration or immunity to browser storage eviction.
- Define local/server reconciliation, schema version, account/site identity, stale revisions, quota/storage failure, offline state and conflict recovery.
- Server persistence remains authoritative for cross-device work. Show truthful Saving / Saved / Offline / Syncing / Save failed states; never claim saved before durable confirmation.
- Refresh, tab close, browser restart and network interruption tests must prove recovery behavior.

#### G. Draft, live publish and account boundary
- Keep an unpublished Draft separate from the immutable Published snapshot. Editing a live site must not change what visitors see until the user explicitly publishes an update.
- Validate schema/document version, required fields, links, assets, package compatibility and authorization before publishing.
- Publish should promote a validated snapshot atomically; never promise a universal sub-300ms publish time or bypass the real persistence/cache invalidation lifecycle.
- First-time visitors may be allowed to personalize a temporary preview before sign-in, but account creation/sign-in must happen before durable cloud save, private preview sharing or publish. Never store persistent work only in an anonymous browser session without a clear recovery/claim flow.
- Show clear Draft vs Live status, identify which version preview shows, and confirm destructive discard/reset operations.
- First publish and later updates must use the same safe lifecycle. No production or Supabase changes are authorized by this planning checkpoint.

#### H. Versioned document contract
- Every persisted site document must carry an explicit document schema version, with proposed initial key schemaVersion: 1. Confirm exact placement and compatibility with the existing adapter before adopting.
- Version the package blueprint/schema separately where needed; do not confuse template package version with user document schema version.
- Define deterministic migrations, validation, rollback/recovery and unknown-field preservation before changing saved JSON.
- Old published documents must continue rendering until safely migrated; migration must not silently rewrite or break live sites.
- Add fixtures for each supported version and tests for migration idempotence, invalid data, unknown fields and rollback.
- Keep the document structured and safe. Never use raw DOM mutations or arbitrary HTML as the source of truth.

#### I. First 30 seconds and Day-30 return journey
- Onboarding should deliver visible value quickly: choose a curated vibe/template or enter a business name and show it in the hero/preview with realistic starter content.
- Do not force an account wall before a meaningful personalized preview if a safe temporary-preview flow can be implemented.
- Require authentication before cloud persistence, private sharing and publish; explain why at that moment.
- Keep the gallery curated and quality-controlled. Five excellent templates is a product strategy option, not an instruction to delete the sixth existing template. Preserve all six current designs and decide public gallery curation separately.
- Choose one initial niche for launch messaging only after research and user validation. Do not hardwire the editor engine to one niche.
- Returning users should land on their own site/dashboard quickly, see Draft/Live status and reach common edits (price, hours, phone, headline, availability) with minimal navigation.
- Conduct moderated usability sessions with real people on ordinary Android phones. Observe silently, record pauses/errors/completion and test first-time and returning-user journeys. Five sessions are an early qualitative signal, not statistically representative proof.

### 19.3 Strong follow-up features — not blockers for first complete mode

Implement only after the core mode is stable, tested and easy to understand:
- Curated section variants (typically 2–3 per supported section) using the same content and stable IDs.
- Move Up / Move Down section ordering before attempting drag-and-drop.
- Reusable optional sections such as FAQ, testimonials, gallery and pricing, where a package declares compatibility.
- Reversible logo-color matching suggestions and more advanced contrast assistance.
- Smart Paste that offers typed actions for phone, Maps, supported social/media links; validate destinations and never embed arbitrary content.
- Reviewed photo/menu/card extraction into structured fields; user confirms all extracted values.
- Bilingual/regional language support with parallel translations, fallback, user review and locale QA.
- Natural-language command bar as deterministic schema-approved patches with preview, confirmation and undo; optional voice only after text commands are reliable.
- Named snapshots/time machine with an explicit retention and storage policy.
- Motion presets (Still / Gentle Fade / Editorial Glide) only if they improve perceived quality without harming performance, accessibility or user control.
- Copy Draft Preview Link using revocable, unguessable, scoped tokens and explicit expiry/access controls; never expose private draft data through a guessable URL.
- Blur-up/LQIP, View Transitions/FLIP, micro-haptics and other polish only after profiling shows a real benefit.

### 19.4 Site Studio platform features — separate from editor completion

These can improve the overall business product, but are not core Easy Editing requirements:
- Analytics pulse for views, CTA taps and QR scans, with real instrumentation, definitions, bot filtering, privacy and retention.
- WhatsApp Quick Cart with clear “message sent, not paid/confirmed” semantics.
- Live Open/Closed status based on verified hours/timezone/special-hours data.
- SEO metadata/canonical/OpenGraph/sitemap/structured data compiler; no ranking or score guarantee.
- Launch Kit assets (real tested QR, printable PDF, social story and share card).
- Clean readable public URLs, lightweight edge caching and published-page performance budgets.
- Quiet footer credit as an optional product/brand decision, never intrusive or deceptive.
- Upload/text-polish rate limits and abuse controls based on real backend cost/risk analysis.
- Niche positioning and gallery curation as go-to-market decisions, not template-engine dependencies.

### 19.5 Technical ideas to adopt carefully — not literal requirements

| User idea | Decision for our architecture |
|---|---|
| One floating selection overlay using bounding rectangles and translate3d | Adopt the no-layout-shift principle. Account for iframe coordinates, scroll, resize, zoom and transforms; profile before choosing animation strategy. |
| Uncontrolled focused contentEditable plus debounced ref | Adopt cursor stability. Keep structured state authoritative; define safe commit, cancel, composition, paste, undo and remote-update behavior. |
| visualViewport keyboard awareness | Use as progressive enhancement with fallbacks and real Android testing. |
| View Transitions / FLIP | Optional; use only for measured high-value transitions and honor reduced motion. |
| navigator.vibrate | Optional enhancement, feature-detected and never required. |
| Four-second Undo toast | Useful interaction, but connect it to real transaction/history and keep it accessible. |
| IndexedDB instant autosave / 0ms restore | Candidate local recovery mechanism; no 0ms or no-data-loss guarantee. Define quota, eviction, sensitivity, sync and conflict behavior. |
| Plain-text paste via Selection/Range | Preferred for ordinary text fields; preserve line breaks, undo, IME and accessibility; avoid deprecated API reliance. |
| Publish to edge store under 300ms | Not a hard promise. Audit storage, consistency, cache invalidation, authorization and edge limits first. |
| LQIP base64 in siteData | Do not store blindly in the main document; compare separate asset metadata/thumbnail storage and payload costs. |
| Secret-token draft link | Only with scoped access, strong token, expiry/revocation, no indexing, rate limits and privacy review. |
| 120fps / zero jank / 0ms / under 300ms | Aspirations, not claims. Define device/network performance budgets and measure on real target devices. |

### 19.6 Security, privacy, cost and quality gates

- Validate all editor messages, schema paths, patch operations, URLs, uploads and imported/extracted data.
- Private draft sharing must not leak site data, owner details, unpublished assets or access tokens through logs, referrers or indexing.
- Local draft storage must be scoped to the correct account/site and recover safely after sign-out/account switching; define what is cleared and retained.
- Rate limits belong server-side for uploads, publish, AI/text-polish and other costly operations; client-side throttles alone are not protection.
- Edge caching must respect publication state, authorization boundaries, cache invalidation and tenant isolation. Private drafts must never enter public cache.
- Published pages should be lightweight, mobile-first and resilient on slow networks; use measured budgets for JS, CSS, image bytes, LCP/CLS/INP and cache behavior.
- Clean URLs must be unique, stable, reserved-word-safe and protected against enumeration/conflicts.
- Footer attribution must be transparent, tasteful and consistent with product policy.
- Do not promise organic growth, search rankings, 120fps, zero layout shift, instant sync or guaranteed uptime without measurement.

### 19.7 Complete-mode acceptance checklist

Easy Editing is not complete until all relevant items pass on at least two materially different templates and then across all six current templates:

1. New user can choose a template and see a personalized preview before account creation, if safe temporary preview is supported.
2. Same universal editor/runtime opens every supported template; no template-ID branches in editor behavior.
3. Tap-to-select correctly identifies text, image, link, repeater item and section.
4. Text typing preserves caret, selection, Android keyboard, IME composition and plain-text paste.
5. Floating inspector is useful without squeezing desktop preview and adapts on tablet/mobile.
6. Responsive preview uses actual viewport behavior and accurately shows mobile breakpoints.
7. Design guardrails catch invalid links, empty CTAs, long copy, poor image resolution and unsafe/invalid required fields.
8. Image replacement, focal position and alt text work; failed uploads preserve the previous asset.
9. All supported edits participate in undo/redo and destructive changes are recoverable.
10. Local recovery and server sync survive refresh, network loss, tab suspension and account/site switching without cross-site leakage.
11. schemaVersion is present in newly persisted documents and old versions have tested migrations/compatibility.
12. Save status is truthful; revision conflicts cannot silently overwrite newer data.
13. Draft edits never leak to the published page before explicit publish.
14. Publish validates and promotes one consistent snapshot; published URL remains stable and public output is cache-safe.
15. Returning user can find their site and make common updates easily on Android.
16. Keyboard, screen-reader/focus, contrast, reduced-motion and touch-target checks pass.
17. Real-user usability sessions are completed and findings are recorded; fixes are prioritized by observed severity/frequency.
18. All six template designs remain visually intact; no legacy editor is reintroduced.
19. Production and both Supabase projects remain untouched until separately authorized.

### 19.8 Recommended build order

| Phase | Work | Completion gate |
|---|---|---|
| 0 | Audit actual branch/source and classify each capability as Existing / Partial / Missing / Unsafe / Not applicable | Verified file map, tests and no duplicate-system assumptions |
| 1 | Lock versioned document/package contract, schema migrations and universal selection/patch API | Contract tests and old-document compatibility fixtures |
| 2 | Complete universal canvas selection, cursor-safe inline text, floating inspector and mobile panel | Same runtime works on two distinct templates; Android interaction QA |
| 3 | Responsive preview isolation, accurate viewport sizing, selection overlay and keyboard handling | Secure bridge/coordinate tests and real responsive viewport tests |
| 4 | Autosave, undo/redo, local recovery, revision conflict handling and Draft/Live lifecycle | Refresh/offline/reopen/publish/recovery tests |
| 5 | Design Doctor, asset validation/optimization, focal point and safe style controls | Accessibility, asset and six-template regression checks |
| 6 | First-30-second onboarding and Day-30 return journey; conduct five moderated usability sessions | Observed tasks completed without coaching; top friction issues fixed |
| 7 | Curated section variants, ordering, optional blocks and progressive enhancements | Package compatibility and mobile visual QA |
| 8 | Separate platform growth features (analytics, SEO, Launch Kit, WhatsApp tools, niche rollout) | Real instrumentation, security/cost/privacy and product validation |

This is a recommended dependency sequence, not a delivery-date promise. If repository audit shows a capability already works, verify it and do not rebuild it.

### 19.9 Explicit exclusions for the first complete editor milestone

- Do not build every business growth feature before the editing core is reliable.
- Do not remove any of the six existing templates to meet a “five templates” marketing suggestion.
- Do not build separate editors per template or niche.
- Do not expose raw HTML/JS, unsafe embeds or unbounded layout sliders to beginners.
- Do not claim 120fps, 0ms restore, sub-300ms publishing, zero CLS or guaranteed organic growth without measured evidence.
- Do not silently alter business data, brand colors, translations, phone numbers or published content.
- Do not make local browser storage the only copy of a user's work.
- Do not change production, production Supabase, Testing001 Supabase, auth, RLS, migrations, storage or customer data under this checkpoint.

### 19.10 Checkpoint note

The user's latest brief is organized into a complete-mode target: universal editing, mobile-first usability, safe design intelligence, robust recovery, versioned documents, safe publishing, first-session value and return-user convenience. Platform growth ideas are retained separately so they are not confused with editor completion. All decisions remain planning-level until a source audit and explicit implementation instruction.


## 20. Easy Editing panel structure — first implementation checkpoint (21 November 2026)

**Status: panel structure committed; Preview deployment READY; manual browser/Android QA remains open.**

- Reviewed both reference inboxes and the planning contract. The references are treated as UX/engineering material, not production-ready code to copy.
- Implemented a first visual-structure pass in the existing shared schema-driven inspector: clearer Easy Editing hierarchy, section count/navigation, selected-section/selected-field context, and a grouped field area.
- Updated only `src/site-studio/editor/SimpleEditorInspector.jsx` and appended scoped styles in `src/site-studio/editor/schema-driven-editor.css`. Existing typed controls and document update callbacks remain the source of behavior; no parallel editor state, save system, or template-specific panel was introduced.
- Compatibility correction retained the existing `Customize your website` heading and manifest field-filter contract because the source-contract tests intentionally verify them.
- Preview branch: `work/best-editing-system-20261121`.
- Source commit: `cb6b00352bcf6fcd1d7fd71332f12115dc7d32e6`.
- Vercel Preview deployment: `dpl_5VdZkLGRSJuYFHqwzxAsn7Lw1TCQ`, **READY**.
- Preview URL: https://company-001-g5v4x5vh0-bhavishyacodzs-projects.vercel.app/studio
- Automated verification: **673 Site Studio tests passed, 0 failed**; all 7 theme-isolation release checks passed; Vite production build succeeded in **6.50s**.
- This is a visual hierarchy/structure milestone using the current shared inspector. It is not yet evidence of a fully finished new standalone Easy Editing mode, nor of authenticated interaction, visual polish, mobile bottom-sheet QA, or all editing controls being complete.
- Next: inspect the real Preview on desktop and Android, refine panel placement/width and mobile sheet behavior, then verify each supported control through click-to-edit, edit, undo/redo, save and reload.
- Production, Production Supabase, Testing001 Supabase, database/RLS/storage/auth/customer data, and published websites remain untouched.


## Easy Editing — working Preview checkpoint (21 Nov 2026)
- Independent fourth-mode implementation is deployed to Vercel Preview from commit `e032c8321c3ccff5372d45e55941d3c764157bf2`.
- Preview: https://company-001-23j4y30u7-bhavishyacodzs-projects.vercel.app/studio (Vercel state READY; `/studio` returned HTTP 200).
- Build completed successfully; all 7 Site Studio theme-isolation release checks passed; the Site Studio test command completed without a reported test failure on this deployment.
- The four mode cards remain: Simple, Easy, Advanced and Professional. Easy Editing has its own workspace component, CSS, route, selection panel and All Content panel. It does not render the Simple inspector/toolbar or the Advanced/Professional workspace UI.
- The same Easy Editing runtime receives the active package manifest and renderer. All six registered renderers expose the shared canvas-selection markers; no template-ID-specific Easy Editing branches are used.
- Basic functions: click-to-select supported content, text/number/link/select/toggle/color/image fields where declared by the package contract, structured collection editing, section visibility, collection image uploads, undo/redo, save and publish callbacks.
- Unsupported schema controls are preserved and shown as unavailable rather than coerced into unsafe generic inputs. Authenticated desktop/Android visual QA and end-to-end save/reopen/publish verification remain outstanding; HTTP 200 is not a substitute for those checks.
- The previous failing integration-test file was repaired after accidental newline corruption in test source. The final Preview build passed. Production, Supabase and customer data were not changed.


## Floating Easy Editing panel: Element + Stack modes — 22 November 2026

- User-approved direction: Easy Editing provides two editing methods inside one movable floating panel only. Do not create a permanent sidebar, second workspace, separate Stack page, or template-specific editor UI.
- Element mode: tap/click one supported element on the live website preview. The same panel shows the control for that exact schema-mapped field.
- Stack mode: inside that same panel, horizontal section pills/tabs are generated from the active template's real manifest/document. Examples where present: Header, Hero, About, Services/Menu, Gallery, Testimonials/Reviews, Contact, Enquiry and Footer. Selecting a pill scrolls the preview to that section and shows its declared safe controls in the panel. Optional sections expose their supported visibility toggle.
- Movable panel: drag its header on desktop and touch devices. Keep it within the viewport. Both modes use the same panel and shared document/update/upload/history/save lifecycle.
- The single toolbar action is **Edit website**; it opens the panel in Stack mode. The actual Element/Stack mode switch is inside the floating panel, not the workspace toolbar.
- References inspected:
  - Simple Editing panel reference on branch reference/simple-editing-panel-inbox-20261121: draggable contextual popover, previous/next section navigation, peek behaviour and compact overlay.
  - Easy Editing reference on the active branch: schema-driven inspector, section pills, selected-section controls, repeater management and floating panel presentation.
  - Reference code is inspiration only. Do not copy its template-specific hard-coded data model, niche assumptions, arbitrary sample content or risky automatic rewriting.
- Implementation checkpoint:
  - Updated src/site-studio/editor/EasyEditingTemplateEditor.jsx with panel-local Element/Stack tabs, dynamic section pills, section scrolling, schema-driven section controls, optional visibility and a drag handle with viewport clamping.
  - Updated src/site-studio/editor/easy-editing.css for panel dragging, scrollable section pills, panel body and mobile/touch presentation.
  - The runtime still receives the active package manifest/renderer and does not branch on template IDs.
  - The former separate All Content drawer is removed from this workflow; Stack editing renders inside the same floating panel.
  - Toolbar entry is labelled Edit website. Element/Stack mode selection remains inside the panel.
- Code commits at this checkpoint: JSX b3bac8577ff3580102c8c4ebe2ea0f31ee930d5b; panel CSS f6fa4d19113dc8aa833104d88b5ed0a1c9a6de5b. Verify the latest branch head because documentation commits may follow.
- Not yet proven: latest code has not yet been confirmed by a fresh Vercel Preview build or authenticated visual testing. Do not reuse the older READY deployment as proof of this new UI.
- Required next verification:
  1. Open/monitor a Vercel Preview for the latest branch head; inspect build logs and require release checks, Site Studio tests and Vite build to pass.
  2. Open Easy Editing for all six design templates. Verify Edit website opens Stack mode and the same panel exposes Element/Stack tabs.
  3. Verify section labels/order match each active template's real structure; no hard-coded template IDs or fixed section list.
  4. Verify section pills scroll to corresponding preview sections where matching anchors exist.
  5. Verify Element mode maps the exact clicked data-av-path to the correct field and opens Element mode.
  6. Verify stack fields, repeaters/collections, image uploads, optional visibility, undo/redo, save and publish callbacks without data loss.
  7. Test mouse/touch dragging; keep the panel within desktop/mobile viewport and controls tappable.
  8. Run Save → refresh → reopen on preview drafts. Do not claim persistence until observed.
- Do not change Simple, Advanced or Professional editing UI; template design/layout/content; legacy editor; production; either Supabase project; database, RLS, migrations, storage configuration, auth or customer data.
- Next milestone is reliability and visual QA of this exact two-method panel, not more features.


## Verified movable Element + Stack panel Preview — 22 November 2026

- Corrected source commit: 8a3435a955d35b6c420c2cd2b60141d73a3ec821.
- Preview deployment: READY — dpl_FCjqZkhKBrUeaByf3df7ZNKbRDEg.
- Preview URL: https://company-001-l55ipvoqm-bhavishyacodz-projects.vercel.app/studio
- Vercel built the exact corrected source commit on branch work/best-editing-system-20261121.
- Prebuild completed successfully: routing/release checks passed, all 7 Site Studio theme-isolation checks passed, Supabase Edge Function contract checks passed, and the Site Studio Node test suite completed successfully (the prebuild advanced to the Vite build with no test failure output).
- Vite production build succeeded in 3.61s; Vercel reported Build Completed and Deployment completed.
- One earlier Preview attempt failed on an escaped CSS selector string in the new canvas selection handler. The source was corrected and the final READY deployment above uses the corrected commit.
- Final refinement: clicking a collection child resolves to its exact item field in Element mode rather than opening the entire collection editor; panel drag clamping now accounts for the panel's existing offset when repositioned repeatedly.
- Automated build/deployment is verified. Authenticated visual QA, Android touch/drag inspection and Save → refresh → reopen verification are still outstanding. Do not claim those interactions have been manually tested.
- Production and both Supabase projects remain untouched.


- The visual-refinement checkpoint is deployed to Vercel Preview and marked **READY**: https://company-001-r3ldf55i1-bhavishyacodz-projects.vercel.app/studio (deployment `dpl_HJoWbknPxGuddK8LeDuHEQo8LqFJ`, source `86574d855ebed22359abc933296258bcae252360`). The Vercel build reached READY; Site Studio regression output includes the Easy Editing cross-template selection, typed collection controls, stack-section selection, and saved-draft loading checks passing. This is not authenticated visual/browser QA.


## Easy Editing focus and template-package standard — 22 November 2026

- Easy Editing is now the only active editing route in the Site Studio workspace. The editing-mode chooser presents Easy Editing only; Simple, Advanced and Professional routes display a paused notice and route users back to Easy Editing. Their source files and saved drafts are retained.
- The shared template-package contract no longer requires a package-owned `Editor` component. A legacy `Editor` is accepted only as an optional compatibility field; new packages must use the shared Site Studio editing experience.
- The agreed target package contract is documented in `docs/SITE-STUDIO-TEMPLATE-PACKAGE-STANDARD.md`: each template's three core files are `Template.jsx`, `default-data.json`, and `schema.json`; central registry metadata remains in the shared registry rather than creating another template-specific editor.
- Migration status is intentionally explicit: the six existing packages still use their current JavaScript manifest/default-document modules and external renderer files. They have NOT yet been converted to the three-file format. That migration must preserve package IDs, versions, saved-document compatibility, styles, assets and visual identity.
- No production deployment, production Supabase, Testing001, schema, RLS, storage, authentication, edge function or customer-data changes were made.
- Automated test execution and browser interaction QA have not yet been performed for this checkpoint. Do not describe the pause gate or package standard as production-verified.


## Easy Editing rebuild — checkpoint verification — 22 November 2026

- Checkpoint 1 complete: the editing chooser now exposes Easy Editing only. Simple, Advanced and Professional screens are blocked by a visible paused state; their implementation files and saved drafts are retained. Browser-history routes to paused editors are also covered by the route guard.
- Checkpoint 2 foundation complete: the three-file package contract is fixed in `docs/SITE-STUDIO-TEMPLATE-PACKAGE-STANDARD.md`, and the package validator no longer requires a package-owned Editor component. A legacy Editor remains optional for compatibility.
- Important boundary: the six installed templates have NOT yet been migrated to `Template.jsx`, `default-data.json`, and `schema.json`. They still use JavaScript manifests/default documents and external renderers. Their migration is the next checkpoint; do not describe the packages as converted yet.
- Verification: Vercel Preview deployment `dpl_H9otM8unQtQR28CVrxyFoc9SsBMf` is READY for commit `8877ad8966d585e21aa399a97e43600bceda5eb0`. Release checks passed; Site Studio test suite reported 686 passed, 0 failed; Vite production build completed.
- Preview URL: https://company-001-kowjk32y6-bhavishyacodzs-projects.vercel.app/studio
- This is automated/build verification only. Authenticated browser interaction, Android touch QA and real draft save/reopen/publish QA remain pending.
- Production, Production Supabase, Testing001 data/schema/RLS/storage/auth, customer data and legacy template system were not changed.

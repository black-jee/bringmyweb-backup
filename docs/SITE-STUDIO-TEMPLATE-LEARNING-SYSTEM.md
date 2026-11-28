# Site Studio Template Learning System

**Updated:** 20 November 2026  
**Applies to:** every current and future Site Studio template package.



## Reusable template-learning protocol — 20 November 2026

This protocol is mandatory for every future template intake, repair, and release. The goal is to improve the factory from verified lessons, not merely accumulate long audit notes.

### A. Learn from the source before changing it
1. Read the current branch's continuity entry, template intake, package source audit, and template-factory rules before editing.
2. Inspect the actual active package manifest, default document, renderer, editor/inspector, package CSS, registry entry, shared editor adapters, and focused tests. Confirm exact paths from the repository; never guess paths or assume an older branch layout.
3. Trace a customer-visible element from rendered markup to its selection marker, manifest path, inspector control, update handler, validation, saved document, and published renderer.
4. Inspect neighboring packages only to identify reusable conventions. Do not copy another template's content, styles, IDs, or assumptions blindly.
5. Search for existing capabilities before implementing anything. If a feature already exists, record its evidence and test it; do not rebuild or duplicate it.

### B. Convert observations into reusable rules
For every discovered issue or useful pattern, record:
- **Observation:** what the customer actually sees or does.
- **Evidence:** exact file/path, relevant code or test, and commit.
- **Root cause:** why the behavior occurs, not just its symptom.
- **Reusable rule:** the general factory rule that prevents recurrence.
- **Implementation scope:** package-only or shared-system; identify regression risk.
- **Regression test:** the behavior that must remain true.
- **Acceptance evidence:** automated test, exact-commit Preview, authenticated browser flow, and device QA as separate evidence types.
- **Status:** implemented, automated-verified, Preview-verified, manually-verified, blocked, or not applicable.

Do not convert an assumption into a lesson. Mark unknowns explicitly and seek source or runtime evidence.

### C. Permanent customer editing contract
- A customer selects one visible part; the inspector shows that part's own controls and only controls directly related to it.
- Selecting a text label must not expose unrelated image, style, collection, or destination actions.
- A linked element may expose its own label and destination together where those values form one understandable customer task.
- A repeated item must resolve by stable item identity, not array position alone; repeated generic field names must be disambiguated by section and item context.
- Section background, visibility, ordering, and collection management belong to section-level context, not an unrelated individual-element inspector.
- Clear selection restores the appropriate global/section settings.
- Every editable value must have a manifest/schema definition, default or backward-compatible fallback, validation, renderer binding, selection path, inspector control, and persistence path.
- Every visible customer-facing label, link destination, image, meaningful alt description, and relevant content value must be editable or explicitly documented as intentionally fixed with a reason.
- Image editing must account for upload/replace, alt text, focal position/crop behavior, rendering the resolved uploaded asset, and safe removal/restoration of built-in artwork. Do not claim upload persistence until upload → save → reopen has been tested.
- Never imply a contact form, inbox, payment flow, or backend capability exists unless the source and working end-to-end behavior prove it.

### D. Test the complete behavior, not just the presence of controls
For each element, use this acceptance chain:
1. Find it on the actual rendered template.
2. Select it and verify the inspector identifies the correct element.
3. Verify unrelated controls are absent.
4. Change the value and verify the live preview updates correctly.
5. Verify validation, safe URL handling, accessibility, and responsive behavior.
6. Save, leave/reopen, and verify persistence.
7. If publishing is supported, verify the public output uses the saved value.
8. Repeat for every repeated item and each responsive/variant state that changes the rendered structure.

Automated source-contract tests are useful regression guards, but do not substitute for browser behavior. A passing test suite does not prove authenticated save/reopen, upload persistence, publish behavior, or visual quality.

### E. Evidence and release-state discipline
Report these separately:
- Source implemented.
- Focused tests passed.
- Full suite/release checks passed.
- Production build passed.
- Exact-commit Preview READY and route response verified.
- Authenticated customer flow manually verified.
- Android, tablet, and desktop visual QA completed.

A Vercel READY state or HTTP 200 only proves deployment readiness and route response; it is not proof that the customer workflow works. Tie every test/deployment result to its exact commit. A later documentation-only commit does not mean the code changed, but state precisely which source checkpoint the tests exercised. Never reuse a READY deployment as proof for later code changes.

### F. Avoid wasted work and improve learning quality
- First classify a request as a new feature, an existing-but-unverified feature, a confirmed defect, or a documentation/acceptance gap.
- Prefer verification over implementation when source and tests already show the feature exists.
- Fix only reproduced defects; avoid speculative redesign and unnecessary feature expansion.
- Preserve Simple Editing and package isolation. Keep legacy editor/template systems untouched unless separately authorized.
- Keep shared-system changes separate from package-specific changes and add regression coverage for shared behavior.
- After each template, extract cross-template rules into this protocol and keep template-specific observations in that template's audit. Do not copy a template's unique design decisions into global factory rules.
- Keep documentation concise, dated, linked to exact commits, and append corrections rather than leaving contradictory status statements unresolved. Mark superseded status entries clearly.

### G. Current Lumen Folio learning checkpoint — 20 November 2026
Lumen Folio has substantial source implementation already: exact-element contextual selection, related destination controls, per-project image upload/replace/remove and asset rendering, alt text and focal position, editable metadata, six section backgrounds, collection ordering and management, theme controls, and inspector isolation. Do not restart these features.

The exact-commit Preview recorded for commit `412e74fad50f6a17c98d237ec0a0d0cade17ca92` is READY; 651 Site Studio tests passed, release checks passed, Vite build passed, and `/studio` returned HTTP 200. The deployment is at https://company-001-fj7auvq9r-bhavishyacodzs-projects.vercel.app/studio.

**Correct next classification:** primarily acceptance verification, not feature construction. Verify authenticated element selection, image upload → save → reopen, draft save/reopen, publish/public output, and Android/tablet/desktop behavior. If a flow fails, capture the exact reproduction and repair only that defect. Do not label the package customer-ready until those manual checks are recorded. Production, protected Supabase environments, and legacy systems remain out of scope.

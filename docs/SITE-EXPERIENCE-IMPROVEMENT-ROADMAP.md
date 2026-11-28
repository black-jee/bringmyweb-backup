# Company-001 — Site Experience Improvement Roadmap

Status: planning baseline; implementation must remain preview-first.

## Product standard

Company-001 should let a beginner discover a suitable website, understand its real capabilities, customize it confidently, preview it, publish it, and manage it without technical knowledge.

Familiar Flow is the shared platform design language. Individual template packages retain their own visual identity. Showcase claims must be derived from each package's registered capabilities and actual configured document; never invent a dashboard, booking flow, form, or WhatsApp action.

## Priority 0 — Protect the current experience

- Keep production branch, production Worker, production Supabase, customer data, auth, RLS, storage, and database schema untouched unless separately approved.
- Keep the legacy editor/template system isolated.
- Preserve Simple Editing while Advanced Editor work remains separate.
- Do not claim tests, deployment, or device QA without direct verification.
- Keep all changes on the active work branch and deploy only to Preview.

## Priority 1 — Performance and loading

### Current evidence
- Smart Showcase renderer/style preparation uses a shared two-slot queue.
- Gallery preview activation is deferred until near the viewport, with a 120px prewarm margin.
- Gallery uses a shared frozen empty asset map to avoid unnecessary preparation-effect reruns.
- My Sites batches owner-scoped latest-draft metadata and caches resolved preview documents in memory by draft ID/revision.
- Optional versioned WebP cover contract and Gallery rendering integration exist, but no genuine cover assets are registered.
- Persistent screenshot capture, private image storage, and revision-aware raster covers do not exist.
- Latest Gallery integration and queue changes still require full test/build verification and a fresh Preview; the prior Vercel free deployment cap blocked verification.

### Next work
1. Run the actual release checks, complete Site Studio test suite, and production build from a real checkout.
2. Profile cold and warm Gallery/My Sites loads on Android and desktop; record first useful paint, preview readiness, transferred bytes, and layout shift.
3. Use genuine registered-renderer WebP covers only after a safe, isolated capture runtime and private preview-only storage are confirmed.
4. Keep interactive showcase rendering separate from instant cover rendering.
5. Add revision invalidation, failure fallback, byte/dimension limits, and owner privacy tests before enabling saved-site covers.
6. Do not provision paid resources or alter account billing without explicit approval.

### Acceptance
- No card eagerly prepares previews far outside the viewport.
- Visible work is not starved behind offscreen work.
- Cold/warm timings and mobile transfer sizes are measured, not guessed.
- Cover images are authentic, version/revision-correct, and never cross users.
- Preview failures never block editing, saving, or publishing.

## Priority 2 — Familiar Flow consistency audit

Audit every reachable platform route, not only My Sites.

For each page inspect:
- page background, content width, spacing scale, typography, and heading hierarchy;
- navigation placement, active states, back behavior, and mobile navigation;
- buttons, cards, fields, dialogs, menus, badges, icons, and focus states;
- loading skeletons, empty states, error states, success feedback, and disabled states;
- responsive behavior at narrow phone, large phone, tablet, and desktop widths;
- contrast, keyboard operation, accessible names, and reduced-motion behavior.

### Acceptance
- Shared platform components use the same design tokens and interaction rules.
- Template-specific styling remains scoped to its package.
- No dark/legacy styles leak into Familiar Flow pages or template previews.
- Every async action gives clear progress and completion/failure feedback.

## Priority 3 — Template discovery and truthful showcase

- Improve category/search/filter clarity and useful no-results states.
- Show only capabilities that the package manifest and saved document actually support.
- Distinguish real configured actions (including WhatsApp destination/message) from generic feature labels.
- Keep Gallery starter-document previews distinct from imported-site previews.
- Make full preview and create/use-template actions obvious without crowding cards.
- Preserve accessible carousel controls and manual navigation; no autoplay by default.

### Acceptance
- Every displayed capability can be traced to registered metadata or actual document configuration.
- Imported websites never receive unrelated generic template covers.
- Missing preview data produces an honest fallback, not fabricated content.

## Priority 4 — Beginner-friendly editing and publishing

- Make save status and unsaved changes unmistakable.
- Improve first-edit guidance and contextual help without blocking experienced users.
- Add a publish-readiness summary for missing required content, invalid links, and incomplete configuration.
- Clarify the difference between editing, previewing, saving, and publishing.
- Keep destructive actions reversible where practical and confirm irreversible actions.

### Acceptance
- Users can tell whether changes are saved and what remains before publishing.
- Validation messages explain how to fix the problem.
- Preview never silently changes the saved draft.

## Priority 5 — My Sites management

- Make draft/published/failed states clear.
- Provide predictable quick actions and consistent card menus.
- Improve empty, loading, and error states.
- Preserve owner-scoped data access and revision-aware preview behavior.
- Ensure archive/delete semantics are explicit and safe.

### Acceptance
- Users can identify each site's status and next useful action at a glance.
- One failed card does not break the whole page.
- No cross-owner data or private evidence is exposed.

## Priority 6 — Release quality

- Test key journeys: open Gallery, filter, preview, create draft, edit, save, reopen, publish, and manage My Sites.
- Test registered templates and imported-site flows separately.
- Test mobile touch, keyboard navigation, reduced motion, slow network, failed assets, and stale revisions.
- Run release checks, Site Studio tests, and production build before Preview deployment.
- Perform hands-on Android and desktop visual QA against the exact deployed commit.

## Execution rule

Work one bounded phase at a time. For each phase: inspect current implementation, state the specific defect/opportunity, make the smallest safe change, add regression coverage, run available checks, update continuity documentation, and report the exact commit plus verification status. Do not merge or promote to production without explicit approval.

## Verified continuation checkpoint — 20 November 2026

- My Sites hero now displays a real registered template through the existing Smart Showcase renderer, instead of a hand-drawn mock website labelled as a live preview. The showcase stays lazy-loaded, uses the real starter document and package styles, and its controls are hidden in the decorative hero surface; full interactive section controls remain in the Gallery cards.
- Removed the obsolete mock-website markup and its unused Familiar Flow styling. The shared template count remains aligned with the Gallery list: imported legacy packages remain registered for existing drafts but are excluded from new starters.
- Added regression coverage for authentic hero preview wiring, lazy renderer reuse, styling, and consistent available-template counts. Updated the Gallery contract test after the shared package-list refactor.
- Final source checkpoint: `7be5fe070d2f5bb300f18eeb9c5b33f591c33639`.
- Render Preview `https://company-001-familiar-flow-preview.onrender.com/studio` is LIVE for this exact commit. Render reports **701 Site Studio tests passed, 0 failed**; release contracts passed; Vite production build completed successfully in **3.10s**. The SiteStudioWorkspace bundle is **205.53 kB / 54.32 kB gzip**.
- This is a Render Preview deployment only. Vercel quota status is unchanged. No production deployment or merge, no Supabase/database/RLS/storage/auth/customer-data change, and no legacy template/editor change. Authenticated Android/desktop visual QA remains outstanding.

## Final UI/UX checkpoint — 20 November 2026

- Added an explicit `FEATURED TEMPLATE · [template name]` label over the real My Sites hero showcase, so users can identify which registered starter they are seeing. The hero remains a lazy, non-interactive showcase; the Gallery continues to provide the full interactive carousel.
- Final implementation/test commit: `243d6e07ae9709083693d941d9966a6f29f07134`.
- Render Preview for this exact commit is LIVE at `https://company-001-familiar-flow-preview.onrender.com/studio`. The 701-test Site Studio suite passed (0 failures), all 7 theme-isolation release checks passed, and the Vite production build succeeded.
- No production deployment/merge, Supabase/database/RLS/storage/auth/customer-data change, or legacy template/editor change. Authenticated device QA remains a human verification step.

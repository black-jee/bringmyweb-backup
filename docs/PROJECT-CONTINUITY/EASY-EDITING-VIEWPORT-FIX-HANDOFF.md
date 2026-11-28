# Easy Editing Viewport / Zoom Fix Handoff

Date: 22 November 2026
Repository: `bhavishyacodz/Company-001`
Branch: `work/best-editing-system-20261121`

## Latest Preview release

- Deployment: `dpl_DDVmh77ToW86kp2e4CXvf1XSbeyd`
- Preview URL: https://company-001-l0rp46cyl-bhavishyacodzs-projects.vercel.app/studio
- Source commit: `fc0efe662b005ef43a4db8ebc438197a37db173a`
- Deployment state: READY (Preview only)
- Automated test result: 692 passed, 0 failed
- Vite production build completed successfully.

## User-reported issue

When the user clicks content / the floating Easy Editing panel to edit, the website view appears to zoom toward the selected text. The desired behaviour is that the website preview remains at its original scale and viewport position while the floating editor panel opens and changes context.

## Changes made

1. In `src/site-studio/editor/EasyEditingTemplateEditor.jsx`, preview selection now prevents default browser actions on editable preview targets. This stops preview links/buttons from navigating while the user is selecting content.
2. The preview wrapper prevents default double-click behaviour for editable targets.
3. In `src/site-studio/editor/easy-editing.css`, the preview render surface explicitly has `transform:none!important` and `zoom:1!important`; editable targets use `touch-action:manipulation`; the editing surface and floating panel disable scroll anchoring; the panel and panel body contain overscroll; editor inputs/textareas/selects use 16px text.
4. `tests/site-studio/easy-editing-runtime.test.js` checks the viewport protections and preview event handling.

## Required manual verification — not yet completed

Automated tests and Vercel build do not prove the visual issue is fixed in a real browser. The next manager must test the exact user flow on the READY Preview:

- Open a real draft in Easy Editing on Windows desktop at normal browser zoom.
- Click a small heading, a paragraph, a button label, and an image in the preview. Confirm the panel opens and the website preview does not zoom, jump, pan, resize, or change browser zoom.
- Switch Element ↔ Stack and select several different sections. Confirm the preview remains at the same scale and scroll position.
- Drag the floating panel, then click its controls and edit a heading. Confirm panel drag still works and no viewport jump occurs.
- Repeat on Android/mobile. Check that opening controls does not trigger browser focus zoom, that the keyboard does not unexpectedly shift the whole page, and that pinch zoom remains available for accessibility.
- Confirm that preview links/buttons are not activated while selecting their editable content.
- If any zoom/jump remains, inspect the actual browser's `window.scrollY`, `visualViewport.scale`, and layout before/after click. Distinguish browser page zoom, mobile focus zoom, scroll-to-anchor, and CSS transform. Fix the actual cause rather than stacking broad CSS overrides.

## Safety boundaries

- Preview-only. Never deploy to Production.
- Do not change Production Supabase, Testing001 Supabase, schema, RLS, storage, auth, customer data, or migrations.
- Do not delete legacy/paused editor source or customer drafts.
- Keep the six design templates visually distinct and preserve their package IDs and versions.
- Do not claim the zoom issue is fully resolved until manual browser QA passes.

## Next work

After viewport verification, continue the six-template Easy Editing audit: verify every visible text, heading, button, image, link, collection item and section setting maps to the correct schema path; verify save → reopen → publish → public rendering; record results and screenshots in the continuity docs. Keep Simple/Advanced/Professional paused according to the current product decision; do not resume them without explicit user approval.

 
## Follow-up: floating-panel input focus zoom — 22 November 2026

- The user reported a separate remaining issue: tapping/clicking a text field inside the floating panel still causes unwanted zoom. This is distinct from the preview auto-zoom issue the user had previously confirmed solved.
- A follow-up CSS guard now forces all non-checkbox/non-file inputs, textareas and selects inside the floating panel to a 16px font with `!important`, border-box sizing, mobile-safe text sizing and `touch-action:manipulation`. This is intended to prevent mobile browsers from auto-zooming when a small-font form control receives focus, even if inherited/template typography overrides normal declarations.
- Added regression assertions for the enforced 16px focus styles.
- Work is on `work/easy-editing-panel-focus-zoom-fix-20261122`.
- Preview build verification: Vercel deployment `dpl_7adxzWArJw3EbCEgNtGKrCqi8ekq` reached **READY** for commit `234813bdbdbfebe427ce5914aee5beb10d3e7dfc` at https://company-001-hjrsyhzm5-bhavishyacodzs-projects.vercel.app/studio. Release checks passed, the full Site Studio Node test suite completed without failures (including the new focus-zoom regression test), and the Vite build completed successfully in 4.67s. This is automated verification, not proof of the live focus behavior on a physical device.
- Do not change the viewport meta tag to disable user pinch zoom. Preserve accessibility zoom.
- Required manual QA: open a text field inside Element mode and Stack mode on Android Chrome and desktop browser; confirm the panel and page scale remain stable while the keyboard opens and text is edited. Verify all six templates and collection-item fields.


## Follow-up: preview buttons triggering navigation — 22 November 2026

- The user reported that clicking a button in the website preview could navigate away to the site or template gallery instead of opening the editing control.
- Root cause: the Easy Editing preview click-capture handler checked for `[data-av-path]` and returned before suppressing the event when no marker existed; it also did not stop propagation, allowing template-owned React click handlers to run.
- Fixed in `src/site-studio/editor/EasyEditingTemplateEditor.jsx`: every preview click is now prevented and stopped at the capture boundary before editable-marker lookup. Form submission and double-click propagation are also blocked while the preview is in Edit mode.
- Added regression assertions in `tests/site-studio/easy-editing-runtime.test.js` for event ordering, propagation stopping, and form-submit interception.
- Commits: `b7eae2ab9959b280962c8707cba0112c0369bae3`, `ce41b9d4f754209079bdf95992b365b32dff7d58`.
- Preview deployment **READY**: `dpl_8aSM4nWrZV38ehrVAZWigobTMWzQ`, https://company-001-jske020h0-bhavishyacodzs-projects.vercel.app/studio, source `76e979b2e865698f83109a122b618c830d5fcc88`.
- Automated checks: Site Studio suite **693 passed / 0 failed**, release checks passed, and Vite build completed.
- Manual QA is still required: verify CTA anchors, nav links, mobile-menu buttons, social links, and form buttons across all six templates; none may navigate or execute in Edit mode. Confirm that clicking a marked button opens the corresponding Element editor.
- The floating-panel input focus auto-zoom remains unresolved despite the prior 16px CSS guard. Investigate on Android Chrome and desktop using actual viewport measurements; preserve user pinch zoom.


## User preference follow-up — keyboard focus must not auto-frame the panel (22 November 2026)

The user clarified that the movement/zoom toward the floating panel while editing text is an intentional browser convenience, but they do not want it. Treat this as a UX preference, not a functional defect.

- Keep the floating panel available and editable; do not disable keyboard focus or normal text entry.
- Updated `index.html` viewport declaration with `interactive-widget=resizes-content` so supporting mobile browsers resize the layout viewport when the keyboard opens. This targets keyboard-induced visual viewport panning/reframing rather than changing the template renderer or editing controls.
- Kept `width=device-width, initial-scale=1.0`; did not add `maximum-scale=1` or `user-scalable=no`. Pinch zoom remains available.
- Added a regression test in `tests/site-studio/easy-editing-runtime.test.js` for the viewport policy and the no-pinch-lock requirement.
- Commits: `83e1cd40b0ef822ff6a73f3cf938f77995a7b589`, `3da7d85739937ee43460cf7249f61bd1a509f189`.
- Preview READY: https://company-001-8vkzg4gni-bhavishyacodzs-projects.vercel.app/studio (deployment `dpl_7C5hhF1Eba5EZNGnM5kXcVYyDkPh`).
- Important limitation: `interactive-widget=resizes-content` is browser-dependent and has not yet been manually verified on the user's Android device. Test focus in both Element and Stack modes, including collection fields; confirm the preview framing remains stationary, the panel remains usable above the keyboard, and pinch zoom still works. If the browser does not honor the viewport policy, investigate visualViewport/layout behavior before adding more CSS or JavaScript workarounds.

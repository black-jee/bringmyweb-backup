# Stack Mode — direct-selection experience specification

**Date:** 23 November 2026  
**Status:** Product direction confirmed by user; implementation not yet verified  
**Scope:** Native Stack Mode inside the existing Site Studio editor

## Product intent

Stack Mode should feel like a direct, immersive website-assembly surface. It is not a conventional editor panel with a carousel embedded inside it. The user should interact with the website itself, select a section, browse alternative designs centrally, and apply a choice with one tap.

The PS5 home screen is an interaction reference for horizontal browsing, focus, presentation and transitions only. Do not copy PlayStation branding, icons, artwork, sounds or exact proprietary UI.

## Core interaction contract

1. **Enter Stack Mode**
   - Immediately transition out of the ordinary editing chrome.
   - Hide Stack Mode-owned sidebars, inspectors, drawers, modal overlays and floating panels.
   - Place the user in a clean direct-selection state with the website canvas as the primary surface.
   - Preserve the current draft document, unsaved edits, undo/redo history and save state.

2. **Select a section**
   - The user taps/clicks a visible website section on the canvas.
   - The selected section receives a clear focus treatment and expands into a central, focused selection stage.
   - Other sections remain contextually visible or recede gracefully; they must not compete with the selected section.

3. **Browse design variations**
   - Show materially different ready-made layout variations in a horizontal carousel centered on screen.
   - Support touch swipe, trackpad/mouse horizontal browsing, keyboard navigation and visible focus states.
   - Make the active variation unmistakable; neighboring choices may remain partially visible to communicate that the rail is browsable.
   - Use the current section's actual text, images, links and collection content in previews wherever compatible, rather than generic empty thumbnails.
   - On narrow screens, prioritize the selected preview and maintain comfortable touch targets without horizontal page overflow.

4. **Apply a variation**
   - A single tap/click on a variation applies it immediately to the selected section.
   - Update the assembled website preview in place and retain compatible customer-authored content, asset IDs, links, collection item IDs and ordering.
   - Use the existing safe, package-owned variation registry and schema validation. Never accept arbitrary HTML, JavaScript or customer-supplied renderer names.
   - Provide an obvious undo path through the existing history system.

5. **Continue assembling**
   - Return focus to the full page/canvas after applying a variation.
   - The user can tap another section and repeat the same browse-and-apply loop.
   - A lightweight, non-obstructive exit/back affordance may be provided, but must not reintroduce persistent sidebars or overlays into the main interaction.

## Visual and motion direction

- The canvas is the main stage; selection controls are centered around the selected section.
- Use fluid transitions between page view, selected-section focus and horizontal variation browsing.
- Use scale, depth, opacity and spatial movement to communicate focus and hierarchy; do not rely on colour alone.
- Keep the website preview legible throughout transitions and avoid excessive motion.
- Respect reduced-motion preferences, keyboard access, visible focus, screen-reader labels and touch accessibility.
- The reference is the PS5-style interaction rhythm and spatial presentation, not its palette or exact interface.

## Explicit non-goals

- No persistent left/right sidebar or inspector while the direct-selection loop is active.
- No modal-over-modal or drawer-over-drawer workflow.
- No separate website builder or separate draft/document model.
- No changes to Easy Editing's existing workflow.
- No changes to Production, Supabase, customer data, legacy template/editor routes or paused theme decisions.

## Acceptance criteria

- [ ] Entering Stack Mode hides all Stack Mode-owned sidebars, drawers, inspectors and overlays immediately.
- [ ] The initial state presents the website canvas as the primary interactive surface.
- [ ] Tapping a section expands/focuses it without opening a conventional side panel.
- [ ] Design variations appear in a centered horizontal rail.
- [ ] Horizontal browsing works with Android touch swipe and desktop pointer/trackpad/keyboard.
- [ ] Each variation is a genuine layout difference, not merely a colour or token preset.
- [ ] Preview uses the selected section's real content and assets where compatible.
- [ ] One tap applies the selected variation and updates the live canvas.
- [ ] Applying a variation preserves compatible content and stable IDs.
- [ ] Undo restores the previous layout without losing content.
- [ ] Returning to the page allows immediate selection of another section.
- [ ] Reduced-motion and accessibility behavior are respected.
- [ ] Easy Editing remains unchanged and all work stays Preview-only.

## Implementation status

This is a confirmed product requirement, not a claim of completed implementation. The earlier CSS-only side-panel motion pass and horizontally scrolling picker cards do not satisfy this contract. The next implementation should redesign Stack Mode's interaction shell around the direct-selection loop rather than adding more animation to the existing panel-first interface.

## Safety and release boundaries

- Reuse the current native document, package registry, schema validation, asset resolver, history and save/revision services.
- Preserve the existing Simple/Easy Editing path and existing drafts.
- Keep changes on the work branch and deploy only to the isolated Stack Mode Preview.
- Do not modify Production, Production Supabase, Testing001 Supabase, RLS, migrations, Storage, Auth or customer data.
- Report automated tests, Preview READY, authenticated browser QA and physical Android acceptance separately.

# Template Gallery Palette Preview — 20 November 2026

## User requirement
Users must be able to inspect and compare a template's available real colour palettes on the Templates gallery card before selecting the template. Palette choices must not be hidden inside Full preview or the editor.

## Root cause
The template preview adapter exposed only Maison Velour and Lumen Folio. Vibe Card's five palette presets were available only inside its editor, so users could not discover them before selection.

## Changes
- Added `src/site-studio/packages/vibe-card/theme-presets.js` as the shared palette source.
- Updated Vibe Card editor and public renderer to consume the shared palette source.
- Registered all five Vibe Card presets in `template-preview-themes.js`.
- Added named, selectable palette swatches to each supported template gallery card.
- Selecting a swatch updates the actual card showcase through the selected themed document.
- Use template now passes the selected themed document to `createSite`, so the chosen palette is present in the new draft from the start.
- Updated the permanent intake contract with a mandatory pre-selection palette visibility rule and six acceptance checks.
- Added regression coverage for adapter support, gallery visibility, live showcase document wiring, shared palette definitions and selected-palette handoff.

## Files changed
- `src/site-studio/packages/vibe-card/theme-presets.js` (new)
- `src/site-studio/packages/template-preview-themes.js`
- `src/site-studio/editor/VibeCardEditor.jsx`
- `src/site-studio/renderer/VibeCardRenderer.jsx`
- `src/site-studio/refresh/StudioTemplateCard.jsx`
- `src/site-studio/SiteStudioWorkspace.jsx`
- `src/site-studio/refresh/studio-refresh-theme.css`
- `tests/site-studio/workspace-interactions.test.js`
- `docs/SITE-STUDIO-TEMPLATE-INTAKE.md`

## Verification status
Source changes are on `experiment/familiar-flow-full-site-20261120`. The exact latest Preview build/test result must be checked before calling this deployed or complete. Authenticated browser and Android QA must confirm that the gallery swatches visibly change the real showcase and that Use template creates a draft with the chosen palette.

## Boundaries
Preview branch only. No Production promotion, Supabase/database/RLS/storage/auth/customer-data changes, or legacy template/editor changes.

## Permanent rule
Read `docs/SITE-STUDIO-TEMPLATE-INTAKE.md` before any future template intake. The palette-before-selection requirement is a release blocker for every template that supports multiple palettes.


## Deployment verification — 20 November 2026

- Render Preview service: `company-001-familiar-flow-preview`.
- Preview URL: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio
- Deployed application commit: `49ec22c163e2beba47a717a1ef51752fa03441f5`.
- Render deployment: `dep-dc085um7bikc73fk0aog` — **LIVE / successful**.
- Automated Site Studio suite: **715 passed, 0 failed**.
- Vite production build: successful, 3.76 seconds.
- Palette visibility and live-themed-preview regression tests passed.
- Remaining validation: authenticated browser QA and Android/mobile visual QA, including manual confirmation that selecting a palette updates the visible gallery showcase and Use template opens the draft with that palette.
- No Production promotion or Supabase/database/RLS/storage/auth/customer-data changes. Legacy template/editor remains untouched.

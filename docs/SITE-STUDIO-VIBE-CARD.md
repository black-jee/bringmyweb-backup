# Vibe Card — Template Package


## Vibe Card template — 20 November 2026

- Added the isolated `tpl_vibe_card_v1` package to the Site Studio registry as a free **Creators & Bio Links** starter.
- Package includes a validated manifest and starter document, dedicated React renderer, scoped responsive CSS, and a Vibe Card Simple Editing experience for profile, featured spotlight, link cards, mini gallery, and contact options.
- The design follows the supplied mobile-first 540px creator-card composition, using the lavender/violet visual language, avatar, featured resource, social destinations, link stack, gallery tiles, and quick-connect area.
- Social and external destinations are sanitized. WhatsApp actions appear only for a valid international number. Contact is email/WhatsApp link-based; no fake form submission or success message is shown. Demo text and platform-level sample URLs must be replaced by the site owner.
- Added `tests/site-studio/vibe-card-package.test.js` for manifest, starter-document, showcase-section, and required-profile contracts.
- Verification status: source and test files are committed to the Familiar Flow experiment branch. Full release tests, complete Site Studio suite, Vite build, browser/mobile QA, and Preview deployment are still pending. Do not treat this as live in Render/Vercel until a fresh deployment for the latest branch head succeeds.
- Preview-only source change. No production deployment, Supabase/database/RLS/migration/storage/auth/customer-data change, or legacy template/editor change.


## Vibe Card Preview verification — 20 November 2026

- Latest Vibe Card source/test checkpoint: `844762ccc50bae4652f742150e357393aa9a08bf` on `experiment/familiar-flow-full-site-20261120`.
- Render Preview deployment `dep-dc07f27cd8ss73aafc8g` is **LIVE** for that exact commit: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio
- Render build ran the release checks, the full Site Studio test suite (**708 passed, 0 failed**), and the Vite production build. All 7 Site Studio theme-isolation release checks and Supabase Edge Function origin/authorization contract checks passed.
- Vibe Card-specific coverage passed: manifest validation, starter-document validation, registered showcase sections, required profile section, collection JSON/upload save guards, contact destination handling/no fake form success, and package-scoped responsive CSS.
- External interactive browser/Android visual QA has not been completed. The Render platform reports the deployment live, but an external page fetch from this verification session was unavailable; the user should open the Preview link and check the rendered page and editor flow.
- Preview only. No production deployment/merge, Supabase/database/RLS/migration/storage/auth/customer-data mutation, or legacy template/editor change.


## Vibe Card trusted release registration fix — 20 November 2026

- Diagnosed `site_package_unavailable`: frontend registry and Preview bundle contained `tpl_vibe_card_v1` / `1.0.0` / schema `1`, but Testing001's trusted `public.site_package_releases` allowlist had no matching row.
- Applied tracked migration `20261120164414_register_vibe_card_template_release` to Testing001 only.
- Verified the exact row exists and `is_active = true`. The create-draft RPC's existing allowlist check is preserved; no RPC/security bypass was introduced.
- Added repository migration `supabase/migrations/20261120164414_register_vibe_card_template_release.sql` and a regression test requiring its exact package identity.
- Updated the permanent template intake contract: every new template must include an idempotent release migration, a matching migration assertion, Testing001 registration verification, and a real draft-creation check before it is presented as usable.
- This was a narrow trusted-catalog data registration, not a schema/RLS/auth/storage change. No Production Supabase, Production branch, customer data, or legacy template/editor change.
- A fresh Render build is required for the new migration/test/docs commits. Actual authenticated Vibe Card draft creation still needs Preview verification after that build; do not claim end-to-end fixed until it succeeds.


## Vibe Card editor and palette enhancement — 20 November 2026

- Added preview click-to-edit: tapping a rendered element with `data-av-path` selects its owning editable field; section navigation and a contextual one-field inspector replace the previous all-fields-at-once form.
- Added five curated presets (Violet Studio, Soft Lavender, Calm Ocean, Fresh Mint, Warm Blush), custom page-background/text/accent/card-surface colour controls, and reset-to-Violet.
- Theme selection and overrides persist in `document.metadata.theme`; the public and preview renderer applies validated hex tokens through `--vc-*` CSS variables. Palette changes update the website preview itself, not just editor chrome.
- Corrected WhatsApp number validation so optional international `+` and phone characters are parsed as intended.
- Added tests for dedicated registry editor wiring, preview selection/contextual inspector, palette controls, renderer theme binding, token CSS, reset, and WhatsApp validation.
- Updated `docs/SITE-STUDIO-TEMPLATE-INTAKE.md` with mandatory editor wiring, click-to-edit, contextual inspector, collection controls, upload/save/reload/publish, palette persistence, and browser/Android QA acceptance gates.
- Explicit remaining gaps: link/gallery item editing is still raw JSON rather than beginner-friendly item cards; no precise image crop/position or per-element typography/style inspector yet. Do not call these complete. Build, full suite, Preview deployment and authenticated visual QA pending.
- Preview branch only; no Production or legacy template/editor changes. No additional Testing001 database changes in this editor/palette task.


## Vibe Card editor/palette verification — 20 November 2026

- Source commit tested and deployed: `1e5cc5d34badf6b18ce7e44c07015e92770964d7`.
- Render Preview deployment: `dep-dc07mqvcd8ss73aang7g` — **LIVE** at https://company-001-familiar-flow-preview-7bdg.onrender.com/studio.
- Full release/Site Studio test command: **712 passed, 0 failed**. The Vibe Card contextual editor/palette test and dedicated registry wiring test both passed.
- Vite production build completed successfully (`built in 3.40s`).
- The trusted Vibe Card package-release record is active in Testing001 from the previously recorded migration. No further Testing001 change was needed for editor/palette work.
- Authenticated browser/Android visual QA, real tap-to-edit behavior, and save/reopen/publish palette persistence are not independently verified by this automated build.
- Remaining editor limitations: link/gallery collections still use JSON array editing; image crop/position and per-element typography/style controls are not yet implemented. Keep these marked partial.
- Production and legacy template/editor systems remain untouched.


## Vibe Card contextual editor + palette final source checkpoint — 20 November 2026

- Latest source commit with direct social-link field mapping and the matching regression assertion: `bd4587d61be7f2c91d855b07e4c334c2a580d079`.
- Render Preview deployment `dep-dc07o2pm7unc73drf68g` is **LIVE** for that commit: https://company-001-familiar-flow-preview-7bdg.onrender.com/studio.
- Release/Site Studio test run: **712 tests, 712 passed, 0 failed**. Vibe Card contextual editor/palette contract, dedicated registry editor wiring, social link field mapping, and WhatsApp validation passed.
- Vite production build succeeded (`built in 3.44s`).
- This verifies source contracts, automated tests, build, and Render platform deployment. It does not prove authenticated browser interaction, visual parity, save/reopen/publish persistence, or Android QA.
- Known partials remain: link/gallery collection management is still a validated JSON editor rather than beginner-friendly item cards; crop/position and per-element typography/style controls are not built. Palette contrast across every real browser state still needs visual review.
- No new Testing001 changes for this editor/palette enhancement. The earlier trusted package-release registration remains active. Production and legacy template/editor systems remain untouched.

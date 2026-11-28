# Bhavishya Residences — Site Studio package checkpoint

**Date:** 19 November 2026  
**Branch:** `work/bhavishya-residences-template-20261119`  
**Base:** `main` at `4137b87eab7534c069b078648558087ef899322f`

## Scope and source fidelity

This is an original native React reconstruction using the visual and functional fragments available in the conversation (luxury residence landing page, statistics, FAQ accordion and enquiry flow). It is not claimed to be a line-for-line conversion of the full original HTML source, which was not available as a complete repository file or attachment.

## Package

- Display name: Bhavishya Residences
- ID: `tpl_bhavishya_residences_v1`
- Version: `1.0.0`; document schema: `1`
- Category: Real Estate; free tier pending product-tier decision; active gallery registration on this branch.
- Native renderer: announcement, header, hero, vision/about, highlights, residence cards, gallery, accessible FAQ, contact and enquiry.
- Simple Editing: package-specific controls now follow the established Solstice workflow: quick section navigation, click-preview-to-focus editing, section ordering, optional section visibility, collection add/remove/edit, logo/hero/card/gallery image uploads, live renderer preview and document validation; Advanced and Professional modes remain separate.
- Enquiry: uses the existing platform callback; confirmation appears only after successful callback. No fake email, WhatsApp, VIP pass, booking or payment confirmation.

## Boundaries

Production database, Supabase, RLS, storage, auth and deployment remain untouched. One additive release-registration migration was applied to Testing001 only: `register_bhavishya_residences_template_release` (package `tpl_bhavishya_residences_v1`, version `1.0.0`, schema `1`, active). No legacy template/editor imports. Existing packages and editor modes are retained.


## Verification checkpoint

- Candidate commit: `feeeeaf7746dbf07ef69248bfde4902300cd8604`.
- Vercel Preview deployment: `dpl_5UYw3qNAyatBHDXTRQeFDiyz7PLh`, state **READY**.
- Preview URL: `https://company-001-5tn2dm0a0-bhavishyacodzs-projects.vercel.app/studio`.
- Release checks: passed.
- Site Studio automated tests: **519 passed, 0 failed**.
- Vite production build: completed successfully (3.77 seconds).
- Vercel Preview is SSO-protected; access requires an authorized project/team session.
- Remaining before release sign-off: signed-in gallery walkthrough, create-draft and save/reopen verification, image-upload verification, enquiry callback verification, and desktop/mobile visual QA.
- Production `main` remains at its pre-branch base commit; no merge or production deployment was performed.


## Editor parity correction — 19 November 2026

- User reported the Bhavishya editor did not work like the other templates.
- Root cause: it had been implemented as a reduced standalone form, missing the Simple Editor workflow used by Solstice: quick section navigation, preview-click field focus and section reordering. Some brand controls were also grouped under the wrong section for preview-click mapping.
- Added shared navigation, focus helpers, section ordering, matching field-path attributes, header navigation editing and logo upload support. Corrected preview click mapping and upload handling for section-level assets.
- Added regression assertions for the shared Simple Editing workflow.
- Candidate code deployment: `dpl_F5ySdfmdosd3RxwU48PB19tGdeu4`; source `5bbbe0982f10897c6a593ee86cf4dd932d701ec0`.
- Manual signed-in interaction QA is still required; automated build success does not establish that the user's editor session behaves correctly on-device.


## Bhavishya public-renderer registration fix — 19 November 2026

- Added `tpl_bhavishya_residences_v1` to the published-site renderer loader map in `SiteStudioPublicApp.jsx`, pointing to the existing native `BhavishyaResidencesRenderer.jsx`.
- Added a regression assertion in `tests/site-studio/bhavishya-residences.test.js` so the package cannot be considered publicly wired without its loader entry.
- Source commits: `516115e95fa453dc38ada5956f4346bd0d4f53c7` (public loader) and `f2bdd8ffed9725808a7c6d901ed480220b4a2979` (regression test).
- This fixes public renderer selection only. It does not implement document-driven rendering or repeatable sections. No Production, Supabase, RLS, auth, storage, migration, legacy editor, or Simple Editing architecture changes.
- Preview deployment for the new commits and full automated test execution are pending verification; do not treat this change as release-signed-off until those checks complete.


## Bhavishya stable public section IDs — 19 November 2026

- Bhavishya public renderer now binds every current rendered section root to the matching document section ID, including the enquiry form, rather than relying on hard-coded DOM anchors.
- Safe fragment links accept stable IDs; legacy semantic aliases such as `#sec_hero`, `#sec_residences`, and `#sec_enquiry` resolve through the current section records. The enquiry alias maps to the package's `enquiry_form` section type.
- Header brand/navigation/CTA, hero CTAs, residence-card links, contact links, and footer brand use the resolver. Regression coverage added in `tests/site-studio/bhavishya-residences.test.js`.
- This is identity and navigation compatibility, not document-driven repeated-section rendering. Production and Supabase remain untouched. Preview verification pending.

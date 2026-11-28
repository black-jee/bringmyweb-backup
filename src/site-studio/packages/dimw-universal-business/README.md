# DIMW Universal Business Template

The general-purpose starter website for Bring My Web / DIMW. Built as a native Site Studio package using the shared Easy Editing engine. LeadFlow — Digital Agency Edition is a separate agency-focused package using the same shared engine; neither package owns a custom editor.

## Sections
Brand/header, hero, about, services, products, pricing, gallery, portfolio, testimonials, FAQ, contact, enquiry form and footer.

Optional sections start hidden until the business owner enables them. The package includes structured, stable-ID repeaters for every card/list, image-asset fields, safe links, editable copy, and section ordering/visibility through the shared engine.

## Enquiry forms
Five visual variants are available through the formStyle property: Minimal, Modern, Elegant, Creative and Corporate. They share the same validated submission adapter and data fields. A success state appears only after the configured onSubmitEnquiry callback resolves.

The previous Preview-chat filenames (shared.css, designs.css, forms.js, and four designs/*.html files) were supplied in the earlier conversation, but their complete source files are not present in the current repository snapshot. The five visual variants and safe shared behavior have been rebuilt natively here. Exact source-level or pixel-for-pixel parity with those earlier files is not claimed.

## Compatibility and archive policy
The six previous design packages are retained in the registry with status retired. Their IDs, schemas, renderers and saved drafts remain available for compatibility; they are hidden from new template selection. The imported-website package is also retained as retired compatibility-only content. No old package files or customer drafts are deleted.

## Safety
No arbitrary HTML is stored or rendered. Links are allowlisted to in-page anchors, HTTPS, mailto and tel. Images use Site Studio asset IDs and resolved asset URLs. Enquiry delivery continues through the existing server-side Site Studio callback; this package does not invent a backend endpoint or claim a message was saved when it was not.

## Automated verification and Preview

- Release routing, theme-isolation and Supabase Edge Function contract checks passed.
- The full `node --test tests/site-studio/*.test.js` suite passed as part of Vercel's prebuild chain.
- Vite production build completed successfully.
- Preview: https://company-001-eiv4exweg-bhavishyacodzs-projects.vercel.app/studio (deployment `dpl_2w8t3Rgewafu4ZxAwh7FteWRM22P`, commit `dd5a78daa1ac6fa1f2a32ccfb59627c89d53a3bf`).

## Manual QA still required
Authenticated desktop, tablet and Android verification; real asset upload; all five form styles; draft save/reopen; publish/public rendering; and actual enquiry delivery through the existing preview backend must pass before customer-ready status is claimed.

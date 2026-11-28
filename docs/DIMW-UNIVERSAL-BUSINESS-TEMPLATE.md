# DIMW Universal Business Template — implementation checkpoint

**Work branch:** work/dimw-universal-business-template-20261123  
**Base:** main commit 071f854af03e684129f55ceb174e76d2c8c88354 (23 November 2026)

## Product decision
DIMW Universal Business is the single active template for new customer sites. It uses the existing Site Studio package registry, JSON document/schema validation, published renderer loader and shared Easy Editing engine. Easy Editing remains the only active editor; Element and Stack are panel contexts, not separate modes. Dark mode remains paused and hidden.

## Package
- Package ID: tpl_dimw_universal_business_v1
- Version: 1.0.0; document schema version: 1
- Renderer: src/site-studio/packages/dimw-universal-business/Template.jsx
- Schema: schema.json; starter document: default-data.json; scoped styling: styles.css / universal-business.css
- Editable sections: Brand, Home, About, Services, Products, Pricing, Gallery, Portfolio, Testimonials, FAQ, Contact, Enquiry and Footer.
- Collections use stable IDs and typed Easy Editing controls. Optional sections start disabled, so owners can enable only what their business needs.
- Canvas content exposes stable data-bmw-id identifiers and shared data-av-path bindings.

## Enquiry form collection
The native Enquiry section offers five visual styles: Minimal, Modern, Elegant, Creative and Corporate. All use the same onSubmitEnquiry callback and payload fields (name, email, phone, message). No standalone HTML form is embedded. A success state appears only after the callback resolves; preview mode clearly disables submission.

The earlier Preview-chat files are referenced in continuity as shared.css, designs.css, forms.js, designs/minimal.html, designs/modern.html, designs/elegant.html and designs/creative.html. Their full original contents are not available in the current repository snapshot, so the five variants and shared behavior have been reconstructed natively. Exact pixel parity with the earlier prototype is not claimed.

## Archive behavior
The six previous designs are retained in the registry with retired status, not deleted. Their package IDs and source files remain so old drafts and published sites can still resolve their original renderers. They are hidden from the default new-template list. The Imported Website compatibility package is also retained as retired compatibility-only content so new template selection offers one universal starter.

## Safety and boundaries
- No arbitrary HTML rendering or direct DOM injection.
- External destinations are restricted to safe HTTPS/mailto/tel and known in-page anchors.
- Images use the existing site asset-ID resolver.
- No Supabase schema, RLS, Storage, Auth, Edge Function, customer data, production branch or production deployment changes.
- No GitHub Actions or CircleCI.
- **Automated verification:** release routing/theme-isolation/Supabase Edge Function contract checks passed; the complete `node --test tests/site-studio/*.test.js` suite passed; Vite production build completed successfully.
- **Preview:** READY — https://company-001-eiv4exweg-bhavishyacodzs-projects.vercel.app/studio (deployment `dpl_2w8t3Rgewafu4ZxAwh7FteWRM22P`, commit `dd5a78daa1ac6fa1f2a32ccfb59627c89d53a3bf`). Preview-only; no production promotion.
- Testing001 trusted release registration: applied migration `20261123082410_register_dimw_universal_business_template_release`; verified active row for package `tpl_dimw_universal_business_v1`, version `1.0.0`, schema `1`.
- Authenticated Android/desktop QA, actual upload, save/reopen/publish and enquiry-delivery checks remain mandatory before customer-ready status.


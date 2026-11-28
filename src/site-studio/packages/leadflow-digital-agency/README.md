# LeadFlow — Digital Agency Edition

LeadFlow is a native Site Studio template package for digital marketing agencies, growth studios and marketing consultants. It uses the existing Universal Template Engine and shared Easy Editing workflow; it does not ship a second editor or a private form backend.

## Package contract

- Package ID: `tpl_leadflow_digital_agency_v1`
- Version: `1.0.0`; document schema version: `1`
- Renderer: `Template.jsx`
- Starter document: `default-data.json`
- Editing contract: `schema.json`
- Scoped presentation: `styles.css` → `leadflow.css`

## Sections

Brand/header, hero, trust/proof points, services, about, selected work, why choose us, testimonials, pricing, FAQ, lead enquiry, contact, final CTA and footer.

The package exposes **47 schema-backed layout choices across 13 section families**. The shared editor controls the document, section ordering/visibility, saving and publishing. Layout variants are presentation properties on the same section data contract.

## Lead capture

The enquiry section uses the existing Site Studio `onSubmitEnquiry` callback and the shared contact validation. It does not emit an unhandled browser event, write to a new database table, or claim success when no callback is configured. Preview mode disables submission; published delivery still depends on the existing host callback being configured and verified.

## Content integrity

The starter brand and project cards are illustrative demo content. Portfolio items explicitly ask the owner to replace sample concepts with real work. Testimonials start disabled and empty. The starter does not invent customer names, verified results, client logos, addresses or guaranteed performance metrics. Pricing is framed as a conversation rather than unsupported market rates.

## Styling and accessibility

All package CSS is scoped beneath `.leadflow-template`; theme variables do not use global `:root`. Responsive breakpoints, keyboard focus styles and reduced-motion handling are retained. Images resolve through the shared asset-ID map rather than arbitrary external image URLs.

## Verification boundary

Automated package/schema and renderer tests are added with this package. A passing build does not establish authenticated save/reopen/publish, live enquiry delivery, or Android visual acceptance. Those remain release gates. No production, Supabase, customer-data or database migration changes are part of this package.

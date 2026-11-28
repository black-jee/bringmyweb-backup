# LeadFlow — Digital Agency Edition

**Package ID:** `tpl_leadflow_digital_agency_v1`  
**Version:** `1.0.0`  
**Work branch:** `work/dimw-universal-business-template-20261123`  
**Status:** Registered in the work branch; Preview/build and authenticated manual QA remain release gates.

## Product scope

A conversion-oriented website for digital marketing agencies, growth studios and marketing consultants. The package is an independent design package inside the existing Site Studio Universal Template Engine. It reuses the shared renderer contract, schema-driven Easy Editing, asset resolver, enquiry callback, draft lifecycle and publish workflow.

## Section set and variations

The page contains Brand, Hero, Trust/Proof, Services, About, Portfolio, Why Choose Us, Testimonials, Pricing, FAQ, Enquiry, Contact, Final CTA and Footer. Thirteen section families expose 47 layout choices through `props.layoutVariant`; switching a layout keeps the same content model.

## Safe lead capture

The enquiry renderer delegates to the existing `onSubmitEnquiry` callback and shared `validateEnquiryContact` validation. It never assumes a new backend, emits an unhandled custom event, or shows success without a resolved callback. Preview mode is disabled for submission. Actual delivery still requires host configuration and end-to-end verification.

## Honest demo content

The LeadFlow Agency brand is sample content. Portfolio cards are labelled sample concepts and ask owners to replace them with real work. Testimonials are disabled and empty by default. No fabricated customer identities, client logos, quantified results, verified outcome claims or fixed market prices are presented as facts. Owners must replace demo copy before publishing.

## Isolation

- CSS is scoped under `.leadflow-template`; design tokens do not modify global `:root`.
- Images use the existing asset-ID resolver.
- Links use the existing safe URL helper.
- The package does not introduce arbitrary HTML, a custom editor, or a form persistence endpoint.
- Existing DIMW Universal Business and retired package source remains unchanged.
- No Production, Supabase, database, RLS, Storage, Auth, migrations or customer data was changed.

## Automated and manual release gates

Focused tests cover schema/document validation, section order, all 47 layout choices, editor binding declarations, callback-based enquiry behavior, demo-content safeguards, CSS scoping, registry registration and Stack Mode's schema-driven design rail. A separate structural audit of the actual package JSON/schema/bindings returned zero issues. The full automated suite, release checks and Vite build remain unexecuted. Vercel Preview creation was rejected by the free daily deployment quota (retry after 24 hours); no deployment is claimed. Authenticated desktop/tablet/Android preview, image upload, draft save/reopen, publish/public rendering and actual enquiry delivery remain separate manual acceptance gates.

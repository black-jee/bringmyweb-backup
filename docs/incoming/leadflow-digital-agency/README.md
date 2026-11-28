# LeadFlow — Digital Agency Edition (incoming source archive)

**Status:** Intake in progress; not an active template package.

This folder preserves Gemini-generated source supplied by the user before any compatibility adaptation. It is intentionally outside the active template registry.

## Archived source
- `components/common/SectionWrapper.jsx`
- `components/common/Icons.jsx`
- `components/common/DynamicForm.jsx`

## Received in conversation; archive pass still pending
- `components/sections/HeaderSection.jsx`
- `components/sections/TrustBarSection.jsx`
- `components/sections/ServicesSection.jsx`
- `components/sections/AboutSection.jsx`
- `components/sections/PortfolioSection.jsx`
- `components/sections/WhyChooseUsSection.jsx`

The user is still supplying more source. Do not mark the package complete until the user says **Done** and every received file has been archived.

## Integration guardrails
- Read `DOCUMENTATION.md`, `docs/PROJECT-CONTINUITY/START-HERE.md`, and the Template Package Standard before adapting.
- The package standard requires a renderer, strict JSON starter document, and schema; this source set is not yet compatible as-is.
- Do not register or deploy this folder. Adapt into the shared Universal Template Engine only after full intake and user approval.
- Keep all demo metrics, client names, testimonials, and contact details explicitly sample/replaceable.
- The form must use the platform's existing secure enquiry callback. A dispatched browser CustomEvent alone does not prove delivery.
- No production, Supabase, customer data, or existing template changes.

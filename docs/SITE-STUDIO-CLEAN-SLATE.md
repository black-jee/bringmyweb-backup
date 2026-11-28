# Site Studio Clean-Slate Direction

Status: approved direction; scoped legacy source cleanup authorized and in progress
Branch: work/site-studio-clean-slate-20261113
Base commit: cb60334107c5c885fcf06484eb7c6b8a560e2dca

## Product decision

Build a genuinely new Site Studio experience on this branch. Do not continue the legacy organiser dashboard or the previous template-gallery-first experience as the user-facing product.

The new Site Studio must not expose:
- King Login or any King Control Room entry point.
- Legacy organiser dashboard, organiser account panel, or legacy event-template navigation.
- The old template gallery, template showcase, or old template-specific tabs.
- Links that route a Site Studio user into the legacy organiser/King system.

## New experience principles

- Treat Site Studio as the single product workspace, not as a wrapper around the old dashboard.
- Design the complete journey afresh: entry/authentication, first-run onboarding, workspace home, create flow, editing, preview, publishing, site management, and account settings.
- Use a clean, coherent navigation model. Do not carry forward old tabs merely because they exist in the current code.
- Templates may be used internally as implementation building blocks only if they do not dictate the product navigation or constrain the new creation experience. The user-facing experience must not be a legacy template gallery.
- Keep Simple Editing and Advanced Editing decisions open for the new design; do not assume old editor screens are mandatory.
- Mobile-first, especially Android browser usability, with responsive desktop support.
- Keep authentication and authorization secure. The current Site Studio auth implementation may be reused only after it is reviewed as part of the new journey; do not bring the legacy King Login into it.

## Data and release boundaries

- Production and Preview must use TESTING 001 (vctyqqzedytovfsayqae) per the latest explicit environment policy.
- Do not change Supabase schema, migrations, RLS, Storage, Auth provider settings, or account data without separate explicit approval.
- Do not merge to main, deploy Preview or Production, or alter deployment configuration without explicit approval.
- Do not run GitHub Actions or CircleCI.
- Preserve existing branches and history. The user explicitly approved removing the legacy BGMI/eSports and Arctic Winter frontend/template source plus the old signup/account screen from this clean-slate branch.
- Do not delete Supabase migrations, Edge Functions, account data, or Git history as part of this frontend cleanup. Those remain untouched unless separately approved.

## Approved source cleanup scope

- Replace the legacy `src/main.jsx` application shell so `/login`, `/signup`, recovery, `/studio`, and published `/site/:slug` routes use the isolated Site Studio application.
- Remove the legacy signup/account experience that was embedded in the old `src/main.jsx` AccountPanel.
- Remove the BGMI/eSports and Arctic Winter frontend/dashboard components and their dedicated styling from this branch.
- Remove obsolete release-check scripts that only validated the deleted legacy organiser/Arctic screens; retain Vercel route checks, Site Studio tests, and Supabase Edge Function security contract checks.
- Preserve Serene/Solstice Site Studio package infrastructure for now; it is not part of this explicitly approved legacy BGMI/Arctic cleanup scope.

## Immediate implementation sequence

1. Map all current routes and visible navigation so no legacy entry point leaks into Site Studio.
2. Define the new information architecture and screen states before wiring data operations.
3. Build a new Site Studio shell and mobile-first workspace home in isolated new components.
4. Connect the existing safe auth/data contracts only where compatible; fail closed on unsupported operations.
5. Build the new create/edit/preview/publish journeys without reusing the old template-gallery UI.
6. Add route, navigation, accessibility, mobile, and regression tests.
7. Run local source tests and build checks; report exact results. No deployment without approval.

## Acceptance criteria

- Opening /studio shows only the new Site Studio product, with no legacy organiser/King UI.
- Login/signup/recovery routes are part of the new product journey and contain no King Login entry.
- No Site Studio navigation or page links to the legacy organiser dashboard, King Control Room, or old template gallery.
- New workspace navigation is intentionally designed and documented; no inherited tabs remain by default.
- Existing production and preview deployments remain untouched until explicit approval.

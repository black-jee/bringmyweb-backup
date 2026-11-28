# Public Website Reviews — Approval-First Workflow

Updated: 25 November 2026

## Customer experience
- All published DIMW website templates can display approved customer reviews and a review submission form when `VITE_SITE_PUBLIC_REVIEWS_ENABLED=true`.
- Submission asks for name, email, a 1–5 rating and written review.
- Email is retained privately for moderation and is never returned by the public read RPC.
- New submissions enter `pending`; they are not publicly visible until approved.
- Public visitors can read approved reviews only.

## BHAVISHYA moderation
- The private owner dashboard has a Reviews & Feedback queue with pending/approved/rejected/all filters.
- Approve publishes a review on its website; Reject keeps it private.
- Server RPCs independently require the platform-owner AAL2 and active-account checks.
- The direct-link dashboard demo includes fictional sample reviews and local-only approval/rejection controls. It does not access or modify real review data.

## Backend and safety
- Migration sources: `supabase/migrations/20261125125535_site_studio_public_customer_reviews.sql` and `supabase/migrations/20261125130123_harden_site_public_review_rpc_wrappers.sql` and `supabase/migrations/20261125130204_harden_site_public_review_rpc_wrappers.sql`.
- Proposal creates private review and rate-limit tables, an anonymous submission RPC, approved-only public read RPC, and AAL2-only moderation RPCs.
- Public submissions are limited to five per project per minute.
- Direct table access is denied; no public API returns reviewer email.
- No external email/notification delivery is included.
- Applied to Testing001 only as migrations `20261125125535_site_studio_public_customer_reviews` and the idempotent `harden_site_public_review_rpc_wrappers` history entries (versions `20261125130123` and `20261125130204`).
- Production database remains untouched.
- Preview activation is controlled by the build-time `VITE_SITE_PUBLIC_REVIEWS_ENABLED` flag. The flag was explicitly set to `true` on the Render Preview service after the Testing001 schema, RPC grants, RLS, and AAL2 checks passed. Production remains untouched.

## Current status
- Preview source contains the public review form on every published template, approved-only public review display, public RPC adapter, BHAVISHYA owner moderation UI, and a sample-only demo walkthrough.
- SQL migration is live in Testing001. Runtime PGlite test passed; live schema/RPC grants and RLS were verified.
- Preview environment flag `VITE_SITE_PUBLIC_REVIEWS_ENABLED=true` was explicitly set on the Render Preview service. Deployment `dep-dc3hr66k1f9s73augqkg` is LIVE (25 Nov 2026); it includes the all-template review form and the BHAVISHYA review queue. Production remains untouched.
- Public RPCs are SECURITY INVOKER wrappers; SECURITY DEFINER helpers are in the private schema. Supabase advisor scan no longer reports review-related SECURITY DEFINER functions in the exposed public schema.
- No Production code deployment, database change, auth setting change, or customer-data operation was performed.


## Activation verification — 25 November 2026
- Rechecked Testing001 after activation: 0 review rows, 2 private-table deny policies, public RPC wrappers are SECURITY INVOKER, and SECURITY DEFINER helpers exist only in the private schema.
- Verified anon can execute public submit and approved-only public-read RPCs; anon cannot execute owner inbox/moderation RPCs. Authenticated owner inbox/moderation RPCs are granted and repeat the platform-owner AAL2/active-account check.
- Fixed the BHAVISHYA All Reviews filter to send literal `all` instead of NULL; source commit `50dff2f50d862f5bcbe12120a98b23060ef67f71`. Release build reported 1,032 tests passed / 0 failed.
- Render Preview flag was set to true and deployment `dep-dc3hr66k1f9s73augqkg` reached LIVE. No test review was inserted into customer data. A real customer-facing submission and owner approval round-trip still requires an authorised human smoke test using a published Preview site.

> **Historical Testing001 review (13 November 2026).** This review identified missing active-account guards in the Site Studio migration set. The integration branch now contains seven follow-up security migrations, but those migrations are still absent from the live Testing001 ledger. Revalidate after an approved migration rollout.

# Site Studio Suspension Boundary Review — 13 November 2026

## Confirmed in Testing001

The Site Studio migration set was inspected in the already-migrated Testing001 database. Authenticated owner RLS policies on `site_projects`, `site_drafts`, `site_versions`, `site_publications`, and `site_enquiries` use owner UID checks but do not require `private.is_active_account()`.

The four `SECURITY DEFINER` internal write functions (create/save/publish/unpublish) require a non-null UID and check ownership/revision where applicable, but do not check whether the actor is suspended or banned. The two Site Studio Storage owner upload/delete policies also do not check active account state.

This is a gap in the pending Site Studio migration design: if the nine migrations were applied without a follow-up, a suspended account could potentially retain access to its private Studio data and owner operations. This is not a claim that any current Production Site Studio records are affected; the nine migrations remain unapplied there.

## Existing helper verified

Production has `private.is_active_account()` with SECURITY DEFINER and empty search_path. Production catalog checks confirm authenticated has private schema USAGE and EXECUTE on this helper. It checks `auth.users.banned_until` and `raw_app_meta_data.account_suspended`.

## Draft remediation

A separate branch `security/public-anon-column-grants-20261113` now contains:
- `supabase/migrations/20261113130000_enforce_active_account_for_site_studio.sql`
- `docs/PROJECT-CONTINUITY/2026-11-13-SITE-STUDIO-SUSPENSION-HARDENING.md`

The migration adds active-account checks to all four private write RPCs, all authenticated private owner policies, and Site Studio asset upload/delete policies. It intentionally leaves public published-site reads and public enquiry submissions available.

## Required validation

Test active owner success; suspended/banned owner rejection for create/save/publish/unpublish; cross-owner private reads/writes denied; storage upload/delete denied for suspended and wrong owners; public published-site reads and public enquiry submission still work. Verify existing data, revisions and publications remain unchanged.

No Production schema, data, Auth, Storage or function was changed while preparing this proposal. The migration remains separate from the exact nine approved Site Studio migrations and must pass isolated non-production behavioral tests before merge.

> **Historical audit snapshot (13 November 2026).** This report was prepared before the Option B database cutover and refers to the former Production project (`zkzgkovwktljfuuuhivk`) unless otherwise stated. That project is now retained as an untouched backup. Treat these findings as historical evidence about that backup, not as current Testing001 status; refresh the audit before acting on either database.

# Anonymous Public API Security Review — 13 November 2026

## Confirmed Production exposure

The anonymous role currently has table-level SELECT on `public.events` and `public.organizers`. The corresponding column privilege inventory shows every column is readable for rows permitted by RLS, including:
- `events.review_note`
- `organizers.owner_user_id`
- organiser plan/quota/activation metadata

No anonymous SELECT grant was found on the other inspected public application tables. No public-schema views were found. Authenticated dashboard queries on these tables use the authenticated Supabase client and have separate authenticated grants.

## Public route projection

The live public event route in `src/main.jsx` uses the publishable key and queries a published event by event slug, embedding organiser `slug,display_name,status` and filtering the organiser by approved status.

Required anonymous fields were mapped, including the join/filter columns:
- Events: `organizer_id,slug,status,title,category,game_title,team_format,team_size,entry_fee_minor,prize_pool_label,description,rules,starts_at,registration_closes_at,payment_instructions,payment_qr_public_url,branding`.
- Organisers: `id,slug,display_name,status`.

The current event RLS policy checks only `events.status='published'`. It does not independently require the linked organiser to remain approved. The current published Production event belongs to an approved organiser, so no existing row violating this relationship was found; the policy gap remains.

## Draft remediation branch created

A separate branch was created from `release/site-studio-schema-20261113`:
`security/public-anon-column-grants-20261113`

That base branch contains exactly the nine approved Site Studio migration files and excludes the two explicitly excluded migration files. The separate security branch adds:
- `supabase/migrations/20261113120000_harden_anonymous_public_event_projection.sql`
- `docs/PROJECT-CONTINUITY/2026-11-13-ANONYMOUS-PUBLIC-API-HARDENING.md`

The draft migration revokes anonymous table-level SELECT, grants only the public route projection plus required join/filter columns, and strengthens the anonymous event policy to require both a published event and approved organiser. It does not alter authenticated or service-role grants.

## Verification required before merge or Production

- Verify column-level privileges for allowed and denied fields.
- Verify authenticated and service-role grants are unchanged.
- Verify direct anonymous reads cannot return an event linked to a pending/suspended organiser.
- Verify exact PostgREST embedded query from `src/main.jsx` works with the publishable key.
- Verify public page rendering and registration submission.
- Verify authenticated organiser workspace and Owner Panel reads remain intact.
- Apply first to an isolated non-production database using the exact migration file and test all cases.
- Only then review and merge. Do not include this proposal in the exact nine-migration Production release without a separate test gate.

No Production SQL, grants, policies, data or deployment was changed while preparing this proposal.

# Company-001 — Preview and Site Studio Audit (11 November 2026)

## Scope and safety

- Repository: `bhavishyacodz/Company-001`
- Audited branch: `architecture/template-system-replacement`
- Audited commit: `c331c587321f4eaecd2ece4781c0966fa98e305d`
- Preview project: Vercel project `company-001` (`prj_v8tU2wWrkMe2wikJMz2VDdqAcseD`)
- Preview deployment: `dpl_2du5MpGuuR1BZ4Dz214RUu68e7sq`
- Preview URL: https://company-001-h75oms2ie-bhavishyacodzs-projects.vercel.app/
- Supabase inspected: Testing001 (`vctyqqzedytovfsayqae`) only.
- Production Worker and Production Supabase were not queried or changed.
- No database writes, migrations, RLS changes, Edge Function deployments, bucket changes, or production actions were performed.

## Confirmed My Sites / black-screen cause

The current authenticated organizer route in `src/main.jsx` still renders `src/OrganizerWorkspace.jsx`. That component imports `src/workspace.css`, whose workspace shell and cards explicitly use near-black backgrounds and dark-theme text/border colors (for example `#0a0b12`, `#12151f`, and `#0d1018`). The previous platform wrapper did not override these explicit declarations. This is a source-level confirmed dark-theme cause; an authenticated browser session was not available to independently inspect the rendered DOM or console.

This route is not the approved replacement architecture. The repository's governing decision requires the new template system to be independent and prohibits importing legacy dashboard, editor, renderer, template CSS, or provisioning code into the new system. Therefore, this audit deliberately does not patch the legacy workspace CSS or make that workspace the new system.

## New Site Studio implementation status

- `src/site-studio/` contains a Serene Studio package, manifest, default document, renderer, schema validation, editor prototype, draft service, and a Supabase transport adapter.
- `src/site-studio/TemplateGallery.jsx` provides a package preview. Its UI explicitly says draft creation and saving are not enabled.
- `src/site-studio/editor/SereneStudioEditor.jsx` is local-only and explicitly says changes are not saved.
- `src/site-studio/drafts/supabase-draft-adapter.js` calls `load_site_draft` and `save_site_draft`.
- Read-only Testing001 catalog checks confirmed there is no `site_drafts` table and neither RPC exists. No `site_*` tables/functions were found in the inspected schemas.
- Consequently, the new dashboard, persistent My Sites list, editor save/load, publishing, public rendering route, and enquiry capture workflow are not end-to-end connected yet.
- The draft adapter contract and versioning/database contract remain proposed specifications, not approved SQL migrations. They require disposable-local database tests and contract closure before shared Testing001 migration work.

## Testing001 database and security review

- Project status: `ACTIVE_HEALTHY`; region `ap-northeast-2`.
- All 16 inspected public tables and both inspected private tables have RLS enabled.
- The five public `demo_*` tables and two private internal tables have no RLS policies. Their current design is service-role/Edge-Function mediated; direct browser access remains denied by RLS. Do not add broad policies merely to silence the advisor.
- The `payment-evidence` Storage bucket is private, with a 3 MiB object limit and JPEG/PNG/WebP MIME allowlist.
- Eight Edge Functions are active. Public endpoints with `verify_jwt=false` require their own endpoint-level controls; protected owner/payment operations use JWT verification. The inspected registration and business-enquiry code includes request-size limits, origin checks, validation, rate limiting, and no-store responses. A complete independent code review of every Edge Function is still outstanding.
- The security advisor reports five authenticated-executable SECURITY DEFINER RPCs. The two provisioning functions inspected derive identity from `auth.uid()`, check active-account status, reject platform-owner accounts, and require organizer role. The three review RPCs still require a dedicated source-level review; do not revoke their grants blindly because the UI relies on authorized review workflows.
- The security advisor reports leaked-password protection disabled. This is an Auth configuration item; it was not changed.
- Performance advisor reports three foreign keys without covering indexes and 18 unused indexes. Do not create/drop indexes without reviewing query plans and migration history.
- Health advisor returned no findings.

## Preview deployment review

- Latest deployment state: `READY`; Vercel project reports `live=false` and deployment target `null`, so this is not a production promotion.
- Preview environment variables are scoped to branch `architecture/template-system-replacement`, target `preview`, with comments identifying Testing001 only. No hidden production environment variables were returned in the listing.
- Vercel SSO protection is enabled for deployments except custom domains.
- Build logs show Vercel ran `npm run build` → `vite build`; Site Studio unit tests were not run as part of that deployment.
- Runtime-log query returned no matching error/fatal logs in the available 30-minute window. This is not equivalent to an authenticated browser test; the Hobby retention window is limited.
- Build readiness does not prove that My Sites works in an authenticated browser.

## Safe source change in this audit branch

Added npm's `prebuild` lifecycle script to run `npm run test:site-studio` before every `npm run build`. This makes the existing Site Studio unit suite a mandatory Vercel build gate without changing database or production infrastructure. The next preview build must confirm the tests pass.

## Remaining work — ordered gates

1. Complete the Site Studio package/document/renderer/editor contracts and reconcile the Serene Studio product brief.
2. Implement and test the new draft/version database design in a disposable local Supabase environment. Do not use legacy `events`, legacy template keys, legacy provisioning RPCs, or payment-evidence storage for Site Studio.
3. Close the authenticated load/save authorization and atomic revision tests; implement additive `site_*` schema/RPCs only after local tests and review.
4. Implement editor Save/Load, a real new-system My Sites dashboard, publication/version pointers, and public renderer routing.
5. Implement the separate enquiry-capture service, abuse controls, owner-only enquiry access, and retention/privacy behavior.
6. Implement the isolated site-asset service only after quota, retention, and ownership decisions are approved.
7. Run unit, SQL/pgTAP, concurrency, security, mobile, and authenticated end-to-end tests in an isolated preview environment connected only to Testing001 after the required approval.
8. Switch the preview route to the new system only after end-to-end acceptance. Keep the legacy system untouched and isolated; do not delete it as part of this work.
9. Update `DOCUMENTATION.md` and `docs/PROJECT-CONTINUITY/START-HERE.md` with each accepted phase.

## Explicitly not done

- The black screen is not yet fixed.
- My Sites has not yet been replaced with the new Site Studio dashboard.
- No Testing001 database object was changed.
- No Cloudflare preview deployment was created or modified.
- No Production deployment, database, account, registration, payment record, or evidence was touched.


## Follow-up CI finding — 11 November 2026

- The existing `Local privacy integration` run associated with the first PR revision failed during `npm run test:release`, before frontend build or database tests. Production deploy jobs were skipped.
- The only failing invariant expected the removed legacy `TemplateGallery onUseTemplate` integration. The current application imports `SiteStudioTemplateGallery`, which intentionally has no draft-creation callback because persistence is not implemented.
- Updated `scripts/check-release-invariants.mjs` to assert the new Site Studio gallery entry point and its explicit preview-only/no-draft state, while retaining the session persistence and verified organizer handoff checks. This changes the stale test expectation; it does not claim template creation now works.
- The latest audit-branch commit is `96912bf5c5c6ebe4fdee6872a3c64d38ab318276`. No subsequent workflow result is available yet, so the corrected invariant and Site Studio unit suite are still unverified. Do not merge based on the prior failed run or treat the source-only audit as a passing test result.


## Follow-up CI finding — 11 November 2026 (run 42938833638)

The next PR #284 workflow run passed the previously corrected saved-session / Site Studio gallery invariant. It then failed one different assertion in `scripts/check-level-one-preview.mjs`: the first check still required the Templates route to mount the retired `WinterLevelOnePreview`. The current `src/main.jsx` imports and renders `SiteStudioTemplateGallery`, so that expectation was stale. All other checks in that script reported PASS in this run; frontend build, Site Studio test suite and database integration steps were skipped because the release-check command exited on this failure.

Updated only that first assertion to require the Site Studio gallery import/render and reject the legacy Level 1 preview import. The remaining legacy Arctic source regression assertions are retained as checks on existing, still-present legacy code; they do not make that code a dependency of the new Site Studio gallery. Change commit: `3a829c327db6e3525aef3396b466408ac39cb9a7`. A new workflow result is pending. This does not resolve the authenticated My Sites route, black screen, draft persistence, editor Save/Load, publication, or enquiry workflow. No Testing001 or Production database/resource was changed and no deployment was triggered.


## Follow-up Site Studio test finding — 11 November 2026 (run 42939155501)

After the gallery invariant correction, all `test:release` checks passed. The build then invoked the newly mandatory Site Studio unit suite and exposed one failing draft-service test: its mock adapter always returned `draftId: "draft_2"`, including when the test requested `"missing"`. The service correctly rejected that mismatched envelope rather than treating it as an absent draft. Corrected the test fixture so it returns `null` only for the explicit `"missing"` ID and echoes the requested ID for the stored draft case. Test fixture correction commit: `94c1c21d10c5181eea3fba706b47868d683dc128`.

This is a test-fixture correction; the service's strict ID validation is retained. A new CI result is pending. The prior run's release invariants passed, but the build failed in Site Studio test #7 before Vite build, local Supabase integration or deployment. No DB or production changes were made.


## Preview access and remaining gate — 11 November 2026

A Vercel deployment already exists in READY state at `https://company-001-h75oms2ie-bhavishyacodzs-projects.vercel.app`, built from `architecture/template-system-replacement` commit `c331c587321f4eaecd2ece4781c0966fa98e305d`. Its verified build output includes both `serene-studio-preview.html` and `serene-studio-editor.html`; the direct template preview entry is therefore `/serene-studio-preview.html`. This is a visual template preview only: it does not establish that the authenticated dashboard, editor persistence, publishing or enquiry submission works. The editor is explicitly local-only and does not save.

Latest CI run `42939253751`: release invariants, Site Studio unit tests, frontend build, Cloudflare build validation, request-body tests, Edge Function type-check, local Supabase startup and migration application all passed. The final local database contract suite failed because the repository has not yet added the new Site Studio schema migration: it reported missing `site_drafts`, `site_versions`, `site_publications`, `registrations.site_version_id`, RLS on new tables and `site_package_releases`. The suite is explicitly post-migration. This is a schema implementation blocker, not a frontend build failure. No shared Testing001 or Production migration was applied.

Architecture warning: the current proposed contract still references legacy `events` and `registrations` tables. The product requirement is a new system independent of the old system, so this contract must be redesigned to use new Site Studio-owned identity/site records before a migration is authored. Do not implement the current legacy-coupled contract just to turn CI green.

Preview readiness status: direct Serene Studio visual preview is available on the READY deployment; the root authenticated workspace is not declared ready. The black-screen route remains associated with the legacy OrganizerWorkspace, and a complete independent Site Studio dashboard plus isolated persistence/publication is still required. No deployment was triggered by this audit update.

# Final Perfection Programme — 09 Support, Security & Infrastructure
Date: 2026-12-12. Initial inventory and read-only audit; NOT release-certified.
Base master: 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b (68 commits ahead of f3059fa641d11faa89ebfa4ddad59645e315e6b4). Isolation: d3aaaca84af4726bf3c00577108e9c8573b7ac25; explicit Vercel exclusion created before branch ref. Vercel branch deployment count 0 at inspection. Render manifest targets another branch. No CI dispatch, deployment, migration, service activation, financial action or DB writes performed.
Unified Preview dpl_CzF9ZcBvJPisCGtXEqqEeG9kaDeX: READY, preview target (target null), commit 7135b3e7e9f0e8861c7b56a366598d9dbbc32eb7, https://bringmyweb-backup-hrshoj9m1-black-jee.vercel.app. This is not the newer master HEAD.

## Phase 1 — initial inventory
- Support: src/site-studio/intelligent-support/CustomerHelpGuide.jsx, assist-conversation.js, customer-help.css, provider-client.js, knowledge engine/catalogue; existing support threads/tickets, escalation, refund-specific handoff, owner intelligence, multilingual guidance, consent, provider state and fallback. Exhaustive inner route inventory pending.
- Provider: supabase/functions/support-provider/index.ts; supabase/proposals/intelligent-support-ai/{activation-boundary.mjs,server-connector.mjs,gemini-adapter.mjs,provider-usage.sql,provider-retention.sql}; actual Testing001 function ACTIVE v19 with verify_jwt=true. Repository gate restricts preview project, exact origin, enabled switch, active authenticated actor, bounded JSON, free-only authorization. SQL proposal caps 20/account/day,100 global/day,5/minute, atomic reservations, service-only RPC, bounded purge. Installed SQL/flags and authenticated real provider response not yet verified. No paid usage.
- Data integrity: private RLS/RPC permissions, project ownership, public visibility, deletion and retained financial records; package.json lists PostgreSQL/PGlite contracts and release tests. 
- Storage: R2 upload/read authorization, cleanup, uncertain PUT fences, deletion gate, thumbnail and draft scope, public asset endpoint and quota tests; runtime bucket/worker configuration and lifecycle not yet audited.
- Authentication/security: session revocation, active-account checks, owner AAL2, customer isolation, auth callback, deployment/project separation, CSP/cache headers, lockfile and dependency checks. Chat 01 owns auth presentation/routing; Chat 08 owner UI.
- Performance: database index and policy advisories, UI responsiveness, request cancellation and polling, asset delivery. No production measurements or real-device performance benchmark yet.

## Phase 2 — actual inherited evidence
CI 48978146081 / job 150644321049 succeeded at exact master base: LIVE_TESTING001_PREFLIGHT=204, Deno 4 passed/0 failed, Assist browser 360/1280 with provider flag false and true, support browser 360/1280, financial contracts and deployment exclusions passed. Browser fixtures are not real Gemini or authenticated live acceptance. Screenshot upload step succeeded; image review not done.
Testing001 read-only advisor results: security INFO RLS enabled/no policy 170 (private deny-by-default often intentional); WARN anonymous-callable SECURITY DEFINER 3 (public site reads/availability/entitlement), authenticated-callable SECURITY DEFINER 174 (review internal ownership and role gates), compromised-password protection 1. Performance INFO unindexed FK 56, unused index 45, WARN multiple permissive policies 4. No blanket revocations, index removal, or policy consolidation: verify intended public/owner access and query evidence. Password protection settings require separate approval. These are advisory findings, not confirmed exploitable vulnerabilities.
Advisors: https://supabase.com/dashboard/project/vctyqqzedytovfsayqae/advisors/security and https://supabase.com/dashboard/project/vctyqqzedytovfsayqae/advisors/performance.

## Phase 3 — coordination / pending root-cause investigation
Concurrent heads at inspection: 01 4226ae943da63b0ac760fbe345a0b87ca9550c21 (behind master 7; auth routing changes); 02 f14ac5cd25ba7089ab92ed166f627f1862fd8815 (behind 1); 03 bc69cd0cef59739ba5a228cf4efa887ad44317e0; 04 b53e07f87e42620f3ae02919214acfcf1399426c; 05 7a454097dbe47f48fc343d350a4202376161ac58; 06 4a5e24f0f6d0ee30b886651b4d6d002f862fa158; 07 7724ccbab0daee13d29530c64aae42226d806490 (behind 68); 08 9892d8655623e99631fe538670672843381fc6ca. Branch diffs mostly docs/exclusions except Chat 01 auth changes. Shared vercel.json must union exclusions during integration; never replace another workstream's entries. Older consolidation docs at c506deb739e82e63dad6eee07a08bfc4709940ba returned 404 at Chat 09 base, so current master ownership manifest still needs reconciliation. Chat 08 notes stale support detail response race; coordinate before touching owner UI. Chat 09 owns support domain/provider and storage/security infrastructure only; other chats retain their customer/financial/auth/owner UI files. No confirmed code defect patched yet.

## Remaining phase gates
1. Finish exact file inventory and all enabled support/privacy/security interiors.
2. Read-only deployed SQL ACL, RLS, function and migration-ledger reconciliation; verify provider configuration without secrets, storage authorization/lifecycle and financial cross-boundary protections.
3. Reproduce actual issues with synthetic fixtures; distinguish advisory warnings from defects and synchronize workstream owners.
4. Fix verified defects only, no installation.
5. Review all existing support, privacy, error and recovery states on mobile and desktop.
6. Focused local tests first, necessary combined regression/browser/concurrency only; no paid usage, CI conserved.
7. Independent exact-head recheck, artifacts and deployment exclusion.
8. Freeze only with verified passing evidence and prepare master handoff. No merge/deploy without explicit approval.

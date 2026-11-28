## Deployment configuration guard — 20 November 2026

- Added `scripts/check-vercel-env.mjs` to the Vercel `prebuild` gate. It fails the deployment before Vite can publish an app whose Supabase configuration is missing or malformed; local builds skip the Vercel-only check.
- Added `tests/site-studio/deployment-env-guard.test.js` covering local skip, missing-variable failure, valid Testing001-style configuration, and invalid URL rejection.
- The Vercel project-level Preview defaults documented above ensure ordinary new branches inherit Testing001 configuration; this build-time guard catches future accidental removal/misconfiguration instead of letting the generic app-load fallback reach the user.
- No Production environment variables were changed by this guard. Production builds are also required to provide their own correctly scoped Supabase values.

## Permanent Preview-load protection — 20 November 2026

- Root fallback diagnosis: `src/main.jsx` renders “Company-001 could not load” when its lazy-loaded application module rejects. `src/services/supabase/config.js` throws during module initialization when `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` is missing. This is not a reliable indicator of an internet outage.
- Theme D branch had no branch-specific variables. A prior setup had stored the two required variables only on individual branches, so newly created theme branches did not inherit them.
- Permanent Vercel project-level defaults have now been added for **Preview only**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, both pointing to Testing001 (`vctyqqzedytovfsayqae`). These defaults apply to all non-production branches automatically. Existing branch-specific values continue to override project-level Preview defaults, as documented by Vercel.
- Theme D also has explicit branch-scoped copies for `experiment/my-sites-space-command-20261120`. Both variables were verified on that branch.
- Rebuilt exact Theme D source commit `ac8d8878fa9da44e68e71ac0b3bb27a9e131f04b` after adding the configuration. Recovery Preview `dpl_3G8YswCfTPFGEu174cHQG9htSnUq` is **READY** at https://company-001-2416qh929-bhavishyacodzs-projects.vercel.app/studio. Vercel release checks and Site Studio tests: **655 passed, 0 failed**. Vite build completed in **6.58s**; Vercel reported Build Completed.
- Future branch rule: every new Company-001 non-production branch inherits the Testing001 Preview defaults. Only create branch-specific overrides when a branch intentionally needs a different isolated test backend. Never add these values to Production or Development, never use the production Supabase project for Preview.
- Pre-deployment gate for every new branch: verify the two Preview defaults are present, verify branch overrides if any, run the configured release checks + Site Studio suite + Vite build, then confirm Vercel state READY before sharing the URL. Do not report “Preview ready” while a deployment is still building or when the app entry has not been verified.
- No Production variables, production deployment, Supabase schema/data/RLS/auth/storage, or legacy template/editor systems were changed. Authenticated Android click-through is still user-side verification.

## Theme D — Preview verification addendum (20 November 2026)

- Exact source commit: `ac8d8878fa9da44e68e71ac0b3bb27a9e131f04b`.
- Vercel Preview deployment `dpl_2WgHvi8C1NeP1k4uhsxVC9RDma21` is **READY**: https://company-001-mn20cbjik-bhavishyacodzs-projects.vercel.app/studio
- Vercel ran `npm run test:release` and `npm run test:site-studio` through the configured prebuild step. The release checks passed, the Site Studio test command completed successfully (no aggregate test count is claimed because the available event log was capped), and Vite completed its production build in **6.79s**. Vercel reported **Build Completed**.
- An earlier Preview attempt failed on one stale workspace-interaction assertion expecting the old “Big ideas” heading. The assertion was updated to the approved Space Command copy, then the exact latest commit above was rebuilt successfully.
- This is automated verification and Preview deployment only. Authenticated desktop/Android visual QA and customer-account click-through remain pending.
- Preview only. No Production deployment/promotion, Supabase or database changes, production environment changes, or legacy template/editor changes.

# Theme D — Obsidian Space Command

**Status:** Vercel Preview READY; automated release checks, Site Studio suite and Vite production build passed. Authenticated desktop/Android visual QA pending.

## Approved direction
A premium spacecraft command-center visual identity using obsidian black, espresso, dark cocoa, bronze, champagne copper and warm ivory. The user specifically rejected the standard blue/cyan sci-fi palette and approved the warmer black/brown direction.

## Implementation scope
- My Sites dashboard only.
- Dedicated branch: `experiment/my-sites-space-command-20261120`.
- Branch base: `work/my-sites-3d-playful-20261120`.
- Dedicated stylesheet: `src/site-studio/refresh/space-command-theme.css`.
- New theme stylesheet is imported by `src/site-studio/SiteStudioWorkspace.jsx` and all selectors are scoped to `.studio-my-sites-shell`.
- Dashboard hero uses mission-control language and a bronze orbital motif.
- Metrics and website cards use command/mission labels.
- Site card controls retain the existing actions and enquiry bell/count.
- Responsive navigation, card actions, focus states and reduced-motion handling are included.
- Regression tests are in `tests/site-studio/my-sites-dashboard.test.js`.

## Colour tokens
| Token | Hex |
|---|---|
| Obsidian | `#100E0D` |
| Espresso | `#241B17` |
| Dark Cocoa | `#493328` |
| Bronze | `#956746` |
| Champagne Copper | `#C39A70` |
| Warm Ivory | `#E9DFD2` |

## Non-negotiable boundaries
Do not modify Theme A/B/C branches. Do not merge or promote Theme D until the user chooses. No Production deployment or production environment changes. No Supabase/database/schema/RLS/auth/storage/migration changes. Do not alter customer website renderers, template gallery, Simple Editing, Advanced Editor, Professional Editor, public routes, or legacy template/editor systems.

## Verification checklist
- [x] Configured release checks
- [x] Full Site Studio test suite (aggregate count unavailable in capped deployment event log)
- [x] Vite production build (6.79s)
- [x] Exact-commit Vercel Preview READY — https://company-001-mn20cbjik-bhavishyacodzs-projects.vercel.app/studio
- [ ] Authenticated desktop visual QA
- [ ] Android/mobile visual QA
- [ ] Existing My Sites actions manually verified

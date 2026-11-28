# Production deployment — clean-slate Site Studio branch

Date: 13 November 2026

## Result

- **Status: READY**
- Production alias: https://company-001.vercel.app
- Vercel deployment: `dpl_Fz38DzG9zB54J9S2Le2dGzLYH8cD`
- Deployment URL: https://company-001-i91zn5lv8-bhavishyacodzs-projects.vercel.app
- Source branch: `work/site-studio-clean-slate-20261113`
- Deployed commit: `559be27200d58b2fcc272df84815d3df85eb0b85`

## Release checks

- Vercel SPA routing checks passed.
- All five Site Studio theme-isolation checks passed.
- Supabase Edge Function origin and authorization contract checks passed.
- Site Studio test suite completed successfully; Vite production build completed (1,684 modules transformed).
- Vercel reported deployment completed and READY; the production alias was assigned.

## Fixes made to align tests with the clean-slate app

- Removed app-contract assertions that required the deleted legacy homepage and profile/owner navigation.
- Updated auth contract assertions to expect the current Site Studio permission-denied message.
- Removed password-manager assertions for retired legacy sign-in forms; retained Site Studio auth field coverage.
- Updated workspace interaction checks to reflect the single isolated Site Studio app entry.

These changes modify tests only; no Site Studio product logic was changed during this deployment repair.

## Safety boundaries

- No merge to `main`.
- No Supabase schema, migration, RLS, Storage, Auth-provider, or account-data changes.
- No GitHub Actions or CircleCI use.
- This confirms deployment/build status, not an interactive end-to-end Google OAuth or account workflow test.

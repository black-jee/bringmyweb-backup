# Company-001 authentication experience — implementation and verification

## Current scope and ownership

This document records the authentication implementation present on `work/auth-experience-redesign-20261113` and the review performed for the authentication experience task. The primary redesigned sign-in surface is the independent Site Studio account flow reached from the site's User Login / Sign In entry point. It uses the existing Supabase client and the existing `profiles.platform_role` access check. The legacy organiser account panel and King Login remain separate role-aware flows; do not merge these identity boundaries or replace them with a second auth system.

## Existing architecture inspected

- Supabase client: `src/services/supabase/client.js`.
  - Reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; throws when either is missing.
  - Uses the existing `@supabase/supabase-js` client with `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: true`, and browser localStorage.
- Site Studio auth UI: `src/site-studio/auth/SiteStudioAuthExperience.jsx`.
- Auth routing and redirect validation: `src/site-studio/auth/auth-routing.js`.
- Auth route/session integration: `src/site-studio/SiteStudioApp.jsx`.
- Scoped responsive styles: `src/site-studio/auth/site-studio-auth.css`.
- Route/redirect unit tests: `tests/site-studio/auth-routing.test.js`.
- Supabase integration source-contract tests: `tests/site-studio/auth-experience-contract.test.js`.
- Website-level organiser login/signup and role handling remain in `src/main.jsx`; King Login remains a separate platform-owner path.

## Routes and user experience

| Route | Screen |
|---|---|
| `/login` | Email/password sign-in and Google OAuth |
| `/signup` | Display name, email, password and confirmation |
| `/forgot-password` | Privacy-preserving reset email request |
| `/reset-password` | New password after a valid Supabase recovery session |
| `/studio` | OAuth callback destination and authenticated Site Studio workspace |

The redesigned interface uses a light cream/white and lavender/periwinkle palette, responsive desktop story panel and mobile-first form, accessible field labels, focus-visible states, reduced-motion handling, loading/disabled states, and bounded success/error messages.

## Connected flows

- Email sign-in: `supabase.auth.signInWithPassword`.
- Account creation: `supabase.auth.signUp` with display name in user metadata; email confirmation is surfaced when Supabase returns no session.
- Google OAuth: `supabase.auth.signInWithOAuth({ provider: "google" })`; redirect is the current origin plus `/studio`. This intentionally reuses the already configured callback path and does not require a provider allowlist change in this code.
- Forgot password: `supabase.auth.resetPasswordForEmail`, redirecting to the current origin plus `/studio`.
- New password: requires recovery session, checks password length and confirmation, then calls `supabase.auth.updateUser({ password })`.
- Callback: the existing Supabase client detects sessions in URL; `SiteStudioApp` handles `PASSWORD_RECOVERY`, `INITIAL_SESSION`, `SIGNED_IN`, `SIGNED_OUT`, and `USER_UPDATED`.
- Access: `SiteStudioApp` checks `profiles.platform_role`; platform-owner accounts are blocked from Site Studio and must use King Login.

## Redirect and security review

- `next` is accepted only when it resolves to the same origin and a `/studio` or `/studio/...` path. External URLs, protocol-relative URLs, backslash tricks, other application paths and malformed values fall back to `/studio`.
- The validated return path is held in sessionStorage across the OAuth round-trip, then revalidated before navigation.
- OAuth error query values are surfaced as a bounded message and removed from browser history.
- Password reset confirmation uses a neutral message whether or not an account exists, reducing account enumeration.
- Passwords are submitted directly to Supabase Auth; no password or token logging was found in the reviewed auth UI.
- No provider configuration, Supabase project settings, database schema, RLS, storage policy, migration or Edge Function changes are part of this task.
- No credentials or secrets were added to source.
- The existing client enables URL session detection. Do not introduce another auth client or custom token storage.

## Recovery callback refinement

- The reset screen now waits while the Supabase recovery callback/session is being restored. This prevents a valid recovery URL from briefly presenting the expired-link state before the SDK restores the recovery session.
- Added a source-contract assertion for this loading gate. The source-contract test file now contains seven checks.

## Known verification limits and follow-up risks

- Source inspection confirms that the Google button calls the real Supabase OAuth method with provider `google`; it does **not** prove the Google provider is enabled/configured correctly in the Supabase dashboard or that a real Google account can complete the round trip.
- A browser-based OAuth test requires a non-production test deployment and an approved test account/provider configuration. No such test was run.
- The current tests exercise route mapping, redirect validation, OAuth error parsing, recovery callback detection and source-level Supabase integration contracts. They do not mount React components or perform real email/Google provider flows.
- The Site Studio flow is independent from the older organiser/King Login panel. Keep this boundary explicit in future work and map every public sign-in entry point to its intended account type.
- Browser/Android responsive QA and runtime test execution remain pending in this handover unless separately recorded in a later checkpoint.

## Files reviewed

- `src/services/supabase/client.js`
- `src/site-studio/auth/SiteStudioAuthExperience.jsx`
- `src/site-studio/auth/auth-routing.js`
- `src/site-studio/auth/site-studio-auth.css`
- `src/site-studio/SiteStudioApp.jsx`
- `src/main.jsx`
- `tests/site-studio/auth-routing.test.js`
- `tests/site-studio/auth-experience-contract.test.js`

## Task branch and release status

- Feature branch: `work/auth-experience-redesign-20261113`.
- Base: `work/website-engine-phase-1-2-20261113`.
- No merge or pull request was created.
- Vercel Preview is now READY on the feature branch; see the latest Preview validation below.
- Branch-scoped Preview variables point to TESTING 001 only. No Production variables or Supabase settings/data were changed.
- **Deployment status: PREVIEW READY — NOT MERGED OR DEPLOYED TO PRODUCTION.**

## Exact next steps

1. Run `node --test tests/site-studio/auth-routing.test.js tests/site-studio/auth-experience-contract.test.js`.
2. Run the full `npm run test:release`, `npm run test:site-studio`, and `npm run build` using an executable checkout of this exact feature branch; do not use GitHub Actions or CircleCI.
3. Add component-level UI tests if a supported React DOM test dependency is available; current tests are pure Node tests.
4. Perform responsive keyboard and screen-reader checks on desktop and Android.
5. With explicit user approval and a controlled test environment only, verify Google OAuth end-to-end and password recovery email delivery. Do not change Supabase provider settings without separate approval.
6. Review the final diff and update this document and both continuity files before requesting deployment approval.


## Authentication redesign Preview — 13 November 2026 (latest verified)

- Restored the full pre-existing Site Studio workspace in `src/site-studio/SiteStudioApp.jsx` behind the redesigned auth gate. The prior auth integration had accidentally removed the 689-line workspace implementation; the gallery, saved-site dashboard, public website renderer, draft editing, editor-mode chooser, Advanced Editor, Professional Editing, preview, enquiries, and publish controls are present again.
- Updated legacy source-contract tests to follow the new auth component location and the redesigned `/login` entry route. Fixed the recovery-loading regex assertion so it checks the actual loading gate.
- Vercel Preview deployment reached **READY**: https://company-001-apygjai1x-bhavishyacodzs-projects.vercel.app (deployment `dpl_9y2XhXEhGKVLBRzdvr6LEfmhLtH1`). The exact deployment commit is `af16254145ed8ca154e6b105378e9fc987ecba3a` on `work/auth-experience-redesign-20261113`.
- Vercel's prebuild ran the complete test suite: **383 passed, 0 failed**. Vite production build completed successfully (1,700 modules transformed). A non-blocking large-chunk warning remains.
- Branch-specific Vercel Preview variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are configured for this branch only and verified to reference TESTING 001 (`vctyqqzedytovfsayqae`). No Production environment variables were changed.
- This is a Preview deployment only. No merge, PR, Production deployment, Supabase migration, schema/RLS/storage/Auth-provider change, or database write was performed by this task.
- **Still unverified:** real Google OAuth round-trip, password-reset email delivery, and interactive desktop/Android smoke testing. The deployed login UI is available, but do not describe provider-level sign-in as verified until an actual controlled test is completed.

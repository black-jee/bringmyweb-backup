# BHAVISHYA authentication and administrator access

Updated: 25 November 2026

## Current Preview owner login

- The signed-out dashboard now presents **username + password** fields only. It does not ask the owner to type an email address or use Google sign-in.
- The initial owner username is `bhavishya`.
- The username is an application-level alias mapped to the existing, provisioned Supabase owner identity. Supabase Auth currently identifies that existing account internally by its original email identity; the email is not shown in the login form.
- Sign-in uses Supabase Auth's password verification. The app does not store, hash, or compare passwords itself.
- After authentication, the app independently verifies `profiles.platform_role = 'owner'`. A valid password alone is not enough to grant owner privileges.
- Supabase client session persistence and automatic token refresh are enabled, so a successful session is restored on later visits until it expires, is revoked, or the user signs out.
- The old client-side TOTP/AAL2 enrollment blocker has been removed from this Preview login path. The existing owner-only database authorization boundary remains in place; the historical helper `private.is_platform_owner_aal2()` is intentionally a role-check compatibility helper, as documented by migration `20261101090000_owner_password_only_login.sql`.
- No public sign-up is enabled. This is the existing single-owner account with a username alias, not an unrestricted self-registration flow.

## Important distinction: username-only interface vs fully email-free identity

The current implementation removes email from the owner's sign-in experience, but it does **not** create a brand-new Supabase identity with no email/phone identifier. Supabase's built-in password authentication uses an email or phone identity. The username is mapped internally to the already-provisioned owner identity so that existing owner profile IDs and row-level authorization remain stable.

A genuinely email-free username/password account system would require a separate, carefully reviewed authentication/provisioning service that securely maps usernames to Supabase identities. Do not create a client-side password table, store plaintext passwords, expose service-role credentials, or grant owner role based on a client-supplied username. That larger redesign is not part of this Preview change.

## Password setup and recovery

- If the current Google-authenticated owner session is still active, the dashboard now offers **Set / change password**. It updates the existing authenticated Supabase user in-session, without asking the owner to enter an email or use a recovery email.
- The owner can then sign out and use username `bhavishya` plus the chosen password. The password is never sent to chat or stored by the app.
- If the owner session has already been lost and the existing account has no password, the current fallback recovery path still uses the existing Auth identity recovery channel.
- The existing recovery callback remains restricted to the existing owner identity and owner profile; it does not allow arbitrary account recovery.
- Recovery currently uses the existing Auth identity's configured recovery channel. The login form itself does not ask for or display that address.
- Never share passwords, recovery links, OTPs, or session tokens in chat.

## Administrator account model

**Current support: one primary owner only.** No public registration or multi-admin invitation flow is enabled.

Future multi-admin work must use a private RLS-protected membership table keyed by `auth.uid()`, owner-only invitation/role-change/revocation RPCs, least-privilege roles, and audit logging. Do not create admin Auth users, profiles or memberships from the browser.

## Dashboard capability truth table

| Area | Current state |
|---|---|
| Owner sign-in | Username/password UI implemented in Preview source; successful live password login still requires owner verification |
| Owner identity | Existing provisioned Supabase owner account; username alias is `bhavishya` |
| Session persistence | Enabled in the Supabase client |
| Owner role | Checked after every restored or new sign-in |
| TOTP/AAL2 UI blocker | Removed from this Preview login path |
| Multiple administrators | Not supported |
| Website/customer management | UI placeholders; no live data connection |
| Customer support | UI + proposal SQL + tests; backend SQL unapplied and UI flag OFF |
| Website problem reports | Preview-only screen; no persistence/active intake |
| Billing/subscriptions | Pricing catalogue and guarded plan-selection UI; checkout/activation disabled |
| Reviews/feedback moderation | Preview feature, gated by existing owner-only database functions |
| Platform operations/health | Planned placeholders |

## Safe validation

- Use only the Render Preview service and this work branch.
- Do not change Production Auth, schema, data, secrets, payment configuration or customer records.
- Do not use live Razorpay transactions.
- Confirm the initial owner username and password with the account holder; never request that password in chat.


## Username/password migration — Preview implementation checkpoint (25 November 2026)

- Created isolated branch: `work/bhavishya-username-auth-20261125`.
- Testing001 audit confirms the existing profile has `platform_role = owner`, email confirmation is present, and no password is configured.
- The existing Auth user currently has exactly one linked identity: Google. There is no separate email identity to unlink yet.
- Existing owner ID and dependent ownership references must remain unchanged.
- Target internal Auth identifier: `bhavishya@auth.bhavishyacodz.invalid`; visible login remains `bhavishya`.
- User approved one-time use of the existing signed-in owner session for setup and approved removing Google sign-in after password sign-in is safely verified.
- Safe order: owner Google session -> server-side owner/profile verification -> set internal identifier and password on the same Auth user -> confirm password login -> unlink Google only if Supabase confirms another sign-in identity exists.
- Do not delete the sole Google identity before a verified alternative sign-in method exists.
- No production changes. No Testing001 Auth identity/password change has been executed.
- No Supabase migration is required for the application username alias; password verification remains Supabase Auth-managed. The service-role key must remain server-side only.


### Implementation progress
- Added the one-time owner setup Edge Function source at `supabase/functions/bhavishya-owner-initial-setup/index.ts` and deployed version 1 to Testing001 with JWT verification enabled.
- The function accepts only an authenticated existing owner session, verifies the existing owner email and `profiles.platform_role`, then updates email/password on the same Auth user ID. The service-role key remains server-side.
- The dashboard source now uses the private internal Auth identifier for username/password sign-in and calls the setup function from the one-time password form. The Settings password-change control has been removed.
- The app branch still needs the one-time Google setup entry button, Google identity unlink-after-password-verification handling, test/build verification, and Preview deployment. Do not attempt the identity unlink while Google is the only identity.
- No owner password has been set; no Auth user email/identity has been changed; no production environment has been touched.


### Follow-up implementation — 25 November 2026

- Added a one-time Google verification entry point on the signed-out dashboard screen. The server-side setup function requires the existing Google identity and verifies the existing owner profile role before changing credentials.
- Removed the obsolete Gmail recovery screen and recovery request path from the dashboard UI.
- The first password is set through the protected Edge Function; it updates the existing Auth user by UUID and does not create a replacement owner account.
- After a successful username/password login, the UI re-verifies the owner profile and attempts to unlink Google only if Supabase reports a separate email/password identity as well. If Supabase does not report both identities, Google remains linked; the app does not remove the only sign-in method.
- Added `scripts/check-bhavishya-auth-contract.mjs` to the release test chain.
- Testing001 Edge Function `bhavishya-owner-initial-setup` is active at version 2 with JWT verification enabled.
- Source branch is 11 commits ahead of `work/unified-platform-20261125`, with no commits behind at the latest compare.
- The source contract was inspected, but the release test suite has not yet been executed. The Render Preview service is still configured to build `work/unified-platform-20261125`; this isolated auth branch has not been deployed. Do not claim browser verification or completed login migration.
- No owner password has been set. The existing owner email/identity and user UUID remain unchanged. Production is untouched.


### Preview validation attempt — 25 November 2026

- Ran 14 source-level authentication contract assertions against the current branch; all 14 passed. This is a static source check only, not a substitute for `npm run test:release`, `npm run build`, or browser testing.
- Attempted to create a Vercel Preview deployment for commit `f1db190590585758564038bc06d9d8393f8cb886` on `dimw-stack-preview`. Vercel rejected deployment creation because the team's free daily API deployment quota is exhausted; retry window reported as 24 hours. No deployment was created.
- Render Preview service remains live on `work/unified-platform-20261125`; it cannot automatically build the isolated auth branch until its branch configuration is changed. No Render service configuration was changed.
- Therefore the user must not open the current dashboard to set a password yet. The new auth branch is not deployed or browser-verified. Owner password remains unset and production remains untouched.


## 26 November 2026 — Owner authenticator verification

- The Preview BHAVISHYA dashboard now checks the live Supabase Auth assurance level after validating the existing owner profile.
- When the session is below AAL2, the dashboard shows an authenticator-app enrollment or verification screen and does not render the private owner dashboard.
- Enrollment uses Supabase Auth TOTP `enroll`, `challenge` and `verify` APIs. The QR code and manual setup key are shown only during enrollment; the dashboard does not persist the authenticator secret.
- Existing verified TOTP factors are challenged at sign-in. A successful verification is confirmed by checking that the session has reached `aal2` before opening the dashboard.
- Database RPC authorization remains unchanged. No AAL2 checks, RLS policies, owner RPCs, customer records, or Production resources are weakened or modified.
- This UI change is source-only until Preview deployment and real owner enrollment are completed. The account holder must complete the QR scan and code verification in the Preview dashboard; no MFA factor is enrolled automatically by this commit.


## 26 November 2026 — Recover interrupted authenticator enrollment

- Preview Auth logs identified the exact TOTP enrollment failure: `mfa_factor_name_conflict` because a previous attempt left an unverified factor named `BHAVISHYA Dashboard`.
- The owner account has one matching unverified TOTP factor. The retry flow now lists the signed-in user's factors and removes only matching `unverified` TOTP factor(s) for this dashboard before creating a fresh QR code.
- Verified factors and factors with other names are never removed by this cleanup. Supabase remains responsible for factor state; no direct SQL writes to `auth.mfa_factors` are performed.
- The Supabase AAL2 policy and review/support RPC checks remain unchanged. Preview only; Production untouched.


## 26 November 2026 — Restore simple password-only owner login

- Product decision: BHAVISHYA owner sign-in is username + password only. No authenticator app, QR enrollment, OTP challenge, or Google sign-in button is part of the normal login experience.
- The dashboard no longer blocks the owner workspace on Supabase AAL2. It continues to verify the signed-in user's existing owner role in the profiles table.
- A Preview-only migration restores the established password-only behavior of the legacy private owner helper. Its name is retained for compatibility; it now checks the trusted owner role only. Owner moderation/support RPCs continue to require an authenticated session and active owner account.
- Do not weaken RLS, remove owner-role checks, grant anonymous access, or change Production.
- The migration must be applied to Testing001 only and verified with the password-authenticated owner session before declaring the Reviews and Help inbox fixed.

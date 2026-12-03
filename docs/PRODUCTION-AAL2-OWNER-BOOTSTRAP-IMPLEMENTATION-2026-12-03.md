# Production AAL2 first-owner bootstrap

Status: implemented on `fix/razorpay-testing001-preview-cors`; source-only and not deployed or applied.

## Flow

1. The primary identity signs up or signs in using the exact verified email `bhavishyanamdeo23@gmail.com`.
2. The Auth trigger creates a default `member` profile. User-editable metadata is never used to assign roles.
3. The Site Studio sign-in screen requires a TOTP authenticator factor for this identity. It enrolls a factor if none is verified, otherwise it challenges the verified factor.
4. The browser verifies the factor through Supabase Auth and confirms the session assurance level is `aal2`.
5. Only then does it invoke `production-owner-bootstrap`.
6. The Edge Function validates the bearer token with Supabase Auth, checks the signed JWT subject and `aal2` claim, confirms the exact email is verified and the account is not banned, then invokes the database claim RPC using the service-role client.
7. `public.claim_initial_platform_owner(uuid)` serializes concurrent attempts with a transaction advisory lock, rejects an existing owner, requires the Auth user and default member profile, and changes only that profile to `owner`.

## Boundaries

- This endpoint is configured with `verify_jwt = true`; the function performs an additional Auth token verification before trusting the signed AAL claim.
- The RPC is executable only by `service_role`; PUBLIC, anon, authenticated and service_role defaults are revoked before granting service_role explicitly.
- The request body is ignored. Identity and AAL are derived from the verified bearer token, not request JSON or Auth metadata.
- The endpoint CORS allowlist contains only the verified Production domain `https://bringmyweb-backup.vercel.app`.
- The one-time claim is atomic and fails closed if any owner profile already exists.
- The Production database's existing `private.is_platform_owner_aal2()` helper remains the authorization gate for privileged RPCs. This implementation does not weaken it.
- No Testing001 operation, Auth user creation, role assignment, secret configuration, Edge deployment, frontend deployment, or release-switch change is included.

## Required validation before deployment

- Run the dedicated Deno source contract test and Edge Function type check.
- Apply the migration only to Production after checking the project ref and current catalog.
- Verify anon/authenticated cannot execute the claim RPC and service_role can.
- Verify an unconfirmed email, wrong email, AAL1 token, banned account, hostile metadata, and second owner claim all fail.
- Verify a confirmed primary email with a verified TOTP factor succeeds exactly once and receives owner profile role.
- Independently verify a fresh AAL2 session can call owner operations while an AAL1 session cannot.
- Deploy the Edge Function only after the migration and checks pass. Keep all customer-facing release switches disabled.

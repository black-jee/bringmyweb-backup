> **Historical audit snapshot (13 November 2026).** This report was prepared before the Option B database cutover and refers to the former Production project (`zkzgkovwktljfuuuhivk`) unless otherwise stated. That project is now retained as an untouched backup. Treat these findings as historical evidence about that backup, not as current Testing001 status; refresh the audit before acting on either database.

# Production Edge Function Source-Parity Audit — 13 November 2026

Project: `zkzgkovwktljfuuuhivk`
Repository baseline compared: `work/template-factory-foundation-20261111`
Scope: read-only retrieval of all six deployed function entrypoints and comparison with the branch's `supabase/functions/<name>/index.ts`.

## Executive result

All six Production Edge Functions are ACTIVE at the expected versions, but none of the six deployed entrypoints is byte-for-byte identical to the repository source. No function was redeployed during this audit.

## Confirmed security-relevant drift

### 1. `register-esports` v11

- Deployed source retains old Pages/Workers origins in its configured allowlist.
- Repository source restricts the allowed browser origin to `https://company-001.vercel.app`.
- More importantly, repository source explicitly rejects a non-empty request Origin outside the allowlist with HTTP 403 **before parsing the body, consuming rate limits, or writing registration data**.
- Deployed source lacks that explicit rejection. It sets CORS response headers but does not provide the same server-side Origin gate.
- This is a meaningful CSRF-style cross-origin form-submission risk because CORS response restrictions alone do not prevent a browser from sending every simple cross-origin request.

### 2. `manage-user-accounts` v6

- Deployed source does not contain the repository's additional actor-active check.
- Repository source calls `public.is_account_active_for_user(p_user_id)` for the authenticated actor and rejects suspended/unavailable actors before the privileged management action.
- Production contains this function. It is SECURITY DEFINER with a fixed `search_path = pg_catalog, auth`; execution is denied to `anon` and `authenticated`, and allowed to `service_role`.
- The deployed function's missing check means the branch's stronger suspended-owner guard is not live yet.

### 3. Origin allowlist drift in the remaining four functions

- `view-payment-evidence` v8 and `request-consultation` v9 still include the older Workers/Pages fallback and subdomain origins in deployed source; repository source permits only the Vercel production origin.
- `delete-account` v6 and `delete-payment-evidence` v2 also retain older Pages origins in deployed source; repository source narrows the allowlist to Vercel.
- These are origin-policy mismatches. They are not proof of an authorization bypass by themselves; each function's authentication and ownership checks still require independent HTTP tests.

## Current deployed function versions

| Function | Version | JWT verification |
|---|---:|---|
| register-esports | 11 | off |
| view-payment-evidence | 8 | on |
| request-consultation | 9 | off |
| delete-account | 6 | on |
| manage-user-accounts | 6 | on |
| delete-payment-evidence | 2 | on |

## Required remediation before redeployment

1. Review the current repository function source and shared imports as the intended deployment artifact.
2. Confirm all required environment secrets and function configuration are present; never print or expose secret values.
3. Verify the production `is_account_active_for_user(uuid)` RPC signature and service-role execution (both are catalog-verified).
4. Deploy the updated function sources to Production only after a release checklist and owner approval of the exact deployment set.
5. Run real HTTP tests: allowed Vercel origin; disallowed origin; missing Origin; unauthenticated JWT-protected endpoints; suspended actor; non-owner; wrong organiser; valid owner/organiser; private evidence access.
6. Inspect function logs after smoke tests and verify deployed source hash/version after deployment.

## Safety boundary

No Production function, SQL, Auth, Storage, or application data was modified in this audit. ACTIVE status is not considered proof of runtime correctness. Do not redeploy based solely on version numbers; preserve the current repository-vs-deployed diff and validate all required secrets/configuration first.

# Website Problem Reports — backend and security contract

Date: 24 November 2026  
Status: source implementation prepared on `staging/validation-fixes-20261130`; NOT applied to Testing001 or Production
Migration: `supabase/migrations/20261130090000_website_problem_reports_backend.sql`
Intake: remains fail-closed until its approved HTTPS origin, Turnstile, HMAC and enablement secrets are configured
Branch: `staging/validation-fixes-20261130`
## 1. Product boundary

A visitor reports a technical problem with a published Bring My Web site. The report is received by the platform support team and reviewed in the private BHAVISHYA workspace. It is not an organiser enquiry and must never appear in the site's organiser inbox.

Keep the visitor experience deliberately small:
- Category: required.
- Website/page: derived from the published page entry point; do not ask the visitor to copy a long URL when the app already knows it.
- Description: required, maximum 1,000 characters.
- Contact email: optional and used only if support needs clarification.
- Clear notice: this goes to platform support, not the website owner. Do not promise a response time.

Do not collect visitor name, phone, password, payment data, identity documents, screenshots, browser fingerprint, or unrelated personal details in the first release. Do not include URL query strings or fragments in stored page references because they can contain personal tokens.

## 2. Existing system that must remain separate

The existing `public.submit_site_enquiry(text,text,text,text,text)` calls the private `submit_site_enquiry_internal` routine and writes to `public.site_enquiries`. It resolves the currently published site/version and has a per-site rate counter. That flow belongs to the website organiser. Do not rename, overload, broaden, or repurpose it for platform support.

The existing owner inbox is project-scoped and reads organiser enquiries and structured form submissions. A platform report inbox has a different recipient and data boundary. Do not query those tables to populate the BHAVISHYA report inbox.

## 3. Proposed record model

Use a separate table, provisionally `public.platform_problem_reports`, with RLS enabled from creation.

| Field | Purpose / constraint |
| --- | --- |
| `id` | Server-generated UUID primary key |
| `site_project_id` | FK to the published Site Studio project; required |
| `published_version_id` | FK/snapshot of the exact published version at report time |
| `site_slug_snapshot` | Normalized slug snapshot, max 80 chars |
| `category` | Allowlist: `site_unavailable`, `broken_link_or_button`, `display_or_layout`, `form_or_enquiry`, `other` |
| `page_path` | Same-origin path only; strip query, fragment and credentials; max 512 chars |
| `description` | Trimmed plain text, 1–1,000 characters |
| `contact_email` | Nullable, normalized, max 254 chars, basic server-side validation |
| `status` | Server default `new`; allowlist: `new`, `reviewing`, `resolved`, `closed` |
| `created_at` | Server timestamp |
| `updated_at` | Server-maintained timestamp |
| `resolved_at` | Set/cleared only by authorized status transition |
| `retention_expires_at` | Server-calculated deletion deadline |

Do not store a client-supplied owner ID, arbitrary destination email, user-agent string, raw IP address, arbitrary JSON, or client-controlled status/assignment. Avoid storing a second copy of the full website URL. The project and version references plus normalized slug/path are enough for support triage.

The table should be in the public schema only if required by the Supabase/PostgREST contract, with RLS enabled and all direct `anon` table privileges revoked. Prefer a private schema if the selected RPC/Edge Function architecture permits it cleanly.

## 4. Public intake boundary

Preferred initial shape: a dedicated Supabase Edge Function such as `submit-website-problem-report`, with a narrowly scoped service-side database operation. Do not expose a general-purpose service-role key or grant anonymous table writes.

The endpoint must:
1. Accept only POST and a small JSON body with a strict byte limit.
2. Enforce the configured production/Preview origin allowlist; CORS is not authorization.
3. Validate a short-lived anti-bot challenge server-side (Cloudflare Turnstile is a candidate; do not trust a client-side success flag).
4. Resolve the slug against the currently published site and obtain project/version IDs from the database, never from caller-supplied IDs.
5. Validate category against the fixed allowlist.
6. Normalize the page path to a same-origin path; reject credentials, external origins, query strings and fragments.
7. Trim and bound description and optional email; reject unexpected fields.
8. Apply rate limits before insert. Initial proposed limits: 5 accepted reports per site per 15 minutes and 3 per privacy-preserving visitor token per 15 minutes, plus a small global circuit breaker. Tune only with observed abuse/false-positive evidence.
9. Store only the minimum fields. Return a generic receipt/acknowledgement with no report contents or owner information.
10. Return generic errors that do not disclose whether a slug, project, owner, or internal record exists.

### Abuse-control privacy

- Do not persist raw IP addresses or browser fingerprints.
- If a per-visitor rate key is necessary, derive a short-lived keyed HMAC in the Edge Function using a server secret; persist only the HMAC and expiry in a private rate-limit table. Rotate the secret deliberately and expire counters quickly.
- Do not use a permanent hash of an IP address; it remains linkable personal data.
- Apply a request body limit, challenge expiry/replay protection, rate limits and a global kill switch.
- Keep challenge secret and service-role credentials server-side only. Never ship them in Vite variables or browser code.
- If a privacy-preserving per-visitor key cannot be implemented and reviewed, ship the site-level limit plus Turnstile first and document its weaker distributed-abuse resistance rather than silently collecting raw IPs.

## 5. Read and update authorization

Anonymous callers may submit through the dedicated intake boundary only. They must never SELECT, list, export, update, delete, assign, or change status on reports.

BHAVISHYA report inbox reads and status updates must be performed through narrowly scoped database functions or policies that:
- Require a signed-in, active platform owner using the repository's verified owner authorization contract.
- Check authorization inside the database boundary, not only in `BhavishyaDashboardApp.jsx`.
- Reject organiser accounts, suspended accounts, anonymous sessions and ordinary authenticated users.
- Return only fields needed by the inbox.
- Validate status transitions server-side and write an audit event for status changes.
- Never expose the report table through broad authenticated grants.

**Verified on Testing001 (read-only, 24 November 2026):** `private.is_platform_owner_aal2()` returns `private.is_platform_owner()` AND JWT `aal = 'aal2'`; it is SECURITY DEFINER with an empty fixed search_path and EXECUTE grants to authenticated/service_role/postgres. `private.is_active_account()` checks the Auth user's ban/suspension metadata and pending deletion jobs; it is SECURITY DEFINER with an empty fixed search_path and EXECUTE grants to authenticated/postgres. The report backend must enforce both the owner/AAL2 helper and active-account helper server-side. Do not rely on a client role check.

**BHAVISHYA UI follow-up:** the dashboard now checks the owner role first, then checks the session assurance level. If the session is below AAL2 and an existing verified TOTP factor is available, it presents a challenge/verify step before opening the workspace. It does not enroll or create factors. If no verified factor exists, access remains blocked. This is a client-side UX gate only; the database must still enforce owner/AAL2 and active-account checks for every report read or update. The Testing001 profile inventory still has no owner profile, so an authenticated owner acceptance test cannot yet be run. Do not change the global owner contract as part of this feature.

## 6. Retention and privacy operations

Proposed default: delete reports 90 days after resolution/closure; unresolved reports expire no later than 180 days after creation. The deadline is calculated server-side and enforced by a scheduled cleanup job. A manual authorized delete path must also exist. Do not enable intake until the scheduled cleanup mechanism is deployed and its deletion behavior is tested.

- Contact email is optional and must be used only for the stated follow-up purpose.
- Do not send email notifications until the sender, recipient, templates, delivery failure handling and consent/notice are reviewed.
- Do not promise anonymity: the report may include the visitor's own description and optional contact.
- Document how a visitor can ask about or request deletion of contact information, and how platform operators handle such requests.
- Keep operational logs free of report descriptions, emails, challenge tokens, secrets and raw IPs.

## 7. BHAVISHYA inbox behavior

The first functional inbox should stay small:
- Default list: newest first, with category, site slug, received date and status.
- Filters: status and category only.
- Detail view: description, normalized page path, optional contact email and published version reference.
- Actions: mark Reviewing, Resolved, or Closed; no assignment/team system in v1.
- Empty, loading, error and no-results states.
- No public-facing report count, fake sample reports or seeded customer data.
- Every mutation returns an explicit success/error result; no optimistic success before the server confirms.

## 8. Required tests before enabling intake

### Public intake
- Valid published site and each allowed category accepted.
- Unpublished, missing, archived or unknown slug rejected generically.
- Client-supplied project/version/owner IDs ignored or rejected.
- Invalid category, oversized description/body, malformed email and unexpected fields rejected.
- External page URL, credentials, query and fragment are not stored.
- Expired/replayed challenge rejected.
- Per-site, per-visitor and global limits enforced under concurrent requests.
- Anonymous caller cannot read/list/update/delete reports or set status.

### Owner boundary
- Anonymous denied.
- Authenticated organiser denied.
- Suspended/inactive owner denied.
- Authorized active owner can list and read only the fields needed.
- Owner status transitions validated and audited.
- Direct PostgREST table SELECT/INSERT/UPDATE/DELETE denied to anon and ordinary authenticated roles.
- Tests exercise the exact live owner helper/login assurance contract; do not rely on a client-only role check.

### Retention and operations
- Resolved/closed expiry and unresolved maximum-age expiry are both deleted.
- Cleanup is idempotent and bounded; failures are observable without logging personal report content.
- Manual deletion is owner-authorized and audited.
- No report/contact data appears in public logs or client bundles.

## 9. Delivery gates

1. Approve this product/data contract.
2. Verify the live Testing001 owner helper, account-active helper, grants and current test semantics.
3. Implement migration and pgTAP tests on the work branch only.
4. Review Edge Function origin, challenge, rate-limit and secret handling.
5. Validate migration and function locally/against an isolated disposable PostgreSQL/Supabase environment.
6. Apply to Testing001 only after explicit preview approval; verify catalog, grants, RLS, function behavior and negative authorization tests.
7. Implement visitor form and connect it only after backend verification.
8. Implement BHAVISHYA live inbox only after server-side owner authorization tests pass.
9. Test end-to-end with disposable preview fixtures; then decide separately whether to release.

## 10. Explicit non-goals

No organiser enquiry changes; no new public read endpoint; no public report listing; no automatic email/WhatsApp; no visitor tracking/analytics; no production migration; no main-branch merge; no owner account creation or role promotion; no paid service requirement; no billing/reviews/general ticketing suite.

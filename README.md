# Company-001 — eSports Template 001


- Canonical deployment routing and safety policy: [`docs/DEPLOYMENT-CENTER.md`](docs/DEPLOYMENT-CENTER.md).

> **Deployment-center policy (26 November 2026):** The canonical Vercel deployment center is account `bhavishyanamdeo23@gmail.com`, team **Sudesh**, project `bringmyweb`. The account `sudeshnamdeo888@gmail.com` is temporary-only. Render is secondary hosting. Do not deploy/promote or change Production without explicit user permission. See [deployment-center policy](DOCUMENTATION.md#deployment-center-policy--authoritative-update-26-november-2026) and [project continuity](docs/PROJECT-CONTINUITY/START-HERE.md).

The first reusable template is a premium eSports tournament registration page with an organiser workspace preview.

## Current state

- Responsive eSports tournament template and organiser workspace.
- Supabase email/password sign-up and sign-in, with organiser applications and owner-controlled organiser approval.
- Published event routes use `/<organizer-slug>/<event-slug>` (on GitHub Pages, prefix `/Company-001/`). Public event details load from Supabase.
- Live registration endpoint validates published events, rate-limits requests, writes registrations server-side, and stores paid-event screenshots in private Storage. Organisers must independently verify transfers; a screenshot is not proof of payment.
- Owner workspace includes organiser application review and an event publication review queue. Owner decisions are checked inside Supabase functions, with database-level guards against direct publication bypasses.
- Organiser approval/suspension status is protected at the database boundary; payment and registration status changes must use the audited payment-review RPC.
- Approved organisers can create/edit event drafts and view registration records in the organiser workspace. Public publication is restricted to the platform owner.
- Organiser workspace includes searchable event and registration directories, registration/payment status filters, overview metrics, a dedicated payment-review queue, and per-event registration analytics calculated from loaded records.
- Event creation includes selectable templates, branding and custom registration fields, plus a responsive live draft preview. Drafts remain private until the existing platform-owner review approves publication.
- Private payment evidence is accessed through the existing `view-payment-evidence` Supabase function using short-lived signed URLs. Evidence is not treated as proof of transfer.
- Homepage project enquiry form and private owner consultation inbox are implemented. The `request-consultation` Edge Function validates payloads, restricts origins, applies rate limiting, and performs server-side insertion; CI smoke tests exercise trusted/untrusted origins and invalid payloads without creating enquiry rows.
- Security advisor currently reports three authenticated-callable SECURITY DEFINER review RPCs and leaked-password protection disabled. The review RPCs perform internal authorization checks; retain those checks and review least-privilege grants. Enable leaked-password protection in Supabase Auth settings.
- Registration table access is constrained by RLS; direct status updates are guarded so payment/registration review changes use the audited RPC.

## Build and hosting status

- Latest verified `main` commit: `3bb3c171e6481dd24a2df9370fff0c91db3d00e2` (header UI polish plus regression-check correction).
- Production GitHub Actions run [#1435 / run 41645336840](https://github.com/bhavishyacodz/Company-001/actions/runs/41645336840) completed successfully. Dependency audit, all release invariants, Vite build, Cloudflare security-header checks, consultation endpoint smoke test, SPA fallback and artifact upload passed.
- The same production workflow successfully deployed the existing Cloudflare Worker. Wrangler confirmed `Uploaded company-001`, `Deployed company-001`, URL https://company-001.bhavishyanamdeo23.workers.dev (remove the space in the hostname when opening), deployment version `8560d29e-8bea-4028-8f8f-16b1ebc71c6a`.
- Cloudflare's separate Workers Builds check also completed successfully for the production commit (version `c74356ef-149d-4392-b705-ff193b7985e7`).
- Cloudflare Pages produced a successful preview for the same commit: https://4fdcb7ed.company-001.pages.dev. This is a preview URL, not the production Worker hostname.
- Pull requests #193, #194 and #195 are merged. PR #195 updated a stale header assertion from the old “Sign in to your profile” label to the current “Sign in” CTA.
- `package-lock.json` remains committed. CI uses `npm ci` and `npm audit --audit-level=low`.
- No Supabase schema, RLS, Edge Function, Auth account, event, registration, payment-evidence or other production data changes were part of this release.
- Browser-based visual QA remains pending. The Google Search Console deceptive-content warning remains unresolved; do not claim it is fixed or request review without fresh Search Console evidence.

## Run locally

Requires Node.js 20 or later.

```bash
npm ci
cp .env.example .env
npm run dev
```

The UI works in preview mode without Supabase credentials. Do not add a Supabase service-role or secret key to `.env` values prefixed with `VITE_`; browser variables are public.

## Environment

- `VITE_SUPABASE_URL`: project API URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: publishable key only.

## Remaining release checklist

1. Verify Supabase Auth redirect URLs for every intended deployment origin.
2. Enable leaked-password protection in Supabase Auth settings; the latest Supabase security advisor reports it disabled.
3. Run full end-to-end tests for organiser signup and owner approval, event draft → owner review → publication, registration submission, private evidence viewing, consultation enquiry and owner-inbox status updates, and cross-organiser access denial. These require a real browser session and appropriate owner/organiser accounts.
4. Compare the live schema with the repository migrations before any migration replay or fresh-project bootstrap. The live migration ledger includes the historical payment-review migration versions; this alone does not prove schema equivalence.
5. Confirm the intended production hostname (Cloudflare Pages or GitHub Pages) and verify that hostname, authentication redirects, and participant/organiser flows on mobile before sharing it.
6. Complete the remaining consultation/quote approval and custom-project payment workflow if it is still in scope.

Never treat a payment screenshot as proof that a transfer was received. The organiser must verify receipt independently.


## Level 1 — Arctic Winter template preview

The Templates tab now has one planned Level 1 theme for review: **BGMI Winter Tournament — Arctic Winter**.

- The template gallery exposes only one action: **Preview**.
- There is no Use Template, Create Website, or publish action in this review stage.
- The preview has three areas: Website, Dashboard, and Forms.
- Website: Arctic winter visual direction, tournament overview, featured registration session, and additional sessions.
- Dashboard: Overview, Sessions, Registrations, Forms, and My Website sample screens.
- Forms: all seven agreed starter forms with simple question-add/reset interactions.
- All names, counts, and references are illustrative. Registration submission is a local preview interaction only; it does not write to Supabase or collect real participant data.
- No payment, paid-entry, or payment-evidence flow is included in this BGMI preview.
- Level 2 and Level 3 remain out of scope until the user reviews Level 1 and provides feedback.

### Pending after preview deployment

1. Verify CI and the deployment provider's preview URL.
2. User reviews the public website, organiser dashboard, and forms on mobile and desktop.
3. Record requested changes and revise Level 1.
4. Only after user approval, connect the chosen features to real organiser data and server-side workflows.
5. Complete privacy, accessibility, responsive, and end-to-end tests before enabling template use or publication.


## Level 1 — Arctic Winter template preview (3 November 2026)

The Templates tab is being updated to show one preview-only theme: **BGMI Winter Tournament — Arctic Winter, Level 1**.

- The only gallery action is **Preview**. There is no Use Template, Create Website, or publish action in this review phase.
- Preview areas: Website, Dashboard, Forms.
- Website: Arctic winter visual direction, cinematic winter hero, tournament overview, featured registration session, and additional sessions.
- Dashboard: Overview, Sessions, Registrations, Forms, and My Website sample screens.
- Forms: all seven agreed starter forms, with simple question-add/reset interactions.
- All participant names, counts, and references are illustrative. Registration preview interactions do not persist or send data to Supabase.
- No payment, paid-entry, or payment-evidence workflow is included in this BGMI preview.
- Level 2 and Level 3 remain deferred until the user reviews Level 1 and gives feedback.

### Pending after preview deployment

1. Verify the branch's build and release checks.
2. Verify the actual deployment provider's preview URL and open it successfully.
3. User reviews website, dashboard, and forms on mobile and desktop.
4. Record requested changes and revise Level 1.
5. Only after approval, connect selected features to real organiser data and production workflows.
6. Complete privacy, accessibility, responsive, and end-to-end testing before enabling template use or publishing.


## Template on Demand

The template gallery includes a guided request flow for customers who cannot find a suitable design. See [Template on Demand workflow](docs/TEMPLATE-ON-DEMAND.md) for the free 30-minute consultation, manual confirmation, BHAVISHYA owner inbox, and activation safety gates.

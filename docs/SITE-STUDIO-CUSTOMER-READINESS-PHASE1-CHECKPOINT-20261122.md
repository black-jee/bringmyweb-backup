# Site Studio Customer Readiness — Phase 1 Source Review Checkpoint

**Date:** 22 November 2026  
**Branch:** `work/easy-editing-audit-fixes-20261122`  
**Checkpoint commit:** `b5d92dbc48fc1cb295e0f00d4d58a678cc243448`  
**Scope:** read-only authentication/storage/security source review plus one Preview-branch navigation correction.  
**Release status:** Not approved for customer launch. No fresh test run, browser session, device QA, or new Preview deployment was performed in this checkpoint.

## 1. Verified source-level protections

- Site Studio waits for Supabase session restoration before mounting the workspace.
- Authenticated workspace access checks the signed-in user's profile and blocks accounts with `platform_role === "owner"`.
- Workspace site, draft and enquiry queries include explicit owner filters in the inspected call paths.
- Draft persistence is routed through validated service/adapter code and revision-aware RPC calls.
- Public website rendering uses the anonymous-only Supabase client and calls the published-site/enquiry RPCs rather than directly querying private draft tables.
- Production environment access has an explicit schema-readiness guard. Do not bypass it.
- Testing001 security documentation records owner-scoped RLS and published-only public Site Studio reads with narrow anonymous grants. These are documented historical live checks, not a new live database test in this checkpoint.

## 2. Confirmed privacy and account-configuration risks

### Public Site Studio assets

The bucket `site-studio-assets` is intentionally public. Its objects can be fetched by anyone who has the public object URL, including assets referenced by unpublished drafts. The database security record confirms authenticated owner-scoped INSERT/DELETE policies but public retrieval bypasses object SELECT RLS.

- **Severity:** High (customer expectation/privacy).
- **Files:** `src/site-studio/SiteStudioWorkspace.jsx`, `src/site-studio/public-site-route.js`, `src/services/supabase/public-client.js`.
- **Required product decision:** retain public asset URLs with a clear pre-upload warning/consent, or design a private staging + publish-copy architecture. Do not change bucket visibility/policies in this work without separate approval.

### Leaked-password protection

The repository's latest database security record says Supabase leaked-password protection is disabled and the available connector does not expose an Auth settings read/write action.

- **Severity:** High before unrestricted customer registration.
- **Evidence:** `docs/DATABASE-SECURITY-AND-INTEGRITY-STATUS.md`, Auth configuration section.
- **Required action:** review and enable through a supported Supabase dashboard workflow after impact review and explicit approval. No Auth setting was changed.

### Live ownership and storage tests

The same security record says Testing001 had no Site Studio asset objects at the recorded inventory point and that cross-owner negative tests and end-to-end Storage API smoke tests were not demonstrated.

- **Severity:** Critical release gate.
- **Required test:** isolated two-account fixtures; verify account A cannot read/edit/publish account B's private projects/drafts/enquiries or upload/delete under B's project prefix. Verify published content is available anonymously only through intended public routes. Do not create fixtures in production or use customer data.

## 3. Preview-branch correction — unsaved Back cancellation

**Issue:** the `popstate` handler asked whether to leave an editor with unsaved changes. If the customer selected Cancel, it pushed the current destination URL again, even though the displayed screen remained the editor. This could desynchronize the address bar and the visible editor.

**Correction:** `src/site-studio/SiteStudioWorkspace.jsx` now keeps the last workspace URL in `screenUrlRef`. On a canceled Back navigation, it restores that saved editor URL. Accepted navigation and normal workspace history pushes update the ref.

**Regression test added:** `tests/site-studio/workspace-interactions.test.js` now asserts that the canceled Back path restores the stored editor URL and that accepted navigation/history updates refresh the stored URL.

- **Commit:** `ad7236165500cd0efe8ab30ff2e61840d5b5a707` — source correction.
- **Commit:** `b5d92dbc48fc1cb295e0f00d4d58a678cc243448` — regression assertion.
- **Initial verification at this point:** source and regression test were re-fetched from GitHub. Tests/build/deployment were still pending at that intermediate checkpoint.
- **Superseding verification:** see Section 8 below. The exact deployed source is now verified with 712 tests passing and a successful Vite build.
- **Still not verified:** authenticated browser Back/Forward behavior, unsaved editor dialog behavior, Android/tablet/desktop browser behavior, two-account ownership isolation, and real Storage API upload/download/delete.

## 4. Branch / deployment relationship

The navigation source correction and regression test were followed by documentation-only commits. The current deployed checkpoint is recorded in Section 8 with its exact source SHA and Preview deployment. Do not treat any older Preview URL as equivalent.

## 5. Next actions

1. Perform authenticated browser testing of Back/Forward cancellation and direct-route refresh on the exact Preview in Section 8.
2. Execute isolated two-account ownership tests and Storage API smoke tests on Testing001 only, with an approved fixture/cleanup plan.
3. Resolve the public asset privacy product decision and leaked-password protection setting before unrestricted customer registration.
4. Review npm build warnings about the unknown `cache-dir` setting and the `esbuild` install-script allowlist; do not blindly approve install scripts.
5. Keep Production, both Supabase projects/configuration, customer data, legacy editor/template system, and `main` untouched.

## 6. Protection statement

No Supabase project, schema, migration, RLS policy, Storage bucket/policy/object, Auth setting, production deployment, customer data, `main` branch, GitHub Actions workflow, or CircleCI workflow was modified. No PR or merge was created.


## 7. Branch ancestry warning

A fresh GitHub comparison of the current work branch against `main` reports **2,229 commits ahead and 5 commits behind** (`diverged`). This is a substantial history difference, not a routine small feature branch. Do not create a PR, merge, rebase, or force-push as part of customer-readiness work. A separate history/branch-base audit is required before any integration decision. The work branch remains isolated.

The latest commit status endpoint returned no status checks for the checkpoint commit. This is not a passing test result.


## 8. Exact-commit automated verification and Preview deployment

- **Verified source commit:** `67ae8867b16fe97737a7a4e66d4991677ff919df`.
- **Vercel deployment:** `dpl_CYaFakJg2hhApiSXPiZgyXRxwbTM`.
- **State:** READY.
- **Unique Preview URL:** https://company-001-li6aw4qmi-bhavishyacodzs-projects.vercel.app/studio
- **Git source:** `work/easy-editing-audit-fixes-20261122`, exact SHA above.
- Vercel build logs confirm the prebuild chain ran `check-vercel-env`, `test:release`, and `test:site-studio`.
- Release checks passed: Vercel SPA routing, Render routing, all 7 Site Studio theme-isolation checks, and Supabase Edge Function production-origin/authorization contracts.
- **Site Studio tests:** `712 passed / 0 failed`. This includes the new canceled-Back URL regression test.
- **Vite build:** passed; Vite reported `built in 5.23s`; Vercel reported `Build Completed in /vercel/output [15s]`.
- Build warnings: npm reported an unknown `cache-dir` environment setting and an `esbuild` install script not covered by the current allowScripts policy. The build still completed. Review these warnings separately; do not blindly approve install scripts.
- **Not verified:** authenticated browser Back/Forward behavior, real customer auth, two-account isolation, Storage API behavior, Android/tablet/desktop interaction, or end-to-end publish/unpublish. A READY deployment and automated tests do not prove those.
- The deployment was Preview-only. No Production deployment or Supabase operation occurred.

## 9. Phase 2 source review — public asset lifecycle

- The Easy Editing image control already displays a clear inline warning before upload: uploaded images are publicly accessible by URL even before publication, and users should upload only images intended for public sharing. This is confirmed in `src/site-studio/editor/EasyEditingTemplateEditor.jsx`; no duplicate warning was added.
- The upload path uses random asset IDs under the project UUID prefix, MIME allowlisting and a 5 MiB frontend cap, with `upsert: false`. Storage INSERT/DELETE policies are documented as owner-scoped.
- The public renderer resolves those assets using `getPublicUrl` while public website data itself is loaded through `get_published_site`. A public asset URL is not private merely because the page is unpublished or later unpublished.
- Source review found account-deletion cleanup for project assets in `supabase/functions/_shared/account-deletion.ts`, including durable retry behavior. No per-image delete action or automatic cleanup for replaced/unreferenced images was found in the inspected Easy Editing/workspace paths.
- **Classification:** NEEDS IMPROVEMENT (asset lifecycle) / PRODUCT PRIVACY DECISION (public URL semantics). The existing warning mitigates surprise but does not provide a way to revoke an individual uploaded asset URL.
- **Recommended future work:** design a safe owner-only asset removal workflow that checks references across current draft and published document before deleting; keep the account-deletion durable cleanup as a separate fallback. Do not delete objects or change Storage policies in this audit.
- **Verification boundary:** static source inspection only. No Storage API operation, object upload/download/delete, Supabase access or customer data was used.

## 10. Phase 2 security review — platform-owner server boundary

- `SiteStudioApp.jsx` checks the authenticated profile and blocks a user whose `profiles.platform_role` is exactly `owner` before mounting the workspace. This is a UI gate.
- The inspected active-account migration `supabase/migrations/20261113100000_site_studio_active_account_write_guards.sql` adds active-account checks to Site Studio SECURITY DEFINER write routines and active-account owner RLS policies. Its inspected bodies derive the caller from `auth.uid()` and verify row ownership, but do not independently reject `profiles.platform_role = 'owner'`.
- The prior database-boundary audit in `docs/SITE-STUDIO-ADVANCED-EDITOR.md` explicitly records this remaining server-side role-boundary gap. The UI restriction is not a substitute for a database authorization rule because direct authenticated RPC calls can bypass the UI.
- **Classification:** NEEDS IMPROVEMENT — High-priority authorization boundary. This is distinct from ordinary customer-to-customer owner isolation; owner-ID scoping remains present in the inspected routines/policies.
- **Required resolution:** decide whether platform-owner accounts must be prohibited from owning Site Studio data. If yes, design a narrow private helper and apply it consistently to all owner-facing RLS policies and SECURITY DEFINER write routines, then test on an isolated Testing001 fixture. Keep public published-site reads and visitor enquiry submission working. No migration or Supabase change was made.
- **Verification boundary:** migration and documentation source inspection only. No live SQL, RPC call, profile mutation or database fixture was used in this checkpoint.


## 11. Phase 3 source review — authentication, session and route restoration

**Review date:** 22 November 2026  
**Scope:** read-only source inspection of the existing Site Studio auth and route lifecycle. No live provider test, Supabase operation, or browser/device session was performed.

### Authentication and recovery paths

- The shared Supabase client uses persistent browser localStorage sessions, automatic token refresh and URL callback detection. No second auth client or custom token store was found in the inspected path.
- Auth routes map `/login`, `/signup`, `/forgot-password` and `/reset-password` to distinct modes. Email/password sign-in and signup, Google OAuth, password-reset email and password update are wired to the shared Supabase Auth client.
- Google OAuth and password reset both return to the current origin plus `/studio`. The requested internal destination is preserved in sessionStorage and revalidated before navigation.
- The return-target validator accepts only same-origin `/studio` or `/studio/...` paths. External origins, protocol-relative paths, non-Studio paths, credentials, traversal and malformed values fall back to `/studio`.
- Password reset UI requires a detected recovery callback and a restored recovery session before enabling the password update. The reset request displays the same confirmation whether or not an account exists.
- Initial `getSession()` completes before `onAuthStateChange` is subscribed, addressing a documented Supabase auth-lock deadlock risk. Recovery, sign-in, sign-out and user-update events are handled.
- Initial session restoration and profile access lookup each have a 12-second bound. A failed/timeout profile lookup results in blocked access, not workspace access. The workspace is mounted only after the profile gate allows the account.
- Signup without an immediate session displays an email-confirmation instruction. Actual confirmation email delivery, provider configuration, Google OAuth round-trip, and password reset delivery have not been verified with a real test account.

### Route and refresh behavior

- `/studio` and workspace sub-pages use URL query state (`page`, and where applicable `project`/`template`). The workspace restores the requested page on initial mount.
- Site-specific restoration loads the project using both project ID and authenticated owner ID, then loads the latest draft using both project ID and owner ID. Inbox restoration similarly scopes enquiries to the project and owner.
- Draft/site restoration requests have bounded waits; a failed restore returns the UI to My Sites with an error rather than leaving the loading state indefinitely.
- Workspace screen transitions use browser history. The `popstate` handler maps only an allowlisted set of screens and prompts before leaving an unsaved editor. The canceled-Back URL restoration correction is separately covered in Section 3.
- Public `/site/<slug>` rendering is a separate route and obtains the published site through the public RPC path; public pages do not require the customer workspace session gate.
- Static source and contract tests cover these paths. They do not simulate a real browser reload, Android system Back, OAuth redirect, password email, multi-tab session expiry, or actual publish/unpublish journey.

### Minor source cleanup observation

`SiteStudioApp.jsx` contains two adjacent workspace-preload effects with the same guard and same `loadWorkspaceModule()` call. Dynamic import caching should avoid duplicate module downloads, but the duplicate effect is redundant and is a low-priority cleanup candidate. No code change was made because this checkpoint is source review only and there is no measured performance impact.

### Phase 3 classification and next verification

- **Source review:** PASS for presence of the described safeguards and route-restoration logic.
- **Live authentication:** NOT VERIFIED.
- **Browser/Android route and Back/Forward QA:** NOT VERIFIED.
- **Customer launch:** still NOT APPROVED. Phase 2's public-asset lifecycle decision and platform-owner server-side authorization boundary remain open, along with two-account ownership tests, Storage API smoke tests, leaked-password protection review, business/legal support readiness, and browser/device QA.
- **Next controlled QA:** use two dedicated test accounts on the approved Preview/Testing001 environment; verify signup confirmation, email sign-in, Google OAuth if configured, forgot/reset password, refresh on each workspace route, Back/Forward with and without unsaved changes, account A/B isolation, create/edit/save/publish/unpublish, and public enquiry submission. Never use Production customer data or share passwords/tokens in chat.

**No changes:** no source code, test, deployment, Supabase project/configuration, database schema/RLS/migration, Storage object/policy, Auth provider setting, Production environment, `main`, CI workflow, or legacy editor/template was changed in Phase 3.


## 12. Phase 4 source review — publish, unpublish and public enquiries

**Scope:** read-only inspection of the Site Studio workspace handlers, publication RPC migrations, public renderer and enquiry form. No RPC, SQL, Storage, or live visitor submission was executed.

### Publish and unpublish lifecycle

- The workspace passes the saved draft ID and expected revision to `publish_site_version`. The private server routine checks `auth.uid()`, locks the owned draft row, rejects stale revisions, writes an immutable `site_versions` snapshot and updates the publication pointer in one database transaction.
- Re-publishing updates the current publication pointer to the newly created version; earlier version rows remain as history.
- Unpublish calls `unpublish_site` only after an explicit confirmation. The private routine checks the authenticated owner and active-account predicate, marks the publication inactive and sets project status to `draft`. It does not delete the project, draft, versions or enquiry records.
- Public rendering calls `get_published_site` by slug. The inspected hardening migration uses a SECURITY INVOKER wrapper and anonymous RLS/column grants limited to the published project fields, current publication pointer and version document. Draft rows and owner identity are not part of the public renderer result.
- Public enquiries are accepted only while the project is currently published and are associated with the publication's current version ID. Unpublishing therefore prevents new enquiries through the intended public RPC path while retaining existing enquiry history.

### Visitor enquiry validation and anti-abuse

- The public form validates required name/message and requires at least one contact method. It disables repeat submission while a request is in flight and presents bounded success/error feedback.
- The private server routine independently validates slug, name, message, email and phone lengths/formats; browser validation is not the only enforcement layer.
- The private rate-limit table is inaccessible to browser table clients. The routine limits each project to 20 accepted submissions per minute and removes old rate-limit windows.
- **Follow-up risk:** the inspected limiter is project-wide rather than per-IP/per-visitor. A burst of unwanted submissions could consume the shared per-site allowance and temporarily block legitimate enquiries. Consider layered abuse controls (for example, per-source throttling and/or a challenge mechanism) before broad public launch, while keeping the current privacy boundary and visitor experience intact.

### Classification and verification boundary

- **Source review:** PASS for revision-checked immutable publication snapshots, owner/active-account checks in the inspected private publish/unpublish routines, explicit unpublish confirmation, published-only public rendering, and server-side enquiry validation/rate limiting.
- **NEEDS IMPROVEMENT:** public enquiry abuse resistance beyond the current per-project 20/minute cap.
- **NOT VERIFIED:** live publish/re-publish/unpublish behavior, immediate public URL invalidation after unpublish, anonymous visitor enquiry submission, rate-limit behavior under concurrent load, and end-to-end owner inbox delivery. SQL contract tests in the repository are source artifacts; this review did not execute them against Testing001.
- **Customer launch:** remains NOT APPROVED due to the previously recorded platform-owner server-side authorization boundary, public asset URL/lifecycle decision, missing two-account and Storage API tests, leaked-password protection review, browser/device QA and business/legal/support readiness.

**No changes:** no source code, tests, deployment, Supabase project/configuration, database schema/RLS/migration, Storage object/policy, Auth provider setting, Production environment, `main`, CI workflow, or legacy editor/template was changed in Phase 4.


## 13. Phase 5 source review — template trust boundary, HTML import and asset upload

**Scope:** read-only inspection of the current branch's document validator, template registry, imported-website runtime/CSS compiler, image upload handler, and existing trusted-validation architecture note. No imported content was executed, no file uploaded, and no SQL/browser tests were run.

### Template/document trust boundary — HIGH PRIORITY

- The active registry contains six designed template packages plus an `Import Your HTML` package. The renderer selection is a static source-controlled registry; the imported package is represented as a constrained JSON tree and CSS source, not as arbitrary runtime React imports.
- `validate-site-document.js` applies substantial client-side checks: closed document/section keys, registered section types, package property schemas, required content, bounded identifiers, opaque asset IDs, raw asset URL checks for image/asset-like fields, and rejection of selected executable markup tags.
- The repository's trusted-validation architecture note explicitly records that full manifest-derived document validation is not yet enforced inside PostgreSQL create/save/publish transactions. The inspected write-routine implementation checks document object shape, owner, active-account state, package identity/revision and asset references, but does not invoke a database-owned exact-release schema snapshot validator. Client-side validation can be bypassed by a direct authenticated RPC caller.
- **Classification: HIGH PRIORITY integrity gap.** Before broad customer launch, add server-side validation tied to immutable package release identity in the approved isolated environment. Keep schema snapshots private/immutable, reject unknown/mismatched package releases, preserve ownership/revision/asset checks, and validate both save and publish transactions. The architecture note proposes `pg_jsonschema` plus explicit semantic SQL checks, but it is a design proposal—not an implemented or approved migration.
- Current constraints prohibit Supabase schema/RLS/migration changes. No implementation was attempted. This requires an explicit scope change and isolated Testing001/disposable database plan before work begins.

### Imported HTML/CSS runtime safety

- The imported runtime uses an allowlist of HTML/SVG elements and attributes; rejects event-handler attributes, `srcdoc`, form actions and unsupported elements; bounds tree depth/node count; restricts URL schemes to HTTPS, mailto, tel or fragments; and rejects unsafe inline style values and SVG attributes.
- The CSS compiler scopes selectors to the imported page root, removes unsafe CSS declarations such as `url()`, script-like protocols and browser behavior bindings, and only accepts a limited set of at-rules. Imported forms/inputs are rendered non-submitting/disabled, and buttons have no imported click handler.
- Imported images with external `src`/`srcSet` must be uploaded into the site's managed asset bucket before the editor's save/publish action. This is checked in the imported editor flow. The imported renderer separately validates the tree before rendering.
- This is a meaningful defense-in-depth design, but source inspection is not a security test. The imported HTML parser, CSS compiler adversarial test suite, browser rendering isolation and actual published output still need controlled QA. The CSS compiler explicitly states it is not a full CSS parser.

### Image upload lifecycle

- The workspace upload handler checks JPEG/PNG/WebP/AVIF MIME type and a 5 MiB file-size ceiling, creates an opaque random asset ID under the project UUID prefix, and uploads with `upsert:false`. The Storage bucket contract also documents a 5 MiB cap and allow-listed image MIME types.
- The handler returns a public URL from the public-read `site-studio-assets` bucket. Public access is therefore by URL and is not conditional on publication. The UI warning about public image accessibility already exists.
- The inspected workspace upload path has no matching per-asset removal or replacement cleanup action. Replaced/unreferenced images can remain in Storage until a separately designed cleanup process handles them. Do not delete assets automatically without checking references in current drafts and retained published versions.
- No content upload, deletion, Storage policy, bucket, or object operation was performed.

### Additional account-security note

- Existing repository Production audit history records Supabase Auth leaked-password protection as disabled and, in a later entry, unavailable on the then-current Free plan. This is historical project-level evidence, not a fresh read of the current Preview/Testing001 Auth configuration. Re-check plan eligibility and setting in the intended customer Auth project before launch; no Auth setting was changed.

### Phase 5 status and required next work

- **Source review:** PASS for the presence of a constrained imported-tree renderer/CSS compiler, static package registry, frontend schema validation, and bounded image upload handler.
- **HIGH PRIORITY:** trusted server-side document schema validation is not implemented per the repository's own architecture note.
- **NEEDS IMPROVEMENT:** imported parser/CSS adversarial verification; public asset lifecycle/removal; public image exposure; project-wide enquiry rate limiting; leaked-password protection plan/config verification.
- **NOT VERIFIED:** automated validator/import tests on this branch, adversarial import tests, browser XSS/CSS isolation tests, Storage content behavior, real upload/delete lifecycle, and live Auth configuration.
- **Customer launch:** NOT APPROVED. Do not treat source-side validation as a substitute for database-side enforcement.

**No changes:** no application code, tests, deployment, Supabase project/configuration, database schema/RLS/migration, Storage object/policy, Auth setting, Production environment, `main`, CI workflow, or legacy editor/template was changed in Phase 5.

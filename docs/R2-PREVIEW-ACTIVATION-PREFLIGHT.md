## Owner credential configuration verified — 2026-12-07

- Active Cloudflare Worker v10 bedb21af-3423-4a46-88d9-8cab532d6861 at 100%, all three required binding names verified as secret_text: SUPABASE_PUBLIC_KEY, SUPABASE_SERVICE_KEY, R2_CLEANUP_TOKEN. No secret values displayed or retrieved. Owner previously corrected plaintext service key configuration in v8, then v9 verified encrypted replacement; revocation of the prior key cannot be independently verified through available connector.
- Actual active Worker content read back through content/v2: 20/20 exact module SHA-256 matches to validated CI job 146551199096; no module additions or drift after owner configuration. Correct private Preview R2 bucket, eight feature flags false, empty allowed origins, workers.dev and version preview routing disabled, zero cron schedules.
- Testing001 hosted R2 SQL preflight rerun: 37/37 passed. Owner reports both Edge secrets set (R2_CLEANUP_TOKEN and R2_CLEANUP_ENDPOINT), but available Supabase tools cannot list secret metadata or independently confirm matching values. Runtime key authorization and token equality still need controlled positive checks. Do not treat secret binding names as proof of functioning credentials.
- Next: controlled Preview-only runtime credential and cleanup handshake verification; dedicated synthetic QA account and authenticated upload/save/read/publish/replacement/cleanup acceptance before opening customer access. No Production activation, paid upgrade or Live key requirement.

---

## R2 staged credential checkpoint — 2026-12-07

- Source f685a89d9c3f1e973db0c40e8ee1485335bef7d8 supports modern Supabase secret keys in apikey without a bearer JWT; customer authentication still uses the public key plus actual user JWT. CI 47796423446, 47796423543 and 47796423482 passed, including 49 Worker recovery tests, seven compiled closed-route checks and full isolated R2 validation.
- Cloudflare staged v6 900f1702-24ec-478d-b3c4-e3735dddc96b with no credentials. Staged v7 cae9cc28-078b-4fae-8875-3581ace7a31a now includes the enabled modern Testing001 publishable key as SUPABASE_PUBLIC_KEY (encrypted secret binding). The exact 20 CI-built module SHA-256 values were verified again before version upload. Verified v7 binding names only, eight feature flags false, allowed origins empty, correct private Preview R2 bucket. Active traffic remains v1 2561245b-d0cf-4876-b260-12c3b1d01050 at 100%; public routing and preview URLs disabled. No activation.
- Remaining storage bindings: SUPABASE_SERVICE_KEY (dedicated Testing001 server secret) and R2_CLEANUP_TOKEN (matching 32-byte random hex token in Worker and Testing001 Edge secret store). The active v1 has no new secret binding. Preserve the v7 source and existing public binding when preparing the next inactive version; do not deploy or enable routes merely to configure secrets. Verify matching Edge R2_CLEANUP_ENDPOINT separately. Never put server credentials or QA passwords in chat or Git.
- QA trigger contract CI 47794903409 passed 6/6, but authenticated gallery execution still requires a dedicated confirmed non-owner account and protected GitHub environment secrets. Razorpay targeted order-payments lookup remains unavailable. No real payments, customer data mutations, Production changes or paid upgrades. Live keys remain last.

---

# R2 Preview activation preflight — 2026-12-07

## Current verified state
- Exact Testing001 project: vctyqqzedytovfsayqae. Run the read-only SQL in `supabase/verification/testing001-r2-activation-preflight.sql`; all 37 named rows must pass (22 RPC signatures and service-only ACLs, six private-table RLS/ACL checks including column privileges, six migrations, three enabled triggers).
- Closed Worker v5 f95637eb-9517-4601-a590-4b30c0f4753a: no secret bindings, no Cron schedules, public routing and preview URLs disabled, original v1 at 100% traffic. Do not promote/enable based on SQL alone.
- Testing001 has 10 confirmed identities (nine Google and one email provider). None selected as dedicated QA; do not reset or reuse an existing user's credentials.
- Existing Preview: https://bringmyweb-backup-9y1q42ulr-black-jee.vercel.app.

## Owner-side secure prerequisites
1. In Testing001 API Keys settings, choose its publishable key and create a dedicated server secret key for this Worker (not Production). Never use a server key in VITE_* variables. Use provider secret storage; no chat, source or logs. The service credential is privileged, not an RPC-scoped key.
2. Configure Cloudflare Worker bindings SUPABASE_PUBLIC_KEY and SUPABASE_SERVICE_KEY using encrypted secret storage. Secret updates can create versions or deploy changes; verify exact active version, all flags false, routes disabled and Preview bucket binding before and after. Do not use plaintext variables.
3. Generate a separate random 32-byte hex cleanup token and set R2_CLEANUP_TOKEN on the Worker and the matching Testing001 Edge secret; set the Testing001 Edge endpoint to the exact trusted workers.dev origin only. Deployed Testing001 delete-account and manage-user-accounts source confirms R2_CLEANUP_ENDPOINT and R2_CLEANUP_TOKEN. Set R2_CLEANUP_ENDPOINT to https://bringmyweb-assets-preview.blackjee-learn.workers.dev (no path/query).
4. Create a dedicated non-owner QA user using the supported Supabase Auth dashboard/API, not direct auth.users inserts. Configure the protected QA GitHub environment and credentials directly; review workflow source and default-branch dispatch availability. Do not put secrets into chat.
5. Verify credential binding names and correct project, test least-privilege positive and negative requests using dedicated QA. Explicitly separate staged code, deployed code, HTTP routing, feature flags and scheduled cleanup. Enable only the approved Preview lane in stages. Before any cleanup activation prove saved-image safety with real synthetic QA objects. Keep Production isolated.

## Rollback
First stop new uploads (frontend and Worker upload flags); preserve owner/public delivery for referenced images, keep deletion gate operational for existing R2 rows. Never drop registry tables, remove permanent fences or delete existing customer assets as rollback. Revert only to a version compatible with persisted R2 data. If no R2 data exists, the original closed version can remain active. Confirm no writes or paid tier change.

## Authenticated QA launch trigger (no default-branch merge)
The authenticated gallery workflow is not on main. GitHub manual dispatch is therefore not a usable trigger yet. An exact non-secret request marker at .github/qa/preview-authenticated-request.json on preview/ui-reconstruction-20261206 now triggers a separate read-only QA workflow, after a secret-free request validation job. No marker is installed until the owner has configured the environment. Configure GitHub Settings → Environments → bringmyweb-preview-qa, restrict to the exact Preview branch, and add environment secrets BMW_QA_EMAIL and BMW_QA_PASSWORD for a dedicated confirmed non-owner Testing001 account. Review the branch/workflow before approving its environment job; no credentials are needed in chat. Browser install occurs before the two secrets are exposed to the final test step. This proves only the four-template gallery on desktop/mobile, not write/upload/payment acceptance.

## Modern Supabase credential compatibility
The updated Preview Worker adapter supports a dedicated Testing001 `sb_secret_...` key in the Data API `apikey` header without a bearer header. The public key is used separately with the actual customer JWT for Auth. JWT-shaped legacy service-role credentials retain their previous header behavior, but prefer a modern dedicated server key; do not use Production credentials. This change needs a new verified closed Worker version before activation. The secret values remain dashboard-only. Reference: https://supabase.com/docs/guides/getting-started/api-keys .

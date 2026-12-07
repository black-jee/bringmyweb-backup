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

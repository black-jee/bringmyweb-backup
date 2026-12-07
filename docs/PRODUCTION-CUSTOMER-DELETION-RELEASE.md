## Single-job operator recovery checkpoint — 2026-12-07

- Prepared a manual Testing001-only recovery utility (scripts/recover-existing-deletion.ts and scripts/recover-existing-deletion-cli.ts); no new public endpoint, no owner dashboard, no scheduled operation. Exact project, exact UUID confirmation and mandatory R2 gate; no Auth administration exposed to recovery core. SQL must prove Auth absence and an existing durable deletion job. R2 recheck, Storage removal receipt and job completion remain mandatory.
- Commits 097dfc15d94a69ccd3b7de0d9ac98701bf399dd9 and ad49d4208d361c84309b4f41eadba9ab72678418. CI 47788461759 and 47788615715 green; final seven isolated tests and entry-point typecheck passed. No secret-bearing execution or real customer deletion. Production deliberately rejected by utility; a future Production-specific version needs explicit approval, compatible R2 boundary and hosted acceptance.
- Actual read-only deletion-job inventory: Testing001 0, Production 0, including Auth-present and Auth-absent categories. No recovery job to execute.
- Read-only Testing001 payment inventory: 10 paid/verified orders, 10 processed webhooks and attached finalized versions; four created/pending orders with provider order IDs, no local payment IDs, no webhook or finalized version. Targeted Razorpay fetch_order failed internally; provider status and mode remain unverified. No order cancellation, replacement, refund or entitlement mutation. Never infer non-payment from absent local evidence.
- Remaining hard blockers unchanged: dedicated QA identity and protected credentials, R2 secret configuration/activation, actual provider verification, authenticated acceptance, Production release approval. No new deployment because no customer application source changed.

---

# Production customer account deletion — release review

Target: gttcbcmwibafbvkebhhh. Candidate: delete-account only. JWT verification stays enabled. No automatic installation or deployment.

## Verified evidence
- Commit d8fb16f967d5fefd3725cff87a6ddc3d829f3dda prepares a six-file pinned, JWT-required `delete-account` Edge candidate at supabase/production-packages/customer-deletion-v1/CANDIDATE.json. Production-only, private Supabase storage only. No Edge deployment, no customer deletion, no database writes.
- Actual read-only Production preflight (supabase/verification/production-customer-deletion-preflight.sql): 11/11 passed; five exact service-only RPC signatures/return types, private deletion job ACL/RLS, owner/unresolved-payment protection, private bucket and absence of legacy objects/R2 registry/session-upload RPC. The R2 gate intentionally applies only to Testing001; Production must gain an independently validated R2 deletion barrier before any R2 activation.
- CI 47787589415 green: six pins and six drift rejection controls, 28/28 Deno deletion/sign-in tests, 11/11 Node CORS/R2-deletion-gate tests. Three new Production-specific mocked tests verify private-only deletion, storage failure preserving Auth, and post-Auth recovery using only private manifests. This is not hosted customer acceptance.
- Legacy manage-user-accounts is excluded from first launch because it has owner dashboard and organizers dependencies absent in Production. Its two missing privileged recovery RPCs are not dependencies of the customer self-deletion endpoint. Do not deploy the legacy management function or restore owner dashboard.

## Required release sequence
1. Re-run the exact read-only preflight and compare source hashes. Confirm Production still uses only private Supabase Storage and does not have an R2 registry. If R2 is introduced, stop; its deletion barrier must be integrated and validated first.
2. Before approval, test account deletion on a dedicated non-owner Testing001 identity: invalid/expired authentication, recent interactive login, exact confirmation and email, unresolved order conflict, successful cleanup of only that identity, retryable provider failure. Never test against existing customers or the owner. Do not count fixture tests as actual acceptance.
3. Approve the precise Production package independently. Deploy only delete-account with JWT enabled, no legacy management UI or owner-management function. Verify unauthorized requests cannot mutate anything. Live checkout remains closed until its own gate passes.
4. Operator recovery: monitor counts of durable deletion jobs and distinguish Auth-present from Auth-absent cases. Do not expose manifests in chat/logs. A user whose Auth remains present can retry with recent sign-in after the issue is resolved. If Auth is absent but the job remains, restrict recovery to an authorized server-side operator using the already prepared manifest and the existing resumeAccountDeletion implementation; never create a new job, directly clear the barrier, or restore identity merely to recover it. Validate the exact recovery mechanism in Testing001 before production rollout. No legacy management route should be activated merely to enable recovery.
5. Verify storage removal receipt and job completion via the service-role RPCs; preserve payment evidence/retention requirements. Do not manually remove customer storage or clear a pending payment barrier. If any step fails, retain the job and escalate through approved recovery.

The operator recovery execution path and authenticated acceptance remain release blockers. No Production deletion or activation performed.

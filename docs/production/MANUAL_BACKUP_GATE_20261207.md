# Production manual backup gate — 2026-12-07

Production project gttcbcmwibafbvkebhhh. R2 closed foundation installation remains owner-approved but backup-gated. The launch catalog and three reconciliation updates are already installed; do not repeat them.

## Security decision

The repository was confirmed public and the current Preview branch unprotected. The owner previously selected "No restriction" for bringmyweb-production-backup. Current environment rules cannot be independently read through the GitHub connector. Do not store a Production DB password, backup passphrase, connection URI, SQL export or customer data in this repository, its workflows or artifacts. Do not reset passwords or modify project visibility without owner approval. No secret-bearing backup workflow is installed here.

## Safe manual procedure

Use an owner-controlled trusted computer with the official Supabase CLI, Docker and PostgreSQL 17-compatible client. Follow https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore and https://supabase.com/docs/guides/self-hosting/restore-from-platform. Use the exact Production Session pooler URL from the dashboard, with TLS and the existing database password entered locally (no chat, screenshot, shell-history entry, repository or CI secret). Keep all exports in a private local directory outside every Git checkout and cloud-synced folder; encrypt the resulting backup with an owner-held key and store a second encrypted copy. Never transmit the backup to this chat.

Export roles, schema and data according to the official CLI commands; separately preserve the migration history schema/data and review custom auth/storage schema changes, installed extensions and existing storage object inventory. Storage payloads, Auth/provider configuration, Edge secrets, DNS and external service settings need separate recovery plans. Keep changes to the source database frozen during the export; the separate CLI dumps are not guaranteed to share a single snapshot. Do not interpret dump completion as verified restoration.

Restore into an isolated disposable Supabase-compatible PostgreSQL 17 environment, never Testing001 or Production. Compare relevant row counts, migration ledger, table/function/trigger inventory, ACL/RLS, payment and release gates, and the four template registrations. Use ON_ERROR_STOP, investigate every restore failure; don't silently exclude rows. Validate archive decryption and record only non-sensitive evidence (timestamp, encrypted archive checksum, source target, restore result, limitations). Do not commit archive, raw schema/data exports or database credentials. No hosted project creation or paid resource is authorized by this procedure.

If the owner only has a phone, decide on an isolated owner-controlled private backup execution environment before placing any DB credentials there. Do not weaken this gate to accommodate the current public repository.

## Current state

No backup exported or restored. No R2 installation or service-role release grants. No payment activation, deployment, credentials or database writes in this checkpoint. The next action is to choose a trusted backup execution environment; verify the actual backup and restore before the closed R2 installation.

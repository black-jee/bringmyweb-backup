# Site Studio legacy asset migration runbook

## Scope

This workflow is restricted to Supabase Testing001 (vctyqqzedytovfsayqae).

It copies objects from site-studio-assets to site-studio-assets-private using the same object paths. It does **not**:
- change draft, version, or privacy-configuration references;
- delete or overwrite legacy objects;
- change either bucket's visibility, MIME allowlist, or size limit;
- apply migrations, update database rows, or change release flags;
- deploy frontend or Edge Functions.

The public asset proxy already checks the private bucket first and falls back to the legacy bucket. Owner-side private asset URL resolution also tries the private bucket first. Therefore, copying to identical paths is an additive first stage; it does not require changing document references.

## Inventory coverage

The script inventories JSON asset references in:
- public.site_drafts.document
- public.site_versions.document
- public.site_privacy_config_versions.config_snapshot
- public.site_privacy_draft_configs.config

Before inventory, and again immediately before copy or rollback, it reads both bucket configurations through the Storage API and refuses to proceed if either bucket's visibility, size limit, or allowed MIME list differs from the reviewed Testing001 settings. The expected legacy configuration is public/5 MiB; the destination must remain private/3 MiB. The allowed MIME list must remain exactly JPEG, PNG, WebP, and AVIF.

It inventories project-prefixed asset objects and explicitly reports unexpected root entries, nested folders, and filenames that do not match the supported asset-ID format. Any such unexpected entry, missing referenced object, bucket-configuration drift, or invalid source blocks the copy stage. Each recognized object's size, allowed image MIME type, image signature, and SHA-256 are checked. Unreferenced objects are reported, not deleted.

## Credentials

Use the Testing001 service-role credential only in a protected local environment or secret manager. Never commit it, paste it into chat, or put it in a Vite/client environment variable.

Required process environment:
- SUPABASE_URL=https://vctyqqzedytovfsayqae.supabase.co
- SUPABASE_SERVICE_ROLE_KEY=<Testing001 service-role secret>

The script rejects a different Supabase project host.

## Modes

### 1. Read-only dry run (default)

    node scripts/migrate-site-studio-assets.mjs

This reads database references and Storage metadata/bytes, but performs no Storage or database writes. Review the report and resolve every failure before considering a copy.

### 2. Copy to the private bucket

This mode requires separate explicit owner approval. It is deliberately not part of deployment or CI.

    node scripts/migrate-site-studio-assets.mjs --apply --confirm-copy-to-private-bucket

For each source object, the script:
1. validates size, MIME type and image signature;
2. calculates the source SHA-256;
3. refuses to overwrite an existing destination;
4. uploads to the identical path with upsert=false;
5. downloads the destination and verifies its size, type, signature and SHA-256.

A mode-0600 manifest is updated through a same-directory temporary file and atomic rename. Each upload attempt is recorded with an `upload-pending` status before the Storage write, then updated after upload success and after verification. An interrupted manifest update leaves the prior complete manifest intact; an unresolved attempt remains conservative and requires manual reconciliation. If interrupted during upload, the unresolved entry is retained for manual reconciliation and is not eligible for automatic rollback. Upload errors are recorded as `upload-error`. Existing private objects are accepted only if their SHA-256 matches the source. The script never deletes a legacy source object.

### 3. Roll back only copies made by the recorded run

Rollback also requires separate explicit approval and the manifest from the copy run:

    node scripts/migrate-site-studio-assets.mjs --rollback --confirm-rollback-private-copies --manifest=/path/to/bringmyweb-site-asset-copy-manifest.json

Rollback is restricted to manifest entries marked as created by that run. Before removal it verifies that the legacy source still exists and has the original SHA-256, that the private destination still has the same SHA-256, and that no current draft/version/privacy configuration references the object. Any mismatch or remaining reference stops rollback. It never deletes the legacy source.

## Required checks after a successful copy

Before any separate bucket-visibility change:
- compare source and destination object counts and SHA-256 values;
- verify every currently referenced asset has a matching private copy;
- exercise the public asset proxy for the published My Vibe Card site;
- verify expired/unentitled delivery is denied;
- verify owner draft previews resolve private copies;
- verify account-deletion cleanup handles both bucket prefixes;
- verify direct legacy URLs are no longer publicly readable after the later visibility change.

The legacy bucket remains public until a separately reviewed and explicitly approved operation changes it. A successful copy alone does not close that exposure.

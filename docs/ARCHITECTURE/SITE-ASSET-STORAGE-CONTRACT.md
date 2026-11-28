# Site Asset Storage and Ownership Contract

**Status:** proposed implementation contract; no bucket, table, policy, quota or function has been created.
**System boundary:** this is a new asset service. It must not reuse, read, move, rename, or grant access to legacy uploads or the `payment-evidence` bucket.

## 1. Verified existing constraints

Read-only review of the canonical main-branch migrations confirms:
- `payment-evidence` is a private bucket limited to JPEG, PNG and WebP, with a 3 MiB object ceiling.
- Its storage policy authorizes organizer/platform-owner reads through `public.payment_evidence.private_object_path`.
- Existing organizer quota columns `storage_quota_bytes`, `max_screenshot_bytes`, and `max_screenshots` are specifically consumed by the payment-evidence quota trigger.
- `platform_storage_settings.screenshot_quota_bytes` measures shared screenshot storage only.
- Therefore none of those bucket, quota columns, policies or triggers may be reused or broadened for website assets.

## 2. New storage namespace

Create a separate Supabase Storage bucket:
- ID: `site-assets`.
- Public: false. Draft uploads must remain private until the asset is referenced by the current published version.
- Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`.
- Per-object Storage limit: 2 MiB (the database reservation RPC applies the same or stricter limit).
- No SVG, HTML, CSS, JavaScript, PDF, archives, video, animated formats or remote URL proxying in the first release.
- The bucket is private. Public pages retrieve images only through the public-site-asset delivery Edge Function, which verifies that the asset ID is referenced by the event's current published version before streaming bytes. Never expose raw Storage paths or signed URLs in site documents.

The public delivery function is the sole public-read boundary. It checks current publication pointer, matching event/organizer and asset ID membership in the published immutable document, and ready state. Draft-only or historical-only assets return not found. Use short shared-cache TTL and revalidate the current pointer before cache fill; unpublish/asset removal must invalidate or expire cached responses.

## 3. New metadata and quota tables

### public.site_assets

| Column | Type | Null | Contract |
|---|---|---:|---|
| id | uuid | no | Primary key, server-generated |
| event_id | uuid | no | Event owner scope |
| organizer_id | uuid | no | Organizer owner scope |
| object_key | text | no | Server-generated opaque key under event/asset UUID prefix |
| mime_type | text | no | Exact allowlisted MIME |
| size_bytes | bigint | no | Positive, at most 2 MiB |
| sha256 | text | no | Lowercase 64-hex digest, calculated server-side |
| state | text | no | reserved, ready, deleted |
| created_by | uuid | no | Authenticated actor |
| created_at | timestamptz | no | Server timestamp |
| ready_at | timestamptz | yes | Server timestamp after object verification |
| deleted_at | timestamptz | yes | Logical deletion timestamp |

Constraints:
- PK(id).
- UNIQUE(object_key).
- UNIQUE(id, event_id, organizer_id).
- Composite FK (event_id, organizer_id) → public.events(id, organizer_id) ON DELETE RESTRICT.
- CHECK size_bytes between 1 and 2097152; MIME allowlist; state allowlist.
- CHECK key matches the server-generated prefix shape; never accept a client-supplied arbitrary bucket path.
- RLS enabled; no anon/authenticated direct INSERT, UPDATE or DELETE. No direct client SELECT is required for public rendering.
- A ready asset can be attached only to a draft for the same event and organizer. A deleted/reserved asset cannot be published. A ready asset is not publicly served until the current published document references it.

### public.site_asset_usage

| Column | Type | Null | Contract |
|---|---|---:|---|
| organizer_id | uuid | no | Primary key and organizer scope |
| used_bytes | bigint | no | Bytes held by ready assets |
| reserved_bytes | bigint | no | Bytes in active reservations |
| ready_count | integer | no | Number of ready assets |\n| reserved_count | integer | no | Number of active reservations |\n| ready_count | integer | no | Number of ready assets |\n| reserved_count | integer | no | Number of active reservations |\n| updated_at | timestamptz | no | Server timestamp |

This is a transactionally maintained counter, not a client-editable value. It is locked by organizer ID during reservation/finalization/deletion. Quota checks use used_bytes + reserved_bytes and ready_count + reserved_count. Quota checks use used_bytes + reserved_bytes and ready_count + reserved_count. Reconciliation jobs compare it with the authoritative site_assets rows and Storage listing; they never silently increase a quota.

### Organizer limits

Do not reuse existing screenshot quota fields. Add separate plan-controlled fields in the new migration:
- `site_asset_quota_bytes` bigint, positive;
- `site_asset_max_object_bytes` bigint, bounded to 2 MiB for release 1;
- `site_asset_max_count` integer, positive.

Initial free-plan defaults are proposed as 25 MiB total, 2 MiB per object, 20 ready/reserved assets per organizer. These are product defaults requiring owner confirmation before migration; the technical upper bound for any single object remains 2 MiB. Existing plan-field guard must be extended so only the platform owner can change these limits. No client update grant is added.

## 4. Upload protocol

Use a server-side Edge Function with service_role; never expose the service key to the browser.

1. Authenticated client requests an upload reservation with event ID, MIME type and expected byte size.
2. Edge Function verifies JWT, active account, organizer approval, event ownership/edit permission and that the event belongs to the current organizer.
3. It invokes a SECURITY DEFINER reservation RPC with empty search_path. RPC takes an organizer-scoped transaction/advisory lock, checks object/count/byte quotas, creates a reserved metadata row with server-generated ID/key, and atomically reserves bytes/count. It rejects stale or unauthorized actors.
4. Edge Function issues a short-lived signed upload URL/token for the exact server-generated key and exact content type/size. Browser cannot choose or overwrite another key.
5. Client uploads directly to the private `site-assets` bucket using that signed upload capability.
6. Client asks Edge Function to finalize. Server verifies object existence, actual size, actual MIME by file signature (not only Content-Type), computes SHA-256, and calls a finalize RPC.
7. Finalize RPC locks usage row, confirms reservation is active and same actor/event/organizer, records verified digest/size and changes state to ready. If verification fails, object is removed and reservation released.
8. Expired reservations are cleaned by a scheduled service-role job. A cleanup must remove only objects belonging to expired reserved rows; it cannot remove a ready asset referenced by any draft or retained version.
9. Public delivery Edge Function accepts only an opaque asset UUID, checks the current `site_publications` pointer and immutable `site_versions.document`, verifies the asset is ready and included in that exact published document, then streams the private object. It never returns a raw storage key or long-lived signed URL.

The service_role Edge Function must never accept a caller-supplied object key, bucket ID, owner ID or organizer ID as authoritative. Derive actor from JWT and owner/event scope from the database.

## 5. Deletion and retention

- Draft editor may detach an asset from its draft; detaching does not immediately delete the underlying object.
- An asset referenced by any immutable site_versions document is retained and cannot be deleted. Historical-only assets are not publicly served unless that version becomes current again through rollback.
- Deletion RPC checks no current draft or retained version references the asset, marks the row deleted, removes the object server-side, and releases quota only after confirmed object removal.
- If Storage removal fails, retain usage accounting and mark deletion pending for retry; never release quota early.
- No cascading delete from event, organizer, draft or version to Storage objects.
- Published version assets remain readable while that version is current or retained for registration/history compatibility.
- Retention/garbage collection policy for superseded versions must be defined before any historical asset can be collected.

## 6. Document binding

Site documents store only opaque `asset_id` values. They never store bucket names, object keys, signed URLs or arbitrary remote URLs. The save and publish RPCs verify each referenced asset is ready and has matching event_id + organizer_id. Renderer uses a stable `site-asset-delivery` Edge Function URL containing only the opaque asset ID. The function serves bytes only if the asset is referenced by the current published version. It never constructs a path from client-controlled strings.

## 7. Required security and behavior tests

- Anon cannot create reservations, finalize uploads, mutate metadata or delete objects.
- Authenticated user cannot reserve for another organizer/event, pending/suspended organizer, inactive account or delegated viewer.
- Delegated editor may upload only if the event permission model explicitly grants asset editing.
- AAL/owner checks preserve existing current platform-owner helper behavior; this feature adds no new AAL2 requirement.
- MIME spoofing, extension mismatch, oversized payload, malformed digest and unexpected object key fail closed.
- Two simultaneous reservations cannot exceed organizer byte/count limits.
- Failed upload/finalize releases reservation only after object removal is verified.
- Reserved assets cannot be published; deleted assets cannot be referenced.
- Asset from Event A cannot be attached to Event B, even under the same organizer.
- Asset from Organizer A cannot be attached to Organizer B.
- A version-referenced asset cannot be deleted; rollback to a version still renders its assets.
- No test reads, copies, moves, deletes or changes payment-evidence objects or screenshot quota counters.



## 8. Proposed RPC and Edge Function interface

- `public.reserve_site_asset_upload(uuid, uuid, text, bigint)` — service_role only; trusted actor UUID, event ID, MIME and expected byte count; returns asset UUID, opaque object key and reservation expiry. Actor UUID is supplied only by the trusted Edge Function after JWT verification, never accepted directly from the browser.
- `public.finalize_site_asset_upload(uuid, uuid, bigint, text)` — service_role only; trusted actor UUID, asset ID, verified byte count and SHA-256; checks reservation, owner/event scope and quota counters before transitioning to ready. The Edge Function performs object HEAD/read and content-signature verification first.
- `public.release_site_asset_reservation(uuid, uuid)` — service_role only; trusted actor UUID and asset ID; releases reservation only after the Edge Function confirms object removal or confirms no object exists.
- `public.delete_site_asset(uuid, uuid)` — service_role only; trusted actor UUID and asset ID; rejects any asset referenced by a draft or retained version; removes object and updates counters only after Storage confirms removal.
- Edge Functions: `site-asset-upload` (JWT required), `site-asset-delivery` (public GET, no user JWT; verifies current published-version reference), and scheduled `site-asset-cleanup` (service_role only). The cleanup invokes a dedicated system-only expiry routine, not the user-actor lifecycle RPCs.

All SQL functions are SECURITY DEFINER with empty search_path, fully qualified objects, PUBLIC/anon/authenticated EXECUTE revoked, and EXECUTE granted only to service_role. Each user-initiated RPC verifies the supplied actor UUID is an active account and is authorized for the event/organizer; it is trusted only because the Edge Function derives it from a verified JWT. The scheduled cleanup uses a separate system-only expiry routine and does not accept an actor UUID from a client. Service-role is not a substitute for explicit actor/event/organizer checks inside the RPC. The public delivery function is an Edge Function, not a general Storage SELECT grant.

## 9. Decisions required before migration

1. Confirm the proposed free-plan limits: 25 MiB per organizer, 2 MiB per object, 20 assets.
2. Confirm whether delegated editors should be allowed to upload assets or only the event owner.
3. Define exact asset garbage-collection/retention duration after versions are no longer current or registration-referenced.
4. Confirm the `site-asset-delivery` Edge Function delivery and cache invalidation contract; image transformations are disabled for release 1.
5. Implement and pass the two-connection quota/lock-order race tests before migration approval.

**No Storage bucket, SQL migration, RLS policy, RPC, Edge Function or scheduled cleanup job is created by this document.**

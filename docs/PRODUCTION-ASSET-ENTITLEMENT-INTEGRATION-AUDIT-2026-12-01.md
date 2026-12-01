# Production asset entitlement integration audit — 2026-12-01

Status: source audit only. No database changes, deployments, release-flag changes, or payment actions were performed.

## Finding

The current `supabase/functions/site-public-asset/index.ts` calls these database RPCs:

- `site_public_asset_delivery_is_enabled()`
- `site_project_has_preview_entitlement(p_project_id)`
- `reserve_site_public_asset_request_budget(...)`
- `reserve_site_public_asset_bytes(...)`

The clean Production baseline currently contains modules 001–009. Module 008 supplies the two budget RPCs. No baseline module defines either asset release gate or an entitlement predicate.

A search of the checked-in historical migration sources on this branch found `public.site_project_has_public_entitlement(uuid)`, but did **not** find a definition of `site_project_has_preview_entitlement(uuid)`. The latter is therefore an unresolved RPC contract, not a recoverable historical function body.

## Canonical historical entitlement behavior

The historical `site_project_has_public_entitlement(uuid)` implementation in `20261128190836_site_studio_public_entitlement_enforcement.sql`:

1. Rejects null project IDs.
2. Requires the project to exist and have status `published`.
3. Requires a published publication row whose owner matches the project and whose version belongs to the same project and owner.
4. When `public_enforcement_enabled` is false, preserves historical public access after those structural checks.
5. When enforcement is enabled:
   - `legacy_review` remains readable pending a grandfathering decision.
   - `trialing` requires a valid immutable 24-hour trial window that has not expired.
   - `active` requires payment evidence, a valid future billing period, no subscription ID, and both one-time order and payment references.
   - `grace` requires the same one-time payment evidence and a future grace deadline.
   - Other, malformed, unknown, or missing states fail closed.

This is the closest source-backed entitlement contract for the public asset proxy because the Edge Function independently requires a published project, published publication, and published-version asset membership. It is **not** safe to silently rename this function or equate it with a separate Preview entitlement without confirming product semantics.

## Private asset release-gate mismatch

Historical migration `20261128192904_site_studio_private_asset_release_gate.sql` defines `public.site_public_asset_delivery_is_enabled()`, but it joins the bucket ID `site-studio-assets` (legacy public bucket). The clean Production baseline deliberately creates `site-studio-assets-private` only.

Historical migration `20261128194915_site_studio_preview_publish_activation_switch.sql` checks the private bucket and verifies:
- `bucket.public = false`
- `file_size_limit = 3145728`
- allowed MIME types include JPEG, PNG, WebP and AVIF
- both private asset delivery and Preview publishing switches are enabled

That function is named `private.site_preview_publishing_release_ready()`; it is not the Edge Function's `site_project_has_preview_entitlement` RPC and does not replace the asset-delivery flag function.

## Safe implementation sequence

1. Keep the current Edge Function fail-closed. Do not create a permissive compatibility stub for the missing RPC.
2. Add a singleton private release-settings table in a new baseline module. All switches must default to false, with no browser write access.
3. Add a private-bucket-specific release readiness predicate that checks the exact bucket configuration above. Expose only a service-role-only wrapper matching the Edge Function RPC contract.
4. Decide whether the Edge Function should call the canonical public entitlement predicate or a separately specified Preview entitlement predicate. Do not infer this from the current function name.
5. If using the canonical public predicate, port its published project/version owner binding and billing-state rules to the clean baseline, accounting for the module 009 status constraints. Keep `legacy_review` behavior an explicit rollout decision.
6. Add PGlite contract tests for missing settings, disabled flags, absent/wrong bucket, wrong bucket MIME/size/public setting, every billing state, malformed evidence, mismatched owners, unpublished projects and asset membership.
7. Validate concurrency and actual Storage/Edge Function behavior on an isolated local Supabase stack before considering any live migration.

## Supabase platform note

The Supabase documentation's Database Functions guide reiterates that SECURITY DEFINER functions require a pinned search path and explicit schema qualification when using an empty search path, and that EXECUTE must be revoked from PUBLIC and other unintended roles. The clean baseline should retain its current pattern: internal predicates in `private`, narrow service-role wrapper grants, and no browser execution.

## Current disposition

- Production project remains unchanged.
- All release settings remain absent/off; no asset delivery can be released from this baseline.
- No payment attempt or deployment was performed.
- PR #2 remains draft/open/unmerged.

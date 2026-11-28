# Site Studio — Trusted Package Document Validation

**Checkpoint:** 16 November 2026  
**Branch:** `work/template-uploading-base-continuation-20261116-final`  
**Source HEAD reviewed:** `7406aa5d6c6727777256dbcd6ebdaca4f8cae6dd`  
**Status:** design investigation; implementation intentionally not claimed

## Confirmed current state

- `src/site-studio/schema/validate-site-document.js` performs the rich document checks in browser JavaScript. It validates root keys, section definitions, section property schemas, required sections, IDs, professional layout capability, template configuration, unsafe markup and raw asset URLs.
- Each registered package manifest contains a bespoke section list and a restricted property-schema language. The package schemas support object/string/number/integer/boolean/array, required properties, closed objects, bounds, enums, patterns and array item/count constraints.
- `public.site_package_releases` currently pins `package_id`, `package_version`, `schema_version` and `is_active`; it does not persist a trusted manifest or document-schema snapshot.
- `20261116120000_site_studio_package_identity_boundary.sql` added package identity checks to create/save/publish and returns package identity from the immutable published version row. It does **not** perform full manifest-defined document validation.
- The create path checks that the release is active and checks explicit metadata identity. Save and publish also call the existing asset validator. None of these operations currently validates the full manifest-derived document contract in PostgreSQL.
- Existing legacy document compatibility is deliberate: package identity metadata may be absent as a pair. New server-side validation must not silently convert that compatibility exception into acceptance of malformed new documents.

## Recommended implementation shape

Use a database-owned schema snapshot per exact release identity. Prefer a private schema table such as `private.site_package_release_schemas`, keyed by the same `(package_id, package_version, schema_version)` identity as the public release row, with a JSON Schema snapshot and a manifest-format/version marker.

Required properties:

1. A release cannot be activated unless its exact schema snapshot exists and validates as a schema.
2. The snapshot is inserted by reviewed migration/privileged release process only. Revoke all browser-role privileges; do not expose a client RPC that accepts schema JSON.
3. Treat snapshots as append-only/immutable. A package schema change requires a new package/schema release identity, never an in-place edit to a published release.
4. The trusted validator loads the snapshot by the exact release pinned to the draft/version, rejects missing/inactive/mismatched releases, validates the document, and fails closed on errors.
5. Invoke it inside the existing create, save and publish transaction paths. Preserve owner checks, active-account/write lock, revision conflict semantics, asset registry checks, version snapshot insertion and publication pointer update.
6. Public rendering continues to use package identity from the immutable published version; it must not trust document-supplied renderer identity.

The JSON Schema should be generated from the reviewed native package manifest during the maintainer release process, then committed as a reviewed migration snapshot. Do not accept a schema supplied by a browser or dynamically fetch schema definitions at runtime.

## pg_jsonschema evaluation

Supabase documents `pg_jsonschema` as a PostgreSQL extension exposing `json_matches_schema` and `jsonb_matches_schema` for validating JSON/JSONB against JSON Schema. The upstream project also documents schema validity/error helpers and compiled-schema variants. This makes it a strong candidate for the structural portion of this design.

However, it is not yet approved for this project because:

- Testing001 only reported version `0.3.3` in its available-extension catalog; it is not installed. Do not install it there.
- The exact extension version and JSON Schema dialect available in the future isolated Preview must be verified before writing the migration.
- The JavaScript validator has non-JSON-Schema rules (for example forbidden markup/raw asset URLs, package-specific layout capability checks and template configuration semantics). Those must be translated into schema constraints where possible and retained as explicit trusted SQL checks where not.
- The generated schema must be tested against both existing default documents and representative valid saved documents for Serene and Solstice. A migration must not be authored from manifest names or assumptions alone.
- Measure validation behavior and cost using realistic document sizes in disposable PostgreSQL before accepting the implementation.

**Decision:** proceed with a prototype using `pg_jsonschema` in a disposable local/isolated Preview environment; do not yet add an extension-dependent production migration. Keep a separate trusted SQL validation layer for semantic checks that JSON Schema cannot express.

Supabase reference: https://supabase.com/docs/guides/database/extensions/pg_jsonschema  
Upstream API and compiled-schema notes: https://github.com/supabase/pg_jsonschema

## Required acceptance matrix

| Case | Expected server result |
|---|---|
| Valid Serene document | Accept |
| Valid Solstice document | Accept |
| Unknown root property | Reject |
| Unknown section type | Reject |
| Unknown section property | Reject |
| Wrong property JSON type / invalid bounds | Reject |
| Missing required section | Reject |
| Invalid or duplicate section ID | Reject |
| Unsupported layout capability/target | Reject |
| Unsafe markup in text | Reject |
| Raw external asset URL in asset field | Reject |
| Malformed collection/item ID | Reject |
| Inactive or stale package version | Reject |
| Package ID/version/schema mismatch | Reject |
| Missing schema snapshot | Reject |
| Asset not owned by project | Reject |
| Asset not registered or not ready | Reject |
| Invalid publish document | Reject; no version/publication pointer change |
| Existing compatible legacy document | Accept only under an explicit, tested compatibility rule |

Test create, save and publish separately. For rejected publish attempts, assert both that no new immutable version row is created and that the publication pointer remains unchanged.

## Account deletion and migration dependency status

No safe final choice between full legacy dependency closure and a Site Studio-only workflow was made in this checkpoint. The retry-safe legacy migration creates `private.account_deletion_jobs`, which the active-account/write-lock path depends on, but its cleanup RPC references legacy organizer/event/registration/payment/access/audit/application tables. It must not be transplanted alone.

A Site Studio-only workflow is a plausible Preview architecture, but it must retain the job/lock contract used by active-account helpers and define the complete cleanup of Site Studio projects, drafts, versions, publications, enquiries, asset registry rows and Storage objects before Auth user removal. It also needs retry/idempotency behavior and concurrency tests. Do not implement it until the exact existing helper dependencies and auth-removal lifecycle are fully mapped.

## Execution constraints and evidence

- GitHub inspection verified the active branch HEAD is exactly `7406aa5d6c6727777256dbcd6ebdaca4f8cae6dd`.
- Protected `template-uploading-base` is `dda022455ff4c53a9ced4ef6e84dbc5fcd604896`; active branch is 89 ahead / 0 behind.
- Repository connector access is read/contents access, not a local checkout. The existing continuity record says the available sandbox lacks `psql`, PostgreSQL, Docker, Supabase CLI, Playwright and a browser. Therefore this checkpoint did not run Node tests, SQL, pgTAP, migrations, builds or browser workflows.
- No source migration, application source, database, Supabase project, environment variable, deployment or protected branch was changed in this checkpoint.
- No claim of implementation completion or foundation readiness is made.

## Exact next action

Prepare a generator and migration prototype on this continuation branch only: derive JSON Schema snapshots from the actual Serene and Solstice manifest objects; validate both default documents with the same JSON Schema engine intended for PostgreSQL; add the private immutable release-schema store and a trusted validator to create/save/publish; add pgTAP positive/negative coverage; then execute the migration and tests only on a disposable local Supabase/PostgreSQL environment. If that runtime remains unavailable, stop before committing an unexecuted database migration and report the environment blocker.

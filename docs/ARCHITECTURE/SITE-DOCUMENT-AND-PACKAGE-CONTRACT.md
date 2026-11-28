# Site Document and Template Package Contract

**Status:** proposed declarative content contract; must be reconciled with the renderer/editor implementation before migration authoring.
**Independence:** no legacy template keys, old renderer components, old dashboard modules, legacy provisioning RPCs or legacy template CSS are part of this contract.

## 1. Design goals

- A template is an immutable, versioned package that describes the components and design tokens a site may use.
- A site document is declarative JSON data, not executable code.
- The renderer is a trusted application component. It maps known section types to locally shipped React components.
- A document cannot import modules, run JavaScript, inject HTML, provide CSS, call Supabase, or select arbitrary database/storage records.
- The same immutable document snapshot drives public rendering and registration validation.
- New packages are not coupled to legacy template names, legacy branding fields or template-specific dashboards.

## 2. Canonical document envelope

The JSON stored in site_drafts.document and site_versions.document has this top-level shape:

| Key | Type | Requirement |
|---|---|---|
| site | object | Required; public site metadata and design tokens |
| sections | array | Required; ordered section instances |
| registration | object | Required; versioned registration form schema |
| metadata | object | Optional; only non-sensitive editor metadata from a strict allowlist |

The database columns package_id, package_version and schema_version remain authoritative for release/schema identity. If the JSON envelope repeats a schema identifier for renderer convenience, it must exactly match the database column; mismatches are rejected.

For the first Serene Studio release, the semantic document schema label 1.0.0 maps to integer database schema_version 1. The canonical package manifest therefore declares documentSchemaVersion: 1. The semantic label is descriptive package metadata and is never compared directly with the integer database column.

### site

- title: string, trimmed, 1–120 characters.
- description: string, trimmed, 0–500 characters.
- theme: object containing package-defined token IDs only (e.g. palette, typography, radius, spacing presets); no arbitrary CSS values or stylesheet URLs.
- brand assets: references to validated site asset IDs only; the assets remain in private Storage and are delivered publicly only through the current-publication asset gateway. No raw storage bucket paths, arbitrary URLs or private payment-evidence paths.

### sections

Each entry is an object with:
- id: stable unique string matching ^[a-z0-9_-]{1,40}$.
- type: exact component type present in the selected immutable package release manifest.
- props: JSON object validated against that component's manifest schema.
- order is array order; no executable render expression, HTML string, script, event handler or arbitrary URL field is accepted.

The renderer must reject unknown section types and unknown/unsafe props rather than silently dropping them. Package components are selected from a static trusted registry shipped with the application. No runtime dynamic imports based on user-controlled values.

## 3. Registration schema

The registration object contains an ordered fields array. Until a coordinated backend upgrade is approved, it preserves the active registration endpoint's maximum of eight fields and its seven supported field types.

Each field:
- id: unique, stable, ^[a-z0-9_-]{1,40}$.
- label: required, trimmed, 1–80 characters.
- type: exactly one of text, email, number, tel, date, textarea, select.
- required: boolean.
- options: only for select; 2–20 unique, non-empty strings, trimmed and at most 80 characters each.
- Unknown keys are rejected unless explicitly added to a future document schema version.

Submitted values remain bounded to 500 characters and are validated server-side against the immutable published version's field schema. Existing custom_fields storage shape remains a JSON object keyed by field ID. Field IDs are stable across versions unless a coordinated data/export compatibility change is approved.

## 4. Asset reference contract

- Site assets are stored in a dedicated private `site-assets` bucket, separate from payment-evidence. Public delivery is provided only by the `site-asset-delivery` Edge Function after checking the current published version.
- The document stores opaque asset IDs, not arbitrary storage paths.
- A trusted asset table maps each asset ID to event_id, organizer_id, object key, MIME type, byte size, checksum and lifecycle state. See `SITE-ASSET-STORAGE-CONTRACT.md` for the exact metadata, quota and lifecycle RPC contract.
- Asset IDs must belong to the same event/organizer as the draft being saved.
- Allowed MIME types and maximum size are enforced at upload and again during publish validation.
- SVG with scripts/external references, HTML, executable content and arbitrary remote URLs are rejected.
- Deleting/replacing an asset cannot invalidate an already published version without an explicit retention policy; assets referenced by any retained version remain available.
- No payment-evidence bucket, path, signed URL or evidence metadata is accepted as a site asset.

The exact asset table and quotas remain a separate migration sub-contract; do not add asset columns to site documents as raw bucket paths.

## 5. Immutable package release manifest

Package manifests are source-controlled, immutable release artifacts. Each release declares:
- package_id and package_version;
- supported document schema versions;
- allowed section types and each section's property schema;
- allowed theme token IDs;
- allowed asset purposes/MIME types/size ceilings;
- registration schema version and supported field types;
- renderer compatibility range and minimum application release.

No manifest is supplied by an end user. No arbitrary code is shipped inside a manifest.

### Database trust anchor

The database needs a trusted allowlist so a client cannot invent a package/version identifier. Add an immutable package-release catalogue (exact table name proposed: public.site_package_releases) with:
- package_id text;
- package_version text;
- schema_version integer;
- manifest_sha256 text;
- manifest jsonb containing the declarative validation metadata;
- released_at timestamptz;
- released_by uuid.

Primary key: (package_id, package_version). The release row is immutable; no anon/authenticated write access. A controlled release/migration process registers a new package release. A new package release is additive; it does not rewrite historical manifests. The save/publish RPC validates the requested package/version against this catalogue and checks the document against the stored allowlists. The renderer verifies its locally shipped manifest hash matches the registered release before rendering. If the release is unknown, revoked or incompatible, save/publish/render fails closed.

This resolves the registry placement decision: source-controlled manifests remain the authoring source, and the database catalogue is the trusted server-side release allowlist. Do not let a template package author mutate its own trusted database manifest.


## 5.1 Canonical package manifest and component registration contract

Every source-controlled package release uses one declarative manifest envelope. This freezes the engine interface without choosing the first template's component inventory.

| Key | Type | Requirement |
|---|---|---|
| packageId | string | Stable lowercase package identifier; immutable across releases |
| packageVersion | string | Semantic version string; immutable release |
| documentSchemaVersion | integer | Must match the database catalogue row and draft/version column |
| rendererCompatibility | object | Minimum supported renderer version and optional exclusive upper bound |
| sections | array | Ordered allowlist of section component definitions |
| themeTokens | object | Allowlisted palette, typography, spacing and radius token IDs |
| assetPurposes | array | Allowlisted semantic purposes and accepted MIME/size constraints |
| registration | object | Supported registration field types and package-level field constraints |
| manifestFormatVersion | integer | Version of this manifest contract itself |

Each section definition contains:
- type: stable package-local component type ID matching the document section type.
- label and description: editor-facing plain text.
- propsSchema: declarative schema using only the supported subset below.
- defaultProps: valid default object accepted by propsSchema.
- editor: ordered property-panel field descriptors mapped to paths declared in propsSchema.
- capabilities: optional allowlisted flags such as reorderable, hideable or repeatable; no executable callbacks.

### Supported property-schema subset

The engine implements a deliberately small, deterministic subset:
- Types: object, string, number, integer, boolean, array.
- Object: properties, required, and additionalProperties=false only.
- String: minLength, maxLength, enum, and approved bounded patterns.
- Number/integer: minimum and maximum.
- Array: items, minItems and maxItems.
- Any schema keyword outside this list is rejected at package-build/release validation.
- No remote $ref, recursive schemas, arbitrary regex features, conditionals, oneOf/anyOf, executable transforms or custom validator functions.

### Editor control descriptors

Editor controls are selected from a static engine allowlist: text, textarea, number, toggle, select, image-asset, link, and theme-token. Each descriptor includes a stable ID, property path, label, control type and optional group/help text. Select options and theme-token choices must be drawn from the package manifest; the descriptor cannot inject arbitrary values or code. The editor generates controls from these descriptors and submits the resulting document through the same validator used by preview and save.

### Manifest integrity

- Canonicalize the manifest as UTF-8 JSON with object keys sorted lexicographically, no insignificant whitespace, and arrays kept in declared order.
- SHA-256 the canonical bytes. This digest is the manifest_sha256 stored in the trusted database catalogue.
- Build/release tooling verifies the hash before bundling. Runtime verifies the locally shipped manifest against the trusted catalogue value before save, preview or public rendering.
- Duplicate section type IDs, duplicate editor field IDs, invalid defaultProps, editor paths absent from propsSchema, unknown controls and unknown schema keywords fail the release build.
- A package cannot add executable React/JS/CSS or runtime imports through the manifest.

## 6. Validation boundary

The save RPC performs structural validation before accepting a draft:
1. document is a JSON object and within the configured byte/serialized-size ceiling;
2. selected package/version/schema is a released catalogue entry;
3. top-level keys are allowlisted;
4. site metadata and theme token IDs are bounded and package-valid;
5. sections is a bounded array; IDs are unique; each type exists in the manifest; props conform to the component schema;
6. registration fields conform to the strict field contract and maximum count;
7. all asset IDs belong to the same event/organizer and are in an allowed state;
8. no forbidden keys/content types, script/HTML/CSS injection fields, private storage paths or payment/participant data are present.

The publish RPC repeats full validation; it must not assume the draft remains valid merely because save once succeeded. The public renderer performs defensive validation too, but client validation is never the authorization boundary.

## 7. Versioning and compatibility

- schema_version describes the site-document envelope/semantics, not the template package release.
- package_version identifies an immutable template package release.
- Historical site_versions retain both values and the exact document.
- A renderer must support all schema/package versions still referenced by a published version or registration, or the platform must block publish/rollback to an unsupported version.
- Schema upgrades are explicit transformations producing a new draft revision and later a new published version. Never rewrite historical snapshots or existing registrations.
- Rollback selects historical content but creates a new site version with the current next version_number and current publication actor/time.

## 9. Package and document tests

- Unknown package/version/schema is rejected.
- A package release manifest cannot be changed after release.
- Unknown section type, prop key, theme token, asset ID or registration field type is rejected.
- Duplicate section/field IDs are rejected.
- Invalid select options, excess field count, oversized labels/values and malformed dates/emails are rejected.
- HTML, script, CSS, inline event handlers, remote asset URLs, payment-evidence paths and participant data are rejected.
- Draft saves never change the current published snapshot or registration validation.
- Public rendering and registration validation resolve the same version ID and manifest release.
- Historical versions remain renderable and their registration schema remains interpretable after later package releases.
- An unsupported historical package/schema causes a safe unavailable response; never fall back to legacy rendering.

## 10. Open sub-contracts

- Exact maximum site document size and per-component property ceilings.
- Exact asset table schema, upload RPC/Edge Function, MIME allowlist, quotas and retention.
- Whether package release catalogue rows are inserted only by forward migrations or by a separately authorized platform-owner release RPC. Either path must be immutable and audited.
- First-package-specific manifest details are now recorded in TPL-SERENE-STUDIO-SPEC-RECONCILIATION.md. The product brief selects Serene Studio; its product-level JSON must be normalized into this canonical envelope before it becomes a trusted release.

**No migration, package runtime, renderer, editor, asset service or database operation is created by this specification.**

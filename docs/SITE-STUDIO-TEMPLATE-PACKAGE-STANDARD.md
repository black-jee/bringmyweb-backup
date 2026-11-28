# Site Studio Template Package Standard

**Status:** Approved contract; all six installed design packages now provide the native package entrypoints.

## Goal

A template is a design-and-content package. It must not ship its own editing experience. Site Studio owns one shared renderer/runtime contract and one active Easy Editing engine. A new template should be registerable without writing another editor or adding template-ID conditionals to the editing engine.

## Required three-file package

Every new template package has exactly three required template-owned source files:

```text
src/site-studio/packages/<template-id>/
  Template.jsx          # visual renderer
  default-data.json     # canonical starter site document
  schema.json           # document structure and editing metadata
  styles.css            # optional template-owned styling
  assets/               # optional package assets
```

The CSS and assets are optional supporting resources; they are not a fourth editor or a second data model.

### 1. Template.jsx — rendering only

- Exports one React renderer component.
- Receives the validated site document and resolved asset URLs from the shared runtime.
- Renders the template's visual identity, sections and content.
- Every editable text, image, link, button, collection item and section root must expose stable schema-backed selection metadata.
- It must not own save, publish, draft persistence, schema validation, field controls, panel state or editor-specific business logic.
- It must not contain template-ID branches for other templates.

### 2. default-data.json — starter content only

- Contains the complete JSON-serializable starter document, including site metadata and ordered sections.
- Contains no functions, imports, JSX, callbacks, computed values or executable expressions.
- Must validate against its package's schema before the package can be registered.
- Existing site drafts are separate user data and must never be overwritten when starter data changes.

### 3. schema.json — document and editing contract

- Declares stable package identity and version compatibility required by the runtime.
- Defines the document shape, section types, section properties, required values, constraints, collection item IDs and supported field controls.
- Supplies human-readable field labels, descriptions and grouping where required by Easy Editing.
- Declares which properties are editable, read-only or system-managed.
- Defines section navigation/visibility capabilities and the stable binding paths used by preview selection.
- Must reject unsafe keys, arbitrary executable markup, unknown document properties and invalid asset references using the existing safe document-validation rules.

## Shared registry responsibilities

The central registry remains infrastructure, not a fourth template editor. It owns catalog metadata such as package ID, display name, category, tier, status, tags, preview styles and version selection. It resolves the three package files into one runtime package object and validates the package before it becomes available.

The registry must not require a package-specific `Editor` component. The old `Editor` property is deprecated and may be read only by compatibility code while the legacy editor modes are paused. New packages must omit it.

## Universal runtime contract

The runtime receives the renderer, validated default/current document, schema and asset resolver. It provides the same document operations to every template. Easy Editing reads field and section descriptors from the schema, resolves preview selection paths, writes typed values to the document, validates changes, and invokes the shared save/publish adapter.

No template-specific editing panels, custom field-control implementations, renderer-to-editor coupling or package-ID conditionals are allowed. If a template needs a new field type, implement and test that capability once in the shared engine, then declare it in schemas.

## Compatibility and migration rules

The six installed templates currently use JavaScript `manifest.js` and `default-document.js` modules, with renderer files outside their package directories. They are not yet in the target three-file format. Do not rename or delete those modules in bulk.

Migration must be incremental and reversible:

1. Extract each package's actual schema from its current manifest without changing field IDs, paths, constraints, collection definitions or section types.
2. Convert its default document to strict JSON without changing values, IDs, section order, theme metadata or asset references.
3. Move/adapt its renderer into the package's `Template.jsx` while preserving all markup, styling, responsive behaviour and selection bindings.
4. Add a compatibility adapter so saved drafts with the existing package ID/version/schema version remain readable; version changes require an explicit migration strategy, not silent reinterpretation.
5. Validate the new package against the old and new contract, compare rendered output, and run Easy Editing field coverage tests before switching the registry entry.
6. Migrate one template at a time and retain a rollback path until all six pass.

## Acceptance criteria

- Exactly three required template-owned files exist for each migrated package.
- The registry can register a new package without adding a package-specific editor.
- Default data validates against schema at build/test time and at registration boundaries.
- Every declared editable schema path resolves to a rendered element or is explicitly marked as non-preview-editable.
- Every rendered editable marker maps back to exactly one schema field or collection item.
- All six template designs remain visually distinct and unchanged except for approved fixes.
- Existing drafts load without data loss and keep their package identity/version semantics.
- Easy Editing can select, edit, validate, save, reopen and publish each package using the same controls and runtime.

## Current checkpoint truth

The Easy-only route gate and optional/deprecated package Editor contract have been implemented on `work/best-editing-system-20261121`. This document locks the target format. The six-package file conversion, universal field/selection audit, and end-to-end verification remain future work. No claim is made that the six packages already conform.


## Installed package migration — 22 November 2026

All six installed design templates now provide the required `Template.jsx`, `schema.json`, and `default-data.json` files plus a package-scoped `styles.css` entry. The central registry and published-site renderer map load these package entrypoints. Legacy JavaScript manifests, starter documents and renderer modules remain in place as compatibility sources; package IDs, versions, schema versions and existing draft documents were not changed. The migration is covered by JSON parity and package-boundary tests.


## Single active universal template rollout — 23 November 2026

- The new native package is tpl_dimw_universal_business_v1 and follows the three-file contract (Template.jsx, default-data.json, schema.json) with scoped CSS.
- It registers no package-owned editor. It uses the shared Easy Editing engine and Element/Stack contexts.
- The six previous design packages are retained with metadata.status = retired so existing drafts continue to resolve through registry.get(), while registry.list() hides them from new template selection. Imported Website is retained as retired compatibility-only content.
- New template selection is intended to expose only DIMW Universal Business. Existing draft/public renderer resolution must continue to use the immutable package ID.
- The new package is Preview/work-branch source only until automated checks, Preview build and authenticated manual QA pass.


## Second active package — LeadFlow (23 November 2026)

- LeadFlow — Digital Agency Edition is the second active native package in the work branch: `tpl_leadflow_digital_agency_v1`.
- New template selection on this work branch now includes DIMW Universal Business and LeadFlow; the former six design packages and Imported Website remain retired compatibility packages.
- LeadFlow follows the same three-file contract plus scoped CSS, uses the shared Easy Editing engine, and does not register a package-owned editor or backend.
- Its enquiry section delegates to the existing secure callback. Sample portfolio content is labelled illustrative; testimonials are disabled and empty.
- Automated verification, Preview deployment and authenticated manual QA are still release gates. This branch-only addition does not change Production or Supabase.

# Professional Editing — Package-Safe Layout Contract Proposal

**Status:** Design proposal only. No runtime layout behavior is enabled by this document.
**Date:** 12 November 2026
**Applies to:** Site Studio Professional Editing and registered template packages.

## 1. Goals and non-goals

The layout contract must let Professional Editing expose predictable, package-approved layout controls without accepting arbitrary CSS, HTML, selectors, script, or unrestricted style objects.

The first implementation must preserve existing package renderers and documents when no layout data is present. Simple Editing and Advanced Visual Editing remain separate and must not be routed through this contract.

This proposal does **not** authorize freeform positioning, drag/resize/rotate persistence, or changes to existing package documents. Those require later capability gates.

## 2. Compatibility and ownership

- The template package manifest is the authority for which layout capabilities and values are allowed.
- The Site Document owns validated user-selected layout values; the manifest owns the allowed vocabulary and constraints.
- A package that does not declare the relevant layout contract must render exactly as it does today.
- Unknown layout versions, unsupported capability declarations, invalid paths, and unknown keys must fail closed.
- Package ID, package version, document schema version, and layout contract version must be checked together before editing or saving.
- Existing draft revision checks, save snapshots, conflict handling, undo/redo, and publish validation remain the only persistence lifecycle.

## 3. Proposed document shape

The following is illustrative, not an accepted production schema:

```js
{
  id: "sec_hero",
  type: "hero",
  enabled: true,
  props: { /* existing package-defined content */ },
  layout: {
    contractVersion: 1,
    flow: {
      width: "content",
      alignment: "center",
      gap: "comfortable"
    },
    elements: {
      "props.headline": {
        width: "full",
        alignment: "start"
      }
    },
    responsive: {
      tablet: { /* approved overrides only */ },
      mobile: { /* approved overrides only */ }
    }
  }
}
```

The actual schema must be finalized alongside renderer support and package migration tests. Do not add this shape to existing documents until those pieces are ready.

## 4. Version 1 vocabulary proposal

Version 1 should remain flow-based and intentionally limited:

| Concern | Initial approved vocabulary |
|---|---|
| Section flow | `stack`, `row`, `grid` only when the package opts in |
| Width | `content`, `wide`, `full` |
| Alignment | `start`, `center`, `end`, `stretch` |
| Spacing | `compact`, `comfortable`, `spacious` |
| Grid columns | integer 1–4, further constrained by package and breakpoint |
| Breakpoints | named `desktop`, `tablet`, `mobile` slots; no user-supplied media queries |

A renderer must map these enums to its own trusted CSS classes or fixed style tokens. It must never concatenate user strings into CSS declarations, selectors, class names, URLs, or markup.

## 5. Element targeting

- Element layout may target only a stable renderer-registered path that the package explicitly lists as layout-capable.
- A path is not accepted merely because it starts with `props.`; it must exist in the selected package's declared layout target registry.
- Paths must be unique within a section and resolve to the same semantic element after package version checks.
- If a renderer changes or removes a target, the package migration must explicitly map, preserve, or reject the old target. Never silently attach layout to a different element.
- Repeated collection items require stable item IDs and a separately designed collection-target contract; do not infer identity from array indices.

## 6. Responsive rules

- Desktop is the base value. Tablet and mobile overrides are optional and inherit from the nearest defined wider breakpoint.
- Only declared fields can be overridden at a breakpoint.
- Breakpoint names and ordering are package-controlled constants, not editable pixel values.
- A change at one breakpoint must not silently rewrite another breakpoint.
- Renderer preview and published output must consume the same normalized layout result.
- Until a package opts in, the existing viewport selector remains preview-width-only.

## 7. Validation requirements

Validation must reject:
- unknown root, section-layout, element-layout, or responsive keys;
- unsupported contract versions and enum values;
- non-finite numbers, out-of-range columns, and malformed target paths;
- duplicate or unregistered element targets;
- layout fields not enabled by the package manifest;
- incompatible package/schema versions;
- arbitrary CSS strings, style objects, HTML, selectors, scripts, and media queries;
- values that exceed package-specific limits.

Validation must be deterministic and pure. It must not mutate caller-owned input. Normalization must produce a detached JSON-safe value.

## 8. Editing and history requirements

Every committed layout operation must:
1. resolve the active package and section;
2. verify the manifest capability and target registration;
3. validate the complete resulting Site Document;
4. create one immutable history entry;
5. mark the draft dirty only when the normalized value changes.

Undo/redo, discard, save snapshot, revision conflict, and publish must use the existing Professional Editing contract. Pending Inspector input must not be committed as a partial layout object.

## 9. Renderer and migration rollout

Implementation should be staged:

1. Add pure layout schema definitions and validators with negative tests.
2. Add opt-in capability declarations to one test fixture package, not both production packages initially.
3. Add renderer mapping using fixed, audited class/token maps.
4. Add document normalization and backwards-compatible absence behavior.
5. Add draft round-trip, stale revision, undo/redo, and publish validation tests.
6. Migrate one real package only after fixture tests pass; then migrate the second package independently.
7. Enable Inspector controls only when the installed package declares the exact capability.

Do not change the current Serene Studio or Solstice Roastery manifests merely to make controls appear.

## 10. Explicitly deferred

The first layout contract does not authorize:
- absolute/fixed positioning or arbitrary x/y coordinates;
- freeform drag, resize, rotation, transform matrices, or z-index editing;
- arbitrary margins/padding in pixels or user-authored CSS;
- group transforms or inferred collection item identity;
- geometry persistence based only on DOM measurements.

These belong to later, separately versioned capabilities after flow layout is proven.

## 11. Acceptance gate

Phase 3 is not complete until schema and manifest validators, renderer parity, migration compatibility, undo/redo, save/revision conflict, publish validation, and regression tests all execute successfully. Desktop, tablet, mobile, and published-preview behavior must be checked independently.

**Implementation status (12 November 2026):** The version-1 capability validator, optional manifest integration, section-level Site Document validation, isolated fixture package, responsive resolver, and shared renderer CSS-token adapter are now authored. Both package renderers call the same adapter unconditionally, so preview and published output use the same normalized layout path. Existing Serene and Solstice manifests remain opted out; therefore their current output is unchanged. The adapter emits only fixed CSS declarations from validated enums and fixed breakpoint queries. The fixture tests exercise mapping, responsive output, invalid-value rejection, and renderer parity. Runtime tests/build and browser parity remain unverified; do not treat Phase 3 as accepted until those execute successfully.

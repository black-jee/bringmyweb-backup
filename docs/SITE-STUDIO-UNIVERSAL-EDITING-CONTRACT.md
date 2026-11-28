> **Current product decision — 22 November 2026:** This document contains historical planning language about multiple editing modes. That language is superseded by `docs/SITE-STUDIO-EASY-EDITING-AUDIT-20261122.md`: Easy Editing is the only active customer-facing editor; Element and Stack are its two panel contexts. Simple, Advanced and Professional remain paused/hidden. Preserve their source, but do not reactivate or expand them. Keep the experience beginner-simple and focus only on making existing features reliable.

# Site Studio — Best Editing System Contract

**Status:** shared three-mode routing and removal of the unused template-specific Ready-Made Parts system are implemented on `work/best-editing-system-20261121`; full test/build/Preview and manual QA remain pending.
**Scope:** Preview branch only. This contract does not authorize production, Supabase, migration, RLS, storage, auth, or customer-data changes.

## Product rule

Site Studio has exactly three customer-facing editing modes, shared across every supported template:

1. **Simple Editing** — the default beginner workflow. Full website preview first; select an element or section; show only the relevant controls in one contextual panel.
2. **Professional Editing** — one shared workspace for users who need more structured layout and content control.
3. **Advanced Editing** — one shared visual workspace for detailed element, layer, responsive and layout control.

A template must never introduce another editing mode, its own editor shell, a separate toolbar, a parallel save/undo system, or a bespoke editor workflow.

## Keep template identity; centralize editing

Template-owned files remain only where they define the actual website:
- manifest and validated document schema;
- starter document and real default content;
- renderer and scoped design styles;
- real template capabilities and data contracts;
- theme tokens/palette definitions and reusable content presets where the design genuinely differs.

These are not duplicate editor systems. They define what the website is and what can safely be edited.

All editing interaction belongs to the three shared mode workspaces. Template differences are supplied only as validated schema/manifest data. Design templates do not register package-specific editing extensions or alternate editor shells.

## Files and features to retire

During the implementation audit, identify and remove from active customer editing routes:
- package-specific editor components and their package-only editor styles;
- duplicated per-template field forms, section navigation, toolbars, save/publish handlers, undo/redo stacks, and upload flows;
- old experimental editing labs, unused editor-only adapters, dead controls, and duplicate feature implementations;
- editor-only CSS and dependencies that are no longer imported by any supported mode.

Do not delete a file solely because its name contains "editor". Prove it is unused, migrate its supported behavior to a shared mode, and add regression coverage before deleting it. Do not delete template renderers, manifests, schemas, starter documents, public-site styles, or real owner-dashboard capabilities as part of editor cleanup.

## Universal capability contract

Every supported template must be editable through the same three modes:
- text, links, images and safe media fields;
- repeatable collections with typed item controls and stable item identity;
- section visibility and ordering;
- supported palette/theme choices;
- safe reusable content parts where the template provides them;
- responsive preview and editing behavior;
- validated save, revision-conflict handling, undo/redo, upload and publish behavior.

A capability is exposed only when its manifest/schema declares it and its renderer supports it. Missing or unsupported capabilities must be reported clearly; never silently show a fake control or coerce structured data into raw JSON text.

## Shared ownership boundaries

- One shared editing-mode chooser and routing contract.
- One Simple Editing implementation.
- One Professional Editing implementation.
- One Advanced Editing implementation.
- Shared document operations and validation wherever the data model permits.
- Shared save/revision/upload/publish services; mode-specific presentation may differ.
- No template-specific editing UI is permitted for newly added templates.

Imported Website is archived from new-template selection. Its historical tree-based drafts may retain a compatibility editor until a safe tree adapter is implemented. This compatibility exception must not become a pattern for new design templates or add another customer-facing mode.

## Performance and simplicity gates

- Load only the selected editing mode; keep other mode bundles lazy.
- Do not eagerly load template-specific editing bundles or unused extension code.
- Keep the preview responsive while an inspector is open; panel width must not force the website canvas into a false mobile breakpoint.
- Avoid mounting duplicate renderers, inspectors, collection controls or hidden editor trees.
- Use one shared interaction state per active editor; avoid duplicated derived state and unnecessary preview rerenders.
- Prefer removal over adding another abstraction when an existing shared service already owns the behavior.

## Required migration sequence

1. Audit every active route, registry entry, editor import, editor-only file, style and test on this branch.
2. Map each real capability to Simple, Professional or Advanced and identify any gap before removing its current implementation.
3. Centralize shared document operations and editor services without changing persisted document shape or backend contracts.
4. Route all six schema-backed design templates through the three shared workspaces using validated package metadata.
5. Keep the archived Imported Website compatibility path isolated for existing drafts only.
6. Remove proven-dead package-specific editor components/styles/dependencies and obsolete experiments.
7. Add tests that fail if a new template registers a bespoke editor or if a supported template lacks any of the three modes.
8. Run release checks, the full Site Studio suite and production build; then verify the exact Preview deployment and perform authenticated desktop/Android interaction QA.

## Safety and release rules

- Work only on `work/best-editing-system-20261121`.
- Keep `main`, production deployments, Production Supabase, Testing001 Supabase, database schema/data, RLS, migrations, storage and auth untouched.
- Do not use GitHub Actions or CircleCI.
- Do not claim a file was removed until the branch diff proves it; do not claim a mode is universal until registry and workspace tests prove it.
- Do not reuse an older Preview URL as proof of this branch. A fresh successful build and deployment for this exact branch head are required.

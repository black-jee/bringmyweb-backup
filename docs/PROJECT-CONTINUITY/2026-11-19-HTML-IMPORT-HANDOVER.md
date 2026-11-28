# Universal HTML import engine — handover (19 November 2026)

Active branch: work/bhavishya-residences-template-20261119.

## User requirement
The user expects a reusable Site Studio foundation that accepts complete HTML/CSS/JS source and converts it into an editable website, not another hand-authored one-off template. The target is high visual fidelity, correct editor mapping, responsive behavior, supported interactions, save/reopen, preview and publish.

## Current implementation
- src/site-studio/importer/html-source-analyzer.js
- src/site-studio/importer/scoped-css-compiler.js
- src/site-studio/importer/html-import-compiler.js
- src/site-studio/importer/HtmlWebsiteImporter.jsx
- src/site-studio/packages/imported-website/manifest.js
- src/site-studio/packages/imported-website/default-document.js
- src/site-studio/packages/imported-website/imported-website.css
- src/site-studio/renderer/imported-tree-runtime.js
- src/site-studio/renderer/ImportedWebsiteRenderer.jsx
- src/site-studio/editor/ImportedWebsiteEditor.jsx
- Registry and workspace integration in src/site-studio/packages/registry.js and src/site-studio/SiteStudioWorkspace.jsx.

The workspace Templates screen has an Import HTML website action. The flow analyzes pasted HTML, accepts CSS text, previews the safe compiled page, and calls the existing create-site-draft path with a document override. The imported editor exposes text, links, alt/title attributes, safe inline styles, CSS and image-upload controls. Images must be moved to owner-scoped storage before save/publish. Source scripts are never executed.

## Latest verified Preview build
- Deployment ID: dpl_Hnbb2nFVNgJyjPDNj2HXb6XnZF7p
- URL: https://company-001-cjyhdzkzp-bhavishyacodzs-projects.vercel.app
- Branch source commit: 79e6cb2a205551ecda93f810d9b44583e3b88bb6
- READY; 531 tests passed, 0 failed; release checks passed; Vite build successful.
- Preview only; no production promotion.

## Required approval / remaining work
- Migration supabase/migrations/20261119130000_register_imported_website_template_release.sql exists but has NOT been applied. Explicit user approval is required before applying it to Testing001. Until then, server-side draft creation for tpl_imported_website_v1 may fail because no release row exists.
- Manual authenticated Preview checks remain: import, create draft after release registration, upload images, edit, save, reopen, private preview, publish and public page.
- The importer is not pixel-perfect for arbitrary sites. Imported JavaScript is intentionally not run. External stylesheets must be supplied as text. Unsupported elements such as video/source and inline SVG are reported and omitted. Script-driven UI, payments, bookings, custom widgets and integrations need explicit reconstruction. No screenshot-difference QA has yet certified desktop/tablet/mobile fidelity.
- Bhavishya Residences remains a reconstruction from incomplete fragments; original full HTML was not supplied.
- No Production Supabase/deployment, auth, RLS, legacy template system or customer data changed.

## Next manager instructions
1. Read DOCUMENTATION.md, docs/PROJECT-CONTINUITY/START-HERE.md, this handover and docs/SITE-STUDIO-HTML-CONVERSION-ENGINE.md.
2. Verify branch head and deployment source before editing.
3. Do not ask the user to repeatedly test intermediate code. First resolve Testing001 release registration with explicit approval, then run end-to-end browser checks and fix all defects.
4. Expand fidelity coverage with real source fixtures, SVG/accessibility/semantic elements, forms, responsive layouts, asset imports and supported interactions.
5. Add screenshot comparison at desktop/tablet/mobile sizes and publish a truthful conversion report.
6. Keep all work Preview-only; no Production database or deployment changes.

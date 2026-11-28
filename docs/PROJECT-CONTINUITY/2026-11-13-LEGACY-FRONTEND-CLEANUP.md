# Legacy frontend cleanup — 13 November 2026

Branch: `work/site-studio-clean-slate-20261113`

## Scope completed
- Removed the unused legacy public homepage component `src/CompanyHome.jsx`.
- Removed the retired platform-owner console and its child components: `OwnerPanel.jsx`, `OwnerAuditLog.jsx`, and `OwnerEventReview.jsx`.
- Removed legacy global/brand stylesheet bundles: `company-brand-colors.css`, `complete-visual-replacement.css`, `header-auth-polish.css`, `styles.css`, and `tactile-design-system.css`.
- Removed the unused old template-gallery component and stylesheet. The active Site Studio workspace uses its own registered package flow; no legacy gallery component is mounted.
- Replaced the old theme-isolation check that depended on the removed Company homepage stylesheet with Site Studio-specific root-scope checks.
- Expanded clean-slate regression tests to assert the retired files remain absent and authentication routes remain wired.

## Preserved
- Site Studio authentication, Google OAuth integration, password recovery, route handling and deployment environment guard.
- Site Studio workspace, saved-site and public-site flows.
- Serene Studio and Solstice Roastery package manifests, default documents, renderers and styles.
- Simple, Advanced and Professional editor source and contracts.
- Supabase client and draft adapter, schema validation, release security checks, database contracts and all Supabase assets/data.
- Standalone Serene template development preview/editor entry points, pending a separate tooling decision.

## Import/dependency audit
The application root `src/main.jsx` imports only `SiteStudioApp`. The retired homepage/owner components were not in that active import graph. The old global CSS files were not imported by the active Site Studio entry. The owner console itself imported `OrganizerAccessPanel.jsx` (already retired in the previous cleanup) and `experience-redesign.css` (also previously retired), confirming it was an orphaned legacy branch. The old `TemplateGallery.jsx` was not imported by the active Site Studio workspace and contradicted the clean-slate product direction.

## Verification
Static dependency inspection was completed against the working branch. The full Node test suite and Vite production build have not yet been executed in a local runtime. No Vercel deployment, GitHub Actions, CircleCI, branch merge, Supabase configuration/schema/data change was performed.

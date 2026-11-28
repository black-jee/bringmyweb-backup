## Simple Editing package rule

All schema-backed design templates must register `UniversalSimpleTemplateEditor` from `../editor/UniversalSimpleTemplateEditor.jsx`. The shared editor derives fields and typed collection controls from the manifest schema and starter document. Reusable extensions may supply package-owned ready-made parts or theme/palette options, but must render inside the shared inspector; do not add a separate editor layout for each new template.

`ImportedWebsiteEditor` is the only current registry exception because imported HTML uses a different document/tree editing model.

---

# Site Studio template packages

Add one folder per independently versioned package:

```
<package-id>/
  manifest.js
  default-document.js
  theme.js
  theme.css
  Renderer.jsx
  Editor.jsx
```

Keep package CSS scoped to a unique root class. Export the manifest and default document, implement a renderer with the shared renderer props, and either implement a dedicated editor or use `../../editor/SchemaDrivenTemplateEditor.jsx`. Register the package in `../registry.js` only after its manifest, default document, renderer and editor satisfy the package contract and tests.

Do not import legacy event templates, organiser screens, legacy CSS or direct Supabase clients into a package. Persistence, uploads, publication and authentication are host-provided callbacks.

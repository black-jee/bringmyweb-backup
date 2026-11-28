import React from "react";
import { createRoot } from "react-dom/client";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "./packages/serene-studio/default-document.js";
import { validateSiteDocument } from "./schema/validate-site-document.js";
import { SERENE_STUDIO_MANIFEST } from "./packages/serene-studio/manifest.js";
import SereneStudioRenderer from "./renderer/SereneStudioRenderer.jsx";

const issues = validateSiteDocument(SERENE_STUDIO_DEFAULT_DOCUMENT, SERENE_STUDIO_MANIFEST);
const root = createRoot(document.getElementById("serene-preview-root"));

if (issues.length) {
  root.render(<main style={{ padding: 24, fontFamily: "sans-serif" }}><h1>Serene Studio preview is not ready</h1><p>The sample document did not pass its package validation.</p><pre>{JSON.stringify(issues, null, 2)}</pre></main>);
} else {
  root.render(<SereneStudioRenderer document={SERENE_STUDIO_DEFAULT_DOCUMENT} preview />);
}

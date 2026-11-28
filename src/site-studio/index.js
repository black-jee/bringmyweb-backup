export { SERENE_STUDIO_MANIFEST } from "./packages/serene-studio/manifest.js";
export { SERENE_STUDIO_DEFAULT_DOCUMENT } from "./packages/serene-studio/default-document.js";
export { SERENE_STUDIO_PACKAGE, SERENE_STUDIO_TOKENS } from "./packages/serene-studio/theme.js";
export { default as SereneStudioRenderer } from "./renderer/SereneStudioRenderer.jsx";

export { prepareDraftDocument, createDraftService, isDraftRevisionConflict } from "./drafts/draft-service.js";

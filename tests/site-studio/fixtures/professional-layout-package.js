import { SERENE_STUDIO_MANIFEST } from "../../../src/site-studio/packages/serene-studio/manifest.js";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "../../../src/site-studio/packages/serene-studio/default-document.js";

function FixtureRenderer() { return null; }
function FixtureEditor() { return null; }

export const PROFESSIONAL_LAYOUT_FIXTURE_CAPABILITY = Object.freeze({
  contractVersion: 1,
  flowTypes: ["stack", "row", "grid"],
  widths: ["content", "wide", "full"],
  alignments: ["start", "center", "end", "stretch"],
  gaps: ["compact", "comfortable", "spacious"],
  columns: { min: 1, max: 4 },
  elementTargets: ["props.headline", "props.subheadline"],
  breakpoints: ["tablet", "mobile"],
  responsiveFields: ["flow", "elements"]
});

const manifest = {
  ...SERENE_STUDIO_MANIFEST,
  packageId: "test_professional_layout_fixture",
  professionalEditing: {
    ...SERENE_STUDIO_MANIFEST.professionalEditing,
    layout: PROFESSIONAL_LAYOUT_FIXTURE_CAPABILITY
  }
};

export const PROFESSIONAL_LAYOUT_FIXTURE_PACKAGE = {
  manifest,
  defaultDocument: SERENE_STUDIO_DEFAULT_DOCUMENT,
  metadata: {
    id: manifest.packageId,
    version: manifest.packageVersion,
    name: "Professional Layout Fixture",
    description: "Test-only package for package-approved layout contract coverage.",
    category: "Test",
    status: "preview"
  },
  Renderer: FixtureRenderer,
  Editor: FixtureEditor
};

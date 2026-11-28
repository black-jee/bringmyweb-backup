import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createTemplatePackageRegistry, validateTemplatePackage } from "../../src/site-studio/packages/template-package-contract.js";
import { SERENE_STUDIO_MANIFEST } from "../../src/site-studio/packages/serene-studio/manifest.js";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/serene-studio/default-document.js";

const Renderer = () => null;
const Editor = () => null;
const packageFixture = (overrides = {}) => ({
  manifest: SERENE_STUDIO_MANIFEST,
  defaultDocument: SERENE_STUDIO_DEFAULT_DOCUMENT,
  metadata: { id: SERENE_STUDIO_MANIFEST.packageId, version: SERENE_STUDIO_MANIFEST.packageVersion, name: "Serene Studio", description: "Test package", category: "Business", status: "active" },
  Renderer,
  Editor,
  ...overrides
});

test("registered package fixtures satisfy the complete template package contract", () => {
  assert.deepEqual(validateTemplatePackage(packageFixture()), []);
});

test("registry source explicitly registers the native Serene package runtime", () => {
  const registrySource = readFileSync("src/site-studio/packages/registry.js", "utf8");
  assert.ok(registrySource.includes("createTemplatePackageRegistry"));
  assert.ok(registrySource.includes("SERENE_STUDIO_SCHEMA"));
  assert.ok(registrySource.includes("SereneStudioTemplate"));
  assert.ok(registrySource.includes("./serene-studio/schema.json"));
  assert.ok(registrySource.includes("./serene-studio/default-data.json"));
  assert.ok(registrySource.includes("UniversalSimpleTemplateEditor"));
});

test("the registry resolves stable IDs, hides non-active packages and sorts catalog entries", () => {
  const draft = packageFixture({ metadata: { ...packageFixture().metadata, status: "draft" } });
  const retiredManifest = { ...SERENE_STUDIO_MANIFEST, packageId: "tpl_retired_fixture" };
  const retired = packageFixture({ manifest: retiredManifest, metadata: { ...packageFixture().metadata, id: "tpl_retired_fixture", status: "retired" } });
  const registry = createTemplatePackageRegistry([draft, retired]);
  assert.equal(registry.get("tpl_retired_fixture").metadata.status, "retired");
  assert.equal(registry.get("missing_package"), null);
  assert.deepEqual(registry.list(), []);
  assert.equal(registry.list({ includeNonActive: true }).length, 2);
});

test("package registration rejects duplicate stable IDs", () => {
  assert.throws(() => createTemplatePackageRegistry([packageFixture(), packageFixture()]), /Duplicate template package ID/);
});

test("package registration rejects mismatched metadata and missing runtime components", () => {
  const mismatch = packageFixture({ metadata: { ...packageFixture().metadata, id: "wrong_id" } });
  assert.ok(validateTemplatePackage(mismatch).some((issue) => issue.code === "package_id_mismatch"));
  const missingRenderer = packageFixture({ Renderer: null });
  assert.ok(validateTemplatePackage(missingRenderer).some((issue) => issue.code === "renderer_component_required"));
});


test("optional template covers validate package version, local WebP path, dimensions and alt text", async () => {
  const { validateTemplateCover, resolveTemplateCover } = await import("../../src/site-studio/packages/template-cover-contract.js");
  const manifest = SERENE_STUDIO_MANIFEST;
  const cover = { packageVersion: manifest.packageVersion, src: "/site-studio/covers/" + manifest.packageId + "/" + manifest.packageVersion + ".webp", contentType: "image/webp", width: 1440, height: 900, alt: "Serene Studio website cover" };
  assert.deepEqual(validateTemplateCover(undefined, manifest), []);
  assert.deepEqual(validateTemplateCover(cover, manifest), []);
  const template = packageFixture({ preview: { cover } });
  assert.deepEqual(validateTemplatePackage(template), []);
  assert.deepEqual(resolveTemplateCover(template), cover);
});

test("template cover validation rejects stale versions, remote paths, unsafe dimensions and missing alt text", async () => {
  const { validateTemplateCover, resolveTemplateCover } = await import("../../src/site-studio/packages/template-cover-contract.js");
  const manifest = SERENE_STUDIO_MANIFEST;
  const invalid = { packageVersion: "old-version", src: "https://example.com/cover.webp", contentType: "image/png", width: 99999, height: 0, alt: "" };
  const issues = validateTemplateCover(invalid, manifest);
  for (const code of ["cover_version_mismatch", "invalid_template_cover_path", "invalid_template_cover_type", "invalid_template_cover_dimension", "invalid_template_cover_alt"]) {
    assert.ok(issues.some((issue) => issue.code === code), "expected " + code);
  }
  assert.equal(resolveTemplateCover(packageFixture({ preview: { cover: invalid } })), null);
});

test("all schema-backed packages use the single shared Simple Editing entry point", () => {
  const registrySource = readFileSync("src/site-studio/packages/registry.js", "utf8");
  assert.equal((registrySource.match(/Editor: UniversalSimpleTemplateEditor/g) || []).length, 6);
  assert.ok(registrySource.includes("Editor: ImportedWebsiteEditor"));
  assert.doesNotMatch(registrySource, /Editor: (SereneStudioEditor|SolsticeRoasteryEditor|BhavishyaResidencesEditor|MaisonVelourEditor|LumenFolioEditor|VibeCardEditor)/);
});


test("new template packages can omit a package-specific editor component", () => {
  const { Editor: _legacyEditor, ...packageWithoutEditor } = packageFixture();
  assert.deepEqual(validateTemplatePackage(packageWithoutEditor), []);
  const invalidLegacyEditor = validateTemplatePackage({ ...packageWithoutEditor, Editor: null });
  assert.ok(invalidLegacyEditor.some((issue) => issue.code === "invalid_legacy_editor_component"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createUniversalSimpleEditingManifest } from "../../src/site-studio/editor/simple-editor-manifest-adapter.js";
import { SOLSTICE_ROASTERY_MANIFEST } from "../../src/site-studio/packages/solstice-roastery/manifest.js";
import { SOLSTICE_ROASTERY_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/solstice-roastery/default-document.js";
import { SERENE_STUDIO_MANIFEST } from "../../src/site-studio/packages/serene-studio/manifest.js";
import { SERENE_STUDIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/serene-studio/default-document.js";
import { BHAVISHYA_RESIDENCES_MANIFEST } from "../../src/site-studio/packages/bhavishya-residences/manifest.js";
import { BHAVISHYA_RESIDENCES_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/bhavishya-residences/default-document.js";
import { MAISON_VELOUR_MANIFEST } from "../../src/site-studio/packages/maison-velour/manifest.js";
import { MAISON_VELOUR_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/maison-velour/default-document.js";
import { LUMEN_FOLIO_MANIFEST } from "../../src/site-studio/packages/lumen-folio/manifest.js";
import { LUMEN_FOLIO_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/lumen-folio/default-document.js";
import { VIBE_CARD_MANIFEST } from "../../src/site-studio/packages/vibe-card/manifest.js";
import { VIBE_CARD_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/vibe-card/default-document.js";

const editor = readFileSync("src/site-studio/editor/SchemaDrivenTemplateEditor.jsx", "utf8");

test("schema-driven editor renders fields from package manifest descriptors", () => {
  assert.ok(editor.includes("<SimpleEditorInspector"));
  const inspector = readFileSync("src/site-studio/editor/SimpleEditorInspector.jsx", "utf8");
  assert.ok(inspector.includes("manifest.sections"));
  assert.ok(inspector.includes("(definition.editor || []).filter((field) => previewSelection?.sectionType !== selectedType"));
  assert.ok(inspector.includes("field.path"));
  const controls = readFileSync("src/site-studio/editor/SimpleEditorFieldControl.jsx", "utf8");
  assert.ok(controls.includes('control === "textarea"'));
  assert.ok(controls.includes('control === "toggle"'));
  assert.ok(controls.includes('control === "image-asset"'));
});

test("schema-driven editor validates the selected package before save and publish", () => {
  assert.ok(editor.includes("validateSiteDocument(document, manifest)"));
  assert.ok(editor.includes("issues.length > 0"));
  assert.ok(editor.includes("await onSave(document)"));
  assert.ok(editor.includes("await onPublish(saved)"));
});

test("schema-driven editor is isolated from database and legacy organizer code", () => {
  assert.doesNotMatch(editor, /supabase|OrganizerWorkspace|legacy_event|from\(["']organizers["']\)/i);
  assert.ok(editor.includes("onUploadImage"));
  assert.ok(editor.includes("onDirtyChange"));
  assert.ok(editor.includes("Renderer document={document}"));
});

test("schema-driven editor prevents save and publish while an image upload is unfinished", () => {
  assert.ok(editor.includes("disabled={saving || Boolean(uploading) || issues.length > 0"));
});

test("schema-driven editor consumes the universal manifest adapter", () => {
  assert.ok(editor.includes('createUniversalSimpleEditingManifest(manifest, initialDocument)'));
  assert.ok(editor.includes("manifest: editingManifest"));
  assert.ok(editor.includes("resolveSimpleEditorPreviewSelection(editingManifest"));
  assert.ok(editor.includes("editingManifest.sections.find"));
});

test("schema-driven editor is preview-first with a contextual inspector and separate sections drawer", () => {
  assert.ok(editor.includes('ss-schema-editor--full-preview'));
  assert.ok(editor.includes('ss-schema-editor__floating-panel'));
  assert.ok(editor.includes('setInspectorOpen(false)'));
  assert.ok(editor.includes('ss-schema-editor__reopen-panel'));
  assert.ok(editor.includes('ss-schema-editor__sections-drawer'));
  assert.ok(editor.includes('setSectionsOpen(true)'));
});

const universalPackages = [
  ["Serene Studio", SERENE_STUDIO_MANIFEST, SERENE_STUDIO_DEFAULT_DOCUMENT],
  ["Solstice Roastery", SOLSTICE_ROASTERY_MANIFEST, SOLSTICE_ROASTERY_DEFAULT_DOCUMENT],
  ["Bhavishya Residences", BHAVISHYA_RESIDENCES_MANIFEST, BHAVISHYA_RESIDENCES_DEFAULT_DOCUMENT],
  ["Maison Velour", MAISON_VELOUR_MANIFEST, MAISON_VELOUR_DEFAULT_DOCUMENT],
  ["Lumen Folio", LUMEN_FOLIO_MANIFEST, LUMEN_FOLIO_DEFAULT_DOCUMENT],
  ["Vibe Card", VIBE_CARD_MANIFEST, VIBE_CARD_DEFAULT_DOCUMENT]
];

test("universal adapter normalizes every schema-backed template without mutating source manifests", () => {
  for (const [name, manifest, document] of universalPackages) {
    const before = JSON.stringify({ manifest, document });
    const adapted = createUniversalSimpleEditingManifest(manifest, document);
    assert.equal(adapted.simpleEditing.contractVersion, 1, name);
    assert.equal(adapted.sections.length, manifest.sections.length, name);
    assert.ok(adapted.sections.every((section) => Array.isArray(section.editor)), name);
    assert.equal(JSON.stringify({ manifest, document }), before, name + " source data must remain immutable");
  }
});

test("inferred collection controls seed new items from the actual starter section props", () => {
  const adapted = createUniversalSimpleEditingManifest(SOLSTICE_ROASTERY_MANIFEST, SOLSTICE_ROASTERY_DEFAULT_DOCUMENT);
  const menu = adapted.sections.find((section) => section.type === "menu");
  const items = menu.editor.find((field) => field.path === "props.items");
  assert.equal(items.control, "collection");
  assert.equal(items.collection.itemDefaults.title, "Estate Pour-Over Flight");
  assert.equal(items.collection.itemDefaults.price, "₹340");
  assert.equal(items.collection.itemDefaults.id, undefined);
  assert.equal(items.collection.itemFields.some((field) => field.path === "assetId" && field.control === "image-asset"), true);
});

test("shared quick-edit inspector anchors to the selected preview element and tracks scrolling", () => {
  assert.ok(editor.includes("selectedElementRef = useRef(null)"));
  assert.ok(editor.includes("target.getBoundingClientRect()"));
  assert.ok(editor.includes('window.addEventListener("scroll", refreshAnchor, true)'));
  assert.ok(editor.includes("const inspectorPanelStyle = useMemo"));
  assert.ok(editor.includes('style={inspectorPanelStyle}'));
});

test("universal editor wrapper exposes no template-specific extension slots", () => {
  const wrapper = readFileSync("src/site-studio/editor/UniversalSimpleTemplateEditor.jsx", "utf8");
  const adapter = readFileSync("src/site-studio/editor/simple-editor-manifest-adapter.js", "utf8");
  const inspector = readFileSync("src/site-studio/editor/SimpleEditorInspector.jsx", "utf8");
  assert.ok(wrapper.includes("SchemaDrivenTemplateEditor"));
  assert.match(adapter, /extensions:\s*\[\]/);
  assert.doesNotMatch(adapter, /extensionIds|ready_made_parts|theme_palette/);
  assert.doesNotMatch(inspector, /simpleEditing\?\.extensions/);
});

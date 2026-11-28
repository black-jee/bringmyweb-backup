import test from "node:test";
import assert from "node:assert/strict";
import { IMPORTED_WEBSITE_MANIFEST } from "../../src/site-studio/packages/imported-website/manifest.js";
import { IMPORTED_WEBSITE_DEFAULT_DOCUMENT } from "../../src/site-studio/packages/imported-website/default-document.js";
import { validateTemplatePackage } from "../../src/site-studio/packages/template-package-contract.js";
import { validateSiteDocument } from "../../src/site-studio/schema/validate-site-document.js";
import { validateImportedTree, safeImportedUrl } from "../../src/site-studio/renderer/imported-tree-runtime.js";
import { safeImportedAttributes } from "../../src/site-studio/renderer/imported-tree-runtime.js";

test("generic imported website package satisfies the shared package contract", () => {
  const issues = validateTemplatePackage({
    manifest: IMPORTED_WEBSITE_MANIFEST,
    defaultDocument: IMPORTED_WEBSITE_DEFAULT_DOCUMENT,
    metadata: { id: IMPORTED_WEBSITE_MANIFEST.packageId, version: IMPORTED_WEBSITE_MANIFEST.packageVersion, name: "Imported Website", description: "Imported source website", category: "Imported", status: "active" },
    Renderer: () => null,
    Editor: () => null
  });
  assert.deepEqual(issues, []);
  assert.deepEqual(validateSiteDocument(IMPORTED_WEBSITE_DEFAULT_DOCUMENT, IMPORTED_WEBSITE_MANIFEST), []);
});

test("imported tree validation rejects executable attributes, unsafe URLs and unmanaged assets", () => {
  const unsafe = { type: "element", id: "root", tag: "main", attributes: { onclick: "alert(1)" }, children: [] };
  assert.throws(() => validateImportedTree(unsafe), /blocked attribute/);
  const badUrl = { type: "element", id: "root", tag: "a", attributes: { href: "javascript:alert(1)" }, children: [] };
  assert.throws(() => validateImportedTree(badUrl), /unsafe URL/);
  const pendingImage = { type: "element", id: "image_1", tag: "img", attributes: { src: "https://images.example.test/a.webp" }, children: [] };
  assert.throws(() => validateImportedTree(pendingImage, { requireManagedAssets: true }), /Upload each imported image/);
  const storedImage = { ...pendingImage, attributes: { assetId: "ast_12345678" } };
  assert.equal(validateImportedTree(storedImage, { requireManagedAssets: true }).ok, true);
});

test("only safe imported navigation and asset protocols are accepted", () => {
  assert.equal(safeImportedUrl("https://example.test/page"), "https://example.test/page");
  assert.equal(safeImportedUrl("mailto:hello@example.test"), "mailto:hello@example.test");
  assert.equal(safeImportedUrl("javascript:alert(1)"), "");
  assert.equal(safeImportedAttributes({ tag: "img", attributes: { assetId: "ast_12345678" } }, { ast_12345678: "https://cdn.example.test/asset.webp" }).src, "https://cdn.example.test/asset.webp");
  assert.equal(safeImportedUrl("data:image/svg+xml,evil"), "");
});

test("renderer accepts every safe inline CSS property supported by the importer", () => {
  const style = {
    "margin-top": "24px",
    "padding-left": "16px",
    "row-gap": "12px",
    "grid-column": "1 / -1",
    "flex-wrap": "wrap",
    "align-content": "center",
    "border-color": "#ddd",
    "overflow-x": "hidden"
  };
  const tree = { type: "element", id: "root", tag: "main", attributes: { style }, children: [] };
  assert.equal(validateImportedTree(tree).ok, true);
  assert.throws(() => validateImportedTree({ ...tree, attributes: { style: { behavior: "url(x)" } } }), /unsafe inline style/);
});

test("validates and renders allowlisted SVG shapes and presentation attributes", () => {
  const tree = {
    type: "element", id: "svg_root", tag: "svg",
    attributes: { viewBox: "0 0 24 24", width: 24, height: 24, "aria-hidden": "true" },
    children: [{
      type: "element", id: "svg_path", tag: "path",
      attributes: { d: "M3 12 L21 12", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round" },
      children: []
    }]
  };
  assert.equal(validateImportedTree(tree).ok, true);
  const rendered = safeImportedAttributes(tree.children[0]);
  assert.equal(rendered.d, "M3 12 L21 12");
  assert.equal(rendered.fill, "none");
  assert.equal(rendered.stroke, "currentColor");
  assert.equal(rendered.strokeWidth, "2");
  assert.equal(rendered.strokeLinecap, "round");
  assert.throws(() => validateImportedTree({
    ...tree,
    children: [{ ...tree.children[0], attributes: { fill: "url(https://bad.test/paint.svg)" } }]
  }), /unsafe SVG attribute/);
});

test("validates and renders responsive image source sets without unsafe candidates", async () => {
  const { safeImportedSrcSet } = await import("../../src/site-studio/renderer/imported-tree-runtime.js");
  const value = "https://cdn.example.test/a-480.webp 480w, https://cdn.example.test/a-960.webp 960w";
  const tree = { type: "element", id: "hero_img", tag: "img", attributes: { srcSet: value, alt: "Hero" }, children: [] };
  assert.equal(validateImportedTree(tree).ok, true);
  assert.equal(safeImportedSrcSet(value), value);
  assert.equal(safeImportedAttributes(tree).srcSet, value);
  const managedTree = { ...tree, attributes: { ...tree.attributes, assetId: "ast_12345678" } };
  const managedAttributes = safeImportedAttributes(managedTree, { ast_12345678: "https://storage.example.test/site/image.webp" });
  assert.equal(managedAttributes.src, "https://storage.example.test/site/image.webp");
  assert.equal(managedAttributes.srcSet, undefined, "managed uploads must not be bypassed by the original remote srcset");
  assert.equal(safeImportedSrcSet("javascript:alert(1) 2x"), "");
  assert.throws(() => validateImportedTree({ ...tree, attributes: { srcSet: "javascript:alert(1) 2x" } }), /unsafe responsive image source/);
});


test("managed picture source renders owner asset and preserves media/type descriptors", () => {
  const source = {
    type: "element", id: "wide_source", tag: "source",
    attributes: { assetId: "ast_wide1234", media: "(min-width: 800px)", type: "image/avif" },
    children: []
  };
  assert.equal(validateImportedTree(source).ok, true);
  const props = safeImportedAttributes(source, { ast_wide1234: "https://storage.example.test/site/wide.avif" });
  assert.equal(props.srcSet, "https://storage.example.test/site/wide.avif");
  assert.equal(props.media, "(min-width: 800px)");
  assert.equal(props.type, "image/avif");
});


test("renders and validates imported native form semantics without enabling submission", () => {
  const label = { type: "element", id: "name_label", tag: "label", attributes: { htmlFor: "customer-name" }, children: [] };
  const input = { type: "element", id: "name_input", tag: "input", attributes: { type: "text", required: true }, children: [] };
  const notes = { type: "element", id: "notes", tag: "textarea", attributes: { rows: 3, required: true }, children: [] };
  assert.equal(validateImportedTree(label).ok, true);
  assert.equal(validateImportedTree(input).ok, true);
  assert.equal(validateImportedTree(notes).ok, true);
  assert.equal(safeImportedAttributes(label).htmlFor, "customer-name");
  assert.equal(safeImportedAttributes(input).required, true);
  assert.equal(safeImportedAttributes(notes).rows, 3);
  assert.equal(safeImportedAttributes(notes).required, true);
  assert.throws(() => validateImportedTree({ ...notes, attributes: { rows: 0 } }), /row count/i);
});
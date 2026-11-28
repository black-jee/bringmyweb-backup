import test from "node:test";
import assert from "node:assert/strict";
import { compileHtmlImport } from "../../src/site-studio/importer/html-import-compiler.js";
import { safeImportedAttributes, validateImportedTree } from "../../src/site-studio/renderer/imported-tree-runtime.js";

function el(tag, attrs = {}, children = []) {
  return {
    nodeType: 1, tagName: tag.toUpperCase(),
    attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })),
    childNodes: children,
    getAttribute(name) { return attrs[name] ?? null; },
    textContent: children.filter((item) => item.nodeType === 3).map((item) => item.nodeValue).join(" ")
  };
}
const text = (nodeValue) => ({ nodeType: 3, nodeValue });
function parser(body, styles = []) {
  return class {
    parseFromString() {
      return {
        body,
        querySelectorAll: (selector) => selector === "style" ? styles : [],
        querySelector: (selector) => selector === "title" ? { textContent: "Source Website" } : null
      };
    }
  };
}

test("compiles source into an editable tree with scoped CSS and explicit asset review", () => {
  const body = el("body", {}, [
    el("main", { class: "landing", style: "background-color:#fafafa" }, [
      el("h1", {}, [text("Original headline")]),
      el("img", { src: "https://images.example.test/hero.webp", alt: "Hero" })
    ])
  ]);
  const result = compileHtmlImport("<html></html>", { DOMParser: parser(body, [{ textContent: ".hero{color:red}" }]), templateId: "tpl_imported_demo" });
  assert.equal(result.template.name, "Source Website");
  assert.equal(result.document.tree.tag, "main");
  assert.equal(result.cssSource, ".hero{color:red}");
  assert.ok(result.editableFields.some((field) => field.kind === "text" && field.value === "Original headline"));
  assert.ok(result.editableFields.some((field) => field.kind === "asset" && field.requiresUpload));
  assert.match(result.scopedCss, /data-site-studio-import="tpl_imported_demo"/);
  assert.ok(result.warnings.some((warning) => warning.code === "assets_require_owner_upload"));
  assert.equal(result.status, "needs-review");
});

test("requires a stable template identifier", () => {
  assert.throws(() => compileHtmlImport("<html></html>", { templateId: "bad id", DOMParser: parser(el("body")) }), /template ID/);
});


test("requires owner-managed upload for srcset-only imported images", () => {
  const tree = {
    type: "element", id: "root", tag: "main", attributes: {}, children: [
      { type: "element", id: "hero", tag: "img", attributes: {
        srcSet: "https://cdn.example.test/hero.webp 1200w", alt: "Hero"
      }, children: [] }
    ]
  };
  assert.throws(() => validateImportedTree(tree, { requireManagedAssets: true }), /Upload each imported image/);
  tree.children[0].attributes.assetId = "ast_abcd1234";
  assert.equal(validateImportedTree(tree, { requireManagedAssets: true }).ok, true);
});


test("rejects remote and escaped resource functions in imported inline styles", () => {
  const tree = {
    type: "element", id: "page", tag: "main", attributes: {
      style: { "background-image": "url(https://tracker.example/pixel)" }
    }, children: []
  };
  assert.throws(() => validateImportedTree(tree), /unsafe inline style/i);
  tree.attributes.style["background-image"] = "u\\72l(https://escaped.example/pixel)";
  assert.throws(() => validateImportedTree(tree), /unsafe inline style/i);
});

test("does not render unowned picture source URLs", () => {
  const attributes = safeImportedAttributes({
    type: "element", id: "source", tag: "source",
    attributes: { src: "https://cdn.example.test/hero.avif", srcSet: "https://cdn.example.test/hero.avif 1x" },
    children: []
  });
  assert.equal("src" in attributes, false);
  assert.equal("srcSet" in attributes, false);
});


test("requires owner-managed uploads for picture art-direction source candidates", () => {
  const tree = {
    type: "element", id: "page", tag: "main", attributes: {}, children: [{
      type: "element", id: "picture", tag: "picture", attributes: {}, children: [{
        type: "element", id: "wide", tag: "source", attributes: {
          srcSet: "https://cdn.example.test/wide.avif 1200w", media: "(min-width: 800px)", type: "image/avif"
        }, children: []
      }, {
        type: "element", id: "fallback", tag: "img", attributes: {
          src: "https://cdn.example.test/fallback.webp", alt: "Building"
        }, children: []
      }]
    }]
  };
  assert.throws(() => validateImportedTree(tree, { requireManagedAssets: true }), /Upload each imported image/);
  tree.children[0].children[0].attributes.assetId = "ast_wide1234";
  tree.children[0].children[1].attributes.assetId = "ast_fall1234";
  assert.equal(validateImportedTree(tree, { requireManagedAssets: true }).ok, true);
  const sourceAttributes = safeImportedAttributes(tree.children[0].children[0], {
    ast_wide1234: "https://storage.example.test/site/wide.avif"
  });
  assert.equal(sourceAttributes.srcSet, "https://storage.example.test/site/wide.avif");
  assert.equal(sourceAttributes.media, "(min-width: 800px)");
  assert.equal(sourceAttributes.type, "image/avif");
  assert.equal("src" in sourceAttributes, false);
});

import { analyzeHtmlSource } from "./html-source-analyzer.js";
import { compileScopedCss } from "./scoped-css-compiler.js";

const safeId = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 36);
const EDITABLE_TAGS = new Set(["h1","h2","h3","h4","h5","h6","p","span","strong","b","em","i","small","a","button","img","figcaption","li","th","td","label"]);

function createEditableTree(node, state, path = "root") {
  if (!node) return null;
  if (node.type === "text") {
    const id = "txt_" + (++state.nextId);
    state.fields.push({ id, kind: "text", path, label: "Text content", value: node.value });
    return { type: "text", id, value: node.value };
  }
  let id = safeId(node.attributes?.sourceId) || "node_" + (++state.nextId);
  if (state.usedIds.has(id)) { const base = id; let suffix = 2; while (state.usedIds.has(id)) id = base.slice(0, 32) + "_" + suffix++; }
  state.usedIds.add(id);
  const attributes = { ...(node.attributes || {}) };
  const children = (node.children || []).map((child, index) => createEditableTree(child, state, path + ".children[" + index + "]")).filter(Boolean);
  const editable = EDITABLE_TAGS.has(node.tag);
  if (editable && attributes.href !== undefined) state.fields.push({ id: id + "_href", kind: "link", path: path + ".attributes.href", label: "Link destination", value: attributes.href });
  if (node.tag === "img" && attributes.src) state.fields.push({ id: id + "_src", kind: "asset", path: path + ".attributes.src", label: "Image source", value: attributes.src, requiresUpload: true });
  if (attributes.style && Object.keys(attributes.style).length) {
    for (const [property, value] of Object.entries(attributes.style)) {
      state.fields.push({ id: id + "_" + safeId(property), kind: "style", path: path + ".attributes.style." + property, label: property, value });
    }
  }
  return { type: "element", id, tag: node.tag, attributes, children };
}

/**
 * Compile complete source into a safe, editor-mappable intermediate template.
 * This does not generate executable React code or run imported scripts.
 */
export function compileHtmlImport(source, { templateId = "tpl_imported_site_v1", DOMParser } = {}) {
  const id = String(templateId || "");
  if (!/^[a-z][a-z0-9_-]{2,48}$/.test(id)) throw new TypeError("A stable imported template ID is required.");
  const analysis = analyzeHtmlSource(source, { DOMParser });
  const cssResult = compileScopedCss(analysis.styles.inlineCss, id);
  const state = { nextId: 0, fields: [], usedIds: new Set() };
  const importedTree = createEditableTree(analysis.tree, state);
  const tree = importedTree?.tag === "body" ? { ...importedTree, tag: "main" } : importedTree;
  const warnings = [...analysis.warnings, ...cssResult.warnings];
  if (analysis.styles.externalStylesheets.length) warnings.push({ code: "external_css_not_fetched", detail: "External stylesheets must be supplied as source text before fidelity can be assessed." });
  if (analysis.assets.length) warnings.push({ code: "assets_require_owner_upload", detail: "Imported image/video URLs must be copied into owner-scoped Site Studio storage before saving." });
  if (analysis.interactions.length) warnings.push({ code: "interactions_require_reconstruction", detail: "Interactive controls require explicit Site Studio callback mapping." });
  return Object.freeze({
    formatVersion: 1,
    template: { id, name: analysis.source.title, description: analysis.source.description },
    document: { title: analysis.source.title, description: analysis.source.description, tree },
    cssSource: analysis.styles.inlineCss,
    scopedCss: cssResult.css,
    scopeAttribute: "data-site-studio-import",
    editableFields: state.fields,
    assets: analysis.assets,
    interactions: analysis.interactions,
    warnings,
    statistics: { ...analysis.statistics, editableFields: state.fields.length, cssBytes: cssResult.css.length },
    status: warnings.length ? "needs-review" : "ready-for-package-generation"
  });
}

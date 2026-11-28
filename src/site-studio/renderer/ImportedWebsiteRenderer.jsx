import React, { useMemo } from "react";
import { compileScopedCss } from "../importer/scoped-css-compiler.js";
import { safeImportedAttributes, validateImportedTree } from "./imported-tree-runtime.js";
import "../packages/imported-website/imported-website.css";
function renderNode(node, assetUrls) {
  if (node.type === "text") return node.value;
  const props = { ...safeImportedAttributes(node, assetUrls), key: node.id };
  if (node.tag === "a" && !props.href) props.href = "#";
  if (node.tag === "button") { props.type = "button"; props.onClick = undefined; }
  if (node.tag === "form") props.onSubmit = (event) => event.preventDefault();
  if (["input","textarea","select","option"].includes(node.tag)) props.disabled = true;
  const children = node.children.map((child) => renderNode(child, assetUrls));
  return React.createElement(node.tag, props, ...children);
}
export default function ImportedWebsiteRenderer({ document, preview = false, assetUrls = {} }) {
  const section = document?.sections?.find((item) => item.type === "imported_page" && item.enabled !== false);
  const props = section?.props || {};
  const parsed = useMemo(() => {
    try {
      const tree = JSON.parse(props.treeJson || "null");
      validateImportedTree(tree);
      return { tree, error: "" };
    } catch (error) { return { tree: null, error: error.message || "Imported website document is invalid." }; }
  }, [props.treeJson]);
  const css = useMemo(() => {
    try { return compileScopedCss(props.cssSource || "", "tpl_imported_website_v1").css; }
    catch { return ""; }
  }, [props.cssSource]);
  if (parsed.error) return <main role="alert" className="ss-imported-error">{parsed.error}</main>;
  if (!parsed.tree) return null;
  return <div data-site-studio-import="tpl_imported_website_v1" className="ss-imported-website">
    <style>{css}</style>
    {renderNode(parsed.tree, assetUrls)}
    {preview && <span className="ss-imported-preview-marker" aria-hidden="true">Preview</span>}
  </div>;
}

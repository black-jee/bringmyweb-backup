import { SAFE_IMPORTED_STYLE_PROPERTIES } from "../importer/safe-import-rules.js";
const SVG_TAGS = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const SVG_ATTRS = new Set(["viewbox", "d", "fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin", "fill-rule", "clip-rule", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points", "transform", "opacity"]);
const SVG_REACT_PROPS = { viewBox: "viewBox", d: "d", fill: "fill", stroke: "stroke", "stroke-width": "strokeWidth", "stroke-dasharray": "strokeDasharray", "stroke-dashoffset": "strokeDashoffset", "stroke-linecap": "strokeLinecap", "stroke-linejoin": "strokeLinejoin", "fill-rule": "fillRule", "clip-rule": "clipRule", cx: "cx", cy: "cy", r: "r", rx: "rx", ry: "ry", x: "x", y: "y", x1: "x1", y1: "y1", x2: "x2", y2: "y2", points: "points", transform: "transform", opacity: "opacity" };
const TAGS = new Set(["main","header","footer","nav","section","article","aside","div","span","h1","h2","h3","h4","h5","h6","p","strong","b","em","i","small","blockquote","ul","ol","li","a","button","img","picture","figure","figcaption","video","source","hr","br","table","thead","tbody","tr","th","td","label","form","input","textarea","select","option","details","summary", ...SVG_TAGS]);
const URL_ATTRS = new Set(["href","src"]);
const SAFE_STYLE = SAFE_IMPORTED_STYLE_PROPERTIES;
function safeSvgAttribute(name, value) {
  const text = String(value || "").trim();
  if (!text || text.length > 20000) return false;
  if (name === "viewbox") return /^-?\d+(?:\.\d+)?[\s,]+-?\d+(?:\.\d+)?[\s,]+\d+(?:\.\d+)?[\s,]+\d+(?:\.\d+)?$/.test(text);
  if (name === "d") return /^[MmZzLlHhVvCcSsQqTtAa0-9eE.,+\-\s]*$/.test(text);
  if (name === "points") return /^[0-9eE.,+\-\s]*$/.test(text);
  if (["fill", "stroke"].includes(name)) return /^(?:none|currentcolor|transparent|#[0-9a-f]{3,8}|[a-z]{1,24}|(?:rgb|rgba|hsl|hsla)\([0-9.% ,/+\-]+\))$/i.test(text);
  if (["stroke-width", "stroke-dashoffset", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2"].includes(name)) return /^-?\d+(?:\.\d+)?(?:px|em|rem|%)?$/.test(text);
  if (name === "opacity") return /^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(text);
  if (name === "transform") return /^(?:(?:matrix|translate|scale|rotate|skewX|skewY)\([0-9eE.,+\-\s]+\)\s*)+$/.test(text);
  if (name === "stroke-dasharray") return /^(?:none|[0-9eE.,+\-\s]+)$/.test(text);
  if (name === "stroke-linecap") return /^(?:butt|round|square)$/.test(text);
  if (name === "stroke-linejoin") return /^(?:miter|round|bevel)$/.test(text);
  if (name === "fill-rule" || name === "clip-rule") return /^(?:nonzero|evenodd)$/.test(text);
  return false;
}

export function safeImportedUrl(value, { image = false } = {}) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value, "https://site-studio-import.invalid/");
    if (url.protocol === "https:" && !url.username && !url.password) return value;
    if (!image && ["mailto:","tel:"].includes(url.protocol)) return value;
    if (value.startsWith("#")) return value;
  } catch {}
  return "";
}
export function safeImportedSrcSet(value) {
  if (typeof value !== "string" || !value.trim() || /(?:data|javascript):/i.test(value)) return "";
  const candidates = [];
  for (const raw of value.split(",")) {
    const match = raw.trim().match(/^(\S+)(?:\s+(\d+(?:\.\d+)?x|\d+w))?$/);
    if (!match) continue;
    const url = safeImportedUrl(match[1], { image: true });
    if (!url) continue;
    candidates.push(url + (match[2] ? " " + match[2] : ""));
  }
  return candidates.slice(0, 12).join(", ");
}

export function validateImportedTree(tree, limits = {}) {
  const requireManagedAssets = limits.requireManagedAssets === true;
  const maxNodes = limits.maxNodes || 12000, maxDepth = limits.maxDepth || 48;
  let count = 0;
  const visit = (node, depth, parentTag = "") => {
    if (depth > maxDepth || ++count > maxNodes) throw new Error("Imported website exceeds the safe document limits.");
    if (!node || typeof node !== "object" || Array.isArray(node)) throw new Error("Imported website contains an invalid node.");
    if (node.type === "text") {
      if (typeof node.value !== "string" || node.value.length > 20000) throw new Error("Imported text node is invalid.");
      return;
    }
    if (node.type !== "element" || !TAGS.has(node.tag)) throw new Error("Imported website contains an unsupported element.");
    if (!Array.isArray(node.children) || !node.attributes || typeof node.attributes !== "object") throw new Error("Imported element is malformed.");
    if (requireManagedAssets && (node.tag === "img" || (node.tag === "source" && parentTag === "picture")) && (node.attributes.src || node.attributes.srcSet) && !node.attributes.assetId) throw new Error("Upload each imported image into this website before saving.");
    for (const [key, value] of Object.entries(node.attributes)) {
      if (/^on/i.test(key) || ["srcdoc","formaction","action","styleText"].includes(key)) throw new Error("Imported element contains a blocked attribute.");
      if (key === "htmlFor" && (node.tag !== "label" || typeof value !== "string" || value.length > 120)) throw new Error("Imported label association is invalid.");
      if (key === "required" && (!["input", "textarea", "select"].includes(node.tag) || value !== true)) throw new Error("Imported required-field flag is invalid.");
      if (key === "rows" && (node.tag !== "textarea" || !Number.isInteger(value) || value < 1 || value > 1000)) throw new Error("Imported textarea row count is invalid.");
      if (key === "htmlFor" && (node.tag !== "label" || typeof value !== "string" || value.length > 120)) throw new Error("Imported label association is invalid.");
      if (key === "required" && (!["input", "textarea", "select"].includes(node.tag) || value !== true)) throw new Error("Imported required-field flag is invalid.");
      if (key === "rows" && (node.tag !== "textarea" || !Number.isInteger(value) || value < 1 || value > 1000)) throw new Error("Imported textarea row count is invalid.");
      if (SVG_TAGS.has(node.tag) && SVG_ATTRS.has(key.toLowerCase()) && !safeSvgAttribute(key.toLowerCase(), value)) throw new Error("Imported website contains an unsafe SVG attribute.");
      if (URL_ATTRS.has(key) && value && !safeImportedUrl(value, { image: key === "src" })) throw new Error("Imported website contains an unsafe URL.");
      if (key === "srcSet" && value && !safeImportedSrcSet(value)) throw new Error("Imported website contains an unsafe responsive image source.");
      if (key === "assetId" && value && (typeof value !== "string" || !/^ast_[A-Za-z0-9_-]{4,64}$/.test(value))) throw new Error("Imported website contains an invalid asset reference.");
      if (key === "style") {
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Imported inline style is malformed.");
        for (const [property, styleValue] of Object.entries(value)) {
          if (!SAFE_STYLE.has(property) || typeof styleValue !== "string" || /expression\s*\(|javascript:|vbscript:|[<>]|url\s*\(/i.test(styleValue) || styleValue.includes("\\")) throw new Error("Imported website contains an unsafe inline style.");
        }
      }
    }
    node.children.forEach((child) => visit(child, depth + 1, node.tag));
  };
  visit(tree, 0);
  return { ok: true, nodes: count };
}
export function toReactStyle(style = {}) {
  return Object.fromEntries(Object.entries(style).map(([key, value]) => [key.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), value]));
}
export function safeImportedAttributes(node, assetUrls = {}) {
  const output = {};
  const attrs = node.attributes || {};
  if (attrs.className) output.className = attrs.className;
  if (attrs.sourceId) output.id = attrs.sourceId;
  if (attrs.role) output.role = attrs.role;
  if (attrs.target === "_blank") output.target = "_blank";
  if (attrs.rel) output.rel = attrs.rel;
  for (const [key, value] of Object.entries(attrs)) if (/^(aria-[a-z-]{1,40}|data-[a-z0-9_-]{1,40})$/.test(key)) output[key] = value;
  if (attrs.title) output.title = attrs.title;
  if (attrs.alt) output.alt = attrs.alt;
  if (node.tag === "label" && typeof attrs.htmlFor === "string") output.htmlFor = attrs.htmlFor;
  if (["input", "textarea", "select"].includes(node.tag) && attrs.required === true) output.required = true;
  if (node.tag === "textarea" && Number.isInteger(attrs.rows) && attrs.rows >= 1 && attrs.rows <= 1000) output.rows = attrs.rows;
  if (node.tag === "label" && typeof attrs.htmlFor === "string") output.htmlFor = attrs.htmlFor;
  if (["input", "textarea", "select"].includes(node.tag) && attrs.required === true) output.required = true;
  if (node.tag === "textarea" && Number.isInteger(attrs.rows) && attrs.rows >= 1 && attrs.rows <= 1000) output.rows = attrs.rows;
  if (attrs.type && (["button","submit","text","email","tel","number","date","checkbox","radio"].includes(attrs.type) || (node.tag === "source" && /^(?:image|video|audio)\/[a-z0-9.+-]{1,40}$/i.test(attrs.type)))) output.type = attrs.type;
  if (attrs.name) output.name = attrs.name;
  if (attrs.placeholder) output.placeholder = attrs.placeholder;
  if (attrs.width) output.width = attrs.width;
  if (attrs.media && node.tag === "source") output.media = String(attrs.media).slice(0, 300);
  if (attrs.sizes && ["img", "source"].includes(node.tag)) output.sizes = String(attrs.sizes).slice(0, 300);
  if (attrs.height) output.height = attrs.height;
  if (attrs.colspan) output.colSpan = attrs.colspan;
  if (attrs.rowspan) output.rowSpan = attrs.rowspan;
  if (attrs.href) output.href = safeImportedUrl(attrs.href);
  if (node.tag !== "source" && !attrs.assetId && attrs.srcSet) { const srcSet = safeImportedSrcSet(attrs.srcSet); if (srcSet) output.srcSet = srcSet; }
  if (attrs.assetId && assetUrls?.[attrs.assetId]) {
    if (node.tag === "source") output.srcSet = assetUrls[attrs.assetId];
    else output.src = assetUrls[attrs.assetId];
  } else if (attrs.src && node.tag !== "source") output.src = safeImportedUrl(attrs.src, { image: true });
  if (SVG_TAGS.has(node.tag)) for (const [key, prop] of Object.entries(SVG_REACT_PROPS)) if (attrs[key] !== undefined) output[prop] = attrs[key];
  if (attrs.style) output.style = toReactStyle(attrs.style);
  if (node.tag === "img" && output.src) output.loading = "lazy";
  if (node.tag === "video") { output.controls = true; output.preload = "metadata"; }
  if (node.tag === "a") { output.rel = "noopener noreferrer"; if (output.href?.startsWith("https:")) output.target = "_blank"; }
  return output;
}

/**
 * Safe source-analysis stage for the Site Studio HTML conversion pipeline.
 *
 * This module deliberately does not execute source JavaScript, fetch remote
 * resources, or inject imported markup. It produces a bounded inventory that
 * later compiler stages can turn into a registered, editable template package.
 */

const MAX_SOURCE_LENGTH = 1_500_000;
const MAX_NODES = 12_000;
const MAX_DEPTH = 48;
const MAX_TEXT_LENGTH = 20_000;
const SVG_TAGS = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const SAFE_TAGS = new Set([
  "html", "body", "main", "header", "footer", "nav", "section", "article", "aside", "div",
  "span", "h1", "h2", "h3", "h4", "h5", "h6", "p", "strong", "b", "em",
  "i", "small", "blockquote", "ul", "ol", "li", "a", "button", "img",
  "picture", "figure", "figcaption", "hr", "br",
  "table", "thead", "tbody", "tr", "th", "td", "label", "form", "input",
  "textarea", "select", "option", "details", "summary",
  "svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"
]);
const DROP_TAGS = new Set(["script", "iframe", "object", "embed", "applet", "base"]);
import { SAFE_IMPORTED_STYLE_PROPERTIES } from "./safe-import-rules.js";

const cleanText = (value) => String(value || "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_LENGTH);
const safeUrl = (value) => {
  const candidate = String(value || "").trim();
  if (!candidate || candidate.startsWith("#")) return candidate;
  try {
    const url = new URL(candidate, "https://site-studio-import.invalid/");
    if (["https:", "http:", "mailto:", "tel:"].includes(url.protocol)) return candidate;
  } catch {}
  return "";
};

function readSafeStyle(styleText) {
  const declarations = {};
  for (const declaration of String(styleText || "").split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 1) continue;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    if (!SAFE_IMPORTED_STYLE_PROPERTIES.has(property) || !value) continue;
    if (/expression\s*\(|javascript:|@import|[<>]|url\s*\(/i.test(value) || value.includes("\\")) continue;
    declarations[property] = value.slice(0, 300);
  }
  return declarations;
}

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

function safeSrcSet(value) {
  if (/(?:data|javascript):/i.test(String(value || ""))) return "";
  const candidates = [];
  for (const raw of String(value || "").split(",")) {
    const match = raw.trim().match(/^(\S+)(?:\s+(\d+(?:\.\d+)?x|\d+w))?$/);
    if (!match) continue;
    const url = safeUrl(match[1]);
    if (!url || /^(?:data|javascript):/i.test(url)) continue;
    candidates.push(url + (match[2] ? " " + match[2] : ""));
  }
  return candidates.slice(0, 12).join(", ");
}

function sourceFilename(value) {
  try { const url = new URL(String(value || ""), "https://site-studio-import.invalid/"); const name = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() || ""); return name.slice(0, 180); } catch { return ""; }
}

function nodeAttributes(element) {
  const result = {};
  const attributes = element.attributes || [];
  for (const attribute of Array.from(attributes)) {
    const name = String(attribute.name || "").toLowerCase();
    const value = String(attribute.value || "");
    if (name === "class") result.className = value.split(/\s+/).filter(Boolean).slice(0, 20).join(" ");
    else if (name === "id" && /^[A-Za-z][\w:-]{0,79}$/.test(value)) result.sourceId = value;
    else if (name === "style") result.style = readSafeStyle(value);
    else if (name === "href" && element.tagName?.toLowerCase() === "a") result.href = safeUrl(value);
    else if (name === "src" && ["img", "video", "source"].includes(element.tagName?.toLowerCase())) result.src = safeUrl(value);
    else if (name === "srcset" && ["img", "source"].includes(element.tagName?.toLowerCase())) { const srcSet = safeSrcSet(value); if (srcSet) result.srcSet = srcSet; }
    else if (name === "for" && element.tagName?.toLowerCase() === "label") result.htmlFor = value.slice(0, 120);
    else if (name === "required" && ["input", "textarea", "select"].includes(element.tagName?.toLowerCase())) result.required = true;
    else if (name === "rows" && element.tagName?.toLowerCase() === "textarea" && /^\d{1,3}$/.test(value)) result.rows = Math.min(1000, Number(value));
    else if (name === "for" && element.tagName?.toLowerCase() === "label") result.htmlFor = value.slice(0, 120);
    else if (name === "required" && ["input", "textarea", "select"].includes(element.tagName?.toLowerCase())) result.required = true;
    else if (name === "rows" && element.tagName?.toLowerCase() === "textarea" && /^\d{1,3}$/.test(value)) result.rows = Math.min(1000, Number(value));
    else if (name === "alt" || name === "title" || name === "type" || name === "media" || name === "sizes" || name === "name" || name === "placeholder" || name === "role" || name === "target" || name === "rel") result[name] = value.slice(0, 300);
    else if (/^(aria-[a-z-]{1,40}|data-[a-z0-9_-]{1,40})$/.test(name)) result[name] = value.slice(0, 300);
    else if (SVG_TAGS.has(element.tagName?.toLowerCase()) && safeSvgAttribute(name, value)) {
      result[name === "viewbox" ? "viewBox" : name] = value;
    }
    else if (SVG_TAGS.has(element.tagName?.toLowerCase()) && ["fill", "stroke", "d", "points", "viewbox", "transform", "opacity", "stroke-width", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin", "fill-rule", "clip-rule", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2"].includes(name)) {
      // Invalid SVG presentation values are omitted instead of reaching React.
    }
    else if (name === "width" || name === "height" || name === "colspan" || name === "rowspan") {
      if (/^\d{1,4}$/.test(value)) result[name] = Number(value);
    }
    // Event handlers, arbitrary data attributes, srcdoc and form actions are
    // intentionally not imported as executable behavior.
  }
  return result;
}

function walkElement(element, state, depth = 0) {
  if (!element || depth > MAX_DEPTH || state.nodeCount >= MAX_NODES) {
    state.truncated = true;
    return null;
  }
  const tag = String(element.tagName || "").toLowerCase();
  if (!tag || DROP_TAGS.has(tag)) return null;
  const isSafeTag = SAFE_TAGS.has(tag);
  // Preserve the contents of custom web-component wrappers as a neutral div.
  // Their component behavior is not imported, but dropping the entire subtree
  // would silently erase headings, copy and images nested inside them.
  const isCustomElement = /^[a-z][a-z0-9]*-[a-z0-9-]+$/.test(tag);
  if (!isSafeTag) {
    state.warnings.push({ code: "unsupported_element", detail: tag });
    if (!isCustomElement) return null;
  }
  state.nodeCount += 1;
  const attributes = nodeAttributes(element);
  if (!isSafeTag) attributes["data-imported-source-tag"] = tag;
  const children = [];
  for (const child of Array.from(element.childNodes || [])) {
    if (child.nodeType === 3) {
      const text = cleanText(child.nodeValue);
      if (text) children.push({ type: "text", value: text });
    } else if (child.nodeType === 1) {
      const mapped = walkElement(child, state, depth + 1);
      if (mapped) children.push(mapped);
    }
  }
  const textValue = children.filter((child) => child.type === "text").map((child) => child.value).join(" ");
  if (tag === "img" && !attributes.src) state.warnings.push({ code: "image_source_missing", detail: attributes.alt || "Image without source" });
  if (tag === "a" && !attributes.href) state.warnings.push({ code: "link_target_unsupported", detail: textValue || "Link without safe href" });
  if (tag === "form") state.warnings.push({ code: "form_requires_platform_mapping", detail: "Map form submission to a Site Studio enquiry or registration action." });
  if (["button", "input", "textarea", "select"].includes(tag)) {
    state.interactions.push({ element: tag, label: cleanText(attributes.placeholder || attributes.title || textValue || attributes.name || tag), sourceId: attributes.sourceId || null });
  }
  if (tag === "img" || tag === "source" || tag === "video") {
    if (attributes.src || attributes.srcSet) {
      const primarySource = attributes.src || attributes.srcSet.split(",")[0]?.trim().split(/\s+/)[0] || "";
      state.assets.push({
        element: tag,
        src: attributes.src || "",
        srcSet: attributes.srcSet || "",
        filename: sourceFilename(primarySource),
        alt: attributes.alt || "",
        sourceId: attributes.sourceId || null,
        requiresOwnerUpload: tag === "img"
      });
    }
    if (tag === "source" && (attributes.src || attributes.srcSet)) {
      state.warnings.push({ code: "picture_source_requires_review", detail: "A responsive <source> candidate must be explicitly uploaded to owner storage in the editor; its original remote candidate is not rendered." });
    }
  }
  return { type: "element", tag: isSafeTag ? tag : "div", attributes, children };
}

/**
 * Analyze a complete HTML document without executing its scripts.
 * A browser DOMParser is required; callers can inject one for controlled tests.
 */
export function analyzeHtmlSource(source, options = {}) {
  if (typeof source !== "string" || !source.trim()) throw new TypeError("Provide the complete HTML source.");
  if (source.length > MAX_SOURCE_LENGTH) throw new RangeError("HTML source exceeds the 1.5 MB import limit.");
  const Parser = options.DOMParser || globalThis.DOMParser;
  if (typeof Parser !== "function") throw new Error("HTML import analysis requires a browser-compatible DOMParser.");
  const parsed = new Parser().parseFromString(source, "text/html");
  const state = { nodeCount: 0, truncated: false, warnings: [], assets: [], interactions: [] };
  const root = walkElement(parsed.body, state);
  const styles = Array.from(parsed.querySelectorAll("style")).map((node) => node.textContent || "").join("\n");
  const stylesheetLinks = Array.from(parsed.querySelectorAll('link[rel="stylesheet"]'))
    .map((node) => safeUrl(node.getAttribute("href")))
    .filter(Boolean);
  const scripts = Array.from(parsed.querySelectorAll("script"));
  const title = cleanText(parsed.querySelector("title")?.textContent || parsed.querySelector("h1")?.textContent || "Imported website");
  const description = cleanText(parsed.querySelector('meta[name="description"]')?.getAttribute("content") || "");
  if (scripts.length) state.warnings.push({ code: "javascript_not_executed", detail: scripts.length + " script element(s) require safe interaction reconstruction." });
  if (stylesheetLinks.length) state.warnings.push({ code: "external_stylesheets_require_review", detail: stylesheetLinks.length + " external stylesheet(s) must be inspected and scoped." });
  if (state.truncated) state.warnings.push({ code: "source_tree_truncated", detail: "The source exceeded the safe DOM traversal limits." });
  return Object.freeze({
    formatVersion: 1,
    source: { title, description, sourceLength: source.length },
    tree: root,
    styles: { inlineCss: styles.slice(0, 500_000), externalStylesheets: stylesheetLinks },
    assets: state.assets,
    interactions: state.interactions,
    warnings: state.warnings,
    statistics: { nodes: state.nodeCount, scripts: scripts.length, assets: state.assets.length, interactions: state.interactions.length },
    readyForCompilation: state.warnings.length === 0 && !state.truncated
  });
}

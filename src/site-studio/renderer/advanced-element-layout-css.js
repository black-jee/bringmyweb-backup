import { ADVANCED_VIEWPORTS, isValidElementPropertyPath, resolveElementLayout, sanitizeElementLayout } from "../advanced-editor/document-model.js";

function declarations(layout) {
  const safe = sanitizeElementLayout(layout);
  const parts = [];
  if (safe.x || safe.y) parts.push("translate:" + safe.x + "px " + safe.y + "px");
  if (safe.rotation) parts.push("rotate:" + safe.rotation + "deg");
  if (safe.width > 0) parts.push("width:" + safe.width + "px");
  if (safe.height > 0) parts.push("height:" + safe.height + "px");
  if (safe.width > 0 || safe.height > 0) parts.push("box-sizing:border-box");
  if (parts.length) parts.push("position:relative");
  return parts.join(";");
}

const gridSelector = ".ss-card-grid,.ss-highlights,.ss-gallery-grid,.solstice-menu-grid,.solstice-gallery-grid,.solstice-review-grid,.solstice-stats";

const sectionSelector = (sectionType) => {
  const sectionId = sectionType === "enquiry_form" ? "sec_enquiry" : "sec_" + String(sectionType || "");
  const safeId = sectionId.replace(/[^A-Za-z0-9_-]/g, "");
  return "#" + safeId;
};

function safeDimension(value, property) {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 && value <= 2000 ? value + "px" : null;
  }
  if (typeof value !== "string" || value.length > 64) return null;
  const normalized = value.trim();
  if (!normalized) return null;
  if (property === "width" && ["auto", "min-content", "max-content", "fit-content"].includes(normalized)) return normalized;
  if (property === "minHeight" && normalized === "auto") return normalized;
  const match = /^(?:0|(?:\d+(?:\.\d+)?|\.\d+))(?:px|rem|em|%|vw|vh|svw|svh|dvw|dvh)$/.exec(normalized);
  return match ? normalized : null;
}

function responsiveSectionRules(sectionType, state, viewport) {
  const settings = state?.responsive?.[viewport] || {};
  const root = sectionSelector(sectionType);
  const rules = [];
  const dimensions = [
    ["width", "width"],
    ["minHeight", "min-height"],
    ["padding", "padding"],
    ["gap", "gap"]
  ];
  for (const [key, property] of dimensions) {
    const value = safeDimension(settings[key], key);
    if (value !== null) rules.push(root + "{" + property + ":" + value + "}");
  }
  if (["start", "center", "end", "stretch"].includes(settings.align)) {
    rules.push(root + "{align-items:" + settings.align + "}");
  }
  if (["start", "center", "end", "space-between", "space-around"].includes(settings.justify)) {
    rules.push(root + "{justify-content:" + (settings.justify === "start" ? "flex-start" : settings.justify === "end" ? "flex-end" : settings.justify === "center" ? "center" : settings.justify) + "}");
  }
  if (Number.isInteger(settings.columns) && settings.columns >= 1 && settings.columns <= 4) {
    rules.push(gridSelector.split(",").map((selector) => root + " " + selector).join(",") + "{grid-template-columns:repeat(" + settings.columns + ",minmax(0,1fr))}");
  }
  return rules;
}

const elementSelector = (sectionType, path) => sectionSelector(sectionType) + ' [data-av-path="' + path + '"]';
const inlineElementSelector = (sectionType, path) => sectionSelector(sectionType) + ' :is(span,a,strong,em,small,b,i,label,abbr,cite,code)[data-av-path="' + path + '"]';

export function buildAdvancedElementLayoutCss(document) {
  const sections = Array.isArray(document?.sections) ? document.sections : [];
  const rules = { desktop: [], tablet: [], mobile: [] };
  for (const section of sections) {
    const state = document?.metadata?.advancedEditor?.elements?.[section?.id];
    if (!state) continue;
    for (const viewport of ADVANCED_VIEWPORTS) {
      rules[viewport].push(...responsiveSectionRules(section.type, state, viewport));
    }
    const paths = new Set([
      ...Object.keys(state.elementLayouts || {}),
      ...Object.keys(state.responsiveElementLayouts?.tablet || {}),
      ...Object.keys(state.responsiveElementLayouts?.mobile || {})
    ]);
    for (const path of paths) {
      if (!isValidElementPropertyPath(path)) continue;
      for (const viewport of ADVANCED_VIEWPORTS) {
        const css = declarations(resolveElementLayout(state, path, viewport));
        if (css) rules[viewport].push(elementSelector(section.type, path) + "{" + css + "}");
        const layout = sanitizeElementLayout(resolveElementLayout(state, path, viewport));
        if (layout.width > 0 || layout.height > 0) rules[viewport].push(inlineElementSelector(section.type, path) + "{display:inline-block}");
      }
    }
  }
  const output = [];
  if (rules.desktop.length) output.push(rules.desktop.join("\n"));
  if (rules.tablet.length) output.push("@media (min-width:681px) and (max-width:1024px){" + rules.tablet.join("\n") + "}");
  if (rules.mobile.length) output.push("@media (max-width:680px){" + rules.mobile.join("\n") + "}");
  return output.join("\n");
}

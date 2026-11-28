import { resolveProfessionalLayout } from "./layout-contract.js";

const SECTION_WIDTH = Object.freeze({ content: "48rem", wide: "72rem", full: "none" });
const GAP = Object.freeze({ compact: "0.75rem", comfortable: "1.5rem", spacious: "2.5rem" });
const ALIGNMENT = Object.freeze({ start: "start", center: "center", end: "end", stretch: "stretch" });
const BREAKPOINT_QUERY = Object.freeze({ tablet: "(max-width: 900px)", mobile: "(max-width: 600px)" });
const SAFE_ID = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const SAFE_TARGET = /^props\.[A-Za-z][A-Za-z0-9_.]*$/;

function hasSchemaPath(schema, path) {
  let current = schema;
  for (const part of path.split(".")) {
    if (!current || current.type !== "object" || !current.properties || !Object.prototype.hasOwnProperty.call(current.properties, part)) return false;
    current = current.properties[part];
  }
  return true;
}

function flowDeclarations(flow) {
  if (!flow) return "";
  const declarations = [];
  if (flow.type === "stack") declarations.push("display:flex", "flex-direction:column");
  else if (flow.type === "row") declarations.push("display:flex", "flex-direction:row", "flex-wrap:wrap");
  else if (flow.type === "grid") {
    declarations.push("display:grid");
    if (Number.isInteger(flow.columns) && flow.columns >= 1 && flow.columns <= 4) {
      declarations.push("grid-template-columns:repeat(" + flow.columns + ",minmax(0,1fr))");
    }
  }
  if (flow.width && Object.hasOwn(SECTION_WIDTH, flow.width)) {
    const width = SECTION_WIDTH[flow.width];
    declarations.push("max-width:" + width);
    if (width !== "none") declarations.push("margin-inline:auto");
  }
  if (flow.alignment && Object.hasOwn(ALIGNMENT, flow.alignment)) {
    if (flow.alignment === "stretch") declarations.push("align-items:stretch");
    else declarations.push("align-items:" + ALIGNMENT[flow.alignment]);
  }
  if (flow.gap && Object.hasOwn(GAP, flow.gap)) declarations.push("gap:" + GAP[flow.gap]);
  return declarations.join(";");
}

function elementDeclarations(value) {
  if (!value) return "";
  const declarations = [];
  if (value.width && Object.hasOwn(SECTION_WIDTH, value.width)) {
    const width = SECTION_WIDTH[value.width];
    declarations.push("max-width:" + width);
    if (width !== "none") declarations.push("width:100%");
  }
  if (value.alignment && Object.hasOwn(ALIGNMENT, value.alignment) && value.alignment !== "stretch") {
    declarations.push("text-align:" + ALIGNMENT[value.alignment]);
  }
  return declarations.join(";");
}

function rulesForLayout(sectionId, layout) {
  if (!SAFE_ID.test(sectionId) || !layout) return [];
  const rules = [];
  const selector = '[id="' + sectionId + '"]';
  const flow = flowDeclarations(layout.flow);
  if (flow) rules.push(selector + "{" + flow + "}");
  for (const [target, value] of Object.entries(layout.elements || {})) {
    if (!SAFE_TARGET.test(target)) continue;
    const declarations = elementDeclarations(value);
    if (declarations) rules.push(selector + ' [data-av-path="' + target + '"]{' + declarations + "}");
  }
  return rules;
}

/**
 * Resolve and render package-approved layout only. Section targets are filtered
 * against the active section's registered props schema before CSS is emitted.
 */
export function buildProfessionalLayoutCss(document, manifest, options = {}) {
  const capability = manifest?.professionalEditing?.layout;
  if (!document || !Array.isArray(document.sections) || !capability || !Array.isArray(manifest.sections)) return "";
  const rules = [];
  const breakpoints = options.responsive === false ? ["desktop"] : ["desktop", "tablet", "mobile"];
  for (const breakpoint of breakpoints) {
    const breakpointRules = [];
    for (const section of document.sections) {
      if (!section || typeof section.id !== "string" || !SAFE_ID.test(section.id) || !section.layout) continue;
      const definition = manifest.sections.find((item) => item?.type === section.type);
      if (!definition?.propsSchema) continue;
      const sectionTargets = capability.elementTargets.filter((target) =>
        typeof target === "string" && target.startsWith("props.") && hasSchemaPath(definition.propsSchema, target.slice(6))
      );
      const sectionCapability = {
        ...capability,
        elementTargets: sectionTargets,
        responsiveFields: sectionTargets.length
          ? capability.responsiveFields
          : capability.responsiveFields.filter((field) => field !== "elements")
      };
      const resolved = resolveProfessionalLayout(section.layout, sectionCapability, breakpoint);
      if (!resolved.ok) continue;
      breakpointRules.push(...rulesForLayout(section.id, resolved.layout));
    }
    if (!breakpointRules.length) continue;
    if (breakpoint === "desktop") rules.push(...breakpointRules);
    else rules.push("@media " + BREAKPOINT_QUERY[breakpoint] + "{" + breakpointRules.join("") + "}");
  }
  return rules.join("\n");
}

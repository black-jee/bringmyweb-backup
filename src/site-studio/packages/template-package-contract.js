import { validatePackageManifest, validateSiteDocument } from "../schema/validate-site-document.js";
import { validateTemplateCover } from "./template-cover-contract.js";

const isComponent = (value) => typeof value === "function";

export function validateTemplatePackage(templatePackage) {
  const issues = [];
  if (!templatePackage || typeof templatePackage !== "object" || Array.isArray(templatePackage)) {
    return [{ path: "$package", code: "package_object_required", message: "A template package must be an object." }];
  }

  // Editor is optional and deprecated: template packages must not own an editor.
  // The universal Site Studio editing experience is selected by the workspace.
  const required = ["manifest", "defaultDocument", "metadata", "Renderer"];
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(templatePackage, key)) {
      issues.push({ path: "$package." + key, code: "package_field_required", message: "Template package field is required." });
    }
  }
  if (issues.length) return issues;

  const { manifest, defaultDocument, metadata } = templatePackage;
  issues.push(...validateTemplateCover(templatePackage.preview?.cover, manifest));
  issues.push(...validatePackageManifest(manifest));
  if (manifest && typeof manifest === "object") {
    if (metadata?.id !== manifest.packageId) {
      issues.push({ path: "$package.metadata.id", code: "package_id_mismatch", message: "Catalog ID must match the manifest package ID." });
    }
    if (metadata?.version !== manifest.packageVersion) {
      issues.push({ path: "$package.metadata.version", code: "package_version_mismatch", message: "Catalog version must match the manifest package version." });
    }
    if (defaultDocument) issues.push(...validateSiteDocument(defaultDocument, manifest));
  }
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    issues.push({ path: "$package.metadata", code: "package_metadata_required", message: "Catalog metadata must be an object." });
  } else {
    for (const key of ["id", "version", "name", "description", "category", "status"]) {
      if (typeof metadata[key] !== "string" || !metadata[key].trim()) {
        issues.push({ path: "$package.metadata." + key, code: "metadata_field_required", message: "Catalog metadata field is required." });
      }
    }
    if (!["draft", "preview", "active", "retired"].includes(metadata.status)) {
      issues.push({ path: "$package.metadata.status", code: "invalid_package_status", message: "Package status must be draft, preview, active or retired." });
    }
    if (metadata.tier !== undefined && !["free", "premium"].includes(metadata.tier)) {
      issues.push({ path: "$package.metadata.tier", code: "invalid_template_tier", message: "Template tier must be free or premium." });
    }
    for (const key of ["tags", "useCases"]) {
      if (metadata[key] !== undefined && (!Array.isArray(metadata[key]) || metadata[key].some((value) => typeof value !== "string" || !value.trim()))) {
        issues.push({ path: "$package.metadata." + key, code: "invalid_metadata_list", message: "Optional catalog tags and use cases must be arrays of non-empty strings." });
      }
    }
  }
  if (!isComponent(templatePackage.Renderer)) {
    issues.push({ path: "$package.Renderer", code: "renderer_component_required", message: "A template package must provide a React renderer component." });
  }
  if (templatePackage.Editor !== undefined && !isComponent(templatePackage.Editor)) {
    issues.push({ path: "$package.Editor", code: "invalid_legacy_editor_component", message: "A legacy Editor, when present for compatibility, must be a component. New packages should omit it." });
  }
  return issues;
}

export function createTemplatePackageRegistry(packages) {
  if (!Array.isArray(packages)) throw new TypeError("Template packages must be supplied as an array.");
  const byId = new Map();
  for (const templatePackage of packages) {
    const issues = validateTemplatePackage(templatePackage);
    if (issues.length) {
      const error = new Error("Invalid template package: " + issues.map((issue) => issue.path + " — " + issue.message).join("; "));
      error.issues = issues;
      throw error;
    }
    const id = templatePackage.manifest.packageId;
    if (byId.has(id)) throw new Error("Duplicate template package ID: " + id);
    byId.set(id, Object.freeze(templatePackage));
  }
  return Object.freeze({
    get(packageId) {
      return byId.get(packageId) || null;
    },
    list({ includeNonActive = false } = {}) {
      return [...byId.values()]
        .filter((item) => includeNonActive || item.metadata.status === "active")
        .sort((a, b) => a.metadata.name.localeCompare(b.metadata.name));
    },
    has(packageId) {
      return byId.has(packageId);
    }
  });
}

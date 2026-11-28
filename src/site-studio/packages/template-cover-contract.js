const COVER_ROOT = "/site-studio/covers/";
const MAX_DIMENSION = 2400;

export function validateTemplateCover(cover, manifest) {
  if (cover === undefined || cover === null) return [];
  const issues = [];
  if (!cover || typeof cover !== "object" || Array.isArray(cover)) {
    return [{ path: "$package.preview.cover", code: "invalid_template_cover", message: "A template cover must be an object." }];
  }
  if (cover.packageVersion !== manifest?.packageVersion) {
    issues.push({ path: "$package.preview.cover.packageVersion", code: "cover_version_mismatch", message: "A template cover must match the registered package version." });
  }
  if (typeof cover.src !== "string" || cover.src !== COVER_ROOT + manifest?.packageId + "/" + manifest?.packageVersion + ".webp" || /[?#\\\\]/.test(cover.src) || cover.src.includes("..")) {
    issues.push({ path: "$package.preview.cover.src", code: "invalid_template_cover_path", message: "A template cover must use a versioned local WebP asset under the Site Studio cover directory." });
  }
  if (cover.contentType !== "image/webp") {
    issues.push({ path: "$package.preview.cover.contentType", code: "invalid_template_cover_type", message: "Template covers must use optimized WebP images." });
  }
  for (const key of ["width", "height"]) {
    if (!Number.isInteger(cover[key]) || cover[key] < 1 || cover[key] > MAX_DIMENSION) {
      issues.push({ path: "$package.preview.cover." + key, code: "invalid_template_cover_dimension", message: "Template cover dimensions must be positive integers no larger than 2400 pixels." });
    }
  }
  if (typeof cover.alt !== "string" || !cover.alt.trim() || cover.alt.length > 180) {
    issues.push({ path: "$package.preview.cover.alt", code: "invalid_template_cover_alt", message: "A template cover needs concise alternative text." });
  }
  return issues;
}

export function resolveTemplateCover(templatePackage) {
  const cover = templatePackage?.preview?.cover;
  if (!cover || validateTemplateCover(cover, templatePackage?.manifest).length) return null;
  return Object.freeze({ ...cover });
}

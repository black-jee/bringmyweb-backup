// Presentation-only sample assets. Never pass the returned display document to
// draft persistence, upload, validation, entitlement or publishing operations.
const SUPPORTED = new Set(["tpl_biostudio_v1", "tpl_skillbridge_education_v1"]);
export const supportsSampleContent = packageId => SUPPORTED.has(packageId);
const PREFIX = "__bmw_sample_";
const ROOT = "/sample-content/";
const PHOTO_SLOTS = Object.freeze({"shop-product":"shop-product","shop-bracelet":"shop-product","shop-service":"shop-service","academy-classroom":"study","study":"study","mentor":"mentor"});
export function sampleImageFallback(id) {
  if (typeof id !== "string" || !id.startsWith(PREFIX)) return undefined;
  const key = id.slice(PREFIX.length);
  return Object.hasOwn(PHOTO_SLOTS,key) ? ROOT + PHOTO_SLOTS[key] + ".svg" : undefined;
}
export function recoverSampleImage(event, id) {
  const fallback = sampleImageFallback(id);
  const target = event.currentTarget;
  if (fallback && target.getAttribute("src") !== fallback) target.src = fallback;
}
export function buildSamplePreview(packageId, document, assetUrls = {}, enabled = false) {
  if (!enabled || !supportsSampleContent(packageId) || !Array.isArray(document?.sections)) {
    return { document, assetUrls };
  }
  const urls = { ...assetUrls };
  const bio = packageId === "tpl_biostudio_v1";
  const setImage = (props, field, illustration) => {
    if (!Object.hasOwn(props, field) || props[field]) return props;
    const id = PREFIX + illustration;
    urls[id] = ROOT + illustration + (Object.hasOwn(PHOTO_SLOTS,illustration) ? ".jpg" : ".svg");
    return { ...props, [field]: id };
  };
  const sections = document.sections.map(section => {
    if (!section || section.enabled === false || !section.props) return section;
    let props = section.props;
    if (section.type === "header") props = setImage(props, "logoAssetId", bio ? "shop-logo" : "academy-logo");
    if (section.type === "hero") props = setImage(props, "heroImageAssetId", bio ? "shop-service" : "academy-classroom");
    if (section.type === "about") props = setImage(props, "imageAssetId", bio ? "shop-service" : "academy-classroom");
    if (["products", "services", "portfolio"].includes(section.type) && Array.isArray(props.items)) {
      props = { ...props, items: props.items.map((item, i) => item && typeof item === "object"
        ? setImage(item, "assetId", bio ? (section.type === "products" ? (i % 2 === 0 ? "shop-product" : "shop-bracelet") : "shop-service") : (section.type === "portfolio" ? "mentor" : "study"))
        : item) };
    }
    return props === section.props ? section : { ...section, props };
  });
  return { document: { ...document, sections }, assetUrls: urls };
}

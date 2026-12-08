// Presentation-only sample assets. Never pass the returned display document to
// draft persistence, upload, validation, entitlement or publishing operations.
const SUPPORTED = new Set(["tpl_biostudio_v1", "tpl_skillbridge_education_v1"]);
export const supportsSampleContent = packageId => SUPPORTED.has(packageId);
const PREFIX = "__bmw_sample_";
const ROOT = "/sample-content/";
export function buildSamplePreview(packageId, document, assetUrls = {}, enabled = false) {
  if (!enabled || !supportsSampleContent(packageId) || !Array.isArray(document?.sections)) {
    return { document, assetUrls };
  }
  const urls = { ...assetUrls };
  const bio = packageId === "tpl_biostudio_v1";
  const setImage = (props, field, illustration) => {
    if (!Object.hasOwn(props, field) || props[field]) return props;
    const id = PREFIX + illustration;
    urls[id] = ROOT + illustration + ".svg";
    return { ...props, [field]: id };
  };
  const sections = document.sections.map(section => {
    if (!section || section.enabled === false || !section.props) return section;
    let props = section.props;
    if (section.type === "header") props = setImage(props, "logoAssetId", bio ? "shop-logo" : "academy-logo");
    if (section.type === "hero") props = setImage(props, "heroImageAssetId", bio ? "shop-product" : "study");
    if (section.type === "about") props = setImage(props, "imageAssetId", bio ? "shop-service" : "study");
    if (["products", "services", "portfolio"].includes(section.type) && Array.isArray(props.items)) {
      props = { ...props, items: props.items.map((item, i) => item && typeof item === "object"
        ? setImage(item, "assetId", bio ? (i % 2 === 0 ? "shop-product" : "shop-service") : (section.type === "portfolio" ? "mentor" : "study"))
        : item) };
    }
    return props === section.props ? section : { ...section, props };
  });
  return { document: { ...document, sections }, assetUrls: urls };
}

const shapes = {
  cards:"cards", "icon-list":"list", "image-cards":"images", numbered:"numbered",
  featured:"featured", minimal:"minimal", columns:"cards", compact:"list",
  grid:"cards", masonry:"images", strip:"images", centered:"centered",
  "full-width":"featured", "compact-cards":"cards", list:"list",
  accordion:"list", split:"featured", "image-left":"featured",
};
const sample = {
  services:["Consultation","Custom solutions","Support"],
  products:["Product one","Product two","Product three"],
  pricing:["Starter","Standard","Premium"],
  testimonials:["Customer review","Customer review","Customer review"],
  faq:["Question one","Question two","Question three"],
  gallery:["Photo one","Photo two","Photo three"],
  portfolio:["Project one","Project two","Project three"],
};
const titleOf = item => {
  const candidates = typeof item === "string" ? [item] : [item?.title, item?.name, item?.heading, item?.label, item?.question, item?.alt, item?.caption];
  return candidates.find(value => typeof value === "string" && value.trim())?.trim() || "";
};
const collectionKeys = {
  services: ["services", "items", "cards"],
  products: ["products", "items", "cards"],
  pricing: ["plans", "items", "cards"],
  testimonials: ["testimonials", "reviews", "items", "cards"],
  faq: ["questions", "faqs", "items"],
  gallery: ["images", "photos", "items"],
  portfolio: ["projects", "items", "cards"],
  carousel: ["slides", "items", "cards"],
};
export function getLayoutCoverLabels(section) {
  const props = section?.props || {};
  const titles = (collectionKeys[section?.type] || ["items", "cards"])
    .map(key => Array.isArray(props[key]) ? props[key].map(titleOf).filter(Boolean).slice(0, 3) : [])
    .find(labels => labels.length > 0) || [];
  return titles.length ? titles : sample[section?.type] || ["Main content", "Details", "More information"];
}
export function getLayoutCoverShape(id, sectionType) {
  const key = String(id || "").toLowerCase();
  if (sectionType === "header" || sectionType === "footer") return /center/.test(key) ? "nav-centered" : /column/.test(key) ? "nav-columns" : "nav-inline";
  if (sectionType === "hero" || sectionType === "about") return /center|minimal|banner|full-width/.test(key) ? "intro-centered" : /image-left|image-first/.test(key) ? "intro-image-left" : "intro-split";
  if (sectionType === "enquiry_form" || sectionType === "universal_form") return /wide|split/.test(key) ? "form-split" : /minimal|compact/.test(key) ? "form-minimal" : "form-card";
  if (sectionType === "gallery") return /masonry/.test(key) ? "masonry" : /strip/.test(key) ? "strip" : "images";
  return shapes[key] || (/image|photo|masonry/.test(key) ? "images" : /list|compact|row|accordion|timeline/.test(key) ? "list" : /feature|split|wide|bento/.test(key) ? "featured" : /center/.test(key) ? "centered" : /minimal/.test(key) ? "minimal" : "cards");
}

export function getLayoutCoverTitle(section) {
  const props = section?.props || {};
  const title = [props.title, props.heading, props.headline, props.brandName].find(value => typeof value === "string" && value.trim());
  return title?.trim() || ({services:"Our services", enquiry_form:"Enquiry form", universal_form:"Contact form", contact_info:"Contact details"}[section?.type] || String(section?.type || "Page section").replaceAll("_"," "));
}

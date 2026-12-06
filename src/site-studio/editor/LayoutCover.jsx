import React from "react";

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
export default function LayoutCover({section,design}) {
  const props=section?.props || {};
  const titles = (collectionKeys[section?.type] || ["items", "cards"])
    .map(key => Array.isArray(props[key]) ? props[key].map(titleOf).filter(Boolean).slice(0, 3) : [])
    .find(labels => labels.length > 0) || [];
  const labels=titles.length ? titles : sample[section?.type] || ["Main content","Details","More information"];
  const layout=shapes[design.id] || (/image|photo|masonry/.test(design.id)?"images":/list|compact|row/.test(design.id)?"list":/feature|split|wide/.test(design.id)?"featured":/center/.test(design.id)?"centered":"cards");
  return <span className={"bmw-layout-cover bmw-layout-cover--"+layout} aria-hidden="true">
    <span className="bmw-layout-cover-title">{section?.type === "services" ? "Our services" : String(section?.type || "Page section").replaceAll("_"," ")}</span>
    <span className="bmw-layout-cover-items">
      {labels.map((label,index)=><span className="bmw-layout-cover-item" key={index}><span className="bmw-layout-cover-symbol">{layout==="numbered"?String(index+1).padStart(2,"0"):layout==="images"?<svg viewBox="0 0 48 24"><circle cx="35" cy="7" r="4" fill="#A5B4FC"/><path d="M0 24 15 8 27 20 34 14 48 24Z" fill="#818CF8"/></svg>:layout==="minimal"?null:<span className="bmw-layout-cover-dot"/>}</span><strong>{label}</strong><span className="bmw-layout-cover-line"/></span>)}
    </span>
    <span className="bmw-layout-cover-caption">Layout example</span>
  </span>;
}

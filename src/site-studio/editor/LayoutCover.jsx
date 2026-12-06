import React from "react";

import { getLayoutCoverLabels, getLayoutCoverShape } from "./layout-cover-model.js";

export default function LayoutCover({section,design}) {
  const labels = getLayoutCoverLabels(section);
  const layout = getLayoutCoverShape(design.id);
  return <span className={"bmw-layout-cover bmw-layout-cover--"+layout} aria-hidden="true">
    <span className="bmw-layout-cover-title">{section?.type === "services" ? "Our services" : String(section?.type || "Page section").replaceAll("_"," ")}</span>
    <span className="bmw-layout-cover-items">
      {labels.map((label,index)=><span className="bmw-layout-cover-item" key={index}><span className="bmw-layout-cover-symbol">{layout==="numbered"?String(index+1).padStart(2,"0"):layout==="images"?<svg viewBox="0 0 48 24"><circle cx="35" cy="7" r="4" fill="#A5B4FC"/><path d="M0 24 15 8 27 20 34 14 48 24Z" fill="#818CF8"/></svg>:layout==="minimal"?null:<span className="bmw-layout-cover-dot"/>}</span><strong>{label}</strong><span className="bmw-layout-cover-line"/></span>)}
    </span>
    <span className="bmw-layout-cover-caption">Layout example</span>
  </span>;
}

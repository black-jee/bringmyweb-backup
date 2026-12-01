import React, { useState } from "react";
import { TemplateOnDemandRequest } from "./TemplateOnDemandRequest.jsx";

const TEMPLATE_ON_DEMAND_ENABLED = import.meta.env.VITE_SITE_TEMPLATE_ON_DEMAND_ENABLED === "true";

export function StudioTemplateGalleryControls({ visibleCount, totalCount, templateCategories, templateTiers, packages, templateCategory, templateTier, onCategoryChange, onTierChange }) {
  const [requestOpen, setRequestOpen] = useState(false);
  return (
    <>
      <div className="studio-template-gallery-toolbar">
        <div className="studio-template-gallery-summary">
          <span className="studio-reference-eyebrow">THE TEMPLATE COLLECTION</span>
          <h2>Choose your starting point</h2>
          <p>Explore the real website previews below. Open a full preview before creating your site.</p>
        </div>
        <div className="studio-template-gallery-count" role="status" aria-live="polite">
          <strong>{String(visibleCount).padStart(2, "0")}</strong>
          <span>of {String(totalCount).padStart(2, "0")} templates</span>
        </div>
      </div>
      <div className="studio-template-gallery-filters" role="group" aria-label="Filter templates by category">
        {templateCategories.map((category) => {
          const categoryCount = category === "all" ? totalCount : packages.filter((item) => item.metadata.category.toLowerCase() === category).length;
          const label = category === "all" ? "All templates" : category.replace(/\b\w/g, (letter) => letter.toUpperCase());
          return <button key={category} type="button" className={templateCategory === category ? "is-active" : ""} aria-pressed={templateCategory === category} onClick={() => onCategoryChange(category)}>
            <span>{label}</span><small>{categoryCount}</small>
          </button>;
        })}
      </div>
      <div className="studio-template-gallery-filters studio-template-gallery-tier-filters" role="group" aria-label="Filter templates by plan">
        {templateTiers.map((tier) => {
          const count = tier === "all" ? totalCount : packages.filter((item) => (item.metadata.tier || "free") === tier).length;
          const label = tier === "all" ? "All plans" : tier.charAt(0).toUpperCase() + tier.slice(1);
          return <button key={tier} type="button" className={templateTier === tier ? "is-active" : ""} aria-pressed={templateTier === tier} onClick={() => onTierChange(tier)}><span>{label}</span><small>{count}</small></button>;
        })}
      </div>
      {TEMPLATE_ON_DEMAND_ENABLED ? <section className="tod-gallery-cta" aria-label="Request a custom template"><div><h3>Can’t find the right template?</h3><p>Tell us what you need and request a free 30-minute consultation. We’ll confirm a suitable time with you.</p></div><button type="button" onClick={() => setRequestOpen(true)}>Request a custom template</button></section> : null}
      {TEMPLATE_ON_DEMAND_ENABLED && requestOpen ? <TemplateOnDemandRequest onClose={() => setRequestOpen(false)} /> : null}
    </>
  );
}

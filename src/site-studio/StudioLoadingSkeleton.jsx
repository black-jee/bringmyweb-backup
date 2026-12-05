import React from "react";
import "./studio-loading-skeleton.css";
import "./reconstruction/loading.css";

export function StudioLoadingSkeleton({ variant = "cards", count = 3 }) {
  if (variant === "dashboard") return <div className="studio-dashboard-skeleton" aria-hidden="true">
    <div className="studio-dashboard-skeleton__hero"><i/><i/><i/><i/><span/></div>
    <div className="studio-dashboard-skeleton__metrics">{Array.from({length:4},(_,index)=><div key={index}><i/><i/><i/></div>)}</div>
    <div className="studio-dashboard-skeleton__heading"><i/><i/></div>
    <div className="studio-dashboard-skeleton__cards">{Array.from({length:count},(_,index)=><div key={index}><i/><i/><i/><i/></div>)}</div>
  </div>;
  if (variant === "public") return <div className="studio-public-skeleton" aria-hidden="true">
    <div className="studio-public-skeleton__brand"><i/><i/></div>
    <section className="studio-public-skeleton__hero"><i/><i/><i/><i/><span/></section>
    <div className="studio-public-skeleton__sections">{Array.from({length:3},(_,index)=><div key={index}><i/><i/><i/></div>)}</div>
  </div>;
  return <div className={"studio-skeleton-grid studio-skeleton-grid--" + variant} aria-hidden="true">
    {Array.from({ length: count }, (_, index) => <div className="studio-skeleton-card" key={index}>
      <span className="studio-skeleton-media"/>
      <span className="studio-skeleton-line studio-skeleton-line--title"/>
      <span className="studio-skeleton-line"/>
      <span className="studio-skeleton-line studio-skeleton-line--short"/>
      <span className="studio-skeleton-footer"/>
    </div>)}
  </div>;
}

// Keep the loading announcement available to assistive technology. The visible
// mark anchors the wait without competing with the incoming page content.
export function StudioLoadingState({ title = "Loading your workspace", variant = "cards", count = 3, description }) {
  return <main className={"studio-loading-state" + (variant === "public" ? " studio-loading-state--public" : " bmw-workspace-loading")} role="status" aria-live="polite" aria-label={title}>
    <section className="studio-loading-state__content">
      {variant !== "public" && <div className="bmw-loading-heading"><div className="studio-loading-state__brand" aria-hidden="true"><span>✦</span><strong>Bring My Web</strong></div><h1>{title}</h1>{description && <p>{description}</p>}</div>}
      {variant === "public" && <div className="studio-loading-state__brand" aria-hidden="true"><i/></div>}
      <StudioLoadingSkeleton variant={variant} count={count}/>
    </section>
  </main>;
}

import React from "react";
import { Clock3, Globe2, Inbox, LayoutDashboard, Plus, Sparkles, PanelsTopLeft } from "lucide-react";

export function StudioSitesOverview({ totalSites, publishedSites, draftSites, totalEnquiries, templateCount, featuredTemplate, TemplatePreview, siteFilter, onFilterChange, onBrowseTemplates, busy }) {
  const metrics = [
    { id: "all", label: "All websites", value: totalSites, note: "In your library", Icon: LayoutDashboard, tone: "library" },
    { id: "published", label: "Published", value: publishedSites, note: "Live and shareable", Icon: Globe2, tone: "published" },
    { id: "draft", label: "Private drafts", value: draftSites, note: "Not published yet", Icon: Clock3, tone: "draft" },
    { id: "enquiries", label: "Total enquiries", value: totalEnquiries, note: "Across your websites", Icon: Inbox, tone: "enquiries", static: true }
  ];

  return (
    <section className="studio-sites-overview" aria-label="My Sites dashboard overview">
      <div className="studio-sites-overview__hero">
        <div className="studio-sites-overview__hero-copy">
          <span className="studio-sites-overview__eyebrow"><Sparkles size={15}/> BRINGMYWEB / YOUR WORKSPACE</span>
          <h1>Continue building<br/><span>something brilliant.</span></h1>
          <p>Choose a template, shape every detail, and publish only when your website feels ready.</p>
          <div className="studio-sites-overview__hero-actions">
            <button className="studio-sites-overview__create" type="button" onClick={onBrowseTemplates} disabled={busy}><Plus size={18}/> Create a website</button>
          </div>
          <div className="studio-sites-overview__hero-footnote"><PanelsTopLeft size={13}/> {templateCount} ready-to-use website templates to get you started.</div>
        </div>
        <div className="studio-sites-overview__hero-stage" aria-hidden="true">
          {featuredTemplate && TemplatePreview
            ? <>
                <TemplatePreview templatePackage={featuredTemplate}/>
                <span className="studio-sites-overview__featured-template-label">FEATURED TEMPLATE · {featuredTemplate.metadata.name}</span>
              </>
            : <div className="studio-sites-overview__hero-stage-empty">Your next website starts here.</div>}
        </div>
      </div>
      <div className="studio-sites-overview__metrics">
        {metrics.map(({ id, label, value, note, Icon, tone, static: isStatic }) => {
          const content = <>
            <span className="studio-sites-overview__metric-icon"><Icon size={20}/></span>
            <span className="studio-sites-overview__metric-copy">
              <span className="studio-sites-overview__metric-label">{label}</span>
              <strong>{value == null ? "—" : String(value)}</strong>
              <small>{note}</small>
            </span>
            {!isStatic && <span className="studio-sites-overview__metric-indicator" aria-hidden="true"/>}
          </>;
          return isStatic ? <div key={id} className={"studio-sites-overview__metric is-" + tone} aria-label={label + ": " + (value == null ? "unavailable" : value) + ". " + note}>{content}</div> : (
            <button key={id} className={"studio-sites-overview__metric is-" + tone + (siteFilter === id ? " is-selected" : "")} type="button" onClick={() => onFilterChange(siteFilter === id && id !== "all" ? "all" : id)} aria-pressed={siteFilter === id}>{content}</button>
          );
        })}
      </div>
    </section>
  );
}

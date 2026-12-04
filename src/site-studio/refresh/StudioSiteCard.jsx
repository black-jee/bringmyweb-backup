import React from "react";
import { ArrowRight, Bell, Clock3, CreditCard, ExternalLink, Globe2, LifeBuoy, MoreHorizontal, Orbit } from "lucide-react";

export function StudioSiteCard({ site, Preview, loadPreview, previewRevision, busy, enquiryCount, onEdit, onPreview, onCopyLink, onOpenEnquiries, onUnpublish, onRename, onBilling, onReport, formatUpdatedAt }) {
  const published = site.status === "published";
  const countReady = Number.isInteger(enquiryCount);
  const countLabel = countReady ? enquiryCount : "—";
  return (
    <article className="studio-site-card studio-site-card-v2 studio-reference-site-card studio-site-card-polished studio-site-card-playful studio-site-card-everyday-flow" data-site-id={site.id}>
      <div className="studio-site-art studio-reference-site-art studio-site-card-polished__art">
        <Preview site={site} loadPreview={loadPreview} previewRevision={previewRevision}/>
        <div className="studio-reference-browser-bar"><span/><span/><span/><small>WEBSITE PREVIEW</small></div>
        <span className={published ? "studio-site-status is-published" : "studio-site-status"}>
          <span aria-hidden="true" className="studio-site-card-polished__status-dot"/>
          {published ? "PUBLISHED" : "PRIVATE DRAFT"}
        </span>
        <span className="studio-site-card-everyday-flow__spark" aria-hidden="true"><Orbit size={18}/></span>
      </div>
      <div className="studio-site-info studio-site-card-polished__info">
        <div className="studio-site-meta studio-site-card-polished__meta">
          <span className="studio-site-card-everyday-flow__status-note">{published ? "Ready to visit" : "Private draft"}</span>
        </div>
        <h2 title={site.name}>{site.name}</h2>
        <div className="studio-site-card-polished__details">
          <span className="studio-site-updated"><Clock3 size={13}/><span>Updated {formatUpdatedAt(site.updated_at)}</span></span>
          {site.slug ? <span className="studio-site-address" title={"/site/" + site.slug}><Globe2 size={13}/><span>{site.slug}</span></span> : null}
        </div>
        <div className="studio-site-card-everyday-flow__actions">
          <button className="studio-site-card-polished__edit" type="button" onClick={() => onEdit(site)} disabled={busy}>Edit website <ArrowRight size={15}/></button>
          <button className="studio-site-card-polished__preview" type="button" onClick={() => onPreview(site)} disabled={busy}>Preview</button>
          <button className={"studio-site-card-polished__inbox" + (countReady && enquiryCount > 0 ? " has-enquiries" : "")} type="button" onClick={() => onOpenEnquiries(site)} disabled={busy} aria-label={countReady ? enquiryCount + " total enquiries for " + site.name + ". Open enquiries" : "Total enquiry count unavailable for " + site.name + ". Open enquiries"} title="Total enquiries · Open inbox">
            <Bell size={17}/><span>{countLabel}</span>
          </button>
          <details className="studio-site-card-everyday-flow__more">
            <summary aria-label={"More actions for " + site.name} title="More actions"><MoreHorizontal size={18}/></summary>
            <div className="studio-site-card-everyday-flow__menu">
              <button type="button" onClick={() => onEdit(site)} disabled={busy}>Edit website</button>
              <button type="button" onClick={() => onPreview(site)} disabled={busy}>Preview website</button>
              <button type="button" onClick={() => onBilling(site)}><CreditCard size={14}/> Billing &amp; plans</button>
              {onReport ? <button type="button" onClick={() => onReport(site)}><LifeBuoy size={14}/> Report a problem</button> : null}
              {published ? <>
                <a href={"/site/" + site.slug} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Open website</a>
                <button type="button" onClick={() => onCopyLink(site.slug)}><Globe2 size={14}/> Copy link</button>
                <button type="button" onClick={() => onUnpublish(site)} disabled={busy}>Make website private</button>
              </> : null}
              <button type="button" onClick={() => onRename(site)} disabled={busy}>Rename</button>
            </div>
          </details>
        </div>
      </div>
    </article>
  );
}

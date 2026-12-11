import React, { useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Clock3, Globe2, Inbox, LayoutDashboard, Plus, Sparkles } from "lucide-react";
import "../reconstruction/dashboard.css";
import {publicationPresentation} from "../legal/publication-recovery.js";

export function StudioSitesOverview({ totalSites, publishedSites, draftSites, totalEnquiries, siteFilter, onFilterChange, onBrowseTemplates, busy, sites = [], onEdit, onPreview, Preview, loadPreview, previewRevision, formatUpdatedAt,canOpenEnquiries,onOpenEnquiries }) {
  const strip = useRef(null);
  const [selectedId, setSelectedId] = useState(null);
  const recent = useMemo(() => [...sites].sort((a,b)=>new Date(b.updated_at||0)-new Date(a.updated_at||0)).slice(0,6),[sites]);
  const selected = recent.find(site=>site.id===selectedId) || recent[0];
  const hasNonPublicPublications=sites.some(site=>site.status==="published"&&!publicationPresentation(site).live);
  const metrics = [
    {id:"all",label:"All websites",value:totalSites,note:"In your workspace",Icon:LayoutDashboard,tone:"library"},
    {id:"published",label:"Published",value:publishedSites,note:"Live and shareable",Icon:Globe2,tone:"published"},
    {id:"draft",label:hasNonPublicPublications?"Not confirmed live":"Private drafts",value:draftSites,note:hasNonPublicPublications?"Drafts or access review":"In progress",Icon:Clock3,tone:"draft"},
    {id:"enquiries",label:"Total enquiries",value:totalEnquiries,note:"Across your websites",Icon:Inbox,tone:"enquiries",static:true}
  ];
  function scroll(direction){strip.current?.scrollBy({left:direction*280,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
  return <section className="bmw-dashboard-overview" aria-label="My Sites dashboard overview">
    <div className="bmw-showcase-heading"><div><span className="bmw-showcase-kicker"><Sparkles size={13}/> Continue Building</span><h1>Pick up where you left off</h1><p>Your websites, ready for your next idea.</p></div><div className="bmw-showcase-controls"><button type="button" onClick={()=>scroll(-1)} aria-label="Scroll recent websites left"><ChevronLeft size={18}/></button><button type="button" onClick={()=>scroll(1)} aria-label="Scroll recent websites right"><ChevronRight size={18}/></button></div></div>
    <div className="bmw-showcase-strip" ref={strip} aria-label="Recently updated websites">
      <button type="button" className="bmw-start-tile" onClick={onBrowseTemplates} disabled={busy}><span><Plus size={23}/></span><div><strong>Start new site</strong><small>Choose a template</small></div></button>
      {recent.map(site=><article key={site.id} className={"bmw-showcase-tile"+(selected?.id===site.id?" is-selected":"")}>
        <div className="bmw-showcase-art" inert aria-hidden="true">{Preview && selected?.id===site.id ? <Preview site={site} loadPreview={loadPreview} previewRevision={previewRevision}/> : <Globe2 size={30}/>}</div>
        <button type="button" className="bmw-showcase-caption" aria-pressed={selected?.id===site.id} aria-label={"Select "+site.name} onClick={()=>setSelectedId(site.id)}><div><strong>{site.name}</strong><small>{formatUpdatedAt?.(site.updated_at)||"Saved website"}</small></div><span className={"bmw-site-state"+(publicationPresentation(site).live?" is-live":"")}>{publicationPresentation(site).label}</span></button>
      </article>)}
    </div>
    {selected && <div className="bmw-showcase-focus"><span className="bmw-showcase-icon"><Globe2 size={20}/></span><div className="bmw-showcase-detail"><strong>{selected.name}</strong><small>{publicationPresentation(selected).detail} · {formatUpdatedAt?.(selected.updated_at)||"Saved"}</small></div><div className="bmw-showcase-actions">{canOpenEnquiries?.(selected)&&onOpenEnquiries&&<button type="button" onClick={()=>onOpenEnquiries(selected)} disabled={busy}><Inbox size={15}/> Responses</button>}<button type="button" onClick={()=>onPreview?.(selected)} disabled={busy||!onPreview}>Quick preview</button><button type="button" className="bmw-action-primary" onClick={()=>onEdit?.(selected)} disabled={busy||!onEdit}>Resume editing <ArrowRight size={15}/></button></div></div>}
    <div className="bmw-metrics">{metrics.map(({id,label,value,note,Icon,tone,static:isStatic})=>{
      const children=<><span className="bmw-metric-icon"><Icon size={20}/></span><strong>{value==null?"—":String(value)}</strong><span>{label}</span><small>{note}</small></>;
      return isStatic?<div key={id} className={"bmw-metric is-"+tone}>{children}</div>:<button key={id} type="button" className={"bmw-metric is-"+tone+(siteFilter===id?" is-selected":"")} aria-pressed={siteFilter===id} onClick={()=>onFilterChange(siteFilter===id&&id!=="all"?"all":id)}>{children}</button>;
    })}</div>
  </section>;
}

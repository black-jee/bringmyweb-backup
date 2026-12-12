import React from "react";
import { Plus } from "lucide-react";
import "../reconstruction/dashboard.css";
import {publicationPresentation} from "../legal/publication-recovery.js";
import {siteListSummary} from "./my-sites-read-lifecycle.js";

// A single website library retains all website actions; the overview only presents its controls.
export function StudioSitesOverview({ totalSites, publishedSites, draftSites, totalEnquiries, siteFilter, onFilterChange, onBrowseTemplates, busy, sites = [], listUnavailable = false }) {
  const hasNonPublicPublications=sites.some(site=>site.status==="published"&&!publicationPresentation(site).live);
  const metrics = [
    {id:"all",label:"All websites",value:totalSites},
    {id:"published",label:"Published",value:publishedSites},
    {id:"draft",label:hasNonPublicPublications?"Not confirmed live":"Private drafts",value:draftSites}
  ];
  return <section className="bmw-dashboard-overview effortless-overview" aria-label="My Sites dashboard overview">
    <div className="effortless-heading">
      <div><h1>My Sites</h1><p>{siteListSummary(totalSites,listUnavailable)}</p></div>
      {totalSites>0&&<button type="button" className="effortless-create" onClick={onBrowseTemplates} disabled={busy}><Plus size={18}/> Create website</button>}
    </div>
    {totalSites>0&&<div className="effortless-overview-bar">
      <div className="effortless-filters" role="group" aria-label="Filter websites by status">
        {metrics.map(({id,label,value})=><button key={id} type="button" className={"effortless-filter"+(siteFilter===id?" is-selected":"")} aria-pressed={siteFilter===id} onClick={()=>onFilterChange(siteFilter===id&&id!=="all"?"all":id)}>{label} <span>{value==null?"—":String(value)}</span></button>)}
      </div>
      <span className="effortless-enquiry-total" title="Across your websites">Total enquiries: {totalEnquiries==null?"Unavailable":String(totalEnquiries)}</span>
    </div>}
  </section>;
}

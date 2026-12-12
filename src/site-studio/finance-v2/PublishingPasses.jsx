import React from "react";
import {Globe,RefreshCw} from "lucide-react";
import {billingSiteIdentity} from "./billing-website-focus.js";
import {publishingPass,passDate} from "./publishing-pass-model.js";
function PassCard({site,pass,Preview,loadPreview,previewRevision,onManage,onPayments,disabled}){
 const identity=billingSiteIdentity(site),expiry=passDate(pass.expiry),start=passDate(pass.startsAt);
 return <article className={"bmw-pass-ticket tone-"+pass.tone} data-project-id={site.id}>
  <div className="bmw-pass-main">
   <div className="bmw-pass-identity"><div className="bmw-billing-preview bmw-pass-preview" inert aria-hidden="true">{Preview?<Preview site={site} loadPreview={loadPreview} previewRevision={previewRevision}/>:<span className="bmw-pass-preview-fallback"><Globe size={20}/><span>Preview unavailable</span></span>}</div><div><h3>{identity.name}</h3><p className="bmw-pass-reference">{identity.reference}</p><p className="bmw-pass-status">{pass.type} · {pass.active?(pass.title.includes("Ending soon")?"Ending soon":"Active"):pass.tone==="ended"?"Expired":"Access not confirmed"}</p></div></div>
   <div className="bmw-pass-time"><strong>{pass.timeLeft||(pass.tone==="ended"?"Publishing access ended":"Check publishing access")}</strong>{pass.active&&<span>{pass.title.includes("Ending soon")?(pass.tone==="trial"?"Trial ending soon":"Renewal approaching"):"Publishing time remaining"}</span>}</div>
   {pass.percent!==null?<div className="bmw-pass-track" role="progressbar" aria-label="Publishing time remaining" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pass.percent)}><span style={{width:pass.percent+"%"}}/></div>:<p className="bmw-pass-unknown">Complete validity interval not confirmed.</p>}
   {expiry&&<div className="bmw-pass-expiry"><span>{pass.tone==="ended"?"Ended on":"Expires on"}</span><time dateTime={pass.expiry}><strong>{expiry.day}</strong><small>{expiry.time}</small></time></div>}
   {site.legalPublicationStatus==="held"&&<p className="fv2-info">Policy review required before public access. Check existing access before paying.</p>}
   {pass.active&&site.legalPublicationStatus!=="held"&&(site.status==="draft"||site.legalPublicationStatus==="private"||site.legalPublicationStatus==="unknown")&&<p className="bmw-pass-unknown">{site.legalPublicationStatus==="unknown"?"Public availability not verified.":"Website is not currently public."} Publishing access and public availability are separate.</p>}
  </div>
  <div className="bmw-pass-perforation" aria-hidden="true"/>
  <details className="bmw-pass-details"><summary>View pass details</summary><div className="bmw-pass-detail-body">
    <p>{pass.title}</p>{start&&<p>Period started: <time dateTime={pass.startsAt}>{start.day} · {start.time}</time></p>}
    <p>Prepaid publishing · No automatic renewal</p>
    <button type="button" className="studio-secondary" disabled={disabled} onClick={()=>onPayments(site.id)}>View website payments</button>
    {pass.renew?<button type="button" className="studio-primary" disabled={disabled} onClick={()=>onManage(site)}>{pass.tone==="ended"?"Review renewal":"Extend publishing"}</button>:pass.tone==="unknown"||site.legalPublicationStatus==="held"?<button type="button" className="studio-secondary" disabled={disabled} onClick={()=>onManage(site)}>Check existing access</button>:null}
  </div></details>
 </article>;
}
export default function PublishingPasses({sites,rows,intervals,accounts,accountsConfirmed,clock,sitesLoading,sitesUnconfirmed,onReloadSites,onRefresh,disabled,onManage,onPayments,Preview,loadPreview,previewRevision}){
 const pending=sites.some(site=>!rows[site.id]),failed=sites.some(site=>rows[site.id]?.error);
 const accountsByProject=new Map((accounts??[]).map(account=>[account.project_id,account]));
 const passes=sites.map(site=>({site,pass:publishingPass(site,rows[site.id],intervals[site.id],accountsConfirmed?accountsByProject.get(site.id):null,clock)})).filter(x=>x.pass);
 const current=passes.filter(x=>x.pass.active),previous=passes.filter(x=>!x.pass.active);
 const render=x=><PassCard key={x.site.id} {...x} {...{Preview,loadPreview,previewRevision,onManage,onPayments,disabled}}/>;
 return <section className="bmw-pass-section" aria-label="Website publishing access">
  <header className="bmw-pass-heading"><h2>Your publishing passes</h2><span>{current.length} confirmed active</span></header>
  {sitesLoading||pending?<p role="status" className="bmw-pass-note">Checking publishing access…</p>:null}
  {sitesUnconfirmed||failed||!accountsConfirmed?<p role="status" className="bmw-pass-note">Some publishing history may be unavailable. Refresh before making a decision.</p>:null}
  {!sitesLoading&&!pending&&passes.length===0&&<div className="bmw-pass-empty"><strong>{sitesUnconfirmed||failed||!accountsConfirmed?"Publishing passes not confirmed":"No publishing passes yet"}</strong><p>Draft websites stay in My Sites. Payments and earlier records are available below.</p></div>}
  {current.length>0&&<div className="bmw-pass-grid">{current.map(render)}</div>}
  {previous.length>0&&<details className="bmw-pass-previous"><summary>Previous publishing passes ({previous.length})</summary><div className="bmw-pass-grid">{previous.map(render)}</div></details>}
  <div className="bmw-pass-refresh">{sitesUnconfirmed&&<button className="studio-secondary" type="button" disabled={disabled||sitesLoading} onClick={onReloadSites}>Retry websites</button>}{sites.length>0&&<button className="studio-secondary" type="button" disabled={disabled||pending} onClick={onRefresh}><RefreshCw size={15} aria-hidden="true"/>Refresh access</button>}</div>
 </section>;
}

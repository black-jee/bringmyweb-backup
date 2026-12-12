import React,{useEffect,useState} from "react";
import {normalizeEntitlement} from "../entitlement-ui.js";
import {publishingAccessLabel} from "./publishing-access-label.js";
import "./finance-v2-publish.css";
import PublishingPasses from "./PublishingPasses.jsx";
import {verifiedPassInterval} from "./publishing-pass-model.js";
import {billingSiteIdentity} from "./billing-website-focus.js";
import {billingWebsitePresentation} from "./billing-website-presentation.js";

// Presentation only: never infer payment eligibility or active access from a raw billing row.
export default function FinanceWebsiteAccess({client,sites=[],disabled=false,onManage,onCreate,billingView=false,sitesLoading=false,sitesUnconfirmed=false,onReloadSites,focusedSiteId,onSelectSite,Preview,loadPreview,previewRevision,publishingPass=false,billingAccounts,billingAccountsConfirmed=false,onPassPayments,onRefreshAccounts}){
 const ids=JSON.stringify([...new Set(sites.map(s=>s.id))].sort());
 const [result,setResult]=useState({scope:"",rows:{}});
 const [revision,setRevision]=useState(0);
 const [intervalResult,setIntervalResult]=useState({scope:"",rows:{}});
 useEffect(()=>{
  let live=true;const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);
  const pending=JSON.parse(ids);let cursor=0;
  setResult({scope:ids,rows:{}});
  if(publishingPass)setIntervalResult({scope:ids,rows:{}});
  async function worker(){
   while(live&&cursor<pending.length){
    const project=pending[cursor++];let value;
    try{const r=await client.rpc("get_my_site_publishing_entitlement",{p_project_id:project}).abortSignal(controller.signal);value=normalizeEntitlement(r.data,r.error);if(live&&publishingPass){const interval=verifiedPassInterval(r.data,value);setIntervalResult(previous=>previous.scope===ids?{scope:ids,rows:{...previous.rows,[project]:interval}}:previous);}}catch{value=normalizeEntitlement(null,true);}
    if(live)setResult(previous=>previous.scope===ids?{scope:ids,rows:{...previous.rows,[project]:value}}:previous);
   }
  }
  void Promise.all(Array.from({length:Math.min(4,pending.length)},()=>worker())).finally(()=>clearTimeout(timeout));
  return()=>{live=false;controller.abort();clearTimeout(timeout);};
 },[client,ids,revision,publishingPass]);
 const rows=result.scope===ids?result.rows:{};
 const [clock,setClock]=useState(()=>Date.now());
 useEffect(()=>{if(!billingView)return;setClock(Date.now());const timer=setInterval(()=>setClock(Date.now()),15000);return()=>clearInterval(timer);},[billingView]);
 if(billingView&&publishingPass)return <PublishingPasses {...{sites,rows,clock,sitesLoading,sitesUnconfirmed,onReloadSites,disabled,onManage,Preview,loadPreview,previewRevision}} intervals={intervalResult.scope===ids?intervalResult.rows:{}} accounts={billingAccounts} accountsConfirmed={billingAccountsConfirmed} onPayments={onPassPayments} onRefresh={()=>{setRevision(v=>v+1);onRefreshAccounts?.();}}/>;
 return <section className="fv2-card fv2-history" aria-label="Website publishing access">
 <header className="fv2-section-heading"><h2>Your websites</h2><p>Every website has its own publishing access. Editing and saving are free.</p></header>
 {billingView&&onSelectSite&&sites.length>1&&<div className="bmw-billing-site-picker" role="group" aria-label="Choose your website">{sites.map(site=>{const identity=billingSiteIdentity(site);return <div className={"bmw-billing-choice"+(site.id===focusedSiteId?" is-selected":"")} key={site.id}>{Preview&&<div className="bmw-billing-preview" inert aria-hidden="true"><Preview site={site} loadPreview={loadPreview} previewRevision={previewRevision}/></div>}<button type="button" aria-pressed={site.id===focusedSiteId} onClick={()=>onSelectSite(site.id)}><strong>{identity.name}</strong><small>{identity.reference}</small><span>{site.id===focusedSiteId?"Selected":"Select website"}</span></button></div>;})}</div>}
 {billingView&&sites.length===0&&sitesLoading?<div className="bmw-billing-loading" role="status"><span aria-hidden="true" className="bmw-billing-skeleton"/><p>Loading your websites…</p></div>:billingView&&sites.length===0&&sitesUnconfirmed?<div className="fv2-empty"><strong>Website list not confirmed</strong><p>Refresh your websites before making a publishing decision.</p><button className="studio-secondary" type="button" disabled={disabled||sitesLoading} onClick={onReloadSites}>Retry websites</button></div>:sites.length===0?<div className="fv2-empty"><strong>No websites yet</strong><p>Create your first website to explore publishing.</p><button className="studio-primary" type="button" disabled={disabled} onClick={onCreate}>Browse templates</button></div>:(billingView&&onSelectSite?sites.filter(site=>site.id===focusedSiteId):sites).map(site=>{
  const entry=rows[site.id],presentation=publishingAccessLabel(entry);
  if(billingView){
   const v=billingWebsitePresentation(entry,clock),identity=billingSiteIdentity(site),name=identity.name;
   return <article key={site.id} className="fv2-history-record bmw-billing-site-card">
    <div className="bmw-billing-site-heading"><span className="bmw-billing-site-mark" aria-hidden="true">{Array.from(name.trim())[0]?.toUpperCase()||"W"}</span><div><h3>{name}</h3>{onSelectSite&&<p className="bmw-billing-site-reference">{identity.reference}</p>}<p className={"bmw-billing-site-status tone-"+v.tone} role="status">{v.title}</p></div></div>
    {onSelectSite&&sites.length===1&&Preview&&<div className="bmw-billing-preview bmw-billing-preview-single" inert aria-hidden="true"><Preview site={site} loadPreview={loadPreview} previewRevision={previewRevision}/></div>}
    {v.expiry?<div className={"bmw-billing-validity tone-"+v.tone}>{v.timeLeft&&<strong>{v.timeLeft}</strong>}<span>{v.expiryLabel} <time dateTime={v.expiry}>{new Date(v.expiry).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}</time></span></div>:!entry?<div className="bmw-billing-loading" role="status"><span aria-hidden="true" className="bmw-billing-skeleton"/><p>{v.note}</p></div>:<p>{v.note}</p>}
    {site.legalPublicationStatus==="held"&&<p role="status">Policy review required before public access. Check your existing access before paying.</p>}
    <button type="button" className="studio-primary" disabled={disabled||!entry} onClick={()=>onManage(site)}>{entry?v.action:"Checking access…"}</button>
   </article>;
  }
  return <article key={site.id} className="fv2-history-record"><div className="fv2-section-heading"><h3>{site.name||"Saved website"}</h3><strong>{presentation.title}</strong><p>{presentation.note}</p></div><button type="button" className="studio-primary" disabled={disabled||!entry} onClick={()=>onManage(site)}>{presentation.action}</button></article>;
 })}
 {sites.length>0&&<button className="studio-secondary" type="button" disabled={disabled||(billingView&&sites.some(site=>!rows[site.id]))} onClick={()=>setRevision(v=>v+1)}>{billingView&&sites.some(site=>!rows[site.id])?"Checking access…":"Refresh access"}</button>}
 <p className="fv2-footnote">Publishing plans are prepaid. No automatic renewal.</p>
 </section>;
}

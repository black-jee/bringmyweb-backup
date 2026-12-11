import React,{useEffect,useState} from "react";
import {normalizeEntitlement} from "../entitlement-ui.js";
import {publishingAccessLabel} from "./publishing-access-label.js";
import "./finance-v2-publish.css";

// Presentation only: never infer payment eligibility or active access from a raw billing row.
export default function FinanceWebsiteAccess({client,sites=[],disabled=false,onManage,onCreate}){
 const ids=JSON.stringify([...new Set(sites.map(s=>s.id))].sort());
 const [result,setResult]=useState({scope:"",rows:{}});
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  let live=true;const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);
  const pending=JSON.parse(ids);let cursor=0;
  setResult({scope:ids,rows:{}});
  async function worker(){
   while(live&&cursor<pending.length){
    const project=pending[cursor++];let value;
    try{const r=await client.rpc("get_my_site_publishing_entitlement",{p_project_id:project}).abortSignal(controller.signal);value=normalizeEntitlement(r.data,r.error);}catch{value=normalizeEntitlement(null,true);}
    if(live)setResult(previous=>previous.scope===ids?{scope:ids,rows:{...previous.rows,[project]:value}}:previous);
   }
  }
  void Promise.all(Array.from({length:Math.min(4,pending.length)},()=>worker())).finally(()=>clearTimeout(timeout));
  return()=>{live=false;controller.abort();clearTimeout(timeout);};
 },[client,ids,revision]);
 const rows=result.scope===ids?result.rows:{};
 return <section className="fv2-card fv2-history" aria-label="Website publishing access">
 <header className="fv2-section-heading"><h2>Your websites</h2><p>Every website has its own publishing access. Editing and saving are free.</p></header>
 {sites.length===0?<div className="fv2-empty"><strong>No websites yet</strong><p>Create your first website to explore publishing.</p><button className="studio-primary" type="button" disabled={disabled} onClick={onCreate}>Browse templates</button></div>:sites.map(site=>{
  const entry=rows[site.id],presentation=publishingAccessLabel(entry);
  return <article key={site.id} className="fv2-history-record"><div className="fv2-section-heading"><h3>{site.name||"Saved website"}</h3><strong>{presentation.title}</strong><p>{presentation.note}</p></div><button type="button" className="studio-primary" disabled={disabled||!entry} onClick={()=>onManage(site)}>{presentation.action}</button></article>;
 })}
 {sites.length>0&&<button className="studio-secondary" type="button" disabled={disabled} onClick={()=>setRevision(v=>v+1)}>Refresh access</button>}
 <p className="fv2-footnote">Publishing plans are prepaid. No automatic renewal.</p>
 </section>;
}

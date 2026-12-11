import React,{useEffect,useId,useRef,useState} from "react";
import {DISCOVERY_SOURCES,discoveryLabel,validateDiscoveryFeedback,validateDiscoverySummary} from "./customer-discovery-model.js";
import "./finance-v2-publish.css";
export function CustomerDiscovery({client,disabled=false}){
 const [status,setStatus]=useState(null),[source,setSource]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const id=useId(),lock=useRef(false),live=useRef(false);
 useEffect(()=>{
  live.current=true;let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  (async()=>{try{const r=await client.rpc("get_my_customer_discovery_feedback").abortSignal(controller.signal);if(r.error)throw r.error;const v=validateDiscoveryFeedback(r.data);if(active)setStatus(v);}catch{/* Optional feedback must never interrupt the workspace. */}finally{clearTimeout(timer);}})();
  return()=>{live.current=false;active=false;clearTimeout(timer);controller.abort();};
 },[client]);
 async function save(value){
  if(disabled||lock.current||!status?.eligible||!(value==="skipped"||discoveryLabel(value)))return;
  lock.current=true;setBusy(true);setError(false);
  try{const r=await client.rpc("save_my_customer_discovery_feedback",{p_source:value});if(r.error)throw r.error;const v=validateDiscoveryFeedback(r.data);if(v.eligible||v.answer!==value)throw Error("save");if(live.current)setStatus(v);}
  catch{if(live.current)setError(true);}
  finally{lock.current=false;if(live.current)setBusy(false);}
 }
 if(!status?.eligible)return null;
 return <section className="fv2-discovery-panel" aria-label="Optional discovery feedback">
  <div><h2>How did you discover BringMyWeb?</h2><p>Optional · Help us understand how customers find us. This does not affect your website or affiliate rewards.</p></div>
  <form onSubmit={e=>{e.preventDefault();void save(source);}}>
   <label className="fv2-sr" htmlFor={id}>Discovery source</label><select id={id} value={source} onChange={e=>setSource(e.target.value)} disabled={busy||disabled}><option value="">Select an option</option>{DISCOVERY_SOURCES.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
   <button type="submit" className="studio-primary" disabled={!source||busy||disabled}>Submit</button><button type="button" className="studio-secondary" onClick={()=>void save("skipped")} disabled={busy||disabled}>Skip</button>
  </form>
  {error&&<p role="status">Your response could not be saved. You can retry or continue using your website.</p>}
 </section>;
}
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
export function OwnerDiscoverySummary({client}){
 const [data,setData]=useState(null),[error,setError]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);setData(null);setError(false);
  (async()=>{try{const r=await client.rpc("owner_customer_discovery_summary").abortSignal(controller.signal);if(r.error)throw r.error;const v=validateDiscoverySummary(r.data);if(active)setData(v);}catch{if(active)setError(true);}finally{clearTimeout(timer);}})();return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,revision]);
 return <article className="bhavishya-review-card fv2-discovery-report" aria-label="Customer discovery summary">
  <h2>Customer insights</h2><p>Self-reported discovery sources · Test Mode only. Shows customers who answered, how many have a verified capture, and their recorded gross captures before refunds. This is not signup conversion, actual revenue, or affiliate attribution.</p>
  <button type="button" className="bhavishya-secondary" onClick={()=>setRevision(v=>v+1)}>Refresh insights</button>
  {error?<p role="alert">Customer insights unavailable. Confirm owner MFA and try again.</p>:!data?<p role="status">Loading customer insights…</p>:<>
   <div className="fv2-discovery-metrics"><div><small>Answered</small><strong>{data.rows.reduce((n,r)=>n+r.respondents,0)}</strong></div><div><small>Skipped</small><strong>{data.skipped}</strong></div><div><small>Respondents with a verified capture</small><strong>{data.rows.reduce((n,r)=>n+r.captured_accounts,0)}</strong></div></div>
   {data.rows.length===0?<p>No customer responses yet.</p>:<div className="fv2-discovery-results">{data.rows.map(r=><section key={r.source} className="fv2-discovery-result"><h3>{discoveryLabel(r.source)}</h3><dl><div><dt>Responses</dt><dd>{r.respondents}</dd></div><div><dt>Verified paying respondents</dt><dd>{r.captured_accounts}</dd></div><div><dt>Gross Test Mode captures</dt><dd>{money(r.gross_minor)}</dd></div></dl></section>)}</div>}
  </>}
 </article>;
}

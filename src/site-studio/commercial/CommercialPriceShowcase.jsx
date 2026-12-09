import React,{useEffect,useState} from "react";
import "./commercial-price-showcase.css";

const catalogue={
 "tpl_biostudio_v1":{name:"BioStudio",intro:549,regular:699,annual:1999,daily:15},
 "tpl_skillbridge_education_v1":{name:"My SkillBridge",intro:749,regular:899,annual:2499,daily:19}
};
const money=n=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
// General catalogue prices are displayed before any draft is created.
// This is deliberately not a personalized payment quote or an entitlement check.
export function TemplateStartReview({client,packageId,templateName,busy,error,onBack,onContinue}){
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[refresh,setRefresh]=useState(0);
 const daily=catalogue[packageId]?.daily;
 useEffect(()=>{
  let active=true;setRows([]);setLoading(true);setFailed(false);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  client.rpc("commercial_test_template_catalogue",{p_package:packageId}).abortSignal(controller.signal).then(({data,error})=>{
   if(!active)return;
   if(error||data?.review_only!==true||data.currency!=="INR"||data.package_id!==packageId||!Array.isArray(data.prices))throw Error("Invalid catalogue");
   const terms=new Set();
   for(const row of data.prices){
    if(![90,365].includes(row.days)||terms.has(row.days)||!Number.isInteger(row.revision)||row.revision<1||!Number.isInteger(row.first_minor)||!Number.isInteger(row.standard_minor)||row.first_minor<50000||row.standard_minor<row.first_minor)throw Error("Invalid catalogue row");
    terms.add(row.days);
   }
   setRows([...data.prices].sort((a,b)=>a.days-b.days));
  }).catch(()=>{if(active)setFailed(true);}).finally(()=>{clearTimeout(timer);if(active)setLoading(false);});
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[client,packageId,refresh]);
 return <section className="bmw-template-start" aria-labelledby="bmw-template-start-heading">
  <button className="studio-back" type="button" onClick={onBack} disabled={busy}>← Back to designs</button>
  <header className="bmw-template-start-hero"><span className="bmw-commercial-tag">YOUR SELECTED DESIGN · {templateName}</span><h1 id="bmw-template-start-heading">Create freely. Publish when you're ready.</h1><p>Editing is completely free. Customize your website first, then choose publishing access when you're happy with it.</p><div className="bmw-template-start-steps"><span>01 · Review</span><span>02 · Free editor</span><span>03 · Publish</span></div></header>
  <section className="bmw-template-start-free"><span className="bmw-commercial-tag">NO PAYMENT OR PLAN SELECTION REQUIRED</span><h2>Everything you can do for free</h2><ul><li>Customize your design, layouts and colours</li><li>Add your own content and images within available limits</li><li>Save your progress and preview your private website</li><li>Return to your editor whenever you want</li></ul><p>Your 24-hour trial, if eligible, starts only when trial publication succeeds. Editing does not start the trial.</p></section>
  <section className="bmw-commercial-guide" aria-label="Publishing options before editing"><div><span className="bmw-commercial-tag">PUBLISHING OPTIONS · PREVIEW REVIEW</span><h2>When you're ready to go live</h2><p>These are informational prices for the selected design. No payment is collected here.</p></div>
   <div className="bmw-commercial-guide-grid">
    <article><h3>Free trial</h3><strong>₹0</strong><p>24 hours of publishing, subject to account eligibility.</p></article>
    {rows.map(row=><article key={row.days}><h3>{row.days===365?"Annual access":"90-day access"}</h3><strong>{money(row.first_minor/100)}</strong><p>{row.days} days of hosting · one website</p>{row.first_minor<row.standard_minor&&<p>Eligible first purchase only</p>}<p>Current regular price: {money(row.standard_minor/100)}</p></article>)}
    {daily&&<article><span className="bmw-commercial-tag">PROPOSED FLEX RATE</span><h3>Flex Publish</h3><strong>{money(daily)}<small> / day</small></strong><p>Choose 1–30 days when Flex is released.</p></article>}
   </div>
   {loading&&<p role="status">Checking the latest catalogue prices…</p>}
   {!loading&&!failed&&rows.length===0&&<p role="status">No commercial prices are available for this design yet. You can still edit for free.</p>}
   {failed&&<><p role="alert">The price catalogue is temporarily unavailable. You can still edit for free, and verify the prices later.</p><button className="studio-secondary" type="button" disabled={busy} onClick={()=>setRefresh(v=>v+1)}>Retry price check</button></>}
   <p>Hosting and a BringMyWeb address are included during active access. No automatic renewal. Your final account-specific price, offers and trial eligibility will be verified on Publish. New commercial checkout is not yet released in this Preview.</p>
  </section>
  {error&&<div className="studio-alert" role="alert">{error}</div>}
  <footer className="bmw-template-start-continue"><button className="studio-primary" type="button" disabled={busy} aria-busy={busy} onClick={onContinue}>{busy?"Preparing your private draft…":"Start editing for free →"}</button><p>No payment required now. No plan commitment.</p></footer>
 </section>;
}
export function CommercialPriceShowcase({client,draftId,packageId}){
 const c=catalogue[packageId];
 const [quotes,setQuotes]=useState({}),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[refresh,setRefresh]=useState(0);
 const [mode,setMode]=useState("days"),[days,setDays]=useState("6"),[budget,setBudget]=useState("100");
 useEffect(()=>{
  let active=true;setQuotes({});setLoading(true);setFailed(false);
  if(!c||!draftId){setLoading(false);return;}
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
  Promise.all([90,365].map(async term=>{
   const {data,error}=await client.rpc("commercial_test_review_my_price",{p_draft:draftId,p_days:term}).abortSignal(controller.signal);
   if(error||data?.review_only!==true||data.currency!=="INR"||data.days!==term||!Number.isInteger(data.due_minor)||data.due_minor<50000||!Number.isInteger(data.renewal_minor)||data.renewal_minor<data.due_minor)throw Error("Invalid price review");
   return [term,data];
  })).then(rows=>{if(active)setQuotes(Object.fromEntries(rows));}).catch(()=>{if(active)setFailed(true);}).finally(()=>{clearTimeout(timer);if(active)setLoading(false);});
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[client,draftId,c,refresh]);
 if(!c)return <section className="bmw-commercial-guide" role="status"><h2>Commercial price review unavailable</h2><p>This saved template does not have a new commercial catalogue entry. Existing access and transaction recovery are unchanged.</p></section>;
 const value=mode==="days"?Number(days):Math.floor(Number(budget)/c.daily);
 const count=Number.isFinite(value)?Math.max(0,Math.min(30,Math.floor(value))):0;
 return <section className="bmw-commercial-guide" aria-label="New publishing prices">
  <div><span className="bmw-commercial-tag">COMMERCIAL PREVIEW · NO NEW PAYMENTS</span><h2>Go live with {c.name}</h2><p>Compare your publishing options. The paid plans below are available for review, not checkout.</p></div>
  <div className="bmw-commercial-guide-grid">{[90,365].map(term=>{
   const q=quotes[term];return <article key={term}><span className="bmw-commercial-tag">{term===365?"LOWEST DAILY COST":"GET STARTED"}</span><h3>{term===365?"Annual access":"90-day access"}</h3>
    <strong>{q?money(q.due_minor/100):loading?"Checking…":"Unavailable"}</strong>
    <p>{term} days of hosting · one website</p>
    {q&&<><p>{q.price_reason==="introductory"?"First-purchase price":q.price_reason==="personal_offer"?"Personal offer":"Your reviewed price"}</p><p>Current renewal: {money(q.renewal_minor/100)}</p></>}
    <button className="studio-secondary" type="button" disabled>Checkout not released</button>
   </article>;
  })}</div>
  {failed&&<p role="alert">Could not verify your exact prices. Retry; no payment can be made here.</p>}
  <button className="studio-secondary" type="button" disabled={loading} onClick={()=>setRefresh(v=>v+1)}>Refresh verified prices</button>
  <article className="bmw-commercial-flex"><span className="bmw-commercial-tag">FLEX PUBLISH · PROPOSED RATE</span><h3>Pay for the days you need</h3><p>{money(c.daily)} per day · 1–30 consecutive days. This calculator is illustrative until Flex is released.</p>
   <div className="bmw-commercial-toggle"><button type="button" aria-pressed={mode==="days"} onClick={()=>setMode("days")}>Choose days</button><button type="button" aria-pressed={mode==="budget"} onClick={()=>setMode("budget")}>Set budget</button></div>
   {mode==="days"?<label>Number of days<input type="range" min="1" max="30" value={days} onChange={e=>setDays(e.target.value)}/><span>{days} days</span></label>:<label>Budget (₹)<input type="number" min="0" step="1" value={budget} onChange={e=>setBudget(e.target.value)}/></label>}
   <p><strong>{money(count*c.daily)}</strong> for {count} {count===1?"day":"days"}</p>{mode==="budget"&&<p>Unspent budget: {money(Math.max(0,(Number(budget)||0)-count*c.daily))}</p>}
   <button className="studio-secondary" type="button" disabled>Flex checkout not released</button>
  </article>
  <p>Your existing paid access, saved website and payment recovery are unchanged. No new commercial charge can be made from this review.</p>
 </section>;
}

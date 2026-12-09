import React,{useEffect,useState} from "react";
import "./commercial-price-showcase.css";

const catalogue={
 "tpl_biostudio_v1":{name:"BioStudio",intro:549,regular:699,annual:1999,daily:15},
 "tpl_skillbridge_education_v1":{name:"My SkillBridge",intro:749,regular:899,annual:2499,daily:19}
};
const money=n=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
export function CommercialPriceGuide(){
 return <section className="bmw-commercial-guide" aria-label="Commercial pricing preview">
  <div><span className="bmw-commercial-tag">UPCOMING PUBLISHING PLANS · REVIEW ONLY</span><h2>Choose your website. Pay for your time online.</h2><p>Build and save before paying. One website per plan; no automatic renewal.</p></div>
  <div className="bmw-commercial-guide-grid">{Object.entries(catalogue).map(([id,c])=><article key={id}><h3>{c.name}</h3><strong>{money(c.intro)} <small>/ first 90 days</small></strong><p>{money(c.regular)} renewal · {money(c.annual)} / year</p><p>Proposed Flex: {money(c.daily)} / day</p></article>)}</div>
  <p>Reference prices for commercial review. Your signed-in website shows verified account-specific prices. New commercial payments are not yet available.</p>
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

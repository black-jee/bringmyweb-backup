import React,{useEffect,useRef,useState} from "react";
import OwnerDraftPrices from "./OwnerDraftPrices.jsx";
import {OwnerDiscoverySummary} from "../finance-v2/CustomerDiscovery.jsx";
import {customerIdentityPreview} from "../finance-v2/CustomerIdentityPanel.jsx";
import "./commercial-price-showcase.css";
import OwnerTemplateOffers from "./OwnerTemplateOffers.jsx";
import OwnerMonthlyPrices from "./OwnerMonthlyPrices.jsx";
import OwnerShortOffers from "./OwnerShortOffers.jsx";
import {OwnerFlexPrices} from "./FlexPublishReview.jsx";
import {percentBps,durationHours,optionalExpiry,discountFinal,validateGrowthOverview} from "./growth-studio-client.js";
const money=v=>(v/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const template=v=>v==="tpl_biostudio_v1"?"BioStudio":v==="tpl_skillbridge_education_v1"?"My SkillBridge":"Any one launch template";
const date=v=>v?new Date(v).toLocaleString("en-IN"):"No automatic deadline";
export default function GrowthStudio({client,onManageCurrentPricing,onManageCurrentAffiliates}){
 const [overview,setOverview]=useState(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[version,setVersion]=useState(0);
 const [kind,setKind]=useState("pass"),[catalogKey,setCatalogKey]=useState(""),[discount,setDiscount]=useState("90"),[rate,setRate]=useState("50");
 const [busy,setBusy]=useState(false),[action,setAction]=useState(null);
 const [section,setSection]=useState(onManageCurrentPricing?"personal":"pricing");
 const lock=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  let live=true;setOverview(null);setError("");
  client.rpc("commercial_test_growth_overview",{p_limit:100}).then(({data,error})=>{
   if(error)throw Error();if(live){const next=validateGrowthOverview(data);setOverview(next);setCatalogKey(old=>next.catalog.some(r=>old===r.package_id+":"+r.days)?old:next.catalog[0]?next.catalog[0].package_id+":"+next.catalog[0].days:"");}
  }).catch(()=>{if(live)setError("Growth Studio is unavailable. Confirm your verified owner MFA session and the Testing001 installation.");});
  return()=>{live=false;};
 },[client,version]);
 const selected=overview?.catalog.find(r=>catalogKey===r.package_id+":"+r.days);
 let estimate=null;try{if(selected)estimate=discountFinal(selected.standard_minor,percentBps(discount,1,9000));}catch{}
 const disabled=busy||overview?.enabled!==true;
 async function run(name,args){
  if(lock.current||overview?.enabled!==true)return;
  lock.current=true;setBusy(true);setNotice("");setError("");
  try{const {data,error}=await client.rpc(name,args);if(error||data===null||data===false)throw Error();if(mounted.current){setNotice("Owner record saved. Refresh the record before repeating an action.");setAction(null);}}
  catch{if(mounted.current)setError("Could not confirm this change. Check your owner session, target and current records; do not repeat blindly.");}
  finally{lock.current=false;if(mounted.current){setOverview(null);setBusy(false);setVersion(v=>v+1);}}
 }
 const reasonOf=f=>{const reason=String(f.get("reason")||"").trim();if(reason.length<8||reason.length>500)throw Error("Enter a reason of 8–500 characters.");return reason;};
 function create(e){
  e.preventDefault();if(disabled)return;
  try{
   const f=new FormData(e.currentTarget),email=String(f.get("email")||"").trim(),reason=reasonOf(f),expiry=optionalExpiry(String(f.get("expiry")||""));
   if(!email)throw Error("Enter recipient email.");
   if(kind==="pass")void run("commercial_test_growth_issue_pass",{p_email:email,p_package:f.get("package")||null,p_hours:durationHours(String(f.get("duration")),String(f.get("unit"))),p_claim_by:expiry,p_reason:reason});
   else if(kind==="offer"){if(!selected)throw Error("Choose a current plan.");void run("commercial_test_growth_offer",{p_email:email,p_package:selected.package_id,p_days:selected.days,p_revision:selected.revision,p_discount_bps:percentBps(discount,1,9000),p_expiry:expiry,p_reason:reason});}
   else void run("commercial_test_growth_rate",{p_email:email,p_rate_bps:percentBps(rate,3001,5000),p_expiry:expiry,p_reason:reason});
  }catch(e){setError(e.message);}
 }
 function submitAction(e){
  e.preventDefault();if(disabled||!action)return;
  try{const f=new FormData(e.currentTarget),reason=reasonOf(f);
   if(action.type==="extend")void run("commercial_test_growth_extend",{p_pass:action.id,p_request:action.request,p_hours:durationHours(String(f.get("duration")),String(f.get("unit"))),p_reason:reason});
   else void run("commercial_test_growth_revoke",{p_kind:action.kind,p_id:action.id,p_reason:reason});
  }catch(e){setError(e.message);}
 }
 const durationInputs=<><label>Duration<input name="duration" type="number" min="1" max="8760" step="1" defaultValue="7" required disabled={disabled}/></label><label>Unit<select name="unit" defaultValue="days" disabled={disabled}><option value="hours">Hours</option><option value="days">Days</option><option value="weeks">Weeks</option></select></label></>;
 const records=[...(overview?.passes||[]).map(x=>({...x,kind:"pass"})),...(overview?.offers||[]).map(x=>({...x,kind:"offer"})),...(overview?.rates||[]).map(x=>({...x,kind:"rate"}))];
 return <section className="bmw-money-owner" aria-label="Growth Studio">
  <div className="bhavishya-section-heading"><div><p className="bhavishya-kicker">PRIVATE OWNER CONTROLS · TEST MODE</p><h1>Growth Studio</h1><p>{onManageCurrentPricing?"Manage complimentary access and inspect earlier growth records. Current paid plans and partner rates have separate controls.":"Manage prices, campaigns, private discounts, complimentary access and partner rates."}</p></div></div>
  {onManageCurrentPricing&&<div className="bhavishya-review-card"><h2>Current customer checkout</h2><p>Use the Finance V2 publishing catalogue and personal discounts for new Test Mode paid purchases. Earlier catalogue editors below do not configure the current checkout. Existing grants and historical records are preserved.</p><button type="button" className="bhavishya-primary" onClick={onManageCurrentPricing} disabled={busy||Boolean(action)}>Manage current paid pricing</button>{onManageCurrentAffiliates&&<button type="button" className="bhavishya-secondary" onClick={onManageCurrentAffiliates} disabled={busy||Boolean(action)}>Manage current affiliate rates</button>}</div>}
  <nav className="bmw-money-owner-nav" aria-label="Financial management sections">{[["pricing",onManageCurrentPricing?"Earlier pricing":"Pricing"],["campaigns",onManageCurrentPricing?"Earlier campaigns":"Campaigns"],["personal","Personal offers & access"],["partners",onManageCurrentPricing?"Earlier partner rates":"Partner commissions"],["records","Activity"],...(customerIdentityPreview?[["insights","Customer insights"]]:[])].map(([id,label])=><button key={id} type="button" aria-pressed={section===id} disabled={busy||Boolean(action)} onClick={()=>{setSection(id);setError("");setNotice("");if(id==="partners")setKind("rate");if(id==="personal")setKind("pass");}}>{label}</button>)}</nav>
  {section==="pricing"&&<div className="bmw-money-owner-content">{onManageCurrentPricing&&<p role="status">Earlier catalogue only. For prices charged by the current customer checkout, use Manage current paid pricing above.</p>}<OwnerDraftPrices client={client}/><OwnerMonthlyPrices client={client}/>{(import.meta.env.VITE_FLEX_PUBLISH_REVIEW !== "false" && import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && import.meta.env.VITE_SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co")&&<OwnerFlexPrices client={client}/>}</div>}
  {section==="insights"&&customerIdentityPreview&&<OwnerDiscoverySummary client={client}/>}
  {section==="campaigns"&&<div className="bmw-money-owner-content">{onManageCurrentPricing&&<p role="status">Earlier campaign settings. These are not the Finance V2 catalogue.</p>}<OwnerTemplateOffers client={client}/><OwnerShortOffers client={client}/></div>}
  {["personal","partners","records"].includes(section)&&<button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>{setVersion(v=>v+1);setAction(null);}}>Refresh records</button>}
  {["personal","partners","records"].includes(section)&&overview?.enabled===false&&<p className="bmw-money-info" role="status">Special grants and commission changes are not released yet. Regular pricing and campaign controls are separate.</p>}
  {!overview&&!error&&<p role="status">Checking secure owner access…</p>}
  {error&&<p role="alert" className="bhavishya-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {section==="personal"&&<div className="bhavishya-module-grid">{[["pass","Complimentary access"],["offer","Personal discount"]].map(([id,label])=><button key={id} type="button" className="bhavishya-secondary" aria-pressed={kind===id} disabled={busy} onClick={()=>setKind(id)}>{label}</button>)}</div>}
  {["personal","partners"].includes(section)&&<article className="bhavishya-review-card">
   <form key={kind} onSubmit={create}>
    <label>{kind==="pass"?"Recipient email (registration can follow)":"Verified registered email"}<input type="email" name="email" required disabled={disabled}/></label>
    {kind==="pass"?<><label>Allowed template<select name="package" disabled={disabled}><option value="">Any one launch template</option><option value="tpl_biostudio_v1">BioStudio</option><option value="tpl_skillbridge_education_v1">My SkillBridge</option></select></label>{durationInputs}<p>₹0 · Starts on first successful publication. A pass is not a payment or affiliate earning.</p></>:kind==="offer"?<><label>Plan<select value={catalogKey} onChange={e=>setCatalogKey(e.target.value)} disabled={disabled}>{overview?.catalog.map(r=><option key={r.package_id+":"+r.days} value={r.package_id+":"+r.days}>{template(r.package_id)} · {r.days} days</option>)}</select></label><label>Discount %<input type="number" min=".01" max="90" step=".01" value={discount} onChange={e=>setDiscount(e.target.value)} required disabled={disabled}/></label>{estimate!==null&&<p>Standard {money(selected.standard_minor)} → personal price {money(estimate)}. One purchase; renewal prices unchanged.</p>}<p>{onManageCurrentPricing?"Earlier personal discount programme. Use current paid pricing for Finance V2 personal discounts.":"High discounts can leave little revenue after commission and costs."}</p></>:<><label>Special commission %<input type="number" min="30.01" max="50" step=".01" value={rate} onChange={e=>setRate(e.target.value)} required disabled={disabled}/></label><p>Exceptional rates apply to eligible first paid acquisitions only. Normal rates are managed in Affiliates. Actual payout basis still requires verified accounting. {onManageCurrentPricing?"This is the earlier rate programme; use current affiliate rates for Finance V2.":""}</p></>}
    <label>{kind==="pass"?"Invitation claim deadline":"Optional expiry"}<input name="expiry" type="datetime-local" disabled={disabled}/></label><p>Leave blank for no automatic deadline. Revocation is always available.</p>
    <label>Reason<input name="reason" minLength="8" maxLength="500" required disabled={disabled}/></label>
    <button className="bhavishya-primary" disabled={disabled||kind==="offer"&&estimate===null}>{busy?"Saving…":"Save "+(kind==="pass"?"access pass":kind==="offer"?"personal offer":"special commission")}</button>
   </form>
  </article>}
  {section==="records"&&<><h2>Recent growth records</h2><p>Up to 100 of each type. Configured exceptional pricing is not evidence of a payment or payout. Access pass records do not prove a live public route.</p>
  {records.length===0&&overview&&<p>No records found.</p>}
  {records.map(r=><article className="bhavishya-review-card" key={r.kind+":"+r.id}><strong>{r.recipient_email||"Historical account"} · {r.kind==="pass"?"Complimentary pass":r.kind==="offer"?"Personal offer":"Partner rate"}</strong><p>{r.status} · {r.kind==="pass"?r.duration_hours+" hours · "+template(r.allowed_package):r.kind==="offer"?money(r.final_minor)+" · "+r.days+" days":r.rate_bps/100+"%"}</p><p>{r.reason}</p><p>{r.kind==="pass"?(r.ends_at?"Access period ends: "+date(r.ends_at):"Claim deadline: "+date(r.claim_by)):"Expiry: "+date(r.expires_at||r.ends_at)}</p><p>Record ID: {r.id}</p>
   {r.status!=="revoked"&&<button type="button" className="bhavishya-secondary" disabled={disabled} onClick={()=>setAction({type:"revoke",kind:r.kind,id:r.id})}>Revoke record</button>}
   {r.kind==="pass"&&["active","expired"].includes(r.status)&&<button type="button" className="bhavishya-secondary" disabled={disabled} onClick={()=>setAction({type:"extend",id:r.id,request:crypto.randomUUID()})}>Extend free access</button>}
  </article>)}</>}
  {action&&<form className="bhavishya-review-card" onSubmit={submitAction}><h3>{action.type==="extend"?"Confirm complimentary extension":"Confirm revocation"}</h3><p>Record: {action.id}. Genuine paid validity is unaffected.</p>{action.type==="extend"&&durationInputs}<label>Reason<input name="reason" required minLength="8" maxLength="500" disabled={disabled}/></label><button className="bhavishya-primary" disabled={disabled}>Confirm</button><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setAction(null)}>Cancel</button></form>}
 </section>;
}

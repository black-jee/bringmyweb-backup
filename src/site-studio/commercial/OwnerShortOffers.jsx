import React,{useEffect,useRef,useState} from "react";
import {rupeesToMinor} from "./flex-publish-client.js";
const money=v=>(v/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const name=id=>({"tpl_biostudio_v1":"BioStudio","tpl_skillbridge_education_v1":"My SkillBridge"}[id]||id);
const key=r=>r.kind+":"+r.package_id;
const plan=r=>r.kind==="monthly"?"Monthly · 30 days":"Flex · per day";
const formatDate=v=>new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST";
const valid=r=>r&&["monthly","flex"].includes(r.kind)&&typeof r.package_id==="string"&&Number.isSafeInteger(r.revision)&&r.revision>0&&Number.isSafeInteger(r.rate_minor)&&r.rate_minor>=1000&&r.rate_minor<=(r.kind==="monthly"?10000000:10000);
const validDate=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export default function OwnerShortOffers({client}){
 const [data,setData]=useState(null),[selected,setSelected]=useState(""),[amount,setAmount]=useState(""),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[stop,setStop]=useState(null);
 const lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let current=true;setData(null);
  client.rpc("commercial_test_list_short_offers").then(({data,error})=>{
   if(error||!Array.isArray(data?.catalogue)||!Array.isArray(data?.campaigns)||!data.catalogue.every(valid)||!data.campaigns.every(r=>valid(r)&&validDate(r.campaign_starts_at)&&validDate(r.campaign_ends_at)&&typeof r.campaign_title==="string"&&["scheduled","active","expired","revoked","superseded"].includes(r.status)))throw Error();
   if(current){setData(data);setSelected(old=>data.catalogue.some(r=>key(r)===old)?old:data.catalogue[0]?key(data.catalogue[0]):"");}
  }).catch(()=>{if(current)setError("Short-plan offers are unavailable. Check backend installation and owner access.");});
  return()=>{current=false;};},[client,refresh]);
 const row=data?.catalogue.find(r=>key(r)===selected);
 let minor=null;try{minor=rupeesToMinor(amount);}catch{}
 const ready=row&&minor!==null&&minor>=1000&&minor<row.rate_minor;
 const iso=v=>{if(!v)return null;const d=new Date(v);if(!Number.isFinite(d.getTime()))throw Error("Invalid date");return d.toISOString();};
 async function run(rpc,args){if(lock.current||!data)return;lock.current=true;setBusy(true);setError("");setMessage("");
  try{const {data,error}=await client.rpc(rpc,args);if(error||!(data===true||Number.isSafeInteger(data)&&data>1))throw Error(error?.message||"Unconfirmed");if(alive.current){setStop(null);setMessage("Offer saved. Existing orders retain their original price.");}}
  catch(e){if(alive.current)setError(/short_campaign_overlap/.test(e.message)?"An existing promotion overlaps these dates. Stop it first or choose another period.":/short_campaign_price_or_revision_changed/.test(e.message)?"The regular price changed, or the promotion is not a discount. Review the refreshed catalogue.":"The change could not be confirmed. Refresh before retrying.");}
  finally{lock.current=false;if(alive.current){setBusy(false);setRefresh(v=>v+1);}}
 }
 function schedule(e){e.preventDefault();if(!ready||busy)return;try{const f=new FormData(e.currentTarget),start=iso(String(f.get("start")||"")),end=iso(String(f.get("end")||""));if(!end||Date.parse(end)<=Math.max(Date.now(),start?Date.parse(start):0))throw Error("Choose an end time after the start time.");
 void run("commercial_test_schedule_short_offer",{p_kind:row.kind,p_package:row.package_id,p_base_revision:row.revision,p_title:String(f.get("title")).trim(),p_rate_minor:minor,p_starts_at:start,p_ends_at:end,p_reason:String(f.get("reason")).trim()});}catch(e){setError(e.message);}}
 function stopOffer(e){e.preventDefault();if(!stop||busy)return;const f=new FormData(e.currentTarget);void run("commercial_test_stop_short_offer",{p_kind:stop.kind,p_package:stop.package_id,p_revision:stop.revision,p_reason:String(f.get("reason")).trim()});}
 return <section aria-label="Scheduled monthly and Flex offers" className="bhavishya-review-card">
  <p className="bhavishya-kicker">SHORT-PLAN OFFERS</p><h2>Monthly and Flex promotions</h2><p>Set a lower price for first eligible paid purchases during your selected dates. The regular rate returns automatically; no recurring discount or automatic charge.</p>
  <button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>{setError("");setRefresh(v=>v+1);}}>Refresh offers</button>
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}{!data&&!error&&<p role="status">Checking catalogue…</p>}
  <form onSubmit={schedule}>
   <label>Template and plan<select value={selected} disabled={!data||busy} required onChange={e=>{setSelected(e.target.value);setAmount("");}}>{data?.catalogue.map(r=><option key={key(r)} value={key(r)}>{name(r.package_id)} · {plan(r)}</option>)}</select></label>
   {row&&<p>Regular price: {money(row.rate_minor)} {row.kind==="flex"?"/ day":"/ 30 days"}</p>}
   <label>Offer name<input name="title" minLength="3" maxLength="80" disabled={!data||busy} required/></label>
   <label>Promotional rate (₹)<input type="number" min="10" step=".01" max={row?(row.rate_minor-1)/100:undefined} value={amount} onChange={e=>setAmount(e.target.value)} disabled={!data||busy} required/></label>
   {ready&&<p>Save {money(row.rate_minor-minor)} {row.kind==="flex"?"each day":"/ 30 days"} compared with the regular rate.</p>}
   <label>Starts (blank means now)<input type="datetime-local" name="start" disabled={!data||busy}/></label>
   <label>Ends<input type="datetime-local" name="end" required disabled={!data||busy}/></label>
   <p>Input times use your device time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone}); saved campaigns display in IST. Test Mode only.</p>
   <label>Internal reason<input name="reason" minLength="8" maxLength="500" required disabled={!data||busy}/></label>
   <button className="bhavishya-primary" disabled={busy||!ready}>{busy?"Saving…":"Schedule promotion"}</button>
  </form>
  <h3>Short-plan campaign history</h3>{data?.campaigns.length===0&&<p>No campaigns yet.</p>}
  {data?.campaigns.map(r=><article className="bhavishya-review-card" key={key(r)+":"+r.revision}><strong>{r.campaign_title}</strong><p>{name(r.package_id)} · {plan(r)} · {money(r.rate_minor)} · {r.status}</p><p>{formatDate(r.campaign_starts_at)} – {formatDate(r.campaign_ends_at)}</p>{["scheduled","active"].includes(r.status)&&<button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setStop(r)}>Stop offer</button>}</article>)}
  {stop&&<form onSubmit={stopOffer}><h3>Stop {stop.campaign_title}?</h3><p>Unsubmitted quotes are checked again. Existing submitted orders and paid access remain protected.</p><label>Reason<input name="reason" minLength="8" maxLength="500" required disabled={busy}/></label><button className="bhavishya-primary" disabled={busy}>Confirm stop</button><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setStop(null)}>Cancel</button></form>}
 </section>;
}

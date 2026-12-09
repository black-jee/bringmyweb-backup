import React,{useEffect,useRef,useState} from "react";
const rupees=minor=>(minor/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const label=id=>({"tpl_biostudio_v1":"BioStudio","tpl_skillbridge_education_v1":"My SkillBridge"}[id]||id);
const date=v=>new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST";
const validDate=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const validMinor=v=>Number.isSafeInteger(v)&&v>=50000&&v<=10000000;
const key=r=>r.package_id+":"+r.days;
export default function OwnerTemplateOffers({client}){
 const [data,setData]=useState(null),[revision,setRevision]=useState(0),[selection,setSelection]=useState(""),[amount,setAmount]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[stop,setStop]=useState(null);
 const lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let current=true;setData(null);
  client.rpc("commercial_test_list_template_offers").then(({data,error})=>{
   if(error||!Array.isArray(data?.catalogue)||!Array.isArray(data?.campaigns)||data.catalogue.some(r=>typeof r.package_id!=="string"||![90,365].includes(r.days)||!Number.isSafeInteger(r.revision)||!validMinor(r.standard_minor)||!validMinor(r.first_minor)||r.first_minor>r.standard_minor)||data.campaigns.some(r=>typeof r.id!=="string"||!validDate(r.starts_at)||!validDate(r.ends_at)||!validMinor(r.offer_minor)||!["scheduled","active","expired","revoked","superseded"].includes(r.status)))throw Error();
   if(current){setData(data);setSelection(old=>data.catalogue.some(r=>key(r)===old)?old:data.catalogue[0]?key(data.catalogue[0]):"");}
  }).catch(()=>{if(current)setError("Scheduled offers are unavailable. The owner session and required backend installation must be verified.");});
  return()=>{current=false;};
 },[client,revision]);
 const selected=data?.catalogue.find(r=>key(r)===selection);
 const parsed=/^\d+(?:\.\d{1,2})?$/.test(amount)?Math.round(Number(amount)*100):null;
 const amountOK=selected&&validMinor(parsed)&&parsed<=selected.standard_minor;
 async function run(rpc,args){
  if(lock.current||!data)return;lock.current=true;setBusy(true);setError("");setMessage("");
  try{const {data,error}=await client.rpc(rpc,args);if(error||!data)throw Error(error?.message||"Unconfirmed");if(alive.current){setMessage("Offer record saved. Current prices will be checked again before new payments.");setStop(null);}}
  catch(e){if(alive.current)setError(/campaign_overlaps_existing/.test(e.message)?"An existing campaign overlaps these dates. Stop it first or choose non-overlapping dates.":/campaign_price_or_revision_changed/.test(e.message)?"The underlying price changed. Refresh and review the current catalogue.":"The change could not be confirmed. Refresh records before trying again.");}
  finally{lock.current=false;if(alive.current){setBusy(false);setRevision(v=>v+1);}}
 }
 const localToIso=v=>{if(!v)return null;const d=new Date(v);if(!Number.isFinite(d.getTime()))throw Error("Invalid date");return d.toISOString();};
 function schedule(e){e.preventDefault();if(!amountOK||busy)return;try{
  const f=new FormData(e.currentTarget),start=localToIso(String(f.get("start")||"")),end=localToIso(String(f.get("end")||""));
  if(!end||Date.parse(end)<=Math.max(Date.now(),start?Date.parse(start):0))throw Error("Choose an end time after the start time.");
  void run("commercial_test_schedule_template_offer",{p_package:selected.package_id,p_days:selected.days,p_revision:selected.revision,p_title:String(f.get("title")).trim(),p_offer_minor:parsed,p_starts_at:start,p_ends_at:end,p_reason:String(f.get("reason")).trim()});
 }catch(e){setError(e.message);}}
 function stopOffer(e){e.preventDefault();if(!stop||busy)return;const f=new FormData(e.currentTarget);void run("commercial_test_stop_template_offer",{p_campaign:stop.id,p_reason:String(f.get("reason")).trim()});}
 return <section aria-label="Scheduled template offers" className="bhavishya-review-card">
  <div className="bhavishya-section-heading"><div><p className="bhavishya-kicker">TEMPLATE OFFER MANAGER</p><h2>Schedule a promotion</h2><p>First eligible purchase only. No stacking. Regular renewal remains unchanged.</p></div></div>
  <button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>{setError("");setRevision(v=>v+1);}}>Refresh offers</button>
  {error&&<p role="alert" className="bhavishya-error">{error}</p>}{message&&<p role="status">{message}</p>}
  {!data&&!error&&<p role="status">Checking owner access and catalogue…</p>}
  <form onSubmit={schedule}>
   <label>Template &amp; plan<select value={selection} disabled={!data||busy} onChange={e=>{setSelection(e.target.value);setAmount("");}} required>{(data?.catalogue||[]).map(r=><option key={key(r)} value={key(r)}>{label(r.package_id)} · {r.days} days</option>)}</select></label>
   {selected&&<p>Regular {rupees(selected.standard_minor)} · Default first purchase {rupees(selected.first_minor)}</p>}
   <label>Offer name<input name="title" minLength="3" maxLength="80" required disabled={!data||busy}/></label>
   <label>Promotional price (₹)<input type="number" min="500" max={selected?selected.standard_minor/100:undefined} step=".01" value={amount} onChange={e=>setAmount(e.target.value)} required disabled={!data||busy}/></label>
   {amountOK&&<p>Customer pays <strong>{rupees(parsed)}</strong> · Saves {rupees(selected.standard_minor-parsed)} compared with the regular price. Renewal {rupees(selected.standard_minor)}.</p>}
   <label>Starts (optional — blank means now)<input type="datetime-local" name="start" disabled={!data||busy}/></label>
   <label>Ends<input type="datetime-local" name="end" required disabled={!data||busy}/></label>
   <p>Input times use your device time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone}). Saved records are displayed in IST.</p>
   <label>Internal reason<input name="reason" minLength="8" maxLength="500" required disabled={!data||busy}/></label>
   <button className="bhavishya-primary" disabled={busy||!amountOK}>{busy?"Saving…":"Schedule offer"}</button>
  </form>
  <h3>Campaign history</h3><p>Stop an active or future campaign to replace it. Previously submitted orders are unchanged. Unsubmitted changed prices require review. Monthly and Flex campaigns are managed in the short-plan offers section.</p>
  {data?.campaigns.length===0&&<p>No campaigns yet.</p>}
  {(data?.campaigns||[]).map(r=><article className="bhavishya-review-card" key={r.id}><strong>{r.title}</strong><p>{label(r.package_id)} · {r.days} days · {rupees(r.offer_minor)} · {r.status}</p><p>{date(r.starts_at)} → {date(r.ends_at)}</p>{["scheduled","active"].includes(r.status)&&<button className="bhavishya-secondary" type="button" disabled={busy} onClick={()=>setStop(r)}>Stop offer</button>}</article>)}
  {stop&&<form onSubmit={stopOffer}><h3>Stop {stop.title}?</h3><p>New quotes revert to the underlying catalogue. Existing paid access and submitted order records are preserved.</p><label>Reason<input name="reason" minLength="8" maxLength="500" required disabled={busy}/></label><button className="bhavishya-primary" disabled={busy}>Confirm stop</button><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setStop(null)}>Cancel</button></form>}
 </section>;
}

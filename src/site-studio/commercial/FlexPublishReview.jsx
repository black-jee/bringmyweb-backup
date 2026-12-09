import React,{useState,useRef,useEffect} from "react";
import {flexInput,validateFlexReview,validateFlexCatalog,rupeesToMinor} from "./flex-publish-client.js";
const money=v=>(v/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const name=v=>v==="tpl_biostudio_v1"?"BioStudio":"My SkillBridge";
export function FlexPublishReview({client,projectId,draftId,disabled,onChoose=null}){
 const [mode,setMode]=useState("days"),[value,setValue]=useState("6"),[review,setReview]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const sequence=useRef(0);
 useEffect(()=>()=>{sequence.current++;},[]);
 function change(nextMode,nextValue){sequence.current++;setBusy(false);setMode(nextMode);setValue(nextValue);setReview(null);setError("");}
 async function check(e){e.preventDefault();if(busy||disabled)return;const token=++sequence.current;setReview(null);setError("");setBusy(true);
  try{const input=flexInput(mode,value),r=await client.rpc("commercial_test_review_flex",{p_draft:draftId,...input});
   if(r.error)throw Error("Unable to confirm a Flex price. Check your saved website and unresolved payments.");
   const v=validateFlexReview(r.data,{projectId,draftId},input);if(sequence.current===token)setReview(v);
  }catch(e){if(sequence.current===token)setError(e.message);}
  finally{if(sequence.current===token)setBusy(false);}
 }
 return <section className="bmw-billing-message" aria-label="Flex Publish price review">
  <strong>Flex Publish · Pay for the days you need</strong><p>Choose 1–30 consecutive days, or enter your budget. Same saved website. No automatic renewal.</p>
  <p>{onChoose?"Review your duration, then reserve its current server-confirmed price. No payment occurs in this step.":"Price review only — Flex payments are not released."}</p>
  <div className="bmw-checkout-recovery-actions"><button type="button" className="studio-secondary" aria-pressed={mode==="days"} disabled={disabled} onClick={()=>change("days","6")}>By days</button><button type="button" className="studio-secondary" aria-pressed={mode==="budget"} disabled={disabled} onClick={()=>change("budget","100")}>By budget</button></div>
  <form onSubmit={check}><label>{mode==="days"?"Publishing days":"Your budget (₹)"}<input type="number" min={mode==="days"?1:0} max={mode==="days"?30:100000} step={mode==="days"?1:".01"} value={value} required disabled={disabled} onChange={e=>change(mode,e.target.value)}/></label>
   {mode==="days"&&<div className="bmw-checkout-recovery-actions">{[1,2,6,8,15,30].map(d=><button key={d} type="button" className="studio-secondary" aria-pressed={value===String(d)} disabled={disabled} onClick={()=>change("days",String(d))}>{d} days</button>)}</div>}
   <button className="studio-primary" disabled={disabled||busy}>{busy?"Checking…":"Review exact price"}</button>
  </form>
  {error&&<p role="alert">{error}</p>}
  {review&&<div role="status"><p>{name(review.package_id)} · {money(review.daily_minor)} per day</p>{review.days===0?<p>Budget below one day. Minimum: {money(review.minimum_minor)}.</p>:<p><strong>{money(review.due_minor)}</strong> for {review.days} consecutive {review.days===1?"day":"days"}.</p>}{review.unspent_budget_minor!==null&&<p>Unspent budget: {money(review.unspent_budget_minor)}. This is not charged or stored as a balance.</p>}<p>90-day catalogue comparison: {money(review.comparison_90d_minor)}{review.comparison_90d_introductory?" introductory price if eligible":""}. Personal offers are reviewed separately.</p><p>Price revision {review.revision}. {onChoose?"The exact price will be checked again before reservation.":"A new checkout quote will be required after release."}</p>{onChoose&&review.days>0&&<button type="button" className="studio-primary" disabled={disabled||busy} onClick={()=>onChoose(review)}>Choose {review.days} {review.days===1?"day":"days"}</button>}</div>}
 </section>;
}
export function OwnerFlexPrices({client}){
 const [rows,setRows]=useState(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 const lock=useRef(false);
 useEffect(()=>{let live=true;setRows(null);client.rpc("commercial_test_owner_flex_prices").then(r=>{if(r.error)throw Error();if(live)setRows(validateFlexCatalog(r.data));}).catch(()=>{if(live)setMessage("Flex catalogue unavailable; check your owner MFA session.");});return()=>{live=false;};},[client,refresh]);
 async function save(e,row){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setMessage("");
  try{const f=new FormData(e.currentTarget),minor=rupeesToMinor(String(f.get("daily"))),reason=String(f.get("reason")).trim();if(minor<1000||minor>10000||reason.length<8)throw Error("Enter ₹10–₹100 per day and a reason.");
   const r=await client.rpc("commercial_test_owner_revise_flex",{p_package:row.package_id,p_revision:row.revision,p_daily_minor:minor,p_reason:reason});if(r.error)throw Error("Price not confirmed. Refresh to check the current revision.");setMessage("Draft price revision saved. Existing payment records were not changed.");
  }catch(e){setMessage(e.message);}
  finally{lock.current=false;setBusy(false);setRefresh(v=>v+1);}
 }
 return <section><h2>Flex Publish · draft daily prices</h2><p>Owner-controlled draft rates. No payments are enabled by changing these values.</p><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setRefresh(v=>v+1)}>Refresh daily rates</button>{message&&<p role="status">{message}</p>}{rows?.map(row=><form key={row.package_id+":"+row.revision} className="bhavishya-review-card" onSubmit={e=>save(e,row)}><h3>{name(row.package_id)}</h3><label>Daily price (₹)<input name="daily" type="number" min="10" max="100" step=".01" defaultValue={row.daily_minor/100} required disabled={busy}/></label><label>Reason<input name="reason" minLength="8" maxLength="500" required disabled={busy}/></label><p>Current draft revision {row.revision} · 30 days: {money(row.daily_minor*30)}</p><button className="bhavishya-secondary" disabled={busy}>Save draft daily price</button></form>)}</section>;
}

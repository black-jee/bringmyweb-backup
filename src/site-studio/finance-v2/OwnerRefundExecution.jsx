import React,{useEffect,useRef,useState} from "react";
import {finishVerifiedFullRefund,verifyAndFinalizeRefund} from "./simple-refund-orchestration.mjs";
import {refundFinalizationInput,validateFinalizationContext} from "./refund-finalization-model.js";
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
export default function OwnerRefundExecution({row,api,onRefresh}){
 const [form,setForm]=useState(null),[context,setContext]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const lock=useRef(false),live=useRef(false),autoAttempts=useRef(0);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const available=api?.released===true&&api.executionReady!==false&&typeof api.execute==="function"&&typeof api.finalize==="function"&&typeof api.finalizationContext==="function";
 const canSubmit=available&&api.maySubmit!==false&&row.submission_claimed===false&&["approved","processing"].includes(row.status);
 const canRecover=available&&api.mayRecover!==false&&row.submission_claimed===true&&["approved","processing","review_required","reconciling"].includes(row.status);
 const canFinalize=available&&api.isolated!==true&&row.status==="reconciling";
 // Bounded read-only provider recovery while an authorized owner views the queue.
 // Never repeat refund submission; stop when the session/row disappears or after three lookups.
 useEffect(()=>{autoAttempts.current=0;},[row.id]);
 useEffect(()=>{
  if(!canRecover||form||busy||!Number.isSafeInteger(row.approved_minor)||row.approved_minor<100||autoAttempts.current>=3)return;
  let active=true;let timer;const attempt=async()=>{
   if(!active||lock.current)return;
   autoAttempts.current++;lock.current=true;
   try{const result=row.status==="reconciling"?await finishVerifiedFullRefund(api,row.id,row.approved_minor):await verifyAndFinalizeRefund(api,row.id,row.approved_minor);
    if(active&&result.status==="processed"){setNotice("Verified full refund reconciled.");onRefresh();return;}
    if(active&&result.status==="processing"&&autoAttempts.current<3)timer=setTimeout(attempt,15000);
   }finally{lock.current=false;}
  };timer=setTimeout(attempt,5000);
  return()=>{active=false;clearTimeout(timer);};
 },[canRecover,form,busy,api,row.id,row.status,row.approved_minor,onRefresh]);
 function start(action){if(lock.current){setNotice("A verification is in progress. Please check the updated status.");return;}setForm({action,confirmed:false,tax:"",gateway:"",reference:"",reason:"",end:""});setContext(null);setError("");setNotice("");}
 useEffect(()=>{let active=true;if(form?.action!=="finalize")return;
 Promise.resolve().then(()=>api.finalizationContext(row.id)).then(c=>validateFinalizationContext(c,row.id)).then(c=>{if(active)setContext(c);}).catch(()=>{if(active)setError("Verified finalization evidence unavailable. Refresh the refund queue.");});
 return()=>{active=false;};},[api,row.id,form?.action]);
 const input=form?.action==="finalize"&&context?refundFinalizationInput(context,form):null;
 const ready=form?.confirmed===true&&(form.action==="finalize"?canFinalize&&!!input:form.action==="submit-refund"?canSubmit:canRecover);
 async function submit(e){e.preventDefault();if(!ready||lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
 try{
 if(form.action==="finalize"){const r=await api.finalize(input);if(r?.request_id!==row.id||r.status!=="processed"||r.refunded_minor!==context.approved_minor||typeof r.duplicate!=="boolean")throw Error();if(live.current)setNotice("Verified refund reconciled. Commission and validity records updated.");}
 else if(form.action==="recover-refund"){const r=await verifyAndFinalizeRefund(api,row.id,row.approved_minor);if(live.current)setNotice(r.status==="processed"?"Verified refund reconciled.":r.status==="processing"?"Provider verification pending.":"Refund requires further review.");}
 else{const r=await api.execute(row.id,form.action);if(r?.requestId!==row.id||r.moneyConfirmed!==false)throw Error();const result=await verifyAndFinalizeRefund(api,row.id,row.approved_minor);if(live.current)setNotice(result.status==="processed"?"Verified refund reconciled.":"Refund submitted or under review. Do not repeat an uncertain submission.");}
 }catch{if(live.current)setError("Action not confirmed. Refresh status. Do not repeat a provider submission after an uncertain response.");}
 finally{lock.current=false;if(live.current){setBusy(false);setForm(null);onRefresh();}}
 }
 const edit=(k,v)=>setForm(f=>({...f,[k]:v}));
 if(!available||(!canSubmit&&!canRecover&&!canFinalize))return null;
 return <div className="fv2-refund-panel">{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 {!form?<><p>Test Mode only. Verification never issues another refund.</p>{canSubmit&&<button type="button" className="bhavishya-primary" onClick={()=>start("submit-refund")}>Submit approved test refund</button>}{canRecover&&<button type="button" className="bhavishya-secondary" onClick={()=>start("recover-refund")}>Verify original refund</button>}{canFinalize&&<button type="button" className="bhavishya-primary" onClick={()=>start("finalize")}>Finalize adjustments</button>}</>:<form className="fv2-refund-form" onSubmit={submit}>
 <h4>{form.action==="finalize"?"Finalize financial adjustments":form.action==="submit-refund"?"Submit approved test refund":"Verify existing refund"}</h4>
 <p>Approved: {money(row.approved_minor)}. No real money in Test Mode.</p>
 {form.action==="finalize"&&(!context?<p role="status">Checking verified refund evidence…</p>:<>
 <p>Verified cumulative refund: {money(context.cumulative_minor)} of {money(context.captured_minor)}.</p>
 {context.has_settlement?<p>Original paid interval: {context.starts_at} to {context.expires_at} (UTC).</p>:<p>No paid publishing settlement to adjust.</p>}
 {context.has_settlement&&context.full_refund&&<p>Only this payment's paid interval will be removed.</p>}
 {context.has_settlement&&!context.full_refund&&<label>Retained validity end (UTC ISO timestamp, not later than {context.retained_end_limit})<input value={form.end} placeholder="2026-12-31T00:00:00Z" onChange={e=>edit("end",e.target.value)} disabled={busy} required/></label>}
 {context.referred&&<><label>Verified retained sales tax (₹)<input value={form.tax} inputMode="decimal" onChange={e=>edit("tax",e.target.value)} disabled={busy} required/></label><label>Verified retained gateway cost (₹)<input value={form.gateway} inputMode="decimal" onChange={e=>edit("gateway",e.target.value)} disabled={busy} required/></label><label>Cost evidence reference<input value={form.reference} maxLength={180} onChange={e=>edit("reference",e.target.value)} disabled={busy} required/></label></>}
 <label>Reconciliation explanation<textarea rows={3} value={form.reason} maxLength={1000} onChange={e=>edit("reason",e.target.value)} disabled={busy} required/></label></>)}
 <label><input type="checkbox" checked={form.confirmed} disabled={busy} onChange={e=>edit("confirmed",e.target.checked)}/> I confirm the exact Test Mode action and reviewed evidence.</label>
 <button type="submit" className="bhavishya-primary" disabled={busy||!ready}>{busy?"Checking…":"Confirm action"}</button><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setForm(null)}>Cancel</button>
 </form>}</div>;
}

import OwnerRefundExecution from "./OwnerRefundExecution.jsx";
import {decideAndStartRefund} from "./simple-refund-orchestration.mjs";
import React,{useEffect,useId,useRef,useState} from "react";
import {CheckCircle2,Clock3,AlertCircle} from "lucide-react";
import {passDate} from "./publishing-pass-model.js";
import {refundReasons,refundStatuses,refundId,validateRefundTracking,validateRefundOwnerRows,supportRefundRequestInput,refundDecisionInput,refundRequestAvailability} from "./refund-ui-model.js";
import "./refund-ui.css";
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const date=v=>new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"});
// Inactive unless the host passes an explicitly released authenticated adapter.
// Never accept provider IDs, gateway credentials or client-generated refund amounts.
export function CustomerRefundPanel({order,api,disabled=false,billingView=false}){
 const [open,setOpen]=useState(false),[rows,setRows]=useState(null),[reason,setReason]=useState("technical_failure"),[details,setDetails]=useState(""),[mobile,setMobile]=useState(""),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const lock=useRef(false),attempt=useRef(null),alive=useRef(false),field=useId();
 const ready=api?.released===true&&refundId(order?.id)&&typeof api.list==="function"&&typeof api.request==="function";
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{if(!open||!ready)return;let active=true;setRows(null);setError("");Promise.resolve().then(()=>api.list(order.id)).then(validateRefundTracking).then(v=>{if(active)setRows(v);}).catch(()=>{if(active)setError("Refund history unavailable. Refresh before submitting.");});return()=>{active=false;};},[api,order?.id,open,revision,ready]);
 if(!ready)return null;
 const input=supportRefundRequestInput(reason,details,mobile);
 const hasOpen=rows?.some(r=>!["processed","rejected"].includes(r.status));
 const availability=refundRequestAvailability(order,rows);
 async function submit(e){e.preventDefault();if(!input||!rows||hasOpen||availability!=="available"||disabled||lock.current)return;
  if(attempt.current&&JSON.stringify(attempt.current.input)!==JSON.stringify(input)){setError("An earlier submission is unconfirmed. Retry the original details or refresh the history.");return;}
  lock.current=true;setBusy(true);setError("");setNotice("");
  try{
   if(!attempt.current)attempt.current={key:crypto.randomUUID(),input};
   const r=await api.request({order_id:order.id,request_key:attempt.current.key,...attempt.current.input});
   if(!refundId(r?.request_id)||!["requested","approved","rejected","processed"].includes(r.status))throw Error();
   attempt.current=null;if(alive.current){setNotice("Request recorded. A refund is not guaranteed until approved and verified.");setDetails("");setMobile("");setRevision(v=>v+1);}
  }catch{if(alive.current){setError("Submission not confirmed. Refresh history or retry the same request.");}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <div className="fv2-refund-panel">
 <button type="button" className="studio-secondary" aria-expanded={open} disabled={disabled||busy} onClick={()=>setOpen(v=>!v)}>{open?"Close refund details":"Refund options & status"}</button>
 {open&&<><h3>Refunds for this payment</h3><p>Submit within 72 hours of verified payment for standard review. Later requests may be approved as an exception. Duplicate charges, service failures and applicable consumer rights remain reviewable.</p>
 {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 {rows===null&&!error&&<p role="status">Checking refund history…</p>}
 {rows?.map(r=><article className="fv2-refund-record" key={r.id}>{billingView?<ol className="bmw-refund-timeline" aria-label="Recorded refund progress"><li><CheckCircle2 size={18} aria-hidden="true"/><div><strong>Request recorded</strong><span>{passDate(r.requested_at)?.day} · {passDate(r.requested_at)?.time}</span></div></li><li className={"refund-step-"+r.status}>{r.status==="processed"?<CheckCircle2 size={18} aria-hidden="true"/>:r.status==="rejected"||r.status==="review_required"?<AlertCircle size={18} aria-hidden="true"/>:<Clock3 size={18} aria-hidden="true"/>}<div><strong>{refundStatuses[r.status]}</strong><span>Current recorded status</span></div></li></ol>:<strong>{refundStatuses[r.status]}</strong>}<span>{refundReasons[r.reason]}{billingView?"":" · "+date(r.requested_at)}</span>{r.approved_minor!==null&&r.approved_minor>0&&<span>Approved amount: {money(r.approved_minor)}</span>}{r.status==="processed"&&<small>Your payment provider may take additional time to credit the amount.</small>}</article>)}
 {rows&&!hasOpen&&availability==="available"&&<form onSubmit={submit} className="fv2-refund-form"><label htmlFor={field}>Reason</label><select id={field} value={reason} disabled={busy||disabled||!!attempt.current} onChange={e=>setReason(e.target.value)}>{Object.entries(refundReasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <label>Mobile number<input type="tel" autoComplete="tel" inputMode="tel" required maxLength={24} value={mobile} disabled={busy||disabled||!!attempt.current} onChange={e=>setMobile(e.target.value)} placeholder="Enter your contact number"/></label><label>Reason details<textarea required rows={3} minLength={5} maxLength={2000} value={details} disabled={busy||disabled||!!attempt.current} onChange={e=>setDetails(e.target.value)}/></label><small>Do not include passwords, OTPs, or card details.</small><button type="submit" className="studio-primary" disabled={!input||busy||disabled}>{busy?"Submitting…":attempt.current?"Retry same request":"Request refund"}</button></form>}
 {rows&&!hasOpen&&availability==="exhausted"&&<p role="status">This payment has already been fully refunded. No further refundable balance remains.</p>}
 {rows&&!hasOpen&&availability==="review"&&<p role="status">Refund balance requires verification. Contact support about this payment before submitting another request.</p>}
 {hasOpen&&<p role="status">An existing refund request is being reviewed. No duplicate request is needed.</p>}
 <button type="button" className="studio-secondary" disabled={busy} onClick={()=>setRevision(v=>v+1)}>Refresh refund status</button></>}
 </div>;
}
export function OwnerRefundPanel({api,onQueueChange}){
 const [rows,setRows]=useState(null),[reload,setReload]=useState(0),[offset,setOffset]=useState(0),[form,setForm]=useState(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const [scope,setScope]=useState(null);
 const lock=useRef(false),alive=useRef(false);
 const ready=api?.released===true&&typeof api.queue==="function"&&typeof api.decide==="function";
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{if(!ready)return;let active=true;setRows(null);setScope(null);setError("");Promise.all([Promise.resolve().then(()=>api.queue({limit:50,offset})).then(validateRefundOwnerRows),typeof api.isolatedScope==="function"?api.isolatedScope():null]).then(([v,s])=>{if(active){setRows(v);setScope(s);}}).catch(()=>{if(active)setError("Refund queue unavailable. Verify your owner session and refresh.");});return()=>{active=false;};},[ready,api,reload,offset]);
 if(!ready)return null;
 const rowApi=row=>api.executionReady!==false?api:api.forRequest?.(row,scope)??null;
 const formApi=form?rowApi(form.row):null;
 const input=form?refundDecisionInput(form.decision,form.amount,form.row.remaining_minor,form.reason,form.confirmed):null;
 function start(row,decision){const selected=rowApi(row);if(!selected||selected.mayDecide===false)return;setForm({row,decision,amount:(row.remaining_minor/100).toFixed(2),reason:"",confirmed:false});setNotice("");setError("");}
 function change(k,v){setForm(x=>({...x,[k]:v}));}
 async function submit(e){e.preventDefault();if(!formApi||formApi.mayDecide===false||!input||lock.current)return;lock.current=true;setBusy(true);setError("");
 try{const r=await decideAndStartRefund(formApi,form.row,input);if(alive.current)setNotice(r.status==="rejected"?"Rejection recorded.":r.status==="processed"?"Verified refund processed and records reconciled.":r.status==="processing"?"Refund approved. Provider verification is pending.":"Refund approved. Check the request status before taking any further action.");}
 catch{if(alive.current)setError("Decision not confirmed. Check the refreshed request before retrying.");}
 finally{lock.current=false;if(alive.current){setBusy(false);setForm(null);setReload(v=>v+1);onQueueChange?.();}}
 }
 return <section className="bmw-money-owner fv2-refund-owner" aria-label="Refund management"><header><h2>Refund management</h2><p>Approve or reject requests. Approval starts secure Test Mode refund processing; only verified provider evidence confirms a processed refund.</p></header>
 {api.executionReady===false&&<p role="status">{scope?"Only the specifically authorized ₹249 Test Mode request can be processed. All other refunds remain locked.":"Requests can be recorded and reviewed. Approval and provider refund execution are temporarily locked while payment processing is verified."}</p>}
 {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}{rows===null&&!error&&<p role="status">Loading refunds…</p>}
 {form?<form className="bhavishya-review-card fv2-refund-form" onSubmit={submit}><h3>{form.row.plan_label}</h3><p>Remaining refundable amount: {money(form.row.remaining_minor)}</p><p>{refundReasons[form.row.reason]} · {form.row.policy_version==="legacy-manual-review"?"Historical purchase · manual review":form.row.within_window?"Within standard window":"After standard window"}</p><label>Decision<select value={form.decision} disabled={busy} onChange={e=>change("decision",e.target.value)}><option value="approved">Approve refund</option><option value="rejected">Reject request</option></select></label>{form.decision==="approved"&&<label>Refund amount (₹)<input inputMode="decimal" value={form.amount} disabled={busy||formApi?.isolated===true} onChange={e=>change("amount",e.target.value)}/></label>}<label>Decision explanation<textarea rows={3} required minLength={8} maxLength={1000} value={form.reason} disabled={busy} onChange={e=>change("reason",e.target.value)}/></label><label><input type="checkbox" checked={form.confirmed} disabled={busy} onChange={e=>change("confirmed",e.target.checked)}/> I reviewed the evidence and the amount.</label><button className="bhavishya-primary" type="submit" disabled={busy||!input}>{busy?"Processing…":form.decision==="rejected"?"Reject request":"Approve refund"}</button><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setForm(null)}>Back to refunds</button></form>:<>
 {rows?.length===0&&<p>No refund requests in this view.</p>}
 {rows?.map(r=><article key={r.id} className="bhavishya-review-card fv2-refund-record"><h3>{r.plan_label}</h3><strong>{refundStatuses[r.status]}</strong><p>{refundReasons[r.reason]} · {date(r.requested_at)}</p><p>{r.details}</p><p>Mobile: {r.mobile_number??"Not recorded (older request)"}</p>{r.capture_recorded_at&&<p>Payment verified: {date(r.capture_recorded_at)}</p>}<p>Captured {money(r.captured_minor)} · Remaining {money(r.remaining_minor)}</p><p>{r.policy_version==="legacy-manual-review"?"Historical purchase · manual review":r.within_window?"Within 72-hour window":"Late exception review"}{r.approved_minor!==null?" · Approved "+money(r.approved_minor):""}</p>{r.status==="under_review"&&rowApi(r)&&rowApi(r).mayDecide!==false&&<button type="button" className="bhavishya-primary" onClick={()=>start(r,"approved")}>{r.within_window?"Approve refund":"Approve exception"}</button>}{r.status==="under_review"&&rowApi(r)&&rowApi(r).mayDecide!==false&&<button type="button" className="bhavishya-secondary" onClick={()=>start(r,"rejected")}>Reject request</button>}<OwnerRefundExecution row={r} api={rowApi(r)} onRefresh={()=>{setReload(v=>v+1);onQueueChange?.();}}/></article>)}
 <div className="bmw-money-owner-nav"><button type="button" disabled={offset===0||!rows} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Previous</button><button type="button" disabled={!rows||rows.length!==50} onClick={()=>setOffset(v=>v+50)}>Next</button><button type="button" onClick={()=>{setReload(v=>v+1);onQueueChange?.();}}>Refresh refunds</button></div></>}
 </section>;
}

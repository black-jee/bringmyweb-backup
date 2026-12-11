import {useRefundApi} from "./useRefundApi.js";
import {OwnerRefundPanel} from "./RefundPanels.jsx";
import React,{useEffect,useId,useRef,useState} from "react";
const labels={dispute_review:"Dispute review",provider_review:"Provider evidence review",captured_pending_publication:"Captured — publication pending",provider_order_uncertain:"Uncertain provider order",payment_pending:"Payment pending"};
const decisions={investigating:"Investigating",provider_followup:"Provider follow-up",retain_hold:"Retain financial hold",escalate:"Escalate for review"};
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const nonneg=v=>Number.isSafeInteger(v)&&v>=0;
const fingerprint=v=>typeof v==="string"&&/^[a-f0-9]{32}$/.test(v);
const money=v=>v==null?"Not recorded":(v/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const validNote=n=>n===null||!!n&&Number.isSafeInteger(n.revision)&&n.revision>0&&Object.hasOwn(decisions,n.decision)&&fingerprint(n.evidence_fingerprint)&&typeof n.reference==="string"&&typeof n.reason==="string";
const validResolution=r=>r==null||typeof r.resolved==="boolean"&&nonneg(r.revision)&&(r.token===null||fingerprint(r.token))&&(!r.resolved||r.token!==null);
const validRow=r=>uuid(r?.order_id)&&uuid(r.project_id)&&typeof r.plan_label==="string"&&Object.hasOwn(labels,r.status)&&r.payment_mode==="test"&&r.hold_release_available===false&&typeof r.account_hold==="boolean"&&typeof r.settled==="boolean"&&fingerprint(r.evidence_fingerprint)&&nonneg(r.amount_minor)&&(r.captured_minor===null||nonneg(r.captured_minor))&&["refund_count","refunded_minor","dispute_count","pending_dispute_count","observation_count"].every(k=>nonneg(r[k]))&&validNote(r.latest_review)&&validResolution(r.abandonment_resolution);
export default function FinanceReviewCentre({client,refundApi=null,showRefundQueue=true}){
 const discoveredRefundApi=useRefundApi(client);
 const activeRefundApi=refundApi??discoveredRefundApi;
 const [rows,setRows]=useState(null),[offset,setOffset]=useState(0),[reload,setReload]=useState(0),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const alive=useRef(false),lock=useRef(false),decisionId=useId();
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);setRows(null);
 (async()=>{try{const {data,error}=await client.rpc("finance_v2_owner_review_queue",{p_limit:50,p_offset:offset}).abortSignal(ctrl.signal);if(error||!Array.isArray(data)||data.length>50||data.some(r=>!validRow(r)))throw Error();if(active)setRows(data);}catch{if(active)setError("Review queue unavailable. Verify your owner session and refresh.");}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);ctrl.abort();};},[client,offset,reload]);
 function start(row,resolve=false){setNotice("");setError("");setForm({row,resolve,confirmed:false,decision:"investigating",reference:"",reason:""});}
 const ready=!!form&&form.reason.trim().length>=8&&form.reason.trim().length<=500&&(form.resolve?form.confirmed&&fingerprint(form.row.abandonment_resolution?.token)&&!form.row.abandonment_resolution.resolved:Object.hasOwn(decisions,form.decision)&&form.reference.trim().length>=5&&form.reference.trim().length<=180);
 async function submit(e){e.preventDefault();if(!ready||lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
 try{const {row,decision,reference,reason}=form;
 if(form.resolve){
 const proof=row.abandonment_resolution;
 const {data,error}=await client.rpc("finance_v2_owner_abandonment_resolution",{p_order:row.order_id,p_expected_revision:proof.revision,p_expected_token:proof.token,p_reason:reason.trim()});
 if(error)throw error;
 if(data?.order_id!==row.order_id||data.revision!==proof.revision+1||data.resolved!==true||typeof data.account_hold!=="boolean")throw Error();
 if(alive.current)setNotice(data.account_hold?"Full refund resolution recorded. Other financial holds remain active.":"Full refund resolution recorded. No remaining account-level hold was reported.");
 }else{
 const revision=row.latest_review?.revision||0;
 const {data,error}=await client.rpc("finance_v2_owner_record_review_note",{p_order:row.order_id,p_expected_revision:revision,p_fingerprint:row.evidence_fingerprint,p_decision:decision,p_reference:reference.trim(),p_reason:reason.trim()});
 if(error)throw error;
 if(data?.order_id!==row.order_id||data.revision!==revision+1||data.evidence_fingerprint!==row.evidence_fingerprint||data.decision!==decision||data.hold_release_available!==false)throw Error();
 if(alive.current)setNotice("Review note saved. Financial holds remain unchanged.");
 }
 }catch(e){if(alive.current)setError(e?.code==="40001"?"Evidence or review revision changed. Reopen the refreshed case before saving.":"Review note not confirmed. Check the refreshed case before retrying.");}
 finally{lock.current=false;if(alive.current){setForm(null);setBusy(false);setReload(n=>n+1);}}
 }
 const change=(k,v)=>setForm(old=>({...old,[k]:v}));
 return <section className="bmw-money-owner" aria-label="Financial Review Centre"><header><h2>Financial Review Centre</h2><p>Testing001 · Inspect payment evidence and record investigation decisions. Ordinary review notes cannot release holds. Only an independently verified full refund on an abandoned, never fulfilled order may be resolved when the dedicated control is available. No refunds or money transfers are initiated here.</p></header>
 <div className="bmw-money-owner-nav"><button type="button" disabled={busy} onClick={()=>{setError("");setNotice("");setForm(null);setReload(n=>n+1);}}>Refresh cases</button></div>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{!rows&&!error&&<p role="status">Loading financial cases…</p>}
 {form?<form className="bhavishya-review-card" onSubmit={submit}><h3>{form.resolve?"Resolve verified full refund":"Record investigation note"}</h3><p>{labels[form.row.status]} · {form.row.plan_label}</p><p>Order: {form.row.order_id}</p><p>Evidence fingerprint: {form.row.evidence_fingerprint}</p>{form.resolve?<><p>The server will recheck the exact full-refund evidence and all independent financial restrictions before recording this decision.</p><label><input type="checkbox" checked={form.confirmed} disabled={busy} onChange={e=>change("confirmed",e.target.checked)}/> I verified this abandoned payment was fully refunded. No new refund is being issued.</label></>:<><label htmlFor={decisionId}>Review decision</label><select id={decisionId} value={form.decision} disabled={busy} onChange={e=>change("decision",e.target.value)}>{Object.entries(decisions).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select><label>Evidence reference<input required minLength={5} maxLength={180} value={form.reference} disabled={busy} onChange={e=>change("reference",e.target.value)}/></label></>}<label>Investigation reason<textarea required minLength={8} maxLength={500} value={form.reason} disabled={busy} onChange={e=>change("reason",e.target.value)}/></label><button className="bhavishya-primary" disabled={busy||!ready}>{busy?"Saving…":form.resolve?"Confirm refund resolution":"Save review note"}</button><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setForm(null)}>Back to cases</button></form>:<>
 {rows?.length===0&&<p>No Finance V2 payment cases require review.</p>}
 {rows?.map(r=><article key={r.order_id} className="bhavishya-review-card"><h3>{labels[r.status]}</h3><p>{r.plan_label} · {r.package_id==="tpl_biostudio_v1"?"BioStudio":r.package_id==="tpl_skillbridge_education_v1"?"My SkillBridge":"Template"}</p><p>Order: {r.order_id}</p><p>Expected {money(r.amount_minor)} · Captured {money(r.captured_minor)} · Recorded refunds {money(r.refunded_minor)}</p><p>Publication: {r.settled?"Settled":"Not settled"} · Account hold: {r.account_hold?"Active":"No locally recorded hold"}</p><p>Refund records: {r.refund_count} · Dispute events: {r.dispute_count} · Staged events: {r.pending_dispute_count} · Provider observations: {r.observation_count}</p>{r.provider_order_id&&<p>Razorpay order: {r.provider_order_id}</p>}{r.provider_payment_id&&<p>Razorpay payment: {r.provider_payment_id}</p>}{r.latest_review&&<><p>Latest note #{r.latest_review.revision} · {decisions[r.latest_review.decision]}</p><p>{r.latest_review.reference}: {r.latest_review.reason}</p>{r.latest_review.evidence_fingerprint!==r.evidence_fingerprint&&<p role="status">New evidence received since last review.</p>}</>}<button type="button" className="bhavishya-primary" onClick={()=>start(r)}>Review case</button>{r.abandonment_resolution?.resolved?<p>Abandoned order refund resolved. Other holds are independent.</p>:fingerprint(r.abandonment_resolution?.token)?<button type="button" className="bhavishya-secondary" onClick={()=>start(r,true)}>Resolve verified full refund</button>:r.abandonment_resolution?<p>Full-refund resolution unavailable until all required evidence is verified.</p>:null}</article>)}
 <div className="bmw-money-owner-nav"><button type="button" disabled={offset===0||!rows} onClick={()=>setOffset(n=>Math.max(0,n-50))}>Previous</button><button type="button" disabled={!rows||rows.length!==50} onClick={()=>setOffset(n=>n+50)}>Next</button></div></>}
 {showRefundQueue&&activeRefundApi?.released===true&&<OwnerRefundPanel api={activeRefundApi}/>}
 </section>;
}

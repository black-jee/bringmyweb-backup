import {groupHistory,paymentGroups,paymentAmountPresentation,paymentGroup} from "./billing-history-presentation.js";
import {passDate} from "./publishing-pass-model.js";
import {billingSiteIdentity,billingScopeMatches} from "./billing-website-focus.js";
import {billingHistoryRowVisible,billingHistoryNeedsAttention} from "./billing-transaction-view.js";
import {validateRefundPaymentHistory} from "./refund-payment-history-model.js";
import RefundNotifications from "./RefundNotifications.jsx";
import {useRefundApi} from "./useRefundApi.js";
import {CustomerRefundPanel} from "./RefundPanels.jsx";
import PaymentDocuments from "./PaymentDocuments.jsx";
import React,{useEffect,useRef,useState} from "react";
import "./finance-v2-publish.css";
const refundHistorySelected=import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co"&&import.meta.env.VITE_FINANCE_V2_REFUNDS_ENABLED==="true";
const labels={reserved:"Not started",cancelled:"Cancelled",abandoned:"Checkout abandoned",late_payment_review:"Late payment received · review required",refunded_abandoned:"Abandoned payment · refund verified",reconciliation_required:"Check payment status",payment_pending:"Payment pending",captured_pending:"Payment received · publishing pending",fulfilled:"Payment verified"};
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const time=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const date=v=>new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"});
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export function validateFinanceHistory(data,projectId){
 if(!data||data.currency!=="INR"||data.mode!=="test"||typeof data.has_more!=="boolean"||!Array.isArray(data.rows)||data.rows.length>50)throw Error("history");
 const ids=new Set();
 for(const r of data.rows){
  if(!r||!uuid(r.id)||ids.has(r.id)||!uuid(r.project_id)||(projectId&&r.project_id!==projectId)||!Object.hasOwn(labels,r.status)||typeof r.label!=="string"||!Number.isSafeInteger(r.days)||r.days<1||r.days>3650||!Number.isSafeInteger(r.amount_minor)||r.amount_minor<1000||r.amount_minor>10000000||r.currency!=="INR"||r.payment_mode!=="test"||!time(r.created_at))throw Error("record");
  if(r.status==="fulfilled"?(!time(r.starts_at)||!time(r.expires_at)||!time(r.capture_recorded_at)||Date.parse(r.expires_at)-Date.parse(r.starts_at)!==r.days*86400000):(r.starts_at!==null||r.expires_at!==null))throw Error("period");
  if(["captured_pending","late_payment_review","refunded_abandoned"].includes(r.status)&&!time(r.capture_recorded_at))throw Error("capture");
  ids.add(r.id);
 }
 return data;
}
function BillingHistoryDetails({enabled,label,children,hidden=false}){
 return enabled?<details className="bmw-billing-disclosure" hidden={hidden} style={hidden?{display:"none"}:undefined}><summary>{label}</summary><div className="bmw-billing-disclosure-body">{children}</div></details>:<>{children}</>;
}
export default function FinanceHistory({client,projectId=null,sites=[],disabled=false,onRecover,onManage,refundApi=null,refundOnly=false,billingView=false,billingScope,onBillingScopeAll,onAttention,attentionRequest=0,passMode=false,tabRequest,onHistoryUnavailable}){
 const [billingTab,setBillingTab]=useState("payments");
 const discoveredRefundApi=useRefundApi(client);
 const activeRefundApi=refundApi??discoveredRefundApi;
 const refundableStatus=r=>["fulfilled","captured_pending","late_payment_review"].includes(r.status);
 const [state,setState]=useState(null),[error,setError]=useState(false),[revision,setRevision]=useState(0),[cancelling,setCancelling]=useState(null),[notice,setNotice]=useState("");
 const [filter,setFilter]=useState("all"),[website,setWebsite]=useState("all"),[sort,setSort]=useState("newest");
 const live=useRef(false),cancelLock=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 // A reserved history row has no provider order in the authoritative history model.
 // The server still rechecks ownership and provider claim under the account lock.
 async function cancelUnstarted(row){
  if(disabled||cancelLock.current||row.status!=="reserved"||!state?.rows.some(r=>r.id===row.id&&r.project_id===row.project_id&&r.status==="reserved")||(projectId&&row.project_id!==projectId))return;
  cancelLock.current=true;setCancelling(row.id);setNotice("");
  try{
   const r=await client.rpc("finance_v2_cancel_unstarted",{p_order:row.id});
   if(r.error||r.data!==true)throw Error("cancel not confirmed");
   if(live.current)setNotice("Unstarted checkout cancelled. You can choose a new plan.");
  }catch{if(live.current)setNotice("Cancellation could not be confirmed. Check the original order before making another payment.");}
  finally{cancelLock.current=false;if(live.current){setCancelling(null);setRevision(v=>v+1);}}
 }
 useEffect(()=>{let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);setState(null);setError(false);
 (async()=>{try{const query=refundHistorySelected?client.rpc("finance_v2_my_refund_payment_history",{p_project:projectId}):client.rpc("finance_v2_my_history",{p_project:projectId});const r=await query.abortSignal(controller.signal);if(r.error)throw r.error;const data=validateFinanceHistory(r.data,projectId);if(refundHistorySelected)validateRefundPaymentHistory(data);if(active)setState(data);}catch{if(active)setError(true);}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,projectId,revision]);
 const visibleRows=state?.rows.filter(r=>!refundOnly||refundableStatus(r))??[];
 const websiteIds=[...new Set(visibleRows.map(r=>r.project_id))];
 const siteName=id=>sites.find(s=>s.id===id)?.name||"Saved website · "+id.slice(-6);
 const focused=billingView&&!refundOnly&&!projectId&&billingScope!==undefined;
 const effectiveWebsite=focused?billingScope:websiteIds.includes(website)?website:"all";
 const grouped=groupHistory(visibleRows,{filter:refundOnly?"all":filter,website:refundOnly?"all":effectiveWebsite,order:sort});
 const compact=billingView&&!refundOnly&&!projectId;
 // Keep the same mounted row and refund form when a tab or filter changes.
 const renderGroups=compact?groupHistory(visibleRows,{order:sort}).visible:grouped.visible;
 const showRow=row=>!compact||(!focused||billingScopeMatches(row,billingScope))&&billingHistoryRowVisible(row,{tab:billingTab,filter,website:effectiveWebsite,refundEvidence:refundHistorySelected});
 const attention=compact&&billingHistoryNeedsAttention(visibleRows);
 const matches=compact?visibleRows.filter(showRow).length:grouped.visible.reduce((n,g)=>n+g.rows.length,0);
 const showPayments=()=>{setBillingTab("payments");setFilter("all");setWebsite("all");if(focused)onBillingScopeAll?.(true);};
 const attentionCount=focused?visibleRows.filter(row=>paymentGroup(row)==="attention").length:0;
 useEffect(()=>{if(focused)onAttention?.(attentionCount);},[focused,onAttention,attentionCount]);
 useEffect(()=>{if(focused)setFilter("all");},[focused,billingScope]);
 useEffect(()=>{if(focused&&attentionRequest>0){setBillingTab("payments");setFilter("all");}},[focused,attentionRequest]);
 useEffect(()=>{if(passMode&&tabRequest?.sequence){setBillingTab(tabRequest.tab==="refunds"?"refunds":"payments");setFilter("all");}},[passMode,tabRequest]);
 useEffect(()=>{if(passMode)onHistoryUnavailable?.(error);},[passMode,onHistoryUnavailable,error,state]);
 const historyLoading=state===null&&!error;
 const displayDate=value=>{const x=passMode?passDate(value):null;return x?x.day+" · "+x.time:date(value);};
 if(refundOnly&&activeRefundApi?.released!==true)return <p role="status">Refund requests are temporarily paused. In Help & Feedback, choose Ask a question or send feedback, then Billing question, to record your payment concern.</p>;
 return <section className="fv2-card fv2-history" aria-label="Finance V2 payment history"><header className="fv2-section-heading"><h2>{passMode?(billingTab==="refunds"?"Refunds":"Payment history"):compact?"Transactions":refundOnly?"Choose a payment for refund":"Payment history"}</h2><p>{passMode?(billingTab==="refunds"?"Review requests and verified payments.":"Review purchases, receipts and payment status."):compact?"Your payments and refund activity.":refundOnly?"Select a verified payment to request a refund or check its status.":projectId?"Payments and publishing periods for this website.":"Payments and publishing periods across your websites."}</p></header>
 {refundOnly&&activeRefundApi?.executionReady===false&&<p role="status" className="fv2-info">You can submit a refund request now. Its submission time is recorded; approval and payment processing are temporarily paused.</p>}
 {notice&&<p role="status" className="fv2-info">{notice}</p>}
 {focused&&<div className="bmw-billing-scope"><span>{billingScope==="all"?"All websites":billingSiteIdentity(sites.find(s=>s.id===billingScope),billingScope).label}</span>{(!passMode&&sites.length>0||passMode&&billingScope!=="all")&&<button type="button" className="studio-secondary" onClick={()=>{onBillingScopeAll?.(billingScope!=="all");setFilter("all");}}>{billingScope==="all"?"Selected website":"All websites"}</button>}</div>}
 {compact&&<><div className="bmw-billing-tabs" role="group" aria-label="Transaction view">
 <button type="button" aria-pressed={billingTab==="payments"} onClick={()=>setBillingTab("payments")}>Payments</button>
 <button type="button" aria-pressed={billingTab==="refunds"} onClick={()=>setBillingTab("refunds")}>Refunds</button>
 </div>
 {attention&&(billingTab==="refunds"||filter!=="all"||effectiveWebsite!=="all")&&<p className="fv2-info">Some payments need attention. <button className="studio-secondary" type="button" onClick={showPayments}>View all payments</button></p>}
 {billingTab==="refunds"&&<div className="bmw-billing-refund-intro"><p>Choose a payment to request a refund or check its status. A listed payment does not mean a refund has been requested.</p>
 {activeRefundApi?.released!==true?<p role="status">Refund requests are not currently confirmed as available. Use existing payment support if needed.</p>:activeRefundApi.executionReady===false?<p role="status">Requests can be recorded. Approval and refund processing are temporarily paused.</p>:null}</div>}</>}
 {!refundOnly&&state&&!error&&visibleRows.length>0&&<BillingHistoryDetails enabled={compact} label="Filter and sort" hidden={compact&&billingTab==="refunds"}><div className="fv2-billing-controls">
  <div className="fv2-billing-filters" role="group" aria-label="Filter payment records">
   {[{id:"all",label:"All payments"},...paymentGroups].map(g=><button key={g.id} type="button" className={"fv2-billing-filter"+(filter===g.id?" is-active":"")} aria-pressed={filter===g.id} onClick={()=>setFilter(g.id)}>{g.label} <span>{g.id==="all"?grouped.count:grouped.groups.find(x=>x.id===g.id).rows.length}</span></button>)}
  </div>
  <div className="fv2-billing-selects">{!projectId&&!focused&&<label>Website<select aria-label="Website" value={effectiveWebsite} onChange={e=>setWebsite(e.target.value)}><option value="all">All websites</option>{websiteIds.map(id=><option key={id} value={id}>{siteName(id)}</option>)}</select></label>}
  <label>Sort by date<select aria-label="Sort by date" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label></div>
  <p className="fv2-billing-results" role="status">{grouped.visible.reduce((n,g)=>n+g.rows.length,0)} of {grouped.count} loaded records{state.has_more?" · latest 50 only":""}</p>
 </div></BillingHistoryDetails>}
 {compact&&state&&!error&&visibleRows.length>0&&matches===0&&<div className="fv2-empty"><strong>{focused&&billingScope!=="all"&&filter==="all"?(billingTab==="refunds"?"No refund payments for this website":"No payments for this website"):billingTab==="refunds"?"No matching refund payments":"No matching payments"}</strong><p>{billingTab==="refunds"?"No captured payments or refund evidence in the loaded records.":"Choose another status or website."}</p><button type="button" className="studio-secondary" onClick={showPayments}>Show all payments</button></div>}
 {error?compact?<div className="bmw-billing-history-error" role="alert"><strong>Payment history unavailable</strong><p>Refresh your history before relying on these records or paying again.</p></div>:<p role="alert">Payment history unavailable. Refresh before relying on this information.</p>:state===null?compact?<div className="bmw-billing-loading" role="status"><span aria-hidden="true" className="bmw-billing-skeleton"/><p>Checking payment history…</p></div>:<p role="status">Checking payment history…</p>:visibleRows.length===0?<div className="fv2-empty"><strong>{refundOnly||compact&&billingTab==="refunds"?"No verified payments found":"No orders yet"}</strong><p>{refundOnly||compact&&billingTab==="refunds"?"Only captured payments can be reviewed for refunds.":"Your publishing purchases will appear here."}</p></div>:!compact&&grouped.visible.length===0?<div className="fv2-empty"><strong>No matching payments</strong><p>Choose another status or website.</p><button type="button" className="studio-secondary" onClick={()=>{setFilter("all");setWebsite("all");}}>Show all payments</button></div>:renderGroups.map(group=><section key={group.id} className="fv2-billing-group" aria-label={group.label} hidden={compact&&!group.rows.some(showRow)} style={compact&&!group.rows.some(showRow)?{display:"none"}:undefined}>{!refundOnly&&<header className="fv2-billing-group-heading"><h3>{group.label} <span>{compact?group.rows.filter(showRow).length:group.rows.length}</span></h3>{(!compact||group.id==="attention")&&<p>{group.description}</p>}</header>}{group.rows.map(row=>{
  const site=sites.find(s=>s.id===row.project_id),recover=["reserved","reconciliation_required","payment_pending","captured_pending"].includes(row.status);
  const amount=paymentAmountPresentation(row,refundHistorySelected);
  const refundLabel=row.refund_state==="full"?"Full refund verified":row.refund_state==="partial"?"Partial refund verified":row.refund_state==="review_required"?"Refund evidence needs review":null;
  return <article className={"fv2-history-record fv2-billing-transaction group-"+group.id} key={row.id} hidden={compact&&!showRow(row)} style={compact&&!showRow(row)?{display:"none"}:undefined}>
  <div className="fv2-billing-transaction-head"><div className="fv2-billing-identity"><span className="fv2-billing-site">{focused?billingSiteIdentity(site,row.project_id).label:siteName(row.project_id)}</span><b>{row.label}</b><small>{row.days} {row.days===1?"day":"days"} · Order placed <time dateTime={row.created_at}>{displayDate(row.created_at)}</time></small></div>
  <div className="fv2-billing-amount"><strong>{amount.amount===null?"Under review":money(amount.amount)}</strong><small>{amount.label}</small></div></div>
  <div className="fv2-history-meta"><span className={"fv2-history-status status-"+(refundLabel?row.refund_state:row.status)}>{refundLabel||labels[row.status]}</span>{refundLabel&&row.status!=="fulfilled"&&<small>{labels[row.status]}</small>}{!compact&&row.capture_recorded_at&&<small>Capture recorded <time dateTime={row.capture_recorded_at}>{displayDate(row.capture_recorded_at)}</time></small>}</div><BillingHistoryDetails enabled={compact} label="Payment details">{compact&&<div className="bmw-billing-transaction-details"><p>Original order amount: {money(row.amount_minor)}</p>{row.capture_recorded_at&&<p>Capture recorded <time dateTime={row.capture_recorded_at}>{displayDate(row.capture_recorded_at)}</time></p>}</div>}{row.status==="fulfilled"&&<div className="fv2-period fv2-billing-period"><div><span>Original start</span><strong>{displayDate(row.starts_at)}</strong></div><div><span>Original end</span><strong>{displayDate(row.expires_at)}</strong></div><small>{passMode?"Check your publishing passes for current access.":"Check Your websites for current publishing access."}</small></div>}</BillingHistoryDetails>
  {refundHistorySelected&&row.refund_state!=="none"&&<div className="fv2-refund-record"><strong>{row.refund_state==="full"?"Full refund verified":row.refund_state==="partial"?"Partial refund verified":"Refund evidence needs review"}</strong><span>Verified refunds: {money(row.refunded_minor)}</span><span>Net payment: {row.net_paid_minor===null?"Under review":money(row.net_paid_minor)}</span>{row.status==="fulfilled"&&<span>{row.validity_review_required?"Retained validity awaiting review":Date.parse(row.retained_end)===Date.parse(row.starts_at)?"No paid validity remains from this payment":"Retained paid period ends: "+displayDate(row.retained_end)}</span>}<small>Only this payment's validity is shown. Other valid purchases are separate. Bank credit timing may differ.</small></div>}
  {refundHistorySelected&&row.validity_review_required&&row.refund_state==="none"&&<p role="status">Publishing validity needs review. Check your website access before making another payment.</p>}
  {row.status==="captured_pending"&&<p>Do not pay again. Check the existing order.</p>}
  {row.status==="abandoned"&&<p>This checkout was abandoned, not cancelled at Razorpay. Do not use its old payment window.</p>}
  {row.status==="late_payment_review"&&<p>Payment arrived after abandonment. Contact support about this exact order. Do not pay again for this order.</p>}
  {row.status==="refunded_abandoned"&&<p>The full refund has been verified. This payment grants no publishing validity.</p>}
  <div className="fv2-billing-actions">
  {row.status==="reserved"&&<button className="studio-secondary" type="button" disabled={disabled||Boolean(cancelling)} onClick={()=>void cancelUnstarted(row)}>{cancelling===row.id?"Cancelling…":"Cancel unstarted checkout"}</button>}
  {!refundOnly&&recover&&projectId&&onRecover&&<button className="studio-primary" type="button" disabled={disabled||Boolean(cancelling)} onClick={onRecover}>{row.status==="reserved"?"Continue checkout":"Check payment status"}</button>}
  {!refundOnly&&recover&&!projectId&&site&&onManage&&<button className="studio-secondary" type="button" disabled={disabled||Boolean(cancelling)} onClick={()=>onManage(site)}>{row.status==="reserved"?"Continue checkout":"Open website & payment status"}</button>}
  {!refundOnly&&import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co"&&["fulfilled","captured_pending","late_payment_review","refunded_abandoned"].includes(row.status)&&<PaymentDocuments client={client} order={row} disabled={disabled||Boolean(cancelling)} billingView={compact}/>}
  {activeRefundApi?.released===true&&["fulfilled","captured_pending","late_payment_review"].includes(row.status)&&<CustomerRefundPanel order={row} api={activeRefundApi} disabled={disabled||Boolean(cancelling)} billingView={passMode}/>}
  </div>
  </article>;
 })}</section>)}
 {state&&activeRefundApi?.released===true&&<RefundNotifications api={activeRefundApi} revision={revision} orders={state.rows.map(r=>r.id)}/>}
 {state?.has_more&&<p className="fv2-info">Showing the latest 50 orders. Filters and sorting apply to those records. Contact support for older records.</p>}
 <button className="studio-secondary" type="button" disabled={disabled||Boolean(cancelling)||(compact&&historyLoading)} onClick={()=>setRevision(v=>v+1)}>{compact?(historyLoading?"Checking history…":error?"Retry payment history":"Refresh history"):"Refresh history"}</button>
 <p className="fv2-footnote">Test Mode records only. Verified provider refund evidence does not confirm bank credit or constitute a tax invoice.</p>
 </section>;
}

export function LegacyHistoryArchive({archive,needsRecovery=false,children,action}){
 if(!archive)return children;
 return <details className="fv2-card fv2-legacy-history" open={needsRecovery||undefined}><summary>{needsRecovery?"Earlier payment records & recovery":"Earlier payment records"}</summary>{action}{children}</details>;
}

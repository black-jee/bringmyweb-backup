import React,{useEffect,useRef,useState} from "react";
import "./commercial-price-showcase.css";
import {billingSiteIdentity} from "../finance-v2/billing-website-focus.js";
import {passDate} from "../finance-v2/publishing-pass-model.js";
import {groupHistory} from "../finance-v2/billing-history-presentation.js";
import {fetchHistoryPage,historyKey,historyPresentation} from "./commercial-test-history.js";
const money=v=>(v/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const date=v=>new Date(v).toLocaleString("en-IN");
export function CommercialBillingHistory({client,projectId=null,sites=[],onManage,onReconcile,onRefreshAccess,disabled=false,billingIdentity=false,onBillingAttention,onBillingUnavailable}){
 const [cursors,setCursors]=useState([null]),[revision,setRevision]=useState(0),[result,setResult]=useState(null);
 const [checking,setChecking]=useState(null),[actionMessage,setActionMessage]=useState("");
 const lock=useRef(false),mounted=useRef(false);
 const cursor=cursors[cursors.length-1],pageKey=JSON.stringify([projectId,cursor,revision]);
 const page=result?.key===pageKey?result:null;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  let current=true;
  fetchHistoryPage(client,projectId,cursor).then(data=>{if(current)setResult({key:pageKey,...data});})
   .catch(()=>{if(current)setResult({key:pageKey,error:true});});
  return()=>{current=false;};
 },[client,projectId,pageKey]);
 function refresh(){
  setCursors([null]);setRevision(v=>v+1);setResult(null);
 }
 async function reconcile(row){
  if(lock.current||disabled||!onReconcile||(projectId!==null&&projectId!==row.project_id)||!historyPresentation(row).recovery)return;
  lock.current=true;setChecking(historyKey(row));setActionMessage("");
  try{
   const result=await onReconcile(row.order_id,row.project_id);
   if(mounted.current)setActionMessage(result?.ok===false?"Payment status could not be confirmed. The earlier order is protected; do not pay again.":result?.payment==="not_paid"?"The provider reports this order unpaid. It remains protected until recovery is complete.":result?.payment==="captured_publication_pending"?"Payment captured; publishing confirmation is pending. Do not pay again.":"Order status check completed. Review the refreshed records before making another payment.");
  }catch{if(mounted.current)setActionMessage("Status could not be confirmed. Do not pay again; retry the same order check.");}
  finally{
   lock.current=false;
   if(mounted.current){setChecking(null);refresh();}
  }
 }
 const locked=disabled||Boolean(checking);
 const displayDate=value=>{const formatted=billingIdentity?passDate(value):null;return formatted?formatted.day+" · "+formatted.time:date(value);};
 const grouped=groupHistory(page?.rows??[],{legacy:true});
 const attention=grouped.groups.find(g=>g.id==="attention")?.rows.length??0;
 useEffect(()=>{onBillingAttention?.(attention);},[onBillingAttention,attention]);
 useEffect(()=>{onBillingUnavailable?.(page?.error===true);},[onBillingUnavailable,page?.error]);
 return <section className="bmw-billing-payment-history bmw-money-history" aria-label="Commercial payment history">
  <div className="bmw-billing-section-title"><h2>Earlier payment records</h2><p>{projectId?"Earlier orders for this website.":"Earlier orders across your saved websites."} Records are grouped by status, newest first within this page. References are masked; historical payments are not automatically verified.</p></div>
  <button type="button" className="studio-secondary" disabled={locked} onClick={()=>{setActionMessage("");refresh();onRefreshAccess?.();}}>Refresh payment history</button>
  {actionMessage&&<p role="status">{actionMessage}</p>}
  {!page?<p role="status">Checking payment records…</p>:page.error?<div role="alert" className="studio-alert">Payment history could not be confirmed. Refresh before relying on these records.</div>:page.rows.length===0?<div className="bmw-billing-message"><strong>{cursors.length===1?"No payment orders yet":"No older records"}</strong><span>Verified payments and saved order attempts appear here.</span></div>:<div className="bmw-billing-list">
   {grouped.visible.map(group=><section className="fv2-billing-group" key={group.id} aria-label={group.label}><header className="fv2-billing-group-heading"><h3>{group.id==="paid"?"Recorded payments":group.label} <span>{group.rows.length}</span></h3></header>{group.rows.map(row=>{
    const p=historyPresentation(row),site=sites.find(s=>s.id===row.project_id);
    return <article className="bmw-billing-record" key={historyKey(row)}>
     <div className="bmw-billing-record__main">
      <span className="bmw-billing-record__site">{billingIdentity?billingSiteIdentity(site,row.project_id).label:site?.name||"Saved website"}</span>
      <strong>{p.term}</strong>
      <div className="bmw-money-history-total"><strong>{money(row.quoted_amount_minor)}</strong><span>{row.payment_status==="paid"?"Verified payment amount":row.payment_status==="historical_recorded_paid"?"Historical recorded amount":"Order amount · "+p.status}</span></div>
      <p>{p.mode} · Ordered {displayDate(row.order_created_at)}</p>
      {row.payment_status==="captured_pending_fulfillment"&&<p className="bmw-money-info" role="status">Payment evidence recorded. Do not pay again while publishing is confirmed.</p>}
      {row.payment_status==="payment_review"&&<p className="bmw-money-info" role="status">Payment evidence needs review. Do not create another order.</p>}
      {p.refundLabel&&<p className="bmw-money-info">{p.refundLabel}</p>}
      {p.showPeriod&&<p>Access period: {displayDate(row.purchased_starts_at)} – {displayDate(row.purchased_expires_at)}</p>}
      <details className="bmw-money-record-details"><summary>Order and verification details</summary>
      <p>Quoted amount: {money(row.quoted_amount_minor)}{row.price_reason?" · "+row.price_reason+" price":""}</p>
      {row.captured_amount_minor!==null&&<p>Amount with capture evidence: {money(row.captured_amount_minor)}</p>}
      {p.paidLabel&&<p>{p.paidLabel}: {money(row.recorded_paid_amount_minor)}</p>}
      {row.fulfilled_at&&<p>Fulfillment recorded: {displayDate(row.fulfilled_at)}</p>}
      {p.showPeriod?<><p>Purchased period starts: {displayDate(row.purchased_starts_at)}</p><p>Purchased period ends: {displayDate(row.purchased_expires_at)}</p></>:<p>Purchased dates not confirmed for this record.</p>}
      {row.is_current_billing_order&&<p>Order linked to current billing record. Check website access for current publication status.</p>}
      {row.receipt_reference&&<p>Receipt: {row.receipt_reference}</p>}
      {row.provider_order_reference_masked&&<p>Order: {row.provider_order_reference_masked}</p>}
      {row.provider_payment_reference_masked&&<p>Payment: {row.provider_payment_reference_masked}</p>}
      </details>
      {p.recovery&&onReconcile&&<button className="studio-secondary" type="button" disabled={locked} onClick={()=>void reconcile(row)}>{checking===historyKey(row)?"Checking same order…":"Check same payment order"}</button>}
      {!projectId&&site&&onManage&&!(p.recovery&&onReconcile)&&<button className="studio-secondary" type="button" disabled={locked} onClick={()=>onManage(site)}>Manage website and payment</button>}
     </div>
     <span className={"bmw-billing-status is-"+(row.payment_status==="paid"?"paid":"processing")}>{p.status}</span>
    </article>;
   })}</section>)}
  </div>}
  <div className="bmw-checkout-recovery-actions">
   <button type="button" className="studio-secondary" disabled={locked||cursors.length===1||!page} onClick={()=>setCursors(v=>v.slice(0,-1))}>Newer records</button>
   <button type="button" className="studio-secondary" disabled={locked||!page?.next} onClick={()=>setCursors(v=>[...v,page.next])}>Older records</button>
  </div>
  <p className="bmw-billing-footnote">These records are not tax invoices or proof of a refund. Test Mode payments do not grant Production publishing access.</p>
 </section>;
}

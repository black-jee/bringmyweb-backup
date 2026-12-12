import React,{useEffect,useRef,useState} from "react";
import {ReceiptText} from "lucide-react";
import {passDate} from "./publishing-pass-model.js";
import {validatePaymentDocuments,printablePaymentDocument} from "./payment-document-model.js";
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
function BillingReceiptReference({reference,disabled}){
 const [message,setMessage]=useState("");
 async function copy(){
  if(disabled)return;
  try{await navigator.clipboard.writeText(reference);setMessage("Receipt reference copied.");}
  catch{setMessage("Copy unavailable. Select the receipt reference above to copy it manually.");}
 }
 return <div className="bmw-billing-receipt-ref"><small>Receipt reference</small><code>{reference}</code><button type="button" className="studio-secondary" disabled={disabled} onClick={copy}>Copy receipt reference</button>{message&&<p role="status">{message}</p>}</div>;
}
export default function PaymentDocuments({client,order,disabled=false,billingView=false}){
 const [open,setOpen]=useState(false),[result,setResult]=useState(null),[error,setError]=useState(false),[revision,setRevision]=useState(0);
 const urls=useRef(new Set());
 useEffect(()=>{return()=>{for(const url of urls.current)URL.revokeObjectURL(url);urls.current.clear();};},[]);
 useEffect(()=>{if(!open)return;let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);setResult(null);setError(false);
 (async()=>{try{const r=await client.rpc("finance_v2_my_payment_documents",{p_order:order.id}).abortSignal(controller.signal);if(r.error)throw r.error;const data=validatePaymentDocuments(r.data,order);if(active)setResult({data,orderId:order.id});}catch{if(active)setError(true);}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,order.id,order.project_id,order.amount_minor,order.days,order.label,open,revision]);
 const data=result?.orderId===order.id?result.data:null;
 function download(ref=null){
  if(disabled||!data)return;
  try{const d=printablePaymentDocument(data,ref);const url=URL.createObjectURL(new Blob([d.html],{type:"text/html;charset=utf-8"}));urls.current.add(url);const a=document.createElement("a");a.href=url;a.download=d.filename;a.rel="noopener";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},30000);}catch{setError(true);}
 }
 return <section className="fv2-payment-documents" aria-label="Payment documents">
 <button type="button" className="studio-secondary" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)}>{open?"Hide payment documents":"Receipts & documents"}</button>
 {open&&<div className="fv2-document-body">
 {error?<><p role="alert">Payment documents could not be confirmed. Refresh the records before downloading.</p><button type="button" className="studio-secondary" disabled={disabled} onClick={()=>setRevision(v=>v+1)}>Retry documents</button></>:!result?<p role="status">Checking verified payment documents…</p>:!data?<p>No verified payment receipt is available for this order.</p>:<>
 {billingView&&<header className="bmw-receipt-heading"><ReceiptText size={23} aria-hidden="true"/><div><strong>Payment evidence</strong><span>{data.plan_label} · {data.duration_days} days</span><small>Recorded {passDate(data.recorded_at)?.day} · {passDate(data.recorded_at)?.time}</small></div></header>}
 <p className="fv2-document-note">Test Mode documents only. Not tax invoices or credit notes.</p>
 {!data.billing&&<p>Earlier payment: billing details were not recorded at purchase.</p>}
 <div className="fv2-document-summary"><span>Verified amount paid</span><strong>{money(data.paid_minor)}</strong>{data.refunded_minor>0&&<><span>Verified refunds</span><strong>{money(data.refunded_minor)}</strong><span>Net recorded payment</span><strong>{money(data.net_paid_minor)}</strong></>}</div>
 {billingView&&<BillingReceiptReference key={data.reference} reference={data.reference} disabled={disabled}/>}
 <button type="button" className="studio-primary" disabled={disabled} onClick={()=>download()}>Download payment receipt</button>
 {data.refunds.map(r=><div className="fv2-document-refund" key={r.reference}><span>Verified refund · {money(r.amount_minor)}</span><button type="button" className="studio-secondary" disabled={disabled} onClick={()=>download(r.reference)}>Download refund acknowledgement</button></div>)}
 <p className="fv2-footnote">Open the downloaded document to print or save as PDF. Bank credit and current website access are separate.</p>
 </>}
 </div>}
 </section>;
}

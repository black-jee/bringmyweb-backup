import React,{useEffect,useState} from "react";
import {refundNotificationCopy,validateRefundNotifications} from "./refund-notifications-model.js";
export default function RefundNotifications({api,revision,orders}){
 const [rows,setRows]=useState(null),[error,setError]=useState(false),[open,setOpen]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;setRows(null);setError(false);if(!open||api?.released!==true||typeof api.notifications!=="function")return;
 Promise.resolve().then(()=>api.notifications()).then(validateRefundNotifications).then(v=>{if(active)setRows(v);}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[api,open,revision,retry]);
 if(api?.released!==true||typeof api.notifications!=="function")return null;
 const visible=rows?.filter(r=>orders.includes(r.order_id));
 return <section className="fv2-refund-panel" aria-label="Refund updates">
 <button type="button" className="studio-secondary" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?"Close refund updates":"Refund updates"}</button>
 {open&&<>{error?<p role="alert">Refund updates unavailable. Check the individual payment's refund status.</p>:!visible?<p role="status">Checking refund updates…</p>:visible.length===0?<p>No recent updates for these payments.</p>:visible.map(r=>{const copy=refundNotificationCopy(r);return <article className="fv2-refund-record" key={r.request_id+":"+r.event}><strong>{copy.title}</strong><p>{copy.body}</p><small>{new Date(r.occurred_at).toLocaleString("en-IN")} · Test Mode</small></article>;})}<button type="button" className="studio-secondary" onClick={()=>setRetry(v=>v+1)}>Refresh updates</button></>}
 </section>;
}

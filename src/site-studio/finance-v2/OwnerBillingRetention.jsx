import React,{useEffect,useState} from "react";
import {RETENTION_CATEGORIES,validateBillingRetentionSummary} from "./billing-retention-model.js";
export default function OwnerBillingRetention({client}){
 const [data,setData]=useState(null),[error,setError]=useState(false),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);setData(null);setError(false);
 (async()=>{try{const r=await client.rpc("finance_v2_owner_billing_retention_summary").abortSignal(controller.signal);if(r.error)throw r.error;const v=validateBillingRetentionSummary(r.data);if(active)setData(v);}catch{if(active)setError(true);}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,refresh]);
 return <article className="bhavishya-review-card bmw-release-card" aria-label="Billing retention review">
  <div className="bmw-release-heading"><h3>Billing privacy &amp; retention</h3><span className="bmw-plan-state">Read only · Test Mode</span></div>
  <p>Review aggregate record categories. A cancelled-order candidate is not authorization to delete it. No automatic disposal or personal record export is enabled.</p>
  <button type="button" className="bhavishya-secondary" onClick={()=>setRefresh(v=>v+1)}>Refresh retention status</button>
  {error?<p role="alert">Billing retention status could not be verified.</p>:!data?<p role="status">Checking billing retention…</p>:<>
   <p>Mandatory purchase billing: <strong>{data.billingRequired?"Enabled":"Not enabled"}</strong> · Total Test Mode orders: <strong>{data.totalOrders}</strong></p>
   <div className="bmw-release-grid">{RETENTION_CATEGORIES.map(([key,label])=><div key={key} className="bmw-release-metric"><span>{label}</span><strong>{data.counts[key]}</strong></div>)}</div>
  </>}
  <p>Retention periods, lawful disposal, former-customer support and commercial tax configuration require separate approval before release.</p>
 </article>;
}

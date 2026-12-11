import React,{useEffect,useState} from "react";
import {validateRefundAffiliateHistory,refundEarningLabels} from "./refund-affiliate-history-model.js";
const money=n=>n===null?"Not calculated":(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const date=v=>new Date(v).toLocaleDateString("en-IN");
const statuses={requested:"Awaiting review",approved:"Approved",recorded:"Test payout recorded",rejected:"Rejected"};
export default function RefundAffiliateHistory({client,refreshKey}){
 const [data,setData]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);setData(null);setError(false);
 (async()=>{try{const r=await client.rpc("finance_v2_my_refund_affiliate_history").abortSignal(ctrl.signal);if(r.error)throw r.error;const d=validateRefundAffiliateHistory(r.data);if(active)setData(d);}catch{if(active)setError(true);}finally{clearTimeout(timer);}})();
 return()=>{active=false;ctrl.abort();clearTimeout(timer);};},[client,refreshKey,retry]);
 if(error)return <article><p role="alert">Referral history could not be verified.</p><button type="button" onClick={()=>setRetry(v=>v+1)}>Retry history</button></article>;
 if(!data)return <p role="status">Checking referral history…</p>;
 return <>
 <div className="bmw-affiliate-grid bmw-affiliate-metrics"><article><p>Referrals</p><strong>{data.referrals}</strong></article><article><p>First paid referrals</p><strong>{data.paid_referrals}</strong></article></div>
 <article><h2>Your commission rate</h2><strong>{data.personal_rate?data.personal_rate.rate_bps/100+"% personal rate":data.standard_rate_min===null?"No active plans":data.standard_rate_min===data.standard_rate_max?data.standard_rate_min/100+"%":data.standard_rate_min/100+"–"+data.standard_rate_max/100+"% by plan"}</strong>{data.personal_rate&&<p>Personal rate valid until {date(data.personal_rate.expires_at)}.</p>}<p>Only the first eligible purchase counts. Commission uses verified costs, refunds and the rate frozen at purchase.</p></article>
 <article><h2>Referral commissions</h2><p>Adjusted commission is not necessarily available for withdrawal. Use the net balance above.</p>{data.rows.length===0?<p>No commission records yet.</p>:data.rows.map(r=><div className="bmw-affiliate-payee" key={r.order_id}><strong>{money(r.corrected_minor)}</strong><p>{r.rate_bps/100}% · {refundEarningLabels[r.status]}</p>{r.refunded_minor>0&&<p>Original commission: {money(r.original_minor)} · Customer refund: {money(r.refunded_minor)}</p>}<small>{date(r.capture_at)}</small></div>)}{data.has_more&&<p>Showing latest 100 records.</p>}</article>
 {data.earlier_requests.length>0&&<details className="bmw-affiliate-archive"><summary>Earlier Finance V2 withdrawals</summary><p>Historical records only. No withdrawal action is available here.</p>{data.earlier_requests.map(r=><div key={r.id} className="bmw-affiliate-payee"><strong>{money(r.amount_minor)} · {statuses[r.status]}</strong><p>{date(r.requested_at)}</p>{r.reference&&<small>{r.reference}</small>}</div>)}</details>}
 </>;
}

import React,{useEffect,useState} from "react";
const labels={review_required:"Payment review",publishing_pending:"Publishing pending",cost_review_pending:"Commission calculation pending",holding_period:"15-day commission hold",withdrawal_reserved:"Reserved for withdrawal",simulation_recorded:"Test payout recorded",reviewed_test_only:"Eligible after review · Test Mode"};
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validateAffiliateEarnings(d){
 if(d?.mode!=="test"||d.payable!==false||typeof d.has_more!=="boolean"||!Array.isArray(d.rows)||d.rows.length>100)throw Error("earnings");
 const ids=new Set();
 for(const r of d.rows){
  if(!uuid.test(r?.order_id||"")||ids.has(r.order_id)||!Number.isFinite(Date.parse(r.capture_at))||!Number.isSafeInteger(r.rate_bps)||r.rate_bps<=0||r.rate_bps>5000||!Object.hasOwn(labels,r.status)||(r.commission_minor!==null&&(!Number.isSafeInteger(r.commission_minor)||r.commission_minor<0)))throw Error("row");
  ids.add(r.order_id);
 }
 return d;
}
export default function FinanceAffiliateEarnings({client,refreshKey}){
 const [data,setData]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{let live=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);setData(null);setError(false);
 (async()=>{try{const r=await client.rpc("finance_v2_my_affiliate_earnings").abortSignal(controller.signal);if(r.error)throw Error("rpc");const result=validateAffiliateEarnings(r.data);if(live)setData(result);}catch{if(live)setError(true);}finally{clearTimeout(timer);}})();
 return()=>{live=false;controller.abort();clearTimeout(timer);};},[client,refreshKey,retry]);
 return <article aria-label="New plan referral commissions"><h2>New plan referral commissions</h2><p>First eligible paid purchase only. Tax and payment fees are deducted before commission is calculated. These are Test Mode commission records. Eligible balances are shown separately above.</p>
 {error?<><p role="alert">New plan commission history is unavailable.</p><button type="button" className="bmw-affiliate-secondary" onClick={()=>setRetry(v=>v+1)}>Retry</button></>:!data?<p role="status">Checking new plan commissions…</p>:data.rows.length===0?<p>No new plan commissions yet.</p>:data.rows.map(r=><div key={r.order_id} className="bmw-affiliate-status"><strong>{r.commission_minor===null?"Not calculated":money(r.commission_minor)}</strong><p>{r.rate_bps/100}% · {labels[r.status]}</p><small>{new Date(r.capture_at).toLocaleDateString("en-IN")}</small></div>)}
 {data?.has_more&&<p>Showing the latest 100 records.</p>}</article>;
}

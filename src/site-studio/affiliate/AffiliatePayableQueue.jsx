import React,{useEffect,useState} from "react";
import AffiliatePayoutReview from "./AffiliatePayoutReview.jsx";
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(n||0)/100);
const when=v=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
export default function AffiliatePayableQueue({supabase,enabled=false}){
 const [data,setData]=useState(null),[error,setError]=useState(false),[revision,setRevision]=useState(0),[cursor,setCursor]=useState(null);
 useEffect(()=>{if(!enabled)return;let alive=true;setData(null);setError(false);supabase.rpc("bmw_affiliate_owner_manual_queue",{p_limit:25,p_after:cursor?.requested_at??null,p_after_id:cursor?.payout_id??null}).then(r=>{if(!alive)return;if(r.error||!Array.isArray(r.data?.requests)||!Array.isArray(r.data?.history)){setError(true);return;}setData(r.data);},()=>{if(alive)setError(true);});return()=>{alive=false;};},[supabase,enabled,revision,cursor]);
 const refresh=()=>{setCursor(null);setRevision(v=>v+1);};
 if(!enabled)return null;
 return <article><h2>Affiliate payment desk</h2><p>Only pay after the latest eligibility check. A prepared transfer may already have been sent; always check your bank history first.</p><button onClick={refresh}>Refresh payment desk</button>
 {error?<p role="alert">Payment desk unavailable. Do not pay from an old list.</p>:!data?<p role="status">Loading payment desk…</p>:<>
 <div className="bmw-affiliate-grid">{[["Open requests",data.pending_count],["Reserved total",money(data.pending_minor)],["Cleared, not prepared",money(data.ready_minor)],["Paid total",money(data.paid_minor)]].map(([label,value])=><div key={label}><p>{label}</p><strong>{value}</strong></div>)}</div>
 <h3>Withdrawal requests — oldest first</h3>{!data.requests.length?<p>No requests on this page.</p>:data.requests.map(p=><div className="bmw-affiliate-payee" key={p.payout_id}><p><strong>{money(p.amount_minor)}</strong> · {p.affiliate_email||p.referral_code}</p><p>Affiliate: {p.referral_code} · {p.destination_label||"No approved destination"}</p><p>Requested {when(p.requested_at)}</p><p>{p.already_prepared?"Prepared earlier — reconcile before paying again":p.clearance_ready?"Cleared for review":"Blocked — fresh eligibility checks required"}</p><p>Request: {p.payout_id}</p><AffiliatePayoutReview payout={{...p,has_adjustment:p.has_adjustment||!p.clearance_ready&&!p.already_prepared}} supabase={supabase} enabled onUpdated={refresh}/></div>)}
 {cursor&&<button onClick={refresh}>First page</button>}{data.requests.length===25&&<button onClick={()=>setCursor(data.requests.at(-1))}>Next 25 requests</button>}
 <h3>Recent completed payouts</h3>{!data.history.length?<p>No completed payments.</p>:data.history.map(p=><div className="bmw-affiliate-payee" key={p.payout_id}><p>{p.affiliate_email||p.referral_code} · <strong>{money(p.amount_minor)}</strong></p><p>{when(p.paid_at)} · {p.evidence_source==="owner_manual"?"Manually recorded":"Provider verified"}</p><p>Bank reference: {p.bank_reference}</p></div>)}</>}
 </article>;
}

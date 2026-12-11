import {useWithdrawalCapability,WithdrawalReleaseStatus} from "../finance-v2/useWithdrawalCapability.jsx";
import {NetAffiliateOverview} from "../finance-v2/NetWithdrawalPanels.jsx";
import React,{useEffect,useRef,useState} from "react";
import FinanceAffiliateEarnings from "./FinanceAffiliateEarnings.jsx";
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(n/100);
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const minor=v=>Number.isSafeInteger(v)&&v>=0;
const bps=v=>Number.isInteger(v)&&v>=0&&v<=5000;
const statuses={requested:"Awaiting review",approved:"Approved · awaiting test payment",recorded:"Test payment recorded",rejected:"Rejected"};
const vpa=v=>typeof v==="string"&&/^[a-z0-9._-]{2,80}@test$/.test(v);
const row=r=>uuid(r?.id)&&minor(r.amount_minor)&&r.amount_minor>=50000&&Object.hasOwn(statuses,r.status);
export function validateOverview(d){
 if(d?.mode!=="test"||d.payable!==false||d.minimum_minor!==50000||!["referrals","paid_referrals","eligible_minor","pending_minor","uncalculated_count","reserved_minor","recorded_minor"].every(k=>minor(d[k]))||
  (d.standard_rate_min!==null&&!bps(d.standard_rate_min))||(d.standard_rate_max!==null&&!bps(d.standard_rate_max))||
  (d.standard_rate_min===null)!==(d.standard_rate_max===null)||(d.standard_rate_min!==null&&d.standard_rate_min>d.standard_rate_max)||
  (d.personal_rate!==null&&(!bps(d.personal_rate?.rate_bps)||!Number.isFinite(Date.parse(d.personal_rate.expires_at))))||
  (d.destination!==null&&(!vpa(d.destination?.vpa)||!["pending","approved","rejected"].includes(d.destination.status)))||
  (d.open_request!==null&&(!row(d.open_request)||!["requested","approved"].includes(d.open_request.status)))||
  !Array.isArray(d.requests)||d.requests.length>100||d.requests.some(r=>!row(r)||!Number.isFinite(Date.parse(r.requested_at))||(r.status==="recorded"?typeof r.reference!=="string"||!/^SIM-[A-Z0-9-]{8,80}$/.test(r.reference):r.reference!==null)))throw Error("affiliate_overview_invalid");
 return d;
}
const date=v=>new Date(v).toLocaleDateString("en-IN");
export default function FinanceAffiliateOverview({client,refreshKey}){const status=useWithdrawalCapability(client,refreshKey);return status.mode==="net"?<NetAffiliateOverview client={client} refreshKey={refreshKey}/>:status.mode==="legacy"?<LegacyFinanceAffiliateOverview client={client} refreshKey={refreshKey}/>:<WithdrawalReleaseStatus {...status}/>;}
function LegacyFinanceAffiliateOverview({client,refreshKey}){
 const [data,setData]=useState(null),[error,setError]=useState(""),[actionError,setActionError]=useState(""),[notice,setNotice]=useState(""),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[destination,setDestination]=useState(""),[confirm,setConfirm]=useState(false);
 const lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let current=true;const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);setData(null);setError("");
 (async()=>{try{const r=await client.rpc("finance_v2_my_affiliate_overview").abortSignal(ctrl.signal);if(r.error)throw r.error;const value=validateOverview(r.data);if(current)setData(value);}catch{if(current)setError("Current affiliate balances could not be verified. Refresh to check.");}finally{clearTimeout(timer);}})();
 return()=>{current=false;ctrl.abort();clearTimeout(timer);};},[client,refreshKey,revision]);
 const refresh=()=>{setConfirm(false);setRevision(v=>v+1);};
 async function action(kind){
  if(lock.current||!data)return;
  if(kind==="destination"&&(!vpa(destination.trim().toLowerCase())||data.open_request||data.destination?.status==="pending"))return;
  if(kind==="request"&&(!confirm||data.open_request||data.destination?.status!=="approved"||data.eligible_minor<data.minimum_minor))return;
  lock.current=true;setBusy(true);setActionError("");setNotice("");
  try{
   const result=kind==="destination"?await client.rpc("bmw_test_affiliate_submit_upi",{p_vpa:destination.trim().toLowerCase()}):await client.rpc("finance_v2_request_test_withdrawal",{p_expected_minor:data.eligible_minor});
   if(result.error||(kind==="destination"?result.data!==true:!row(result.data)||result.data.amount_minor!==data.eligible_minor||!["requested","approved"].includes(result.data.status)||result.data.simulation!==true||result.data.payable!==false))throw Error();
   if(alive.current){setDestination("");setNotice(kind==="destination"?"Test payout account submitted for review.":"Test withdrawal requested. No real money will be sent.");}
  }catch{if(alive.current)setActionError("Action not confirmed. Check the refreshed balance and status before retrying.");}
  finally{lock.current=false;if(alive.current){setBusy(false);refresh();}}
 }
 return <section className="bmw-affiliate-workspace" aria-label="Current affiliate earnings and withdrawals">
 <div className="bmw-affiliate-strip"><strong>Current programme · Test Mode</strong><span>No real money transfers</span><button type="button" className="bmw-affiliate-secondary" disabled={busy} onClick={refresh}>Refresh earnings</button></div>
 {error&&<p role="alert">{error}</p>}{actionError&&<p role="alert">{actionError}</p>}{notice&&<p role="status">{notice}</p>}
 {!data?<p role="status">{error?"Earnings unavailable":"Checking current earnings…"}</p>:<>
 <article className="bmw-affiliate-hero"><small>ELIGIBLE TEST BALANCE</small><strong className="bmw-affiliate-balance">{money(data.eligible_minor)}</strong><p>{data.open_request?"A withdrawal is already in progress.":data.eligible_minor>=data.minimum_minor?"Withdrawal minimum reached.":money(data.minimum_minor-data.eligible_minor)+" more to reach the withdrawal minimum."}</p><progress aria-label="Progress toward withdrawal minimum" max={data.minimum_minor} value={Math.min(data.minimum_minor,data.eligible_minor)}/></article>
 <div className="bmw-affiliate-grid bmw-affiliate-metrics">{[["Referrals",data.referrals],["New paid referrals",data.paid_referrals],["Pending review or hold",money(data.pending_minor)],["Withdrawal reserved",money(data.reserved_minor)],["Test payments recorded",money(data.recorded_minor)]].map(([label,value])=><article key={label}><p>{label}</p><strong>{value}</strong></article>)}</div>
 {data.uncalculated_count>0&&<p>{data.uncalculated_count} first-purchase commission(s) awaiting cost calculation. These are not included in the displayed amounts.</p>}
 <article><h2>Your commission rate</h2><strong>{data.personal_rate?data.personal_rate.rate_bps/100+"% personal rate":data.standard_rate_min===null?"No active plans":data.standard_rate_min===data.standard_rate_max?data.standard_rate_min/100+"%":data.standard_rate_min/100+"–"+data.standard_rate_max/100+"% by plan"}</strong>{data.personal_rate&&<p>Personal rate valid until {date(data.personal_rate.expires_at)}.</p>}<p>Only the customer's first eligible paid purchase counts. Commission is calculated after verified tax and gateway costs and held for 15 days after successful payment and publishing.</p></article>
 <article><h2>Payout account</h2><p>Use only a fictional UPI ending in @test. Never send real money or enter a real UPI PIN.</p>{data.destination&&<p><strong>{data.destination.vpa}</strong> · {data.destination.status}</p>}
 {!data.open_request&&data.destination?.status!=="pending"&&<form onSubmit={e=>{e.preventDefault();void action("destination");}}><label>Test UPI ID<input value={destination} placeholder="yourname@test" maxLength={85} onChange={e=>setDestination(e.target.value)} disabled={busy}/></label><button disabled={busy||!vpa(destination.trim().toLowerCase())}>{data.destination?.status==="approved"?"Change test payout account":"Submit for approval"}</button></form>}</article>
 <article><h2>Withdraw earnings</h2><p>Minimum: {money(data.minimum_minor)}. Requests reserve the eligible current-plan balance together. Earlier test earnings are kept separately.</p>
 {data.open_request?<p role="status">{money(data.open_request.amount_minor)} · {statuses[data.open_request.status]}</p>:data.destination?.status!=="approved"?<p>Get your test payout account approved first.</p>:data.eligible_minor<data.minimum_minor?<p>More eligible earnings are required.</p>:<><label><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/> Request the available test balance</label><button type="button" disabled={busy||!confirm} onClick={()=>void action("request")}>Request test withdrawal — {money(data.eligible_minor)}</button></>}
 </article>
 <article><h2>Withdrawal history</h2>{data.requests.length===0?<p>No current-plan withdrawal requests yet.</p>:data.requests.map(r=><div key={r.id} className="bmw-affiliate-payee"><strong>{money(r.amount_minor)} · {statuses[r.status]}</strong><p>{date(r.requested_at)}</p>{r.reference&&<small>Simulation reference: {r.reference}</small>}</div>)}</article>
 </>}
 <FinanceAffiliateEarnings client={client} refreshKey={String(refreshKey)+":"+revision}/>
 </section>;
}

import RefundAffiliateHistory from "./RefundAffiliateHistory.jsx";
import React,{useEffect,useRef,useState} from "react";
import {validateNetBalance,validateNetOwnerQueue,validateNetResult,testVpa,netReference} from "./net-withdrawal-ui-model.js";
import {useRefundApi} from "./useRefundApi.js";
import "./refund-ui.css";
export const NET_WITHDRAWAL_SELECTED=import.meta.env.VITE_FINANCE_V2_REFUNDS_ENABLED==="true"&&import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co";
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const labels={requested:"Awaiting approval",approved:"Approved · awaiting test recording",recorded:"Test payout recorded",rejected:"Rejected"};
const rpc=async(client,name,args)=>{const r=await client.rpc(name,args);if(r.error)throw r.error;return r.data;};
function Breakdown({gross,recovery,cash}){return <div className="fv2-refund-record"><span>Eligible commission: {money(gross)}</span><span>Refund recovery: {money(recovery)}</span><strong>Net withdrawal: {money(cash)}</strong></div>;}
export function NetAffiliateOverview({client,refreshKey}){
 const api=useRefundApi(client),[data,setData]=useState(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[confirm,setConfirm]=useState(false),[destination,setDestination]=useState("");
 const lock=useRef(false),attempt=useRef(null),live=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{let active=true;setData(null);if(api?.released!==true)return;rpc(client,"finance_v2_my_net_withdrawal").then(validateNetBalance).then(v=>{if(active){setData(v);setError("");}}).catch(()=>{if(active)setError("Adjusted balance unavailable. Refresh before requesting a withdrawal.");});return()=>{active=false;};},[client,api,revision,refreshKey]);
 function refresh(){setConfirm(false);setRevision(v=>v+1);}
 async function submit(kind){
 if(lock.current||!data||api?.released!==true)return;
 if(kind==="request"&&(!confirm||!data.eligible||data.open_request||data.destination?.status!=="approved"))return;
 if(kind==="destination"&&(!testVpa(destination.trim().toLowerCase())||data.open_request||data.destination?.status==="pending"))return;
 lock.current=true;setBusy(true);setError("");setNotice("");
 try{
 if(kind==="destination"){if(await rpc(client,"bmw_test_affiliate_submit_upi",{p_vpa:destination.trim().toLowerCase()})!==true)throw Error();setDestination("");}
 else{
 const key=data.token+":"+data.net_minor;
 if(attempt.current?.key!==key)attempt.current={key,id:crypto.randomUUID()};
 const id=attempt.current.id;
 validateNetResult(await rpc(client,"finance_v2_submit_net_withdrawal",{p_request:id,p_token:data.token,p_cash:data.net_minor}),id,data.net_minor,"requested");
 attempt.current=null;
 }
 if(live.current)setNotice(kind==="destination"?"Test destination submitted.":"Net withdrawal requested. No real money transferred.");
 }catch{if(live.current)setError("Action not confirmed. Check the updated balance and request status.");}
 finally{lock.current=false;if(live.current){setBusy(false);refresh();}}
 }
 return <section className="bmw-affiliate-workspace" aria-label="Refund-adjusted affiliate withdrawals"><header><h2>Withdraw earnings</h2><p>Test Mode · 15-day commission hold · ₹500 minimum after recovery. No real money.</p></header>
 {api?.released!==true?<p role="status">Refund-adjusted withdrawals are not available. No older withdrawal option is enabled here.</p>:<>
 <button type="button" className="bmw-affiliate-secondary" disabled={busy} onClick={refresh}>Refresh balance</button>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{!data?<p role="status">Checking adjusted balance…</p>:<>
 <article className="bmw-affiliate-hero"><small>NET ELIGIBLE BALANCE</small><strong className="bmw-affiliate-balance">{money(data.net_minor)}</strong><Breakdown gross={data.gross_minor} recovery={data.recovery_due_minor} cash={data.net_minor}/>{data.review_required?<p role="status">Financial review required before withdrawal.</p>:<p>{data.eligible?"Minimum reached.":money(Math.max(0,50000-data.net_minor))+" more to reach the minimum."}</p>}</article>
 <article><h2>Test payout account</h2>{data.destination&&<p>{data.destination.vpa} · {data.destination.status}</p>}
 {!data.open_request&&data.destination?.status!=="pending"&&<form onSubmit={e=>{e.preventDefault();void submit("destination");}}><label>Fictional UPI ID<input value={destination} maxLength={85} placeholder="yourname@test" disabled={busy} onChange={e=>setDestination(e.target.value)}/></label><button disabled={busy||!testVpa(destination.trim().toLowerCase())}>Submit for approval</button></form>}</article>
 {data.open_request?<article><h2>Current request</h2><Breakdown gross={data.open_request.gross_minor} recovery={data.open_request.recovery_minor} cash={data.open_request.cash_minor}/><p>{labels[data.open_request.status]}</p></article>:data.eligible&&data.destination?.status==="approved"&&<article><label><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/> Confirm test withdrawal of {money(data.net_minor)}</label><button type="button" disabled={!confirm||busy} onClick={()=>void submit("request")}>Request withdrawal</button></article>}
 <article><h2>Withdrawal history</h2>{data.requests.length===0?<p>No net withdrawal requests.</p>:data.requests.map(r=><div key={r.id} className="bmw-affiliate-payee"><strong>{labels[r.status]}</strong><Breakdown gross={r.gross_minor} recovery={r.recovery_minor} cash={r.cash_minor}/><small>{new Date(r.requested_at).toLocaleString("en-IN")}</small>{r.reference&&<p>Simulation reference: {r.reference}</p>}</div>)}</article><RefundAffiliateHistory client={client} refreshKey={String(refreshKey)+":"+revision}/></>}</>}
 </section>;
}
export function NetOwnerWithdrawals({client}){
 const api=useRefundApi(client),[rows,setRows]=useState(null),[offset,setOffset]=useState(0),[revision,setRevision]=useState(0),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const lock=useRef(false),live=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{let active=true;setRows(null);if(api?.released!==true)return;rpc(client,"finance_v2_owner_net_withdrawals",{p_limit:50,p_offset:offset}).then(validateNetOwnerQueue).then(v=>{if(active)setRows(v);}).catch(()=>{if(active)setError("Net withdrawal queue unavailable. Verify owner access.");});return()=>{active=false;};},[client,api,revision,offset]);
 const ready=form&&form.confirmed&&form.reason.trim().length>=8&&form.reason.trim().length<=1000&&(form.action!=="record"||netReference(form.reference));
 async function submit(e){e.preventDefault();if(!ready||lock.current||api?.released!==true)return;lock.current=true;setBusy(true);setError("");setNotice("");
 try{const {row,action,reason,reference}=form;validateNetResult(await rpc(client,"finance_v2_owner_review_net_withdrawal",{p_request:row.id,p_expected:row.status,p_action:action,p_reason:reason.trim(),p_reference:action==="record"?reference:null}),row.id,row.cash_minor,{approve:"approved",reject:"rejected",record:"recorded"}[action]);if(live.current)setNotice("Test decision recorded. No money transferred.");}
 catch{if(live.current)setError("Decision not confirmed. Refunds or eligibility may have changed. Refresh before retrying.");}
 finally{lock.current=false;if(live.current){setBusy(false);setForm(null);setRevision(v=>v+1);}}}
 const edit=(k,v)=>setForm(f=>({...f,[k]:v}));const start=(row,action)=>{setForm({row,action,reason:"",reference:"",confirmed:false});setError("");setNotice("");};
 return <section className="bmw-money-owner" aria-label="Refund-adjusted withdrawal requests"><h2>Net withdrawal requests</h2><p>Test Mode only. Approval and recording recheck the exact adjusted balance. Never transfer real money.</p>
 {api?.released!==true?<p role="status">Net withdrawal release is closed.</p>:<>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {form?<form className="bhavishya-review-card fv2-refund-form" onSubmit={submit}><h3>{form.action==="record"?"Record simulation":form.action==="approve"?"Approve withdrawal":"Reject withdrawal"}</h3><Breakdown gross={form.row.gross_minor} recovery={form.row.recovery_minor} cash={form.row.cash_minor}/><p>Test destination: {form.row.destination}</p><label>Reason<textarea value={form.reason} disabled={busy} onChange={e=>edit("reason",e.target.value)} maxLength={1000} required/></label>{form.action==="record"&&<label>Simulation reference<input value={form.reference} placeholder="SIM-NET-REHEARSAL-001" disabled={busy} onChange={e=>edit("reference",e.target.value.toUpperCase())}/></label>}<label><input type="checkbox" checked={form.confirmed} disabled={busy} onChange={e=>edit("confirmed",e.target.checked)}/> Confirm test-only decision</label><button type="submit" className="bhavishya-primary" disabled={!ready||busy}>Confirm</button><button type="button" disabled={busy} onClick={()=>setForm(null)}>Cancel</button></form>:<>
 <button type="button" onClick={()=>setRevision(v=>v+1)}>Refresh requests</button>{rows===null&&!error&&<p role="status">Checking requests…</p>}{rows?.length===0&&<p>No net withdrawal requests.</p>}{rows?.map(r=><article className="bhavishya-review-card" key={r.id}><h3>{labels[r.status]}</h3><p>Affiliate: {r.affiliate_id} · {r.destination}</p><Breakdown gross={r.gross_minor} recovery={r.recovery_minor} cash={r.cash_minor}/>{r.reference&&<p>{r.reference}</p>}{r.status==="requested"&&<button type="button" onClick={()=>start(r,"approve")}>Approve</button>}{r.status==="approved"&&<button type="button" onClick={()=>start(r,"record")}>Record simulation</button>}{["requested","approved"].includes(r.status)&&<button type="button" onClick={()=>start(r,"reject")}>Reject</button>}</article>)}
 <div className="bmw-money-owner-nav"><button type="button" disabled={!rows||offset===0} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Previous</button><button type="button" disabled={!rows||rows.length<50} onClick={()=>setOffset(v=>v+50)}>Next</button></div></>}</>}
 </section>;
}

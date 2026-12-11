import {useWithdrawalCapability,WithdrawalReleaseStatus} from "./useWithdrawalCapability.jsx";
import {NetOwnerWithdrawals} from "./NetWithdrawalPanels.jsx";
import React,{useEffect,useRef,useState} from "react";
import "./finance-owner-workspace.css";
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const status={requested:"Awaiting approval",approved:"Approved",recorded:"Test payment recorded",rejected:"Rejected"};
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const reference=v=>typeof v==="string"&&/^SIM-[A-Z0-9-]{8,80}$/.test(v)&&!v.startsWith("SIM-BATCH-");
const valid=r=>uuid(r?.id)&&uuid(r.affiliate_id)&&typeof r.referral_code==="string"&&Number.isSafeInteger(r.amount_minor)&&r.amount_minor>=50000&&Number.isSafeInteger(r.item_count)&&r.item_count>0&&r.item_count<=1000&&typeof r.destination==="string"&&/^[a-z0-9._-]{2,80}@test$/.test(r.destination)&&Object.hasOwn(status,r.status)&&typeof r.needs_review==="boolean"&&r.simulation===true&&r.payable===false&&Number.isFinite(Date.parse(r.requested_at))&&(r.status==="recorded"?reference(r.reference):r.reference===null);
export default function FinanceTestWithdrawalRequests({client}){const status=useWithdrawalCapability(client);return status.mode==="net"?<NetOwnerWithdrawals client={client}/>:status.mode==="legacy"?<LegacyFinanceTestWithdrawalRequests client={client}/>:<WithdrawalReleaseStatus {...status}/>;}
function LegacyFinanceTestWithdrawalRequests({client}){
 const [rows,setRows]=useState(null),[offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const alive=useRef(false),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);setRows(null);
 (async()=>{try{const r=await client.rpc("finance_v2_owner_test_withdrawal_queue",{p_limit:50,p_offset:offset}).abortSignal(ctrl.signal);if(r.error||!Array.isArray(r.data)||r.data.length>50||r.data.some(r=>!valid(r)))throw Error();if(active)setRows(r.data);}catch{if(active)setError("Current withdrawal requests unavailable. Verify owner access or check the batch release status.");}finally{clearTimeout(timer);}})();
 return()=>{active=false;ctrl.abort();clearTimeout(timer);};},[client,offset,refresh]);
 const ready=!!form&&form.confirmed&&form.reason.trim().length>=8&&form.reason.trim().length<=500&&(form.action!=="record"||reference(form.reference))&&(form.action==="reject"||!form.row.needs_review);
 function start(row,action){setError("");setNotice("");setForm({row,action,reason:"",reference:"",confirmed:false});}
 function edit(k,v){setForm(old=>({...old,[k]:v}));}
 async function submit(e){
  e.preventDefault();if(lock.current||!ready)return;lock.current=true;setBusy(true);setError("");setNotice("");
  try{const {row,action,reference,reason}=form;const r=await client.rpc("finance_v2_owner_review_test_withdrawal",{p_request:row.id,p_expected_status:row.status,p_expected_minor:row.amount_minor,p_action:action,p_reference:action==="record"?reference:null,p_reason:reason.trim()});const expected=action==="approve"?"approved":action==="record"?"recorded":"rejected";if(r.error||r.data?.id!==row.id||r.data.amount_minor!==row.amount_minor||r.data.status!==expected||r.data.simulation!==true||r.data.payable!==false)throw Error();if(alive.current)setNotice(action==="record"?"Test payment recorded. No real money was transferred.":action==="approve"?"Withdrawal approved in Test Mode.":"Withdrawal rejected; eligible commissions are released for a fresh request.");}
  catch{if(alive.current)setError("Action not confirmed. Refresh and check whether costs, destination or payment review changed before retrying.");}
  finally{lock.current=false;if(alive.current){setForm(null);setBusy(false);setRefresh(v=>v+1);}}
 }
 return <section className="bmw-money-owner" aria-label="Current affiliate withdrawal requests"><header><h2>Withdrawal requests</h2><p>Testing001 only. Each request groups eligible commissions after the 15-day hold. Minimum ₹500. Approve, reject or record a fictional test payment. Never send real money.</p></header>
 <div className="bmw-money-owner-nav"><button type="button" disabled={busy} onClick={()=>{setForm(null);setError("");setNotice("");setRefresh(v=>v+1);}}>Refresh withdrawal requests</button></div>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {form?<form className="bhavishya-review-card" onSubmit={submit}><h3>{form.action==="approve"?"Approve withdrawal":form.action==="record"?"Record test payment":"Reject withdrawal"}</h3><p>{form.row.referral_code} · {money(form.row.amount_minor)} · {form.row.item_count} commissions</p><p>Test destination: {form.row.destination}</p><p>Request: {form.row.id}</p>
 <label>Decision reason<input value={form.reason} maxLength={500} minLength={8} required onChange={e=>edit("reason",e.target.value)} disabled={busy}/></label>
 {form.action==="record"&&<label>Simulation reference<input value={form.reference} placeholder="SIM-REHEARSAL-001" maxLength={84} required onChange={e=>edit("reference",e.target.value.toUpperCase())} disabled={busy}/></label>}
 <label><input type="checkbox" checked={form.confirmed} disabled={busy} onChange={e=>edit("confirmed",e.target.checked)}/> I confirm this is a Test Mode action only.</label>
 <button className="bhavishya-primary" disabled={busy||!ready}>{busy?"Saving…":form.action==="approve"?"Confirm approval":form.action==="record"?"Record simulation":"Confirm rejection"}</button><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setForm(null)}>Cancel</button>
 </form>:<>
 {!rows&&!error&&<p role="status">Loading current withdrawal requests…</p>}
 {rows?.length===0&&<p>No current-plan withdrawal requests yet.</p>}
 {rows?.map(r=><article key={r.id} className="bhavishya-review-card"><h3>{r.referral_code} · {money(r.amount_minor)}</h3><p>{status[r.status]} · {r.item_count} commissions</p><p>Requested {new Date(r.requested_at).toLocaleString("en-IN")}</p><p>Test UPI: {r.destination}</p>{r.reference&&<p>Simulation reference: {r.reference}</p>}{r.needs_review&&<p role="status">Financial review or commission revision changed. Do not record a payment.</p>}
 {r.status==="requested"&&<button type="button" className="bhavishya-primary" disabled={r.needs_review} onClick={()=>start(r,"approve")}>Approve withdrawal</button>}{r.status==="approved"&&<button type="button" className="bhavishya-primary" disabled={r.needs_review} onClick={()=>start(r,"record")}>Record test payment</button>}{["requested","approved"].includes(r.status)&&<button type="button" className="bhavishya-secondary" onClick={()=>start(r,"reject")}>Reject withdrawal</button>}</article>)}
 <div className="bmw-money-owner-nav"><button type="button" disabled={!rows||offset===0} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Previous</button><button type="button" disabled={!rows||rows.length<50} onClick={()=>setOffset(v=>v+50)}>Next</button></div>
 </>}
 </section>;
}

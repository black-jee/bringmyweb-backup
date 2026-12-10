import React,{useEffect,useRef,useState} from "react";
const labels={recorded_review_required:"Recorded — review required",simulation_recorded:"Simulation recorded",financial_review:"Financial review required",fulfillment_pending:"Publishing pending",cost_review_required:"Cost review required",zero_amount:"No commission",destination_review:"Test destination review",simulation_approved:"Simulation approved",simulation_cancelled:"Simulation cancelled",awaiting_simulation_approval:"Awaiting simulation approval"};
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const positive=v=>Number.isSafeInteger(v)&&v>0;
const money=v=>v==null?"Not calculated":(v/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const validRow=r=>uuid(r?.order_id)&&typeof r.referral_code==="string"&&Object.hasOwn(labels,r.status)&&r.simulation===true&&r.payable===false&&(r.amount_minor===null||Number.isSafeInteger(r.amount_minor)&&r.amount_minor>=0)&&(r.approved_minor===null||positive(r.approved_minor))&&(r.cost_revision===null||positive(r.cost_revision))&&(r.approval_revision===null||positive(r.approval_revision))&&(r.reference===null||typeof r.reference==="string"&&/^SIM-[A-Z0-9-]{8,80}$/.test(r.reference));
export default function FinanceTestPayouts({client}){
 const [rows,setRows]=useState(null),[offset,setOffset]=useState(0),[reload,setReload]=useState(0),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const alive=useRef(false),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);setRows(null);
 (async()=>{try{const {data,error}=await client.rpc("finance_v2_owner_test_payout_queue",{p_limit:50,p_offset:offset}).abortSignal(ctrl.signal);if(error||!Array.isArray(data)||data.length>50||data.some(r=>!validRow(r)))throw Error();if(active)setRows(data);}catch{if(active)setError("Payout queue unavailable. Verify your owner session and refresh.");}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);ctrl.abort();};},[client,offset,reload]);
 function start(row,action){setError("");setNotice("");setForm({row,action,reference:"",reason:"",confirmed:false});}
 const ready=!!form&&form.confirmed&&(form.action!=="record"||/^SIM-[A-Z0-9-]{8,80}$/.test(form.reference))&&(form.action!=="cancel"||form.reason.trim().length>=8&&form.reason.trim().length<=500);
 async function submit(e){e.preventDefault();if(!ready||lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
 try{const {row,action,reference,reason}=form;let result;
 if(action==="approve"){result=await client.rpc("finance_v2_owner_approve_test_payout",{p_order:row.order_id,p_revision:row.cost_revision,p_expected_minor:row.amount_minor});if(result.error||result.data?.order_id!==row.order_id||result.data.amount_minor!==row.amount_minor||result.data.cost_revision!==row.cost_revision||!positive(result.data.approval_revision)||result.data.simulation!==true||result.data.payable!==false)throw Error();}
 else if(action==="record"){result=await client.rpc("finance_v2_owner_record_test_payout",{p_order:row.order_id,p_approval_revision:row.approval_revision,p_expected_minor:row.approved_minor,p_reference:reference});if(result.error||result.data?.order_id!==row.order_id||result.data.amount_minor!==row.approved_minor||typeof result.data.duplicate!=="boolean"||result.data.simulation!==true||result.data.payable!==false)throw Error();}
 else if(action==="cancel"){result=await client.rpc("finance_v2_owner_cancel_test_payout",{p_order:row.order_id,p_approval_revision:row.approval_revision,p_reason:reason.trim()});if(result.error||result.data!==true)throw Error();}
 else throw Error();
 if(alive.current)setNotice(action==="approve"?"Simulation approved. No money transferred.":action==="record"?"Simulation receipt recorded. No money transferred.":"Simulation approval cancelled.");
 }catch{if(alive.current)setError("Action not confirmed. Refresh the queue and check the latest approval before retrying.");}
 finally{lock.current=false;if(alive.current){setBusy(false);setForm(null);setReload(n=>n+1);}}
 }
 const change=(k,v)=>setForm(old=>({...old,[k]:v}));
 return <section className="bmw-money-owner" aria-label="Test payout simulation"><header><h2>Manual payout simulation</h2><p>Testing001 only. Rehearse approval, cancellation and receipt recording. Never send actual money using this screen. Only approved test destinations and SIM- references are accepted.</p></header>
 <div className="bmw-money-owner-nav"><button type="button" disabled={busy} onClick={()=>{setForm(null);setError("");setReload(n=>n+1);}}>Refresh payouts</button></div>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{!rows&&!error&&<p role="status">Loading payout simulation queue…</p>}
 {form?<form className="bhavishya-review-card" onSubmit={submit}><h3>{form.action==="approve"?"Approve simulation":form.action==="record"?"Record simulation receipt":"Cancel simulation approval"}</h3><p>{form.row.referral_code} · {money(form.action==="approve"?form.row.amount_minor:form.row.approved_minor)}</p><p>Order: {form.row.order_id}</p>
 {form.action==="record"&&<label>Simulation reference<input required maxLength={84} placeholder="SIM-EXAMPLE-001" value={form.reference} disabled={busy} onChange={e=>change("reference",e.target.value.toUpperCase())}/></label>}
 {form.action==="cancel"&&<label>Cancellation reason<input required minLength={8} maxLength={500} value={form.reason} disabled={busy} onChange={e=>change("reason",e.target.value)}/></label>}
 <label><input type="checkbox" checked={form.confirmed} disabled={busy} onChange={e=>change("confirmed",e.target.checked)}/> I confirm this is a simulation only; no money will be transferred.</label>
 <button className="bhavishya-primary" disabled={busy||!ready}>{busy?"Saving…":form.action==="approve"?"Confirm simulation approval":form.action==="record"?"Save simulation receipt":"Confirm cancellation"}</button><button className="bhavishya-secondary" type="button" disabled={busy} onClick={()=>setForm(null)}>Back to queue</button></form>:<>
 {rows?.length===0&&<p>No first-purchase payout simulations yet.</p>}
 {rows?.map(r=><article className="bhavishya-review-card" key={r.order_id}><h3>{r.referral_code}</h3><p>{labels[r.status]}</p><p>Order: {r.order_id}</p><p>Reviewed commission: {money(r.amount_minor)}</p>{r.approval_revision!==null&&<p>Approval revision {r.approval_revision} · {money(r.approved_minor)}</p>}{r.reference&&<p>Simulation reference: {r.reference}</p>}{["awaiting_simulation_approval","simulation_cancelled"].includes(r.status)&&positive(r.cost_revision)&&positive(r.amount_minor)&&<button type="button" className="bhavishya-primary" onClick={()=>start(r,"approve")}>Approve simulation</button>}{r.status==="simulation_approved"&&positive(r.approval_revision)&&positive(r.approved_minor)&&<button type="button" className="bhavishya-primary" onClick={()=>start(r,"record")}>Record simulation</button>}{["simulation_approved","financial_review","destination_review"].includes(r.status)&&!r.reference&&positive(r.approval_revision)&&positive(r.approved_minor)&&<button type="button" className="bhavishya-secondary" onClick={()=>start(r,"cancel")}>Cancel approval</button>}</article>)}
 <div className="bmw-money-owner-nav"><button type="button" disabled={offset===0||!rows} onClick={()=>setOffset(n=>Math.max(0,n-50))}>Previous</button><button type="button" disabled={!rows||rows.length!==50} onClick={()=>setOffset(n=>n+50)}>Next</button></div></>}
 </section>;
}

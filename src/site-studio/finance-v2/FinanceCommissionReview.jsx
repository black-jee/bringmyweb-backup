import React,{useEffect,useRef,useState} from "react";
const money=n=>n===null||n===undefined?"Not reviewed":(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const minor=v=>{const m=String(v).trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);if(!m)return null;const n=Number(m[1])*100+Number((m[2]||"").padEnd(2,"0"));return Number.isSafeInteger(n)&&n>=0&&n<=10000000?n:null;};
const statuses={financial_review:"Payment review required",fulfillment_pending:"Publishing pending",zero_rate:"No commission",cost_review_required:"Cost evidence required",owner_cost_reviewed:"Cost reviewed — not payable"};
const validRow=r=>r&&typeof r.order_id==="string"&&typeof r.referral_code==="string"&&Number.isInteger(r.captured_minor)&&r.captured_minor>0&&r.captured_minor<=10000000&&Number.isInteger(r.rate_bps)&&r.rate_bps>=0&&r.rate_bps<=5000&&Number.isInteger(r.revision)&&r.revision>=0&&Object.hasOwn(statuses,r.status)&&r.payable===false&&r.payment_mode==="test";
export default function FinanceCommissionReview({client}){
 const [rows,setRows]=useState(null),[refresh,setRefresh]=useState(0),[offset,setOffset]=useState(0),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);setRows(null);setError("");
 (async()=>{try{const {data,error}=await client.rpc("finance_v2_owner_commission_review_queue",{p_limit:50,p_offset:offset}).abortSignal(ctrl.signal);if(error||!Array.isArray(data)||data.length>50||data.some(r=>!validRow(r)))throw Error();if(active)setRows(data);}catch{if(active)setError("Commission review could not be loaded. Refresh or verify your owner session.");}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);ctrl.abort();};},[client,refresh,offset]);
 function edit(row){setNotice("");setError("");setForm({row,tax:row.sales_tax_minor==null?"":String(row.sales_tax_minor/100),fee:row.gateway_cost_minor==null?"":String(row.gateway_cost_minor/100),reference:"",reason:""});}
 const tax=form?minor(form.tax):null,fee=form?minor(form.fee):null,net=form&&tax!==null&&fee!==null?form.row.captured_minor-tax-fee:null;
 const valid=!!form&&net!==null&&net>=0&&form.reference.trim().length>=5&&form.reference.trim().length<=180&&form.reason.trim().length>=8&&form.reason.trim().length<=500;
 const change=(k,v)=>setForm(old=>({...old,[k]:v}));
 async function save(e){e.preventDefault();if(lock.current||!valid)return;lock.current=true;setBusy(true);setError("");setNotice("");
 try{const {data,error}=await client.rpc("finance_v2_owner_review_commission_cost",{p_order:form.row.order_id,p_expected_revision:form.row.revision,p_sales_tax:tax,p_gateway_cost:fee,p_reference:form.reference.trim(),p_reason:form.reason.trim()});
 if(error||data?.order_id!==form.row.order_id||data.revision!==form.row.revision+1||data.net_base_minor!==net||data.commission_minor!==Math.floor(net*form.row.rate_bps/10000)||data.payable!==false||data.payment_mode!=="test")throw Error();
 if(alive.current)setNotice("Cost review saved. No payout was authorized or sent.");
 }catch{if(alive.current)setError("Save not confirmed. Refresh and review the latest evidence before retrying.");}
 finally{lock.current=false;if(alive.current){setForm(null);setBusy(false);setRefresh(v=>v+1);}}
 }
 return <section className="bmw-money-owner" aria-label="Commission cost review"><header><h2>Commission cost review</h2><p>Review first-purchase commissions after publishing. Deduct documented sales tax and total payment gateway cost, including its tax only once. These are owner-reviewed estimates, not approved payouts. No transfer is available.</p></header>
 <div className="bmw-money-owner-nav"><button type="button" disabled={busy} onClick={()=>{setForm(null);setRefresh(v=>v+1);}}>Refresh queue</button></div>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{rows===null&&!error&&<p role="status">Loading review queue…</p>}
 {form?<form className="bhavishya-review-card" onSubmit={save}><h3>{form.row.referral_code} · Cost evidence</h3><p>Captured: {money(form.row.captured_minor)} · Frozen rate: {form.row.rate_bps/100}%</p>
 <label>Sales tax (₹)<input type="number" min="0" step=".01" required value={form.tax} disabled={busy} onChange={e=>change("tax",e.target.value)}/></label>
 <label>Total gateway cost including its tax (₹)<input type="number" min="0" step=".01" required value={form.fee} disabled={busy} onChange={e=>change("fee",e.target.value)}/></label>
 <label>Evidence reference (invoice or report ID)<input required minLength={5} maxLength={180} value={form.reference} disabled={busy} onChange={e=>change("reference",e.target.value)}/></label>
 <label>Reason for review<input required minLength={8} maxLength={500} value={form.reason} disabled={busy} onChange={e=>change("reason",e.target.value)}/></label>
 {net!==null&&net>=0&&<p>Net base: {money(net)} · Calculated commission: <strong>{money(Math.floor(net*form.row.rate_bps/10000))}</strong></p>}
 <button className="bhavishya-primary" disabled={busy||!valid}>{busy?"Saving…":"Save cost review"}</button><button className="bhavishya-secondary" type="button" disabled={busy} onClick={()=>setForm(null)}>Cancel</button></form>:<>
 {rows?.length===0&&<p>No first-purchase commissions to review yet.</p>}
 {rows?.map(r=><article className="bhavishya-review-card" key={r.order_id}><h3>{r.referral_code}</h3><p>{statuses[r.status]} · Test Mode</p><p>Order: {r.order_id}</p><p>Captured {money(r.captured_minor)} · Frozen rate {r.rate_bps/100}%</p><p>Reviewed net commission: {money(r.commission_minor)}</p>{["cost_review_required","owner_cost_reviewed"].includes(r.status)&&<button className="bhavishya-secondary" type="button" onClick={()=>edit(r)}>Review costs</button>}</article>)}
 <div className="bmw-money-owner-nav"><button type="button" disabled={offset===0||!rows} onClick={()=>setOffset(n=>Math.max(0,n-50))}>Previous</button><button type="button" disabled={!rows||rows.length!==50} onClick={()=>setOffset(n=>n+50)}>Next</button></div></>}
 </section>;
}

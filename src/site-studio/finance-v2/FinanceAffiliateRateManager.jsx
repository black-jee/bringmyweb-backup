import React,{useEffect,useRef,useState} from "react";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const bps=value=>{const m=String(value).trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);if(!m)return null;const n=Number(m[1])*100+Number((m[2]||"").padEnd(2,"0"));return Number.isSafeInteger(n)&&n>=0&&n<=5000?n:null;};
const pageSize=50;
function validateRows(rows){
 if(!Array.isArray(rows)||rows.length>pageSize||new Set(rows.map(r=>r?.affiliate_id)).size!==rows.length||rows.some(r=>!r||!uuid(r.affiliate_id)||typeof r.referral_code!=="string"||typeof r.status!=="string"||!Number.isSafeInteger(r.revision)||r.revision<0||typeof r.active_override!=="boolean"||(r.revision===0?(r.rate_bps!==null||r.expires_at!==null||r.active_override):(!Number.isInteger(r.rate_bps)||r.rate_bps<0||r.rate_bps>5000||!Number.isFinite(Date.parse(r.expires_at))))))throw Error("invalid rate directory");
 return rows;
}
function localDate(value){const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
export default function FinanceAffiliateRateManager({client}){
 const [rows,setRows]=useState(null),[offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const locked=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);setRows(null);
 (async()=>{try{const r=await client.rpc("finance_v2_owner_affiliate_rates",{p_limit:pageSize,p_offset:offset}).abortSignal(controller.signal);if(r.error)throw r.error;const validated=validateRows(r.data);if(active)setRows(validated);}catch{if(active)setError("Personal commission settings are unavailable. Verify your owner session or wait for the reviewed backend installation.");}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,offset,refresh]);
 const set=(key,value)=>setForm(f=>({...f,[key]:value}));
 const rate=form?bps(form.rate):null,expires=form?Date.parse(form.expiry):NaN;
 const valid=!!form&&rate!==null&&form.reason.trim().length>=5&&form.reason.trim().length<=500&&(!form.enabled||form.status==="active"&&Number.isFinite(expires)&&expires>Date.now()&&expires<=Date.now()+365*86400000);
 function edit(row){setNotice("");setError("");setForm({...row,enabled:row.status==="active",rate:String((row.rate_bps??0)/100),expiry:localDate(row.active_override?row.expires_at:Date.now()+7*86400000),reason:""});}
 async function save(e){e.preventDefault();if(locked.current||!valid||!rows)return;locked.current=true;setBusy(true);setError("");setNotice("");
 try{const {data,error}=await client.rpc("finance_v2_owner_save_affiliate_rate",{p_affiliate:form.affiliate_id,p_expected_revision:form.revision,p_rate_bps:rate,p_enabled:form.enabled,p_expires:form.enabled?new Date(expires).toISOString():new Date().toISOString(),p_reason:form.reason.trim()});if(error||!data||!uuid(data.id)||data.affiliate_id!==form.affiliate_id||data.revision!==form.revision+1||data.rate_bps!==rate||data.enabled!==form.enabled)throw error||Error();if(alive.current){setForm(null);setNotice("Commission revision saved. Existing orders and payout eligibility are unchanged.");}}
 catch(e){if(alive.current)setError(e?.message==="finance_v2_rate_revision_conflict"?"This affiliate rate changed. Close the form and refresh before trying again.":"Save not confirmed. Refresh before trying again.");}
 finally{locked.current=false;if(alive.current){setBusy(false);setRefresh(v=>v+1);}}
 }
 return <section className="bmw-money-owner" aria-label="Personal affiliate commission settings">
 <header><p className="bhavishya-kicker">FINANCE V2 · TESTING001</p><h2>Personal affiliate commission</h2><p>Set a temporary rate from 0% to 50% for an approved affiliate. This replaces the plan rate for eligible first purchases only. No payout is authorized here.</p></header>
 <div className="bmw-money-owner-nav"><button type="button" disabled={busy} onClick={()=>{setForm(null);setError("");setNotice("");setRefresh(v=>v+1);}}>Refresh affiliate rates</button></div>
 {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 {rows===null&&!error&&<p role="status">Loading affiliate rates…</p>}
 {form?<form className="bhavishya-review-card" onSubmit={save}><h3>Rate for {form.referral_code}</h3><p>Current revision: {form.revision}</p>
 <label>Personal commission (%)<input required type="number" min="0" max="50" step=".01" value={form.rate} disabled={busy} onChange={e=>set("rate",e.target.value)}/></label>
 <label><input type="checkbox" checked={form.enabled} disabled={busy||form.status!=="active"} onChange={e=>set("enabled",e.target.checked)}/> Enable personal rate</label>
 {form.enabled&&<label>Rate expires (your local time)<input required type="datetime-local" value={form.expiry} disabled={busy} onChange={e=>set("expiry",e.target.value)}/></label>}
 <label>Reason for rate change<input required minLength={5} maxLength={500} value={form.reason} disabled={busy} onChange={e=>set("reason",e.target.value)}/></label>
 <p>{form.enabled?"The rate applies to future eligible orders until expiry.":"Disabling the override restores the current plan rate for future orders."} Existing frozen orders are unchanged.</p>
 <button className="bhavishya-primary" disabled={busy||!valid||!rows}>{busy?"Saving…":"Save personal rate"}</button><button className="bhavishya-secondary" type="button" disabled={busy} onClick={()=>setForm(null)}>Cancel</button></form>:<>
 {rows?.length===0&&<p>No affiliates on this page.</p>}
 {rows?.map(r=><article className="bhavishya-review-card" key={r.affiliate_id}><h3>{r.referral_code}</h3><p>{r.status} · Revision {r.revision}</p><p>{r.active_override?<><strong>{r.rate_bps/100}%</strong> personal rate · Until {new Date(r.expires_at).toLocaleString("en-IN")}</>:"Standard plan rate"}</p><button type="button" className="bhavishya-secondary" disabled={busy||(r.status!=="active"&&!r.active_override)} onClick={()=>edit(r)}>Manage rate</button></article>)}
 <div className="bmw-money-owner-nav"><button type="button" disabled={busy||offset===0||!rows} onClick={()=>setOffset(n=>Math.max(0,n-pageSize))}>Previous affiliates</button><button type="button" disabled={busy||!rows||rows.length<pageSize||offset>=10000} onClick={()=>setOffset(n=>n+pageSize)}>Next affiliates</button></div>
 </>}
 </section>;
}

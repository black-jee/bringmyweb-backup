import React,{useEffect,useRef,useState} from "react";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const discount=v=>{const m=String(v).trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);if(!m)return null;const n=Number(m[1])*100+Number((m[2]||"").padEnd(2,"0"));return Number.isSafeInteger(n)&&n>=1&&n<=9000?n:null;};
const localDate=v=>{const d=new Date(v);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const validPlan=p=>uuid(p?.id)&&Number.isInteger(p.revision)&&p.revision>0&&typeof p.label==="string"&&Number.isInteger(p.amount_minor)&&p.amount_minor>=1000&&p.amount_minor<=10000000&&["tpl_biostudio_v1","tpl_skillbridge_education_v1"].includes(p.package_id)&&typeof p.enabled==="boolean";
const validOffer=o=>uuid(o?.id)&&uuid(o.plan_id)&&Number.isInteger(o.plan_revision)&&o.plan_revision>0&&Number.isInteger(o.revision)&&o.revision>0&&Number.isInteger(o.discount_bps)&&o.discount_bps>=1&&o.discount_bps<=9000&&typeof o.enabled==="boolean"&&Number.isFinite(Date.parse(o.expires_at));
export default function FinancePersonalOfferManager({client}){
 const [email,setEmail]=useState(""),[recipient,setRecipient]=useState(null),[plans,setPlans]=useState(null),[form,setForm]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function lookup(e){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");setRecipient(null);setForm(null);setPlans(null);const key=email.trim().toLowerCase();const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
 try{const [a,b]=await Promise.all([client.rpc("finance_v2_owner_offer_recipient",{p_email:key}).abortSignal(ctrl.signal),client.rpc("finance_v2_owner_catalogue").abortSignal(ctrl.signal)]);
 if(a.error||b.error)throw Error();if(a.data===null){if(alive.current)setError("No unique active account with that verified email was found.");return;}
 if(!uuid(a.data.account_id)||a.data.email!==key||!Array.isArray(a.data.offers)||a.data.offers.some(o=>!validOffer(o))||!Array.isArray(b.data)||b.data.some(p=>!validPlan(p)))throw Error();
 if(alive.current){setRecipient(a.data);setPlans(b.data);}
 }catch{if(alive.current)setError("Offer settings could not be loaded. Check your owner session or backend availability.");}finally{clearTimeout(timer);lock.current=false;if(alive.current)setBusy(false);}
 }
 function edit(p){const o=recipient.offers.find(x=>x.plan_id===p.id);setError("");setNotice("");setForm({plan:p,revision:o?.revision||0,oldPlanRevision:o?.plan_revision||p.revision,rate:String((o?.discount_bps||1000)/100),enabled:p.enabled,expiry:localDate(Date.now()+7*86400000),reason:""});}
 const set=(k,v)=>setForm(f=>({...f,[k]:v}));
 const rate=form?discount(form.rate):null,expires=form?Date.parse(form.expiry):NaN;
 const valid=!!form&&rate!==null&&form.reason.trim().length>=5&&form.reason.trim().length<=500&&(!form.enabled||form.plan.enabled&&Number.isFinite(expires)&&expires>Date.now()&&expires<=Date.now()+365*86400000);
 async function save(e){e.preventDefault();if(lock.current||!valid||!recipient)return;lock.current=true;setBusy(true);setError("");setNotice("");
 try{const {data,error}=await client.rpc("finance_v2_owner_save_personal_offer",{p_account:recipient.account_id,p_plan:form.plan.id,p_plan_revision:form.enabled?form.plan.revision:form.oldPlanRevision,p_expected_revision:form.revision,p_discount_bps:rate,p_enabled:form.enabled,p_expires:form.enabled?new Date(expires).toISOString():new Date().toISOString(),p_reason:form.reason.trim()});
 if(error||!validOffer(data)||data.account_id!==recipient.account_id||data.plan_id!==form.plan.id||data.revision!==form.revision+1||data.discount_bps!==rate||data.enabled!==form.enabled)throw error||Error();
 if(alive.current){setRecipient(r=>({...r,offers:[...r.offers.filter(o=>o.plan_id!==data.plan_id),data]}));setForm(null);setNotice("Personal offer saved. Existing orders and payment release settings are unchanged.");}
 }catch(e){if(alive.current){setRecipient(null);setForm(null);setPlans(null);setError(e?.message==="finance_v2_offer_already_bound"?"This customer already has a reserved or redeemed offer for this plan. Check their payment history.":"Save not confirmed. Look up the account again before retrying.");}}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <section className="bmw-money-owner" aria-label="Personal customer offers"><header><p className="bhavishya-kicker">FINANCE V2 · TESTING001</p><h2>Personal customer offers</h2><p>Choose a verified customer and a plan. Give up to 90% off once per customer and plan. The lower eligible price wins; discounts do not stack.</p></header>
 <form className="bhavishya-review-card" onSubmit={lookup}><label>Customer email<input type="email" required maxLength={254} value={email} disabled={busy} onChange={e=>{setEmail(e.target.value);setRecipient(null);setForm(null);setPlans(null);setNotice("");setError("");}}/></label><button className="bhavishya-primary" disabled={busy||!email.trim()}>{busy?"Checking…":"Find verified customer"}</button></form>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {recipient&&<><p>Verified account: <strong>{recipient.email}</strong></p>{form?<form className="bhavishya-review-card" onSubmit={save}><h3>{form.plan.label}</h3><p>Offer revision {form.revision} · Regular price {money(form.plan.amount_minor)}</p>
 <label>Personal discount (%)<input type="number" min=".01" max="90" step=".01" required value={form.rate} disabled={busy} onChange={e=>set("rate",e.target.value)}/></label>
 <label><input type="checkbox" checked={form.enabled} disabled={busy||!form.plan.enabled} onChange={e=>set("enabled",e.target.checked)}/> Enable personal offer</label>
 {form.enabled&&<><label>Offer expires (your local time)<input type="datetime-local" required value={form.expiry} disabled={busy} onChange={e=>set("expiry",e.target.value)}/></label>{rate!==null&&<p>Personal price: <strong>{money(Math.max(1000,Math.ceil(form.plan.amount_minor*(10000-rate)/10000)))}</strong> (minimum ₹10; any lower eligible introductory price wins).</p>}</>}
 <label>Reason for offer<input required minLength={5} maxLength={500} value={form.reason} disabled={busy} onChange={e=>set("reason",e.target.value)}/></label><button className="bhavishya-primary" disabled={busy||!valid}>{busy?"Saving…":"Save personal offer"}</button><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>setForm(null)}>Cancel</button></form>:<>{plans?.length===0&&<p>Create a publishing plan first.</p>}{plans?.filter(p=>p.enabled||recipient.offers.some(o=>o.plan_id===p.id)).map(p=>{const o=recipient.offers.find(x=>x.plan_id===p.id);return <article className="bhavishya-review-card" key={p.id}><h3>{p.label} · {p.package_id==="tpl_biostudio_v1"?"BioStudio":"My SkillBridge"}</h3><p>{money(p.amount_minor)} · Plan revision {p.revision}</p><p>{o?.enabled&&o.plan_revision===p.revision&&Date.parse(o.expires_at)>Date.now()?o.discount_bps/100+"% configured until "+new Date(o.expires_at).toLocaleString("en-IN"):"No current configured offer"}</p><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>edit(p)}>Manage offer</button></article>})}</>}</>}
 </section>;
}

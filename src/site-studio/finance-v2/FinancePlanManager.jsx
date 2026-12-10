import React,{useEffect,useRef,useState} from "react";
const packages=[["tpl_biostudio_v1","BioStudio"],["tpl_skillbridge_education_v1","My SkillBridge"]];
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const fresh=()=>({id:null,revision:0,package_id:packages[0][0],label:"",days:"30",price:"",intro:"",commission:"0",enabled:false,reason:""});
const templateLabel=id=>packages.find(p=>p[0]===id)?.[1]||"Template";
const decimal=value=>{const m=String(value).trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);if(!m)return null;const n=Number(m[1])*100+Number((m[2]||"").padEnd(2,"0"));return Number.isSafeInteger(n)?n:null;};
function validRows(data){if(!Array.isArray(data)||data.some(r=>!r||typeof r.id!=="string"||!packages.some(p=>p[0]===r.package_id)||!Number.isInteger(r.revision)||r.revision<1||typeof r.label!=="string"||!Number.isInteger(r.days)||r.days<1||r.days>3650||!Number.isInteger(r.amount_minor)||r.amount_minor<1000||r.amount_minor>10000000||(r.first_amount_minor!==null&&(!Number.isInteger(r.first_amount_minor)||r.first_amount_minor<1000||r.first_amount_minor>r.amount_minor))||!Number.isInteger(r.affiliate_bps)||r.affiliate_bps<0||r.affiliate_bps>5000||typeof r.enabled!=="boolean"))throw Error("Invalid catalogue");return data;}
export default function FinancePlanManager({client}){
 const [templateFilter,setTemplateFilter]=useState("all");
 const [rows,setRows]=useState(null),[form,setForm]=useState(null),[version,setVersion]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const [readiness,setReadiness]=useState(null),[checkingProvider,setCheckingProvider]=useState(false),[readinessError,setReadinessError]=useState("");
 const [legacyEmail,setLegacyEmail]=useState(""),[legacyChecking,setLegacyChecking]=useState(false),[legacyResult,setLegacyResult]=useState(null),[legacyError,setLegacyError]=useState("");
 const legacyLock=useRef(false);
 async function checkLegacy(e){
  e.preventDefault();if(legacyLock.current)return;legacyLock.current=true;setLegacyChecking(true);setLegacyResult(null);setLegacyError("");
  try{
   const {data,error}=await client.functions.invoke("finance-v2-provider",{body:{action:"legacy-readiness",email:legacyEmail.trim().toLowerCase()}});
   if(error||data?.target!=="Testing001"||data.readOnly!==true||!["verified","provider_review_required","account_unavailable","financial_review","existing_order_review","ambiguous_site","historical_review","diagnostic_unavailable"].includes(data.status))throw Error();
   if(["verified","provider_review_required"].includes(data.status)&&(!packages.some(p=>p[0]===data.template)||!Number.isInteger(data.enabledPlans)||data.enabledPlans<0||!Number.isFinite(Date.parse(data.expiresAt))||typeof data.checkoutSwitch!=="boolean"))throw Error();
   if(alive.current)setLegacyResult(data);
  }catch{if(alive.current)setLegacyError("Historical verification could not be completed. Check your secure owner session and the Test Mode connection.");}
  finally{legacyLock.current=false;if(alive.current)setLegacyChecking(false);}
 }
 const probeLock=useRef(false);
 const lock=useRef(false),alive=useRef(false);
 async function checkProvider(){
  if(probeLock.current)return;probeLock.current=true;setCheckingProvider(true);setReadiness(null);setReadinessError("");
  try{
   const {data,error}=await client.functions.invoke("finance-v2-provider",{body:{action:"readiness"}});
   const keys=["testLane","testCredentials","serviceCredentialPresent","submitEnabled","providerReachable","ready"];
   if(error||data?.target!=="Testing001"||keys.some(k=>typeof data[k]!=="boolean")||data.ready!==keys.slice(0,-1).every(k=>data[k]))throw Error();
   if(alive.current)setReadiness(data);
  }catch{if(alive.current)setReadinessError("Provider readiness could not be confirmed. No payment was initiated.");}
  finally{probeLock.current=false;if(alive.current)setCheckingProvider(false);}
 }
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);setRows(null);
 (async()=>{try{const {data,error}=await client.rpc("finance_v2_owner_catalogue").abortSignal(controller.signal);if(error)throw Error();const result=validRows(data);if(active)setRows(result);}catch{if(active)setError("Unable to load plans. Verify your owner session and refresh.");}finally{clearTimeout(timer);}})();
 return()=>{active=false;clearTimeout(timer);controller.abort();};},[client,version]);
 const set=(k,v)=>setForm(old=>({...old,[k]:v}));
 function start(row){setError("");setNotice("");setForm(row?{...row,days:String(row.days),price:String(row.amount_minor/100),intro:row.first_amount_minor===null?"":String(row.first_amount_minor/100),commission:String(row.affiliate_bps/100),reason:""}:{...fresh(),package_id:templateFilter==="all"?packages[0][0]:templateFilter});}
 const price=form?decimal(form.price):null,intro=form?.intro?decimal(form.intro):null,commission=form?decimal(form.commission):null,days=Number(form?.days);
 const valid=!!form&&form.label.trim().length>=2&&form.label.trim().length<=60&&Number.isInteger(days)&&days>=1&&days<=3650&&price!==null&&price>=1000&&price<=10000000&&(!form.intro||intro!==null&&intro>=1000&&intro<=price)&&commission!==null&&commission>=0&&commission<=5000&&form.reason.trim().length>=8&&form.reason.trim().length<=500;
 const missing=form?(!form.label.trim()||form.label.trim().length<2?"Enter a plan name.":!Number.isInteger(days)||days<1||days>3650?"Choose a validity of 1–3650 days.":price===null||price<1000||price>10000000?"Enter a regular price between ₹10 and ₹100,000.":form.intro&&(intro===null||intro<1000||intro>price)?"Introductory price must be ₹10 or more and no higher than the regular price.":commission===null||commission<0||commission>5000?"Commission must be between 0% and 50%.":form.reason.trim().length<8?"Add a reason of at least 8 characters.":"Check all fields."):null;
 async function save(e){e.preventDefault();if(lock.current||!valid||!rows)return;lock.current=true;setBusy(true);setError("");setNotice("");
 try{const {data,error}=await client.rpc("finance_v2_owner_save_plan",{p_id:form.id,p_expected_revision:form.revision,p_package:form.package_id,p_label:form.label.trim(),p_days:days,p_amount_minor:price,p_first_amount_minor:intro,p_affiliate_bps:commission,p_enabled:form.enabled,p_reason:form.reason.trim()});if(error||!data?.id||data.revision!==form.revision+1||(form.id&&data.id!==form.id))throw error||Error();if(alive.current){setTemplateFilter("all");setForm(null);setNotice("Plan revision saved. Payments are not enabled by this action.");}}
 catch(error){if(alive.current)setError(error?.message==="finance_v2_duplicate_active_duration"?"Another enabled plan already uses that duration for this template.":error?.message==="finance_v2_revision_conflict"?"This plan changed. Close the form and refresh before editing again.":"Save was not confirmed. Refresh the catalogue before retrying.");}
 finally{lock.current=false;if(alive.current){setBusy(false);setVersion(v=>v+1);}}
 }
 return <section aria-label="Finance V2 plan management" className="bmw-money-owner">
 <header><p className="bhavishya-kicker">FINANCE V2 · TESTING001</p><h1>Publishing plans</h1><p>Each template has independent pricing. Changes apply to new purchases immediately; existing paid validity stays unchanged.</p></header>
 <div className="bmw-money-owner-nav"><button className="bhavishya-primary" type="button" disabled={busy||!rows||!!form} onClick={()=>start(null)}>Create plan</button><button type="button" disabled={busy} onClick={()=>{setForm(null);setError("");setVersion(v=>v+1);}}>Refresh</button></div>
 {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 {rows===null&&!error&&<p role="status">Loading catalogue…</p>}
 {form?<form className="bhavishya-review-card" onSubmit={save}><h2>{form.id?"Edit plan":"New plan"}</h2>
 <label>Template<select aria-label="Template" disabled={busy||!!form.id} value={form.package_id} onChange={e=>set("package_id",e.target.value)}>{packages.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label>Plan name<input required maxLength={60} value={form.label} onChange={e=>set("label",e.target.value)} disabled={busy}/></label>
 <label>Validity in days<input required type="number" min="1" max="3650" value={form.days} onChange={e=>set("days",e.target.value)} disabled={busy}/></label>
 <label>Regular price (₹)<input required type="number" min="10" max="100000" step=".01" value={form.price} onChange={e=>set("price",e.target.value)} disabled={busy}/></label>
 <label>Optional first-purchase price (₹)<input type="number" min="10" max={form.price||undefined} step=".01" value={form.intro} onChange={e=>set("intro",e.target.value)} disabled={busy}/></label>
 <label>Affiliate commission (%) — policy configuration only<input required type="number" min="0" max="50" step=".01" value={form.commission} onChange={e=>set("commission",e.target.value)} disabled={busy}/></label>
 <label><input type="checkbox" checked={form.enabled} onChange={e=>set("enabled",e.target.checked)} disabled={busy}/> Show this plan in the new catalogue</label>
 <label>Reason for change<input required minLength={8} maxLength={500} value={form.reason} onChange={e=>set("reason",e.target.value)} disabled={busy}/></label>
 <p>Existing purchased time and previous revisions remain unchanged.</p>{!valid&&<p role="status">To save: {missing}</p>}
 <button className="bhavishya-primary" disabled={busy||!valid||!rows}>{busy?"Saving…":"Save plan revision"}</button><button type="button" className="bhavishya-secondary" onClick={()=>setForm(null)} disabled={busy}>Cancel</button></form>:<>
 {rows?.length===0&&<p className="bmw-finance-empty">No plans yet. Create your first plan when ready.</p>}
 {rows&&<div className="bmw-money-owner-nav" aria-label="Filter publishing plans">{[["all","All templates"],...packages].map(([id,label])=><button type="button" key={id} aria-pressed={templateFilter===id} onClick={()=>setTemplateFilter(id)}>{label}</button>)}</div>}
 {rows?.length>0&&templateFilter!=="all"&&!rows.some(r=>r.package_id===templateFilter)&&<p className="bmw-finance-empty">No plans for {templateLabel(templateFilter)}. Choose Create plan to add one.</p>}
 {rows&&packages.filter(([id])=>templateFilter==="all"||id===templateFilter).map(([id,name])=>{const list=rows.filter(r=>r.package_id===id).sort((a,b)=>a.days-b.days||a.label.localeCompare(b.label));if(!list.length)return null;return <section key={id} className="bmw-catalogue-group" aria-label={name+" pricing"}><header><h2>{name}</h2><p>{list.filter(r=>r.enabled).length} active · {list.length} total plans</p></header><div className="bmw-catalogue-grid">{list.map(row=><article className="bhavishya-review-card bmw-catalogue-plan" key={row.id}><div className="bmw-plan-heading"><h3>{row.label} · {name}</h3><span className={"bmw-plan-state"+(row.enabled?" is-active":"")}>{row.enabled?"Enabled":"Disabled"}</span></div><p className="bmw-plan-price"><strong>{money(row.amount_minor)}</strong><span>{row.days} days</span></p>{row.first_amount_minor!==null&&<p className="bmw-plan-offer">First purchase: {money(row.first_amount_minor)}</p>}<p className="bmw-plan-meta">Commission: {row.affiliate_bps/100}% · Revision {row.revision}</p><button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>start(row)}>Edit or disable</button></article>)}</div></section>;})}
 </>}
 <article className="bhavishya-review-card"><h2>Test Mode connection</h2><p>Check Razorpay credentials and the provider release switch. This does not activate checkout or create a payment.</p>
 <button type="button" className="bhavishya-secondary" onClick={()=>void checkProvider()} disabled={checkingProvider}>{checkingProvider?"Checking connection…":"Check Test Mode connection"}</button>
 {readinessError&&<p role="alert">{readinessError}</p>}{readiness&&<div role="status"><p>Test Mode: {readiness.testLane?"Confirmed":"Not enabled"}</p><p>Test credentials: {readiness.testCredentials?"Configured":"Missing or incorrect mode"}</p><p>Razorpay connection: {readiness.providerReachable?"Verified":"Not verified"}</p><p>Provider submission switch: {readiness.submitEnabled?"Enabled":"Closed"}</p><p>{readiness.ready?"Provider checks passed. See Release status for global checkout availability.":"Provider not ready for checkout."}</p></div>}</article>

 <form className="bhavishya-review-card" onSubmit={checkLegacy}>
 <h2>Verify existing subscription</h2><p>Check the original payment using the installed Test Mode credentials. This does not create an order or change validity.</p>
 <label>Existing customer email<input type="email" required maxLength={254} value={legacyEmail} disabled={legacyChecking} onChange={e=>{setLegacyEmail(e.target.value);setLegacyResult(null);setLegacyError("");}}/></label>
 <button type="submit" className="bhavishya-primary" disabled={legacyChecking||!legacyEmail.trim()}>{legacyChecking?"Verifying historical payment…":"Verify existing subscription"}</button>
 {legacyError&&<p role="alert">{legacyError}</p>}
 {legacyResult&&<div role="status" style={{gridColumn:"1/-1"}}><p><strong>{{verified:"Original payment verified",provider_review_required:"Original payment could not be verified with installed Razorpay credentials",account_unavailable:"No verified active customer found",financial_review:"Financial review required",existing_order_review:"Existing order or legal review required",ambiguous_site:"Multiple historical websites require review",historical_review:"No supported historical subscription found",diagnostic_unavailable:"Diagnostic unavailable"}[legacyResult.status]}</strong></p>
 {legacyResult.template&&<><p>Template: {templateLabel(legacyResult.template)} · Current expiry: {new Date(legacyResult.expiresAt).toLocaleString("en-IN")}</p><p>Enabled plans: {legacyResult.enabledPlans} · Provider switch: {legacyResult.checkoutSwitch?"Enabled":"Closed"}</p>{legacyResult.enabledPlans===0&&<p>Create and enable a plan for this template before testing renewal.</p>}</>}
 <p>No order or payment was created.</p></div>}
 </form>
 </section>;
}

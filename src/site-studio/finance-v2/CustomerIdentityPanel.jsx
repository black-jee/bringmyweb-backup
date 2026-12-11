import React,{useEffect,useId,useRef,useState} from "react";
import {INDIA_STATES,stateLabel,cleanCustomerName,validateCustomerIdentity,validateBillingIdentity} from "./customer-identity-model.js";
export const customerIdentityPreview=import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co";
export default function CustomerIdentityPanel({client,mode="billing",disabled=false,onConfirmed}){
 const account=mode==="account",checkout=mode==="checkout";
 const id=useId(),lock=useRef(false),generation=useRef(0);
 const [data,setData]=useState(null),[name,setName]=useState(""),[state,setState]=useState(""),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[revision,setRevision]=useState(0),[confirmed,setConfirmed]=useState(false);
 function populate(v){setData(v);setName(account?v.display_name??"":v.billing?.billing_name??v.display_name??"");setState(v.billing?.state_code??"");setEditing(account||!v.billing);}
 useEffect(()=>{
  const token=++generation.current,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  setData(null);setError("");setNotice("");setConfirmed(false);
  (async()=>{try{const r=await client.rpc("get_my_customer_identity").abortSignal(controller.signal);if(r.error)throw r.error;const v=validateCustomerIdentity(r.data);if(generation.current===token)populate(v);}catch{if(generation.current===token)setError("Details could not be loaded. Try again.");}finally{clearTimeout(timer);}})();
  return()=>{generation.current++;clearTimeout(timer);controller.abort();if(checkout)onConfirmed?.(null);};
 },[client,mode,revision]);
 function beginEdit(){if(disabled||lock.current)return;setEditing(true);setConfirmed(false);onConfirmed?.(null);setNotice("");}
 function retry(){if(disabled||lock.current)return;onConfirmed?.(null);setRevision(v=>v+1);}
 async function save(event){
  event.preventDefault();if(disabled||lock.current||!data)return;
  let clean;try{clean=cleanCustomerName(name);if(!account&&!stateLabel(state))throw Error("state");}catch{setError(account?"Enter a valid name.":"Enter a valid name and select your state.");return;}
  const token=generation.current;lock.current=true;setBusy(true);setError("");setNotice("");
  try{
   if(account){
    const r=await client.rpc("update_my_customer_display_name",{p_name:clean});
    if(r.error||r.data?.display_name!==clean)throw Error("save");
    if(generation.current===token){setData(v=>({...v,display_name:clean}));setName(clean);setNotice("Account name saved.");}
   }else{
    const r=await client.rpc("save_my_customer_billing_profile",{p_name:clean,p_country:"IN",p_state:state,p_expected_revision:data.billing?.revision??0});
    if(r.error){if(r.error.code==="40001")throw Error("conflict");throw Error("save");}
    const v=validateBillingIdentity(r.data);if(v.billing_name!==clean||v.state_code!==state)throw Error("save");
    if(generation.current===token){setData(prev=>({...prev,billing:v}));setName(v.billing_name);setEditing(false);setNotice("Billing details saved.");if(checkout){setConfirmed(true);onConfirmed?.(v.revision);}}
   }
  }catch(e){if(generation.current===token)setError(e.message==="conflict"?"Your details changed in another session. Reload before saving.":"Details could not be saved. Try again.");}
  finally{lock.current=false;if(generation.current===token)setBusy(false);}
 }
 const locked=disabled||busy;
 const heading=account?"Account details":"Billing details";
 return <section className={checkout?"fv2-identity-panel fv2-identity-checkout":"fv2-card fv2-history fv2-identity-panel"} aria-label={heading}>
  <header className="fv2-section-heading"><h2>{heading}</h2><p>{account?"Manage the name on your account. Your login email is managed separately.":checkout?"Confirm your private billing details for this purchase.":"Save once and reuse for future purchases. These details are not published on your website."}</p></header>
  {error&&<p role="alert" className="fv2-info">{error} {(!data||error.includes("another session"))&&<button type="button" className="studio-secondary" disabled={locked} onClick={retry}>Reload details</button>}</p>}
  {notice&&<p role="status">{notice}</p>}
  {!data?!error&&<p role="status">Loading details…</p>:<>
   <div className="fv2-identity-email"><small>Verified account email</small><strong>{data.verified_email??"Email not verified"}</strong></div>
   {checkout&&!data.verified_email?<p role="alert">Verify your account email before starting a new purchase.</p>:editing?<form className="fv2-identity-form" onSubmit={save}>
    <label htmlFor={id+"-name"}>{account?"Full name":"Billing name"}</label>
    <input id={id+"-name"} name={account?"name":"billing-name"} autoComplete="name" required maxLength={120} value={name} onChange={e=>setName(e.target.value)} disabled={locked}/>
    {!account&&<><div className="fv2-identity-country"><small>Billing country</small><strong>India</strong></div><label htmlFor={id+"-state"}>State / Union Territory</label><select id={id+"-state"} required value={state} onChange={e=>setState(e.target.value)} disabled={locked}><option value="">Select your state</option>{[...INDIA_STATES].sort((a,b)=>a[1].localeCompare(b[1],"en-IN")).map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></>}
    <button type="submit" className="studio-primary" disabled={locked}>{busy?"Saving…":checkout?"Save & confirm":account?"Save name":"Save billing details"}</button>
    {!account&&data.billing&&<button type="button" className="studio-secondary" disabled={locked} onClick={()=>{setName(data.billing.billing_name);setState(data.billing.state_code);setEditing(false);setError("");}}>Cancel editing</button>}
   </form>:<div className="fv2-identity-summary"><strong>{data.billing.billing_name}</strong><span>{stateLabel(data.billing.state_code)}, India</span><div className="fv2-identity-actions">{checkout&&!confirmed&&<button type="button" className="studio-primary" disabled={locked} onClick={()=>{setConfirmed(true);onConfirmed?.(data.billing.revision);}}>Confirm billing details</button>}{checkout&&confirmed&&<span role="status">Billing details confirmed</span>}<button type="button" className="studio-secondary" disabled={locked} onClick={beginEdit}>Edit details</button></div></div>}
   {!account&&<p className="fv2-footnote">Only necessary billing details are collected. No PAN, Aadhaar or mobile number is requested here.</p>}
  </>}
 </section>;
}

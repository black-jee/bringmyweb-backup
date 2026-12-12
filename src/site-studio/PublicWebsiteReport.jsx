import React,{useEffect,useRef,useState} from "react";
import {REPORT_CATEGORIES,reportPayload} from "./public-report-intake.js";
let turnstileLoad;
function loadTurnstile(){
 if(window.turnstile)return Promise.resolve(window.turnstile);
 if(!turnstileLoad)turnstileLoad=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.async=true;
  script.onload=()=>window.turnstile?resolve(window.turnstile):reject(Error("Security check unavailable"));
  script.onerror=()=>{script.remove();reject(Error("Security check unavailable"));};
  document.head.appendChild(script);
 }).catch(error=>{turnstileLoad=null;throw error;});
 return turnstileLoad;
}
export default function PublicWebsiteReport({slug,siteKey,client}){
 const [open,setOpen]=useState(false),[category,setCategory]=useState("broken_link_or_button"),[description,setDescription]=useState(""),[email,setEmail]=useState(""),[token,setToken]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[challengeRevision,setChallengeRevision]=useState(0);
 const widgetHost=useRef(null),widget=useRef(null),lock=useRef(false);
 useEffect(()=>{
  if(!open)return;
  let active=true,api=null;
  setToken("");
  loadTurnstile().then(turnstile=>{
   if(!active||!widgetHost.current)return;
   api=turnstile;
   widget.current=api.render(widgetHost.current,{sitekey:siteKey,action:"website_problem_report",theme:"auto",size:"flexible",callback:value=>{if(active)setToken(value);},"expired-callback":()=>{if(active)setToken("");},"error-callback":()=>{if(active){setToken("");setError("Security check unavailable. Retry the check.");}}});
  }).catch(()=>{if(active)setError("Security check unavailable. Retry the check.");});
  return()=>{active=false;if(api&&widget.current!==null){api.remove(widget.current);widget.current=null;}};
 },[open,siteKey,challengeRevision]);
 async function submit(event){
  event.preventDefault();
  if(lock.current||!token)return;
  let payload;
  try{payload=reportPayload({slug,category,pagePath:window.location.pathname,description,contactEmail:email,turnstileToken:token});}catch(e){setError(e.message);return;}
  lock.current=true;setBusy(true);setMessage("");setError("");
  try{
   const {data,error:requestError}=await client.functions.invoke("submit-website-problem-report",{body:payload});
   if(requestError||data?.ok!==true)throw Error("unconfirmed");
   setDescription("");setEmail("");setMessage("Report received. Thank you for letting us know.");
  }catch{setError("Report submission was not confirmed. Please try again later.");}
  finally{setToken("");setChallengeRevision(v=>v+1);setBusy(false);lock.current=false;}
 }
 return <aside aria-label="Report website problem" style={{maxWidth:560,margin:"16px auto",padding:"0 16px",font:"14px/1.5 system-ui",color:"#344054"}}>
  <button type="button" aria-expanded={open} disabled={busy} onClick={()=>{setOpen(v=>!v);setError("");setMessage("");}} style={{border:0,background:"transparent",color:"inherit",textDecoration:"underline",cursor:"pointer"}}>Report a website problem</button>
  {open&&<form onSubmit={submit} style={{display:"grid",gap:12,padding:16,border:"1px solid #D0D5DD",borderRadius:12,background:"#fff",marginTop:8}}>
   <strong>Tell BringMyWeb what went wrong</strong>
   <small>Reports go privately to the platform team. Do not include passwords, payment details or other sensitive information. Contact email is optional.</small>
   <label>Problem<select value={category} onChange={e=>setCategory(e.target.value)} disabled={busy} style={{display:"block",width:"100%"}}>{REPORT_CATEGORIES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label>Description<textarea required maxLength={1000} rows={3} value={description} onChange={e=>setDescription(e.target.value)} disabled={busy} style={{display:"block",width:"100%",boxSizing:"border-box"}}/></label>
   <label>Email (optional)<input type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} disabled={busy} style={{display:"block",width:"100%",boxSizing:"border-box"}}/></label>
   <div ref={widgetHost}/>
   {!token&&<button type="button" disabled={busy} onClick={()=>{setError("");setChallengeRevision(v=>v+1);}}>Retry security check</button>}
   {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
   <button type="submit" disabled={busy||!token||!description.trim()}>{busy?"Sending…":"Send report"}</button>
  </form>}
 </aside>;
}

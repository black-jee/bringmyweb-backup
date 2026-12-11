import React,{useEffect,useRef,useState} from "react";

// Financial sections require an elevated session. The database remains the
// authority; never use this UI state as a replacement for RPC authorization.
export default function OwnerFinanceAccess({client,children}){
 const [revision,setRevision]=useState(0),[status,setStatus]=useState("checking"),[factorId,setFactorId]=useState(""),[code,setCode]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const lock=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  let active=true;
  setStatus("checking");setFactorId("");setCode("");setError("");
  (async()=>{
   try{
    const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if(assurance.error||!assurance.data)throw Error();
    if(!active)return;
    if(assurance.data.currentLevel==="aal2"){setStatus("verified");return;}
    const factors=await client.auth.mfa.listFactors();
    if(factors.error||!Array.isArray(factors.data?.totp))throw Error();
    if(active){setFactorId(factors.data.totp.find(f=>f.status==="verified")?.id||"");setStatus("required");}
   }catch{if(active){setStatus("error");setError("Could not check your secure session. Try again.");}}
  })();
  return()=>{active=false;};
 },[client,revision]);
 async function verify(e){
  e.preventDefault();
  if(lock.current||status!=="required"||!factorId||!/^\d{6}$/.test(code))return;
  lock.current=true;setBusy(true);setError("");
  try{
   const result=await client.auth.mfa.challengeAndVerify({factorId,code});
   if(result.error)throw Error();
   if(mounted.current)setRevision(n=>n+1);
  }catch{if(mounted.current){setCode("");setError("Verification failed. Enter a current authenticator code and retry.");}}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 if(status==="verified")return children;
 return <section className="bhavishya-review-card" aria-label="Owner financial verification">
  <h2>Verify to access financial controls</h2><p>Financial controls require a verified authenticator session. Customer sign-in is unaffected.</p>
  {status==="checking"?<p role="status">Checking your secure session…</p>:status==="required"&&factorId?<form onSubmit={verify}><label>Authenticator code<input autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,""))} disabled={busy}/></label><button className="bhavishya-primary" disabled={busy||code.length!==6}>{busy?"Verifying…":"Verify and continue"}</button></form>:status==="required"?<p>No verified authenticator is available. Configure one through Settings &amp; security before changing financial settings.</p>:null}
  {error&&<p role="alert">{error}</p>}<button type="button" className="bhavishya-secondary" disabled={busy||status==="checking"} onClick={()=>setRevision(n=>n+1)}>Retry verification</button>
 </section>;
}

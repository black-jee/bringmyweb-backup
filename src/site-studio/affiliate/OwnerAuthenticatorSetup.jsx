import React,{useEffect,useRef,useState} from "react";
import {beginOwnerAuthenticator,verifyOwnerAuthenticator} from "./owner-authenticator.js";
export default function OwnerAuthenticatorSetup({supabase,ownerId,onVerified,hasVerifiedFactor}){
 const [factor,setFactor]=useState(null),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function start(){
  if(lock.current||!ownerId)return;
  lock.current=true;setBusy(true);setError("");
  try{const result=await beginOwnerAuthenticator(supabase.auth,ownerId);if(alive.current)setFactor(result);}
  catch{if(alive.current)setError("Authenticator setup could not start. Check your session and try again.");}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 async function verify(event){
  event.preventDefault();if(lock.current||!factor||!/^\d{6}$/.test(code))return;
  lock.current=true;setBusy(true);setError("");
  try{await verifyOwnerAuthenticator(supabase.auth,ownerId,factor.factorId,code);if(alive.current){setFactor(null);setCode("");onVerified?.();}}
  catch{if(alive.current){setCode("");setError("Verification did not establish MFA. Enter a fresh code or sign in again.");}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <section className="bhavishya-existing-card" aria-label="Owner authenticator setup">
 <h2>{hasVerifiedFactor?"Verify your authenticator":"Set up your authenticator"}</h2>
 <p>Use your authenticator app. Verification can sign out your other sessions. Never share the setup key or code.</p>
 {!factor?<button type="button" className="bhavishya-primary" disabled={busy} onClick={start}>{busy?"Preparing…":hasVerifiedFactor?"Verify session":"Set up authenticator"}</button>:<form onSubmit={verify}>
 {factor.secret&&<div>{factor.qrCode&&<img src={factor.qrCode} alt="Private authenticator setup QR code" width="180" height="180"/>}<p>Scan this QR code or enter the manual setup key in your authenticator app.</p><details><summary>Manual setup key</summary><code>{factor.secret}</code></details></div>}
 <label>Six-digit authenticator code <input autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} disabled={busy} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,""))}/></label>
 <button type="submit" className="bhavishya-primary" disabled={busy||code.length!==6}>{busy?"Verifying…":"Verify authenticator"}</button>
 </form>}
 {error&&<p role="alert" className="bhavishya-error">{error}</p>}
 </section>;
}

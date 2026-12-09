import React,{useEffect,useRef,useState} from "react";
import {validateAccessPass} from "./access-pass-client.js";
const duration=h=>h%24===0?h/24+" "+(h===24?"day":"days"):h+" "+(h===1?"hour":"hours");
export function AccessPassPanel({client,projectId,draftId,disabled,refreshKey,onClaimed,onBusy}){
 const [state,setState]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const mounted=useRef(false),lock=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  let live=true;setState(null);setError("");
  client.rpc("commercial_test_my_access_pass",{p_draft:draftId}).then(({data,error})=>{
   if(error)throw Error();const next=validateAccessPass(data,{projectId,draftId});if(live)setState(next);
  }).catch(()=>{if(live)setError("Could not check personal publishing invitations. Refresh before claiming one.");});
  return()=>{live=false;};
 },[client,projectId,draftId,refreshKey,revision]);
 async function claim(){
  if(disabled||lock.current||state?.status!=="invited"||!state.enabled)return;
  lock.current=true;setBusy(true);onBusy(true);setError("");
  try{
   const {data,error}=await client.rpc("commercial_test_claim_my_access_pass",{p_pass:state.id,p_draft:draftId});
   if(error||data!==state.id)throw Error();
   if(mounted.current){setState(null);onClaimed();setRevision(v=>v+1);}
  }catch{if(mounted.current){setError("Claim not confirmed. Check your invitation and saved website again before retrying.");setState(null);}}
  finally{lock.current=false;onBusy(false);if(mounted.current)setBusy(false);}
 }
 if(!state&&!error)return null;
 if(state?.status==="none"&&!error)return null;
 return <section className="bmw-billing-message" aria-label="Private complimentary publishing">
  <strong>Your complimentary access</strong>
  {error&&<><p role="alert">{error}</p><button className="studio-secondary" type="button" disabled={disabled||busy} onClick={()=>setRevision(v=>v+1)}>Refresh invitation</button></>}
  {state?.status==="invited"&&<><p>You have {duration(state.hours)} of free publishing on this website. Claiming binds this account to this website and template. Your time starts when publishing succeeds.</p>{state.claimBy&&<p>Claim by {new Date(state.claimBy).toLocaleString("en-IN")}.</p>}<button type="button" className="studio-primary" disabled={disabled||busy||!state.enabled} onClick={()=>void claim()}>{busy?"Claiming…":"Claim free access · ₹0"}</button></>}
  {state?.status==="claimed"&&<p>{duration(state.hours)} reserved. {state.enabled?"Review the policies and publish with the free access button below.":"New access-pass activation is temporarily disabled."}</p>}
  {state?.status==="active"&&<p>Complimentary access ends {new Date(state.expiresAt).toLocaleString("en-IN")}. Republish without a charge while active. Paid purchases are separate. When converting a complimentary-only website to a paid plan, the paid period starts at verified payment; it is not automatically added after the free period.</p>}
 </section>;
}

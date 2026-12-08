import React,{useState,useEffect,useRef} from "react";
export default function AffiliateManualDestination({client,onUpdated}){
 const [status,setStatus]=useState(null),[vpa,setVpa]=useState(""),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[revision,setRevision]=useState(0);
 const lock=useRef(false);
 useEffect(()=>{let alive=true;client.manualDestinationStatus().then(s=>{if(alive)setStatus(s||"none");},()=>{if(alive)setError(true);});return()=>{alive=false;};},[client,revision]);
 async function submit(e){e.preventDefault();if(lock.current||!consent||! /^[a-z0-9._-]{2,80}@[a-z0-9._-]{2,40}$/i.test(vpa.trim()))return;lock.current=true;setBusy(true);setError(false);try{await client.submitManualDestination(vpa.trim(),true);setStatus("pending");setVpa("");setConsent(false);onUpdated?.();}catch{setError(true);}finally{lock.current=false;setBusy(false);}}
 return <section><h3>Payout UPI account</h3><p>{status==="pending"?"Your UPI account is awaiting review.":status==="approved"?"Your UPI account was manually reviewed.":status==="rejected"?"Your previous submission was rejected. Submit the correct UPI ID.":"Add your own UPI ID to receive affiliate payouts."}</p>
 {status!==null&&status!=="pending"&&<form onSubmit={submit}><label>UPI ID<input value={vpa} onChange={e=>setVpa(e.target.value)} autoComplete="off" maxLength={121} placeholder="yourname@bank" disabled={busy}/></label><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/> This is my own account. I consent to the owner reviewing it for payouts.</label><button disabled={busy||!consent||!vpa.trim()}>Submit for review</button></form>}
 <button type="button" disabled={busy} onClick={()=>{setError(false);setRevision(v=>v+1);onUpdated?.();}}>Refresh UPI status</button>{error&&<p role="alert">Unable to update UPI details. Check whether a withdrawal or account review is pending.</p>}</section>;
}

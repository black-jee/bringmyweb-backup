import React,{useEffect,useRef,useState} from "react";
import {ShieldCheck,Trash2,X} from "lucide-react";
import {readSiteDeletionStatus,siteDeletionCopy} from "./site-deletion-client.js";
import "../reconstruction/website-action-dialog.css";
export default function SiteDeletionDialog({client,site,busy,onCancel,onConfirm,onMakePrivate,onBilling,onSupport}){
 const dialogRef=useRef(null),lock=useRef(false),mounted=useRef(false);
 const [status,setStatus]=useState(null),[checking,setChecking]=useState(true),[error,setError]=useState(""),[submitting,setSubmitting]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{mounted.current=true;const d=dialogRef.current,previous=document.activeElement;d.showModal();return()=>{mounted.current=false;d.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[]);
 useEffect(()=>{const controller=new AbortController();setStatus(null);setChecking(true);setError("");readSiteDeletionStatus(client,site.id,controller.signal).then(value=>{if(!controller.signal.aborted)setStatus(value);}).catch(()=>{if(!controller.signal.aborted)setError("We could not check this website. No deletion is available until verification succeeds.");}).finally(()=>{if(!controller.signal.aborted)setChecking(false);});return()=>controller.abort();},[client,site.id,attempt]);
 const blocked=busy||submitting,eligible=status?.classification==="eligible",copy=siteDeletionCopy(status);
 const cancel=event=>{event?.preventDefault();if(!blocked&&!lock.current)onCancel();};
 const submit=async event=>{event.preventDefault();if(!eligible||blocked||lock.current||checking)return;lock.current=true;setSubmitting(true);setError("");try{await onConfirm(site,status);}catch(reason){if(mounted.current){setStatus(null);setError(reason?.message||"Deletion could not be confirmed. Refresh My Sites before trying again.");}}finally{lock.current=false;if(mounted.current)setSubmitting(false);}};
 return <dialog ref={dialogRef} className="bmw-website-action-dialog bmw-site-deletion-dialog" aria-labelledby="bmw-deletion-title" aria-describedby="bmw-deletion-description" onCancel={cancel}>
 <form onSubmit={submit}>
 <div className="bmw-action-heading"><span className={"bmw-action-icon"+(eligible?" bmw-action-icon--danger":"")}>{eligible?<Trash2 size={21}/>:<ShieldCheck size={21}/>}</span><button type="button" aria-label="Close dialog" className="bmw-action-close" onClick={cancel} disabled={blocked}><X size={19}/></button></div>
 <h2 id="bmw-deletion-title">{copy.title}</h2><p className="bmw-deletion-site-name">{status?.name||site.name}</p><p id="bmw-deletion-description">{copy.body}</p>
 {checking&&<p role="status">Checking your website history…</p>}
 {status?.entitlementStatus==="active"&&status.entitlementType==="paid"&&status.expiresAt&&<div className="bmw-deletion-plan"><strong>Paid plan remains valid</strong><span>Original expiry: {new Date(status.expiresAt).toLocaleString()}</span></div>}
 {status&&!eligible&&status.classification!=="asset_cleanup_required"&&<p>Unpublishing does not pause or extend the plan. You can republish during your active entitlement without paying again.</p>}
 {error&&<p className="bmw-deletion-error" role="alert">{error}</p>}
 <div className="bmw-action-buttons"><button autoFocus type="button" onClick={cancel} disabled={blocked}>{eligible?"Cancel":"Keep website"}</button>
 {eligible?<button type="submit" className="bmw-action-danger" disabled={blocked||checking}>{submitting?"Deleting…":"Delete draft"}</button>:status?.isPublished&&onMakePrivate?<button type="button" className="bmw-action-primary" disabled={blocked} onClick={()=>onMakePrivate(site)}>Make private</button>:!status&&!checking?<button type="button" disabled={blocked} onClick={()=>setAttempt(n=>n+1)}>Check again</button>:null}</div>
 {status&&!eligible&&status.classification==="financial_history"&&onBilling&&<button type="button" disabled={blocked} onClick={onBilling}>Review billing &amp; plans</button>}
 {status&&!eligible&&onSupport&&<button type="button" disabled={blocked} onClick={()=>onSupport(site)}>Contact support</button>}
 </form></dialog>;
}

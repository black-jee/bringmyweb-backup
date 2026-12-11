import React,{useEffect,useRef,useState} from "react";
const labels={unstarted_candidate:"Not submitted — check before closing",unpaid_observed:"No payment observed — not cancelled",capture_observed:"Capture observed — recover access",capture_review:"Captured payment needs review",payment_pending:"Payment not settled",identity_review:"Order details need review",provider_reference_unconfirmed:"Provider reference not confirmed",provider_unavailable:"Provider verification unavailable"};
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
export function validLegacyDiagnostic(d,offset){
 return d?.target==="Testing001"&&d.readOnly===true&&d.offset===offset&&integer(d.total)&&typeof d.hasMore==="boolean"&&Array.isArray(d.rows)&&d.rows.length===Math.max(0,Math.min(4,d.total-offset))&&d.hasMore===(offset+d.rows.length<d.total)&&new Set(d.rows.map(r=>r?.generation+":"+r?.orderId)).size===d.rows.length&&d.rows.every(r=>r&&["legacy","finance_v2"].includes(r.generation)&&uuid(r.orderId)&&uuid(r.projectId)&&["pending","requesting","provider_unknown","created","captured"].includes(r.localStatus)&&(r.generation!=="legacy"||r.localStatus!=="captured")&&integer(r.amountMinor)&&r.amountMinor>0&&typeof r.createdAt==="string"&&Number.isFinite(Date.parse(r.createdAt))&&Object.hasOwn(labels,r.observation));
}
export function validProviderReadiness(data){
 const keys=["testLane","testCredentials","serviceCredentialPresent","submitEnabled","providerReachable","ready"];
 return data?.target==="Testing001"&&keys.every(k=>typeof data[k]==="boolean")&&data.ready===keys.slice(0,-1).every(k=>data[k]);
}
export default function FinanceLegacyOrderDiagnostic({client}){
 const [page,setPage]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [readiness,setReadiness]=useState(null),[checking,setChecking]=useState(false),[connectionError,setConnectionError]=useState(false);
 const lock=useRef(false),probeLock=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function checkProvider(){
  if(probeLock.current)return;
  probeLock.current=true;setChecking(true);setReadiness(null);setConnectionError(false);
  try{
   const r=await client.functions.invoke("finance-v2-provider",{body:{action:"readiness"}});
   if(r.error||!validProviderReadiness(r.data))throw Error("readiness");
   if(alive.current)setReadiness(r.data);
  }catch{if(alive.current)setConnectionError(true);}
  finally{probeLock.current=false;if(alive.current)setChecking(false);}
 }
 async function scan(offset=0){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError(false);setPage(null);
  try{
   const r=await client.functions.invoke("finance-v2-provider",{body:{action:"legacy-order-diagnostic",offset}});
   if(r.error||!validLegacyDiagnostic(r.data,offset))throw Error("diagnostic");
   if(alive.current)setPage(r.data);
  }catch{if(alive.current)setError(true);}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 return <section className="bhavishya-review-card bmw-payment-diagnostic" aria-label="Outstanding checkout diagnostic">
  <div className="bmw-release-heading"><h3>Payment verification</h3><span className="bmw-plan-state">Read only</span></div>
  <p>Check outstanding Test Mode orders against Razorpay. No orders, payments or publishing access are changed.</p>
  <article className="fv2-history-record"><h4>Razorpay Test Mode connection</h4><button type="button" className="bhavishya-secondary" disabled={checking} onClick={()=>void checkProvider()}>{checking?"Checking connection…":"Check Razorpay connection"}</button>
  {connectionError&&<p role="alert">Connection status could not be verified. Check your secure owner session and retry. No payment was initiated.</p>}
  {readiness&&<div role="status"><p>Test Mode: {readiness.testLane?"Confirmed":"Not enabled"}</p><p>Test credentials: {readiness.testCredentials?"Configured":"Missing or incorrect mode"}</p><p>Razorpay connection: {readiness.providerReachable?"Verified":"Not verified"}</p><p>Checkout submission: {readiness.submitEnabled?"Enabled":"Closed"}</p><p>{readiness.providerReachable?"Connection confirmed. Individual order identity still requires verification.":"Do not close outstanding orders based on an unverified connection."}</p></div>}</article>
  <h4>Outstanding orders</h4>
  <button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>void scan()}>{busy?"Checking orders…":"Check earlier orders"}</button>
  {error&&<p role="alert">Diagnostic unavailable. Confirm the Test Mode connection and installed financial modules before retrying.</p>}
  {page&&<><p role="status">{page.total} unresolved payment order{page.total===1?"":"s"} in the database at the time of this check.</p>
  {page.rows.map(r=><article key={r.generation+":"+r.orderId} className="fv2-history-record"><strong>{labels[r.observation]}</strong><p>{(r.amountMinor/100).toLocaleString("en-IN",{style:"currency",currency:"INR"})} · {new Date(r.createdAt).toLocaleDateString("en-IN")}</p><p>{r.generation==="finance_v2"?"Current checkout":"Earlier checkout"} · {r.localStatus}</p><details className="bmw-diagnostic-refs"><summary>Technical references</summary><small>Order: {r.orderId}</small><small>Website: {r.projectId}</small></details></article>)}
  {page.hasMore&&<button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>void scan(page.offset+page.rows.length)}>Check next orders</button>}
  {page.offset>0&&<button type="button" className="bhavishya-secondary" disabled={busy} onClick={()=>void scan(Math.max(0,page.offset-4))}>Previous orders</button>}
  <p>Results are observations only. An unpaid order is not necessarily permanently closed.</p></>}
 </section>;
}

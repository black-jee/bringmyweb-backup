import React,{useState} from "react";
import {useRefundApi} from "./useRefundApi.js";
import {OwnerRefundPanel} from "./RefundPanels.jsx";
function Queue({client,onQueueChange}){
 const api=useRefundApi(client);
 if(api?.released!==true)return <p role="status">Refund access is being checked or is unavailable. Confirm the owner session and refresh; no request has been changed.</p>;
 return <OwnerRefundPanel api={api} onQueueChange={onQueueChange}/>;
}
export default function OwnerRefundWorkspace({client,attention,onQueueChange}){
 const [revision,setRevision]=useState(0);
 return <section className="bmw-money-owner" aria-label="Refund requests">
  <header className="bhavishya-section-heading"><div><p className="bhavishya-kicker">CUSTOMER PAYMENTS · TEST MODE</p><h1>Refund requests</h1><p>Review incoming requests, check approval and processing status, and preserve payment evidence.</p></div><button type="button" className="bhavishya-secondary" onClick={()=>{setRevision(v=>v+1);onQueueChange?.();}}>Refresh status</button></header>
  <div className="bmw-release-grid bhavishya-refund-summary">
   <div className="bmw-release-metric"><span>Awaiting your review</span><strong>{attention?.data?.awaitingReview??"—"}</strong></div>
   <div className="bmw-release-metric"><span>Approved · not completed</span><strong>{attention?.data?.awaitingCompletion??"—"}</strong></div>
   <div className="bmw-release-metric"><span>Evidence mismatch</span><strong>{attention?.data?.evidenceMismatch??"—"}</strong></div>
  </div>
  {attention?.error&&<p role="alert">Outstanding refund counts could not be verified. Check your MFA session and retry.</p>}
  {attention?.data?.evidenceMismatch>0&&<p role="alert">Some refund records need evidence reconciliation. Do not issue another refund for these payments.</p>}
  <Queue key={revision} client={client} onQueueChange={onQueueChange}/>
 </section>;
}

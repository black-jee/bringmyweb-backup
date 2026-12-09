import React,{useState} from "react";
import {recordLegalAcceptance} from "./policy-acceptance-client.js";
// Render only for a verified enabled release; never render review drafts as terms.
export default function PolicyAcceptancePanel({client,state,onAccepted,onCancel}){
 const [checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 if(state?.enabled!==true)return null;
 return <section className="bmw-legal-policy" aria-label="Website publishing agreement">
 <h2>Review publishing policies</h2>
 <p>Policy version: {state.version}</p>
 <pre tabIndex={0} style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",maxHeight:"45vh",overflowY:"auto",font:"inherit"}}>{state.policyText}</pre>
 <form onSubmit={async e=>{e.preventDefault();if(!checked||busy)return;setBusy(true);setError("");try{const acceptedAt=await recordLegalAcceptance(client,state,checked);onAccepted(acceptedAt);}catch{setError("Acceptance was not confirmed. Save your website and review the current policy again.");}finally{setBusy(false);}}}>
 <label><input type="checkbox" checked={checked} disabled={busy} onChange={e=>setChecked(e.target.checked)}/> I confirm I have the right to use the website content and agree to the applicable publishing policies shown above.</label>
 {error&&<p role="alert">{error}</p>}
 <div className="bmw-action-buttons"><button type="button" disabled={busy} onClick={onCancel}>Cancel</button><button type="submit" disabled={!checked||busy}>{busy?"Confirming…":"Accept policies"}</button></div>
 </form></section>;
}

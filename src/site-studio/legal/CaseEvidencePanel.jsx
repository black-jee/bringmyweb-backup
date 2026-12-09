import React,{useState} from "react";
import {operatorRpc} from "./operator-client.js";
import {evidenceArgs} from "./evidence-receipt.js";
export default function CaseEvidencePanel({client,caseId,busy,run}){
 const [receipt,setReceipt]=useState(""),[confirmed,setConfirmed]=useState(false),[rows,setRows]=useState(null),[more,setMore]=useState(false),[notice,setNotice]=useState("");
 const load=async(cursor=null)=>{
  const data=await operatorRpc(client,"get_site_legal_operator_evidence",{p_case_id:caseId,p_before_recorded_at:cursor?.recorded_at??null,p_before_evidence_id:cursor?.evidence_id??null,p_limit:30});
  if(!Array.isArray(data))throw Error("Evidence list unavailable");
  setRows(old=>cursor?[...(old||[]),...data]:data);setMore(data.length===30);
 };
 const submit=e=>{e.preventDefault();void run(async()=>{
  setNotice("");const id=await operatorRpc(client,"record_site_legal_operator_evidence",evidenceArgs(receipt,caseId,confirmed));
  if(typeof id!=="string"||!id)throw Error("Record not confirmed");
  setReceipt("");setConfirmed(false);await load();setNotice("Archive reference recorded. This is not permission to delete the original.");
 });};
 return <div><h3>Preserved evidence</h3><p>Use the approved private archive and compare the original with a separately downloaded copy. Record only the resulting comparison receipt. Do not paste complaint text or personal data.</p>
 <button type="button" disabled={busy} onClick={()=>void run(()=>load())}>Refresh evidence register</button>
 {rows&&(!rows.length?<p>No evidence references recorded.</p>:<ol>{rows.map(r=><li key={r.evidence_id}><strong>{r.archive_reference}</strong><small> · Retain until {new Date(r.retain_until).toLocaleString()}</small><p>SHA-256: {r.sha256}</p></li>)}</ol>)}
 {more&&<button type="button" disabled={busy} onClick={()=>void run(()=>load(rows.at(-1)))}>More evidence</button>}
 <form className="bmw-legal-complaint" onSubmit={submit}>
 <label>Comparison receipt (JSON metadata only)<textarea value={receipt} maxLength={2500} rows={5} required disabled={busy} onChange={e=>{setReceipt(e.target.value);setConfirmed(false);setNotice("");}}/></label>
 <label className="bmw-legal-check"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>I verified the actual private archive object, case association, matching original bytes and approved retention deadline independently.</label>
 <button disabled={busy||!confirmed||!receipt.trim()}>Record archive reference</button></form>
 {notice&&<p role="status">{notice}</p>}</div>;
}

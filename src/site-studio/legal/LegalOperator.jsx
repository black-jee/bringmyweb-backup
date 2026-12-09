import React,{useState,useEffect,useRef} from "react";
import {REASONS,ACTIONS,ACTION_LABELS,registrationArgs,decisionArgs,operatorRpc,operatorStatus,casePage} from "./operator-client.js";
import "./legal-draft-centre.css";
import "./legal-operator.css";
import CaseEvidencePanel from "./CaseEvidencePanel.jsx";
const stamp=v=>v?new Date(v).toLocaleString():"Not set";
const nowInput=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const iso=v=>v?new Date(v).toISOString():"";
export default function LegalOperator({client,onSignOut}){
 const [status,setStatus]=useState("checking"),[rows,setRows]=useState([]),[selected,setSelected]=useState(null),[events,setEvents]=useState([]),[eventsMore,setEventsMore]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [slug,setSlug]=useState(""),[target,setTarget]=useState(null),[reason,setReason]=useState("copyright"),[receipt,setReceipt]=useState(""),[received,setReceived]=useState(nowInput),[deadline,setDeadline]=useState(""),[intakeConfirmed,setIntakeConfirmed]=useState(false);
 const [action,setAction]=useState(""),[reference,setReference]=useState(""),[confirmed,setConfirmed]=useState(false),[code,setCode]=useState("");
 const lock=useRef(false),mounted=useRef(false);
 const clear=()=>{setRows([]);setSelected(null);setEvents([]);setTarget(null);setAction("");setReference("");setConfirmed(false);setIntakeConfirmed(false);};
 const run=async(task)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
  try{await task();}catch(e){if(mounted.current){if(e?.code==="42501"||e?.message==="site_legal_review_not_released"){clear();setStatus(e.code==="42501"?"denied":"disabled");}
   setError(e?.code==="40001"?"Case changed. Refresh and review the current decision history before retrying.":e?.code==="23505"?"Receipt already registered. Refresh cases before retrying.":"Action not confirmed. Refresh before retrying; check your authorization and the supplied details.");}}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 };
 const reload=async()=>{clear();setStatus("checking");const s=await operatorStatus(client);if(!mounted.current)return;setStatus(s);if(s==="enabled"){const data=await casePage(client);if(mounted.current)setRows(data);}};
 useEffect(()=>{mounted.current=true;void run(reload);return()=>{mounted.current=false;};},[client]);
 const loadEvents=async(row,after=0)=>{const data=await operatorRpc(client,"get_site_legal_operator_case_events",{p_case_id:row.case_id,p_after_revision:after,p_limit:50});if(!Array.isArray(data))throw Error("History unavailable");setEvents(prev=>after?[...prev,...data]:data);setEventsMore(data.length===50);};
 const selectCase=row=>run(async()=>{setSelected(row);setEvents([]);setEventsMore(false);setAction("");setReference("");setConfirmed(false);await loadEvents(row);});
 const verify=()=>run(async()=>{
  const {data,error}=await client.auth.mfa.listFactors();if(error)throw error;
  const factor=data?.totp?.find(f=>f.status==="verified");
  if(!factor){setError("No verified authenticator is enrolled. Configure MFA securely before using this operator console.");return;}
  if(!/^\d{6}$/.test(code))throw Error("Invalid code");
  const challenge=await client.auth.mfa.challenge({factorId:factor.id});if(challenge.error)throw challenge.error;
  const result=await client.auth.mfa.verify({factorId:factor.id,challengeId:challenge.data.id,code});setCode("");if(result.error)throw result.error;
  await reload();
 });
 return <main className="bmw-legal-draft bmw-legal-operator"><header><a href="/studio">Back to My Sites</a><button type="button" onClick={onSignOut}>Sign out</button></header>
 <section className="bmw-legal-intro"><span className="bmw-legal-kicker">TESTING001 · PRIVATE OPERATOR</span><h1>Copyright & abuse review</h1><p>Register complaints, review evidence references and record decisions. Never restrict a website solely because a complaint was received.</p><button disabled={busy} type="button" onClick={()=>void run(reload)}>Refresh secure status</button></section>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {status==="checking"&&<p role="status">Checking owner access…</p>}
 {status==="denied"&&<section className="bmw-legal-policy"><h2>Owner verification required</h2><p>Only the authorized owner with a verified authenticator can access this area. If you are not the owner, return to your workspace.</p><form className="bmw-legal-complaint" onSubmit={e=>{e.preventDefault();void verify();}}><label>Authenticator code<input value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label><button disabled={busy||!/^\d{6}$/.test(code)}>Verify authenticator</button></form></section>}
 {status==="disabled"&&<section className="bmw-legal-policy"><h2>Operator release is disabled</h2><p>No complaint registration or website restrictions are available until the approved legal release is activated. This console cannot enable it.</p></section>}
 {status==="enabled"&&<>
 <section className="bmw-legal-policy"><h2>Register a complaint</h2><form className="bmw-legal-complaint" onSubmit={e=>{e.preventDefault();void run(async()=>{if(!intakeConfirmed)throw Error("Confirmation required");const id=await operatorRpc(client,"register_site_legal_operator_case",registrationArgs(target,reason,receipt,iso(received),iso(deadline)));if(typeof id!=="string")throw Error("Registration unconfirmed");await reload();setReceipt("");setSlug("");setNotice("Complaint registered. No restriction was created.");});}}>
 <label>Exact website slug<input value={slug} maxLength={200} onChange={e=>{setSlug(e.target.value);setTarget(null);setIntakeConfirmed(false);}} disabled={busy} placeholder="Slug from /site/…"/></label>
 <button type="button" disabled={busy||!slug.trim()} onClick={()=>void run(async()=>{const data=await operatorRpc(client,"find_site_legal_operator_target",{p_slug:slug.trim()});if(data?.slug!==slug.trim()||!data?.project_id)throw Error("Target not verified");setTarget(data);setIntakeConfirmed(false);})}>Verify website</button>
 {target&&<p role="status">Verified: /site/{target.slug}<br/>Project: {target.project_id}</p>}
 <label>Complaint type<select value={reason} onChange={e=>{setReason(e.target.value);setIntakeConfirmed(false);}} disabled={busy}>{Object.entries(REASONS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>Opaque receipt reference<input value={receipt} onChange={e=>{setReceipt(e.target.value);setIntakeConfirmed(false);}} disabled={busy} minLength={3} maxLength={120} required placeholder="Reference to restricted evidence register"/></label>
 <label>Received at (local time)<input type="datetime-local" value={received} onChange={e=>{setReceived(e.target.value);setIntakeConfirmed(false);}} required disabled={busy}/></label>
 <label>Review deadline (optional, local time)<input type="datetime-local" value={deadline} onChange={e=>{setDeadline(e.target.value);setIntakeConfirmed(false);}} disabled={busy}/></label>
 <label className="bmw-legal-check"><input type="checkbox" checked={intakeConfirmed} disabled={busy} onChange={e=>setIntakeConfirmed(e.target.checked)}/>I verified the website and retained the complaint in the approved restricted register. No claimant personal data is entered here.</label>
 <button disabled={busy||!target||!intakeConfirmed}>Register complaint</button></form></section>
 <section className="bmw-legal-policy"><h2>Case register</h2>{rows.length===0?<p>No cases registered.</p>:<div className="bmw-legal-case-list">{rows.map(row=><button key={row.case_id} type="button" disabled={busy} aria-pressed={selected?.case_id===row.case_id} onClick={()=>void selectCase(row)}><strong>{REASONS[row.reason_code]||row.reason_code}</strong><span>{row.site_slug||"Archived website"} · {row.review_status.replaceAll("_"," ")}</span><small>{row.receipt_reference} · {stamp(row.received_at)}</small></button>)}</div>}
 {rows.length>0&&rows.length%30===0&&<button type="button" disabled={busy} onClick={()=>void run(async()=>{const next=await casePage(client,rows.at(-1));setRows(old=>[...old,...next.filter(r=>!old.some(x=>x.case_id===r.case_id))]);if(!next.length)setNotice("No more cases.");})}>Load more</button>}</section>
 {selected&&<section className="bmw-legal-policy"><h2>Case review</h2><p>Case: {selected.case_id}</p><p>Website: {selected.site_slug||"Archived website"} · Deadline: {stamp(selected.review_deadline)}</p><p>Status: {selected.review_status.replaceAll("_"," ")} · Revision {selected.review_revision}</p>
 <CaseEvidencePanel key={selected.case_id} client={client} caseId={selected.case_id} busy={busy} run={run}/>
 <h3>Decision history</h3>{events.length?<ol>{events.map(e=><li key={e.revision}>{ACTION_LABELS[e.action]||e.action} · {e.decision_reference} · {stamp(e.recorded_at)}</li>)}</ol>:<p>No recorded decisions.</p>}
 {eventsMore&&<button type="button" disabled={busy} onClick={()=>void run(()=>loadEvents(selected,events.at(-1).revision))}>More history</button>}
 {ACTIONS[selected.review_status]?.length>0&&<form className="bmw-legal-complaint" onSubmit={e=>{e.preventDefault();void run(async()=>{const revision=await operatorRpc(client,"decide_site_legal_operator_case",decisionArgs(selected,action,reference,confirmed));if(revision!==selected.review_revision+1)throw Error("Decision not confirmed");await reload();setNotice("Decision recorded. Review the updated case.");});}}>
 <label>Decision<select value={action} onChange={e=>{setAction(e.target.value);setConfirmed(false);}} disabled={busy} required><option value="">Choose action</option>{ACTIONS[selected.review_status].map(a=><option key={a} value={a}>{ACTION_LABELS[a]}</option>)}</select></label>
 <label>Decision reference<input value={reference} onChange={e=>{setReference(e.target.value);setConfirmed(false);}} disabled={busy} minLength={3} maxLength={120} required/></label>
 {["restrict","release","uphold"].includes(action)&&<p>Verify evidence preservation, legal authority and notice obligations before this decision. Releasing one case does not lift other active restrictions.</p>}
 <label className="bmw-legal-check"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>I reviewed the documented evidence and authorize this exact action.</label>
 <button disabled={busy||!confirmed||!action}>Record decision</button></form>}</section>}
 </>}</main>;
}

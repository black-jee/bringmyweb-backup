import React,{useEffect,useRef,useState} from "react";
import {KNOWLEDGE_ARTICLES,LOCALES} from "./knowledge-catalogue.js";
import {validateSummary,reviewPayload} from "./support-intelligence-model.js";
import "./support-intelligence.css";
const names=Object.fromEntries(KNOWLEDGE_ARTICLES.map(a=>[a.id,a.translations.en.title]));
export default function OwnerSupportIntelligence({client,ownerId,onOpen,disabled=false}){
 const [summary,setSummary]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[refresh,setRefresh]=useState(0),[reviewing,setReviewing]=useState(false);
 const active=useRef(false),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 useEffect(()=>{let live=true;setLoading(true);setSummary(null);setError("");(async()=>{try{const r=await client.rpc("owner_support_intelligence");if(r.error)throw r.error;const data=validateSummary(r.data);if(live)setSummary(data);}catch{if(live)setError("Support intelligence unavailable. The existing inbox is still available.");}finally{if(live)setLoading(false);}})();return()=>{live=false;};},[client,ownerId,refresh]);
 async function review(row,decision){
  if(lock.current||disabled||loading)return;lock.current=true;setReviewing(true);setNotice("");
  try{const r=await client.rpc("review_support_seed",reviewPayload(row,decision));if(r.error||r.data!==true)throw Error("unconfirmed");if(active.current){setNotice("Review recorded. This does not publish or change customer answers.");setRefresh(v=>v+1);}}catch{if(active.current){setNotice("Review not confirmed. Refresh before trying again.");setRefresh(v=>v+1);}}finally{lock.current=false;if(active.current)setReviewing(false);}
 }
 return <section className="bmw-intelligence" aria-label="Support intelligence">
 <header><div><small>SUPPORT INTELLIGENCE</small><h2>What needs your attention?</h2><p>One support inbox. Understand customer questions and follow up.</p></div><button type="button" disabled={loading||reviewing} onClick={()=>setRefresh(v=>v+1)}>Refresh</button></header>
 {loading&&<p role="status">Checking support records…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {summary&&<><div className="bmw-intelligence-metrics">{[["Unresolved requests",summary.open_requests],["Customers with open requests",summary.open_customers],["Customers sharing questions · 30 days",summary.question_customers],["Customer-confirmed tickets · 30 days",summary.ticket_confirmed]].map(([label,n])=><div key={label}><small>{label}</small><strong>{n}</strong></div>)}</div>
 <p className="bmw-intelligence-muted">Excludes legacy refund-linked tickets. Questions are optional shared topic reports, not verified software defects or a count of all visitors.</p>
 <section><h3>Oldest unresolved requests</h3>{summary.priority.length?summary.priority.map(t=><button type="button" className="bmw-intelligence-row" key={t.ticket_id} disabled={disabled} onClick={()=>onOpen(t.ticket_id)}><strong>{t.subject}</strong><small>{t.status.replaceAll("_"," ")} · {new Date(t.created_at).toLocaleDateString()}</small></button>):<p>No unresolved requests in scope.</p>}<small>Up to 10, ordered by age, not inferred severity.</small></section>
 <section><h3>Common questions · 30 days</h3><p>{summary.question_count} shared questions · {summary.guide_confirmed} explicitly marked solved out of {summary.guide_feedback} feedback responses.</p>{summary.topics.length?summary.topics.map(t=><div className="bmw-intelligence-topic" key={t.topic}><span>{names[t.topic]||"Unmatched question"}</span><strong>{t.customers} customers</strong><small>{t.questions} questions</small></div>):<p>No shared questions recorded in this period.</p>}<small>Customer counts overlap across topics; they are not added together.</small></section>
 <details><summary>Knowledge review ({summary.reviews.filter(r=>r.decision===null).length} pending)</summary><p>Review the exact repository version in all three languages. Approval is recorded, not published automatically.</p>{summary.reviews.map(r=>{const a=KNOWLEDGE_ARTICLES.find(a=>a.id===r.article_id);return <details key={r.article_id}><summary>{a.translations.en.title} · {r.decision?.replaceAll("_"," ")||"Pending"}</summary>{LOCALES.map(l=><div key={l}><strong>{l}</strong><p>{a.translations[l].body}</p></div>)}<small>Revision {r.revision} · {r.knowledge_version}</small><ul>{a.sources.map(s=><li key={s.path}><small>{s.path} @ {s.commit.slice(0,7)}</small></li>)}</ul>{r.decision===null&&<div className="bmw-intelligence-actions"><button type="button" disabled={reviewing||disabled} onClick={()=>void review(r,"approved")}>Approve this revision</button><button type="button" disabled={reviewing||disabled} onClick={()=>void review(r,"changes_requested")}>Request changes</button></div>}</details>;})}</details>
 <small>Snapshot: {new Date(summary.as_of).toLocaleString()}</small></>}
 </section>;
}

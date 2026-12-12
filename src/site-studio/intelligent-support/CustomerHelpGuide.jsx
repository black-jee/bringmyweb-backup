import React, { useState,useRef,useEffect } from "react";
import {INTELLIGENCE_ENABLED,topicPayload} from "./support-intelligence-model.js";
import "./support-intelligence.css";
import { HELP_CATEGORIES, helpContext } from "./help-articles.js";
import { knowledgeContext, retrieveAnswer, searchKnowledge } from "./knowledge-engine.js";
import "./customer-help.css";
import {requestAssistedGuide} from "./provider-client.js";
const PROVIDER_ENABLED=import.meta.env?.VITE_SITE_SUPPORT_PROVIDER_ENABLED==="true"&&import.meta.env?.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env?.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co";
const labels={en:{title:"How can we help?",search:"Search help articles",ask:"Find verified answer",empty:"No matching articles. Try another search or contact support.",question:"Ask a product question"},hi:{title:"हम कैसे मदद करें?",search:"सहायता लेख खोजें",ask:"सत्यापित जवाब देखें",empty:"कोई लेख नहीं मिला। दूसरा सवाल खोजें या सहायता लें।",question:"अपना सवाल लिखें"},hinglish:{title:"Kaise madad karein?",search:"Help articles search karein",ask:"Verified answer dekhein",empty:"Koi article nahi mila. Dusra search karo ya support lo.",question:"Apna sawal likhein"}};
export default function CustomerHelpGuide({ initialProjectId="", initialKind="", packageId=null, client=null, onContact, onHistory, busy=false }) {
  const [query,setQuery]=useState(""),[category,setCategory]=useState("All"),[locale,setLocale]=useState("en"),[submitted,setSubmitted]=useState(null);
  const [share,setShare]=useState(false),[event,setEvent]=useState(null),[feedback,setFeedback]=useState(""),[feedbackBusy,setFeedbackBusy]=useState(false);
  const [consent,setConsent]=useState(false),[assisted,setAssisted]=useState(null);
  const controller=useRef(null);
  const sequence=useRef(0),active=useRef(false),feedbackLock=useRef(false),askLock=useRef(false);
  const [asking,setAsking]=useState(false),[browse,setBrowse]=useState(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;sequence.current++;controller.current?.abort();};},[]);
  const resetEvent=()=>{controller.current?.abort();setAssisted(null);sequence.current++;setEvent(null);setFeedback("");};
  const context=helpContext(initialProjectId,initialKind);
  const safe=knowledgeContext({packageId,entry:initialKind==="refund"?"refund":initialProjectId?"website":"general"});
  const scope=JSON.stringify([initialProjectId,initialKind,packageId,locale]);
  useEffect(()=>{controller.current?.abort();sequence.current++;setAssisted(null);setConsent(false);},[client,initialProjectId,initialKind,packageId]);
  const answer=submitted===null?null:assisted?.scope===scope&&assisted?.question===submitted&&assisted?.client===client&&consent?assisted.answer:retrieveAnswer(submitted,{locale,context:safe});
  const copy=labels[locale];
  const articles=searchKnowledge(query,{category,locale,context:safe});
  const clear=()=>{resetEvent();setQuery("");setCategory("All");setSubmitted(null);};
  async function ask(e){e.preventDefault();if(!query.trim()||askLock.current)return;resetEvent();const current=sequence.current;setSubmitted(query);setBrowse(false);
   const useProvider=PROVIDER_ENABLED&&consent&&client&&context!=="Billing";
   if(!useProvider&&(!INTELLIGENCE_ENABLED||!share||!client))return;
   askLock.current=true;setAsking(true);
   try{let a=retrieveAnswer(query,{locale,context:safe});
   if(useProvider&&a.kind!=="verified_guidance"){const ctrl=new AbortController();controller.current=ctrl;a=await requestAssistedGuide({client,question:query,locale,context:safe,consent,enabled:PROVIDER_ENABLED,signal:ctrl.signal});if(!active.current||sequence.current!==current||ctrl.signal.aborted)return;setAssisted({scope,question:query,client,answer:a});}
   if(!INTELLIGENCE_ENABLED||!share||!client)return;const payload=topicPayload(a,globalThis.crypto.randomUUID());const r=await client.rpc("record_support_question",payload);if(active.current&&sequence.current===current&&r.data===true&&!r.error)setEvent({id:payload.p_event,topic:payload.p_topic});}catch{/* guidance remains usable without analytics */}finally{askLock.current=false;if(active.current)setAsking(false);}
  }
  async function mark(solved){if(!event||event.topic!==answer?.articleId||feedbackLock.current||feedback)return;const current=sequence.current;feedbackLock.current=true;setFeedbackBusy(true);
   try{const r=await client.rpc("record_support_question_feedback",{p_event:event.id,p_solved:solved});if(r.error||r.data!==true)throw Error();if(active.current&&sequence.current===current)setFeedback(solved?"Marked solved. Thank you.":"Marked not solved. Contact our team if needed.");}catch{if(active.current&&sequence.current===current)setFeedback("Feedback not confirmed.");}finally{feedbackLock.current=false;if(active.current)setFeedbackBusy(false);}
  }
  return <section className="bmw-help-guide" aria-labelledby="bmw-help-title">
    <div className="bmw-help-hero">
      <div><span className="bmw-help-eyebrow">BRINGMYWEB HELP CENTRE</span><h2 id="bmw-help-title">{copy.title}</h2><p>Find a quick answer or talk to our team. You're always in control.</p></div>
      <div className="bmw-help-actions">
        <button className="studio-primary" type="button" disabled={busy} onClick={onContact}>Contact support</button>
        <button className="studio-secondary" type="button" onClick={onHistory}>My requests</button>
      </div>
    </div>
    <label className="bmw-help-language">Answer language <select value={locale} onChange={e=>{resetEvent();setLocale(e.target.value);setSubmitted(null);}}><option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option></select></label>
    {context!=="All"&&<div className="bmw-help-context"><span>{context==="Billing"?"Looking for billing or refund help?":safe.packageId==="tpl_biostudio_v1"?"BioStudio guidance is available.":safe.packageId==="tpl_skillbridge_education_v1"?"SkillBridge guidance is available.":"Need help with your selected website?"}</span><button type="button" className="studio-secondary" onClick={()=>{clear();setCategory(safe.packageId&&context!=="Billing"?"Website enquiries":context);setBrowse(true);}}>See relevant guidance</button></div>}
    <form className="bmw-help-question" onSubmit={ask}>
      <label className="bmw-help-search" htmlFor="bmw-help-query">{copy.question}
        <input id="bmw-help-query" type="search" maxLength={160} value={query} onChange={e=>{resetEvent();setQuery(e.target.value);setSubmitted(null);}} placeholder="Try publishing, layout or payments"/>
      </label>
      {PROVIDER_ENABLED&&client&&context!=="Billing"&&<label className="bmw-share-topic"><input type="checkbox" checked={consent} onChange={e=>{resetEvent();setConsent(e.target.checked);}}/>Allow optional AI-assisted guide selection. Only restricted topic signals are sent to Google; do not enter private information.</label>}
      {INTELLIGENCE_ENABLED&&client&&<label className="bmw-share-topic"><input type="checkbox" checked={share} onChange={e=>{resetEvent();setShare(e.target.checked);}}/>Share the topic and optional feedback with support to improve BringMyWeb. Your question text is not stored by this feature.</label>}
      <button className="studio-secondary" type="submit" disabled={!query.trim()||asking}>{copy.ask}</button>
    </form>
    {answer&&<article className="bmw-help-answer" aria-live="polite"><strong>{answer.kind==="verified_guidance"?"Verified product guide":"More help needed"}</strong><p>{answer.answer}</p>{answer.kind==="verified_guidance"?<><small>Guide {answer.articleId} · Revision {answer.revision}</small>{event?.topic===answer.articleId&&!feedback&&<div className="bmw-help-feedback"><span>Did this solve your issue?</span><button type="button" className="studio-secondary" disabled={feedbackBusy} onClick={()=>void mark(true)}>Yes</button><button type="button" className="studio-secondary" disabled={feedbackBusy} onClick={()=>void mark(false)}>Not yet</button></div>}{feedback&&<p role="status">{feedback}</p>}</>:<button className="studio-secondary" type="button" disabled={busy} onClick={onContact}>Contact support</button>}</article>}
    <details className="bmw-help-browse" open={browse} onToggle={e=>setBrowse(e.currentTarget.open)}><summary>Browse help topics</summary>
    <div className="bmw-help-filters" role="group" aria-label="Help topics">{HELP_CATEGORIES.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>{resetEvent();setCategory(c);setSubmitted(null);}}>{c}</button>)}</div>
    <p className="bmw-help-count" aria-live="polite">{articles.length===0?copy.empty:articles.length+" help article"+(articles.length===1?"":"s")}</p>
    <div className="bmw-help-articles">{articles.map(a=><details key={a.id}><summary>{a.title}<span>{a.category}</span></summary><p>{a.body}</p><small>Guide {a.id} · Revision {a.revision}</small></details>)}</div>
    {!articles.length&&<button type="button" className="studio-secondary" onClick={clear}>Clear search and filters</button>}
    </details>
    <p className="bmw-help-footnote">Product help articles, not AI-generated answers. Support cannot confirm a payment or refund without verification.</p>
  </section>;
}

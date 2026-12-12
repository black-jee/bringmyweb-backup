import React,{useState,useRef,useEffect,useLayoutEffect} from "react";
import {INTELLIGENCE_ENABLED,topicPayload} from "./support-intelligence-model.js";
import {HELP_CATEGORIES,helpContext} from "./help-articles.js";
import {knowledgeContext,searchKnowledge} from "./knowledge-engine.js";
import {assistTurn,composeAssistGuidance,assistAction} from "./assist-conversation.js";
import {requestAssistedGuide} from "./provider-client.js";
import "./customer-help.css";
import "./support-intelligence.css";
const PROVIDER_ENABLED=import.meta.env?.VITE_SITE_SUPPORT_PROVIDER_ENABLED==="true"&&import.meta.env?.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env?.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co";
const shortcuts=[["✦","Edit my website","How can I change my layout?"],["↗","Publish my site","How can I publish my website?"],["₹","Payment & billing","How do I check payment status?"],["◉","Fix a problem","My changes were not saved"]];
export default function CustomerHelpGuide({initialProjectId="",initialKind="",packageId=null,client=null,onContact,onHistory,onNavigate,busy=false}){
 const [query,setQuery]=useState(""),[turns,setTurns]=useState([]),[asking,setAsking]=useState(false);
 const [consent,setConsent]=useState(false),[share,setShare]=useState(false);
 const [category,setCategory]=useState("All"),[filter,setFilter]=useState(""),[locale,setLocale]=useState("en");
 const controller=useRef(null),sequence=useRef(0),active=useRef(false),lock=useRef(false),input=useRef(null),last=useRef(null),feedbackLock=useRef(new Set());
 const context=helpContext(initialProjectId,initialKind),safe=knowledgeContext({packageId,entry:initialKind==="refund"?"refund":initialProjectId?"website":"general"});
 const provider=PROVIDER_ENABLED&&client&&context!=="Billing";
 const reset=()=>{sequence.current++;controller.current?.abort();lock.current=false;setAsking(false);setTurns([]);setQuery("");last.current=null;};
 useEffect(()=>{active.current=true;return()=>{active.current=false;sequence.current++;controller.current?.abort();};},[]);
 useLayoutEffect(()=>{reset();setConsent(false);setShare(false);setLocale("en");setCategory("All");setFilter("");},[client,initialProjectId,initialKind,packageId]);
 function revoke(){sequence.current++;controller.current?.abort();lock.current=false;setAsking(false);setTurns(old=>old.map(t=>t.pending?{...t,pending:false}:t));}
 async function send(value){
  const q=value.trim();if(!q||q.length>160||lock.current)return;
  const turn=assistTurn(q,{context:safe,previousLocale:locale,previousArticle:last.current});
  setLocale(turn.locale);setQuery("");lock.current=true;setAsking(true);
  const id=++sequence.current,ctrl=new AbortController();controller.current=ctrl;
  const useProvider=Boolean(provider&&consent&&turn.providerQuestion);
  setTurns(old=>[...old.slice(-11),{id,question:q,answer:turn.answer,pending:useProvider}]);
  let answer=turn.answer,event=null;
  try{
   if(useProvider){
    const selected=await requestAssistedGuide({client,question:turn.providerQuestion,locale:turn.locale,context:safe,consent:true,enabled:true,signal:ctrl.signal});
    answer={...composeAssistGuidance(turn.topics,turn.locale,selected.kind==="verified_guidance"?selected.articleId:null),providerRoute:selected.providerRoute==="provider"?"provider":"unavailable"};
   }
   if(!active.current||sequence.current!==id||ctrl.signal.aborted)return;
   if(answer.kind==="verified_guidance"||answer.articleIds?.length===2)last.current=answer.articleId;else if(answer.kind!=="conversation")last.current=null;
   setTurns(old=>old.map(t=>t.id===id?{...t,answer,pending:false,assistance:useProvider}:t));
   if(INTELLIGENCE_ENABLED&&share&&client&&answer.kind!=="conversation"){const payload=topicPayload(answer,globalThis.crypto.randomUUID());const r=await client.rpc("record_support_question",payload);if(!r.error&&r.data===true)event={id:payload.p_event,topic:payload.p_topic};if(active.current&&sequence.current===id&&event)setTurns(old=>old.map(t=>t.id===id?{...t,event}:t));}
  }catch{/* Local answer remains available. */}finally{if(active.current&&sequence.current===id){lock.current=false;setAsking(false);setTurns(old=>old.map(t=>t.id===id?{...t,pending:false}:t));}}
 }
 async function mark(t,solved){if(!t.event||feedbackLock.current.has(t.id)||t.feedback)return;feedbackLock.current.add(t.id);try{const r=await client.rpc("record_support_question_feedback",{p_event:t.event.id,p_solved:solved});if(active.current&&!r.error&&r.data===true)setTurns(old=>old.map(x=>x.id===t.id?{...x,feedback:solved?"Thanks for your feedback.":"Contact our team if you still need help."}:x));}catch{/* A failed feedback write never changes the conversation. */}finally{feedbackLock.current.delete(t.id);}}
 const transcript=useRef(null);
 useEffect(()=>{const el=transcript.current;if(el)el.scrollTop=el.scrollHeight;},[turns]);
 const articles=searchKnowledge(filter,{category,locale,context:safe});
 return <section className="bmw-help-guide bmw-assist" aria-labelledby="bmw-help-title">
  <header className="bmw-assist-header"><div className="bmw-assist-brand"><span className="bmw-assist-logo" aria-hidden="true">✦</span><div><strong>BringMyWeb Assist</strong><small>Website support</small></div></div><button type="button" className="bmw-assist-link" onClick={reset}>New chat</button></header>
  <div className="bmw-assist-body">
   {!turns.length?<div className="bmw-assist-welcome"><span className="bmw-assist-orb" aria-hidden="true">✦</span><h2 id="bmw-help-title">How can I help you?</h2><p>Ask about your website, in English, Hindi or Hinglish.</p><div className="bmw-assist-shortcuts">{shortcuts.map(([icon,title,q])=><button key={title} type="button" disabled={asking} onClick={()=>void send(q)}><span aria-hidden="true">{icon}</span><strong>{title}</strong></button>)}</div></div>:<><h2 id="bmw-help-title" className="bmw-assist-sr">Your conversation</h2><div className="bmw-assist-transcript" ref={transcript} aria-live="polite">{turns.map(t=><div className="bmw-assist-turn" key={t.id}><p className="bmw-assist-user">{t.question}</p><article className="bmw-assist-reply"><span className="bmw-assist-avatar" aria-hidden="true">✦</span><div><strong>{t.pending?"Finding the right guide…":t.answer.kind==="verified_guidance"?(t.answer.providerRoute==="provider"?"AI-assisted guidance":"BringMyWeb Assist"):t.answer.kind==="conversation"?(t.answer.providerRoute==="provider"?"AI-assisted guidance":"BringMyWeb Assist"):"Let’s find another way"}</strong>{!t.pending&&<><p>{t.answer.answer}</p>{t.assistance&&t.answer.providerRoute==="unavailable"&&<small>AI assistance is temporarily unavailable. The verified steps above are still available.</small>}{assistAction(t.answer)&&(assistAction(t.answer).screen==="contact"?onContact:onNavigate)&&<button type="button" className="bmw-assist-link" disabled={busy} onClick={()=>{const action=assistAction(t.answer);if(action.screen==="contact")onContact();else onNavigate(action.screen);}}>{assistAction(t.answer).label}</button>}{t.answer.kind==="unknown"&&<button type="button" className="bmw-assist-link" disabled={busy} onClick={onContact}>Talk to our team</button>}{t.event&&t.answer.kind==="verified_guidance"&&!t.feedback&&<div className="bmw-help-feedback"><span>Helpful?</span><button type="button" onClick={()=>void mark(t,true)}>Yes</button><button type="button" onClick={()=>void mark(t,false)}>Not yet</button></div>}{t.feedback&&<small>{t.feedback}</small>}</>}</div></article></div>)}</div></>}
   <form className="bmw-assist-composer" onSubmit={e=>{e.preventDefault();void send(query);}}>
    <div className="bmw-assist-input"><label className="bmw-assist-sr" htmlFor="bmw-help-query">Ask about your website</label><input ref={input} id="bmw-help-query" type="search" maxLength={160} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ask about your website…"/><button type="submit" aria-label="Send question" disabled={!query.trim()||asking}>↑</button></div>
    {provider&&<label className="bmw-assist-consent"><input type="checkbox" checked={consent} onChange={e=>{if(!e.target.checked)revoke();setConsent(e.target.checked);}}/>Use AI assistance <small>Only topic signals are sent to Google.</small></label>}
    {INTELLIGENCE_ENABLED&&client&&<label className="bmw-assist-consent"><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/>Share help-topic feedback</label>}
    <small className="bmw-assist-note">Don't share passwords or payment details. AI cannot approve payments or refunds.</small>
   </form>
  </div>
  <footer className="bmw-assist-footer"><button type="button" disabled={busy} onClick={onContact}>Contact our team</button><button type="button" onClick={onHistory}>My requests</button></footer>
  <details className="bmw-help-browse"><summary>Browse help articles</summary><input type="search" aria-label="Search help articles" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search guides"/><div className="bmw-help-filters">{HELP_CATEGORIES.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="bmw-help-articles">{articles.map(a=><details key={a.id}><summary>{a.title}</summary><p>{a.body}</p></details>)}</div></details>
 </section>;
}

import React, { useState } from "react";
import { HELP_CATEGORIES, helpContext } from "./help-articles.js";
import { knowledgeContext, retrieveAnswer, searchKnowledge } from "./knowledge-engine.js";
import "./customer-help.css";
const labels={en:{title:"How can we help?",search:"Search help articles",ask:"Find verified answer",empty:"No matching articles. Try another search or contact support.",question:"Ask a product question"},hi:{title:"हम कैसे मदद करें?",search:"सहायता लेख खोजें",ask:"सत्यापित जवाब देखें",empty:"कोई लेख नहीं मिला। दूसरा सवाल खोजें या सहायता लें।",question:"अपना सवाल लिखें"},hinglish:{title:"Kaise madad karein?",search:"Help articles search karein",ask:"Verified answer dekhein",empty:"Koi article nahi mila. Dusra search karo ya support lo.",question:"Apna sawal likhein"}};
export default function CustomerHelpGuide({ initialProjectId="", initialKind="", packageId=null, onContact, onHistory, busy=false }) {
  const [query,setQuery]=useState(""),[category,setCategory]=useState("All"),[locale,setLocale]=useState("en"),[submitted,setSubmitted]=useState(null);
  const context=helpContext(initialProjectId,initialKind);
  const safe=knowledgeContext({packageId,entry:initialKind==="refund"?"refund":initialProjectId?"website":"general"});
  const answer=submitted===null?null:retrieveAnswer(submitted,{locale,context:safe});
  const copy=labels[locale];
  const articles=searchKnowledge(query,{category,locale,context:safe});
  const clear=()=>{setQuery("");setCategory("All");setSubmitted(null);};
  return <section className="bmw-help-guide" aria-labelledby="bmw-help-title">
    <div className="bmw-help-hero">
      <div><span className="bmw-help-eyebrow">BRINGMYWEB HELP CENTRE</span><h2 id="bmw-help-title">{copy.title}</h2><p>Find a quick answer or talk to our team. You're always in control.</p></div>
      <div className="bmw-help-actions">
        <button className="studio-primary" type="button" disabled={busy} onClick={onContact}>Contact support</button>
        <button className="studio-secondary" type="button" onClick={onHistory}>My requests</button>
      </div>
    </div>
    <label className="bmw-help-language">Answer language <select value={locale} onChange={e=>{setLocale(e.target.value);setSubmitted(null);}}><option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option></select></label>
    {context!=="All"&&<div className="bmw-help-context"><span>{context==="Billing"?"Looking for billing or refund help?":safe.packageId==="tpl_biostudio_v1"?"BioStudio guidance is available.":safe.packageId==="tpl_skillbridge_education_v1"?"SkillBridge guidance is available.":"Need help with your selected website?"}</span><button type="button" className="studio-secondary" onClick={()=>{clear();setCategory(safe.packageId&&context!=="Billing"?"Website enquiries":context);}}>See relevant guidance</button></div>}
    <form className="bmw-help-question" onSubmit={e=>{e.preventDefault();setSubmitted(query);}}>
      <label className="bmw-help-search" htmlFor="bmw-help-query">{copy.question} / {copy.search}
        <input id="bmw-help-query" type="search" maxLength={160} value={query} onChange={e=>{setQuery(e.target.value);setSubmitted(null);}} placeholder="Try publishing, layout or payments"/>
      </label>
      <button className="studio-secondary" type="submit" disabled={!query.trim()}>{copy.ask}</button>
    </form>
    {answer&&<article className="bmw-help-answer" aria-live="polite"><strong>{answer.kind==="verified_guidance"?"Verified product guide":"More help needed"}</strong><p>{answer.answer}</p>{answer.kind==="verified_guidance"?<small>Guide {answer.articleId} · Revision {answer.revision}</small>:<button className="studio-secondary" type="button" disabled={busy} onClick={onContact}>Contact support</button>}</article>}
    <div className="bmw-help-filters" role="group" aria-label="Help topics">{HELP_CATEGORIES.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>{setCategory(c);setSubmitted(null);}}>{c}</button>)}</div>
    <p className="bmw-help-count" aria-live="polite">{articles.length===0?copy.empty:articles.length+" help article"+(articles.length===1?"":"s")}</p>
    <div className="bmw-help-articles">{articles.map(a=><details key={a.id}><summary>{a.title}<span>{a.category}</span></summary><p>{a.body}</p><small>Guide {a.id} · Revision {a.revision}</small></details>)}</div>
    {!articles.length&&<button type="button" className="studio-secondary" onClick={clear}>Clear search and filters</button>}
    <p className="bmw-help-footnote">Product help articles, not AI-generated answers. Support cannot confirm a payment or refund without verification.</p>
  </section>;
}

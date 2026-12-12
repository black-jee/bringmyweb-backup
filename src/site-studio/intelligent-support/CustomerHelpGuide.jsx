import React, { useState } from "react";
import { HELP_CATEGORIES, findHelpArticles, helpContext } from "./help-articles.js";
import "./customer-help.css";

export default function CustomerHelpGuide({ initialProjectId="", initialKind="", onContact, onHistory, busy=false }) {
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState("All");
  const context=helpContext(initialProjectId,initialKind);
  const articles=findHelpArticles(query,category);
  return <section className="bmw-help-guide" aria-labelledby="bmw-help-title">
    <div className="bmw-help-hero">
      <div><span className="bmw-help-eyebrow">BRINGMYWEB HELP CENTRE</span><h2 id="bmw-help-title">How can we help?</h2><p>Find a quick answer or talk to our team. You're always in control.</p></div>
      <div className="bmw-help-actions">
        <button className="studio-primary" type="button" disabled={busy} onClick={onContact}>Contact support</button>
        <button className="studio-secondary" type="button" onClick={onHistory}>My requests</button>
      </div>
    </div>
    {context!=="All"&&<div className="bmw-help-context"><span>{context==="Billing"?"Looking for billing or refund help?":"Need help with your selected website?"}</span><button type="button" className="studio-secondary" onClick={()=>{setQuery("");setCategory(context);}}>See relevant guidance</button></div>}
    <label className="bmw-help-search" htmlFor="bmw-help-query">Search help articles
      <input id="bmw-help-query" type="search" maxLength={160} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try publishing, layout or payments"/>
    </label>
    <div className="bmw-help-filters" role="group" aria-label="Help topics">{HELP_CATEGORIES.map(c=><button type="button" key={c} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}</div>
    <p className="bmw-help-count" aria-live="polite">{articles.length===0?"No matching articles. Try a shorter search or contact support.":articles.length+" help article"+(articles.length===1?"":"s")}</p>
    <div className="bmw-help-articles">{articles.map(a=><details key={a.id}><summary>{a.title}<span>{a.category}</span></summary><p>{a.body}</p></details>)}</div>
    {!articles.length&&<button type="button" className="studio-secondary" onClick={()=>{setQuery("");setCategory("All");}}>Clear search and filters</button>}
    <p className="bmw-help-footnote">These are product help articles, not AI-generated answers. Support cannot confirm a payment or refund without verification.</p>
  </section>;
}

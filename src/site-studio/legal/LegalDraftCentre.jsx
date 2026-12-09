import React from "react";
import { LEGAL_DRAFTS, LEGAL_DRAFT_VERSION } from "./legal-drafts.js";
import "./legal-draft-centre.css";
import ComplaintDraftForm from "./ComplaintDraftForm.jsx";

export default function LegalDraftCentre() {
  return <main className="bmw-legal-draft">
    <header><a href="/">← Back to BringMyWeb</a><span>BRINGMYWEB / LEGAL CENTRE</span></header>
    <section className="bmw-legal-intro">
      <p className="bmw-legal-kicker">PREVIEW · NOT IN EFFECT</p>
      <h1>Clear policies. Responsible hosting.</h1>
      <p>Review the proposed platform policies before launch. These drafts are not effective terms, are not an acceptance form, and do not submit complaints.</p>
      <p className="bmw-legal-version">Review version: {LEGAL_DRAFT_VERSION}</p>
      <nav aria-label="Policy contents">{LEGAL_DRAFTS.map(policy=><a key={policy.id} href={"#"+policy.id}>{policy.title}</a>)}</nav>
    </section>
    {LEGAL_DRAFTS.map(policy=><section className="bmw-legal-policy" key={policy.id} id={policy.id}>
      <h2>{policy.title}</h2><p className="bmw-legal-summary">{policy.summary}</p>
      {policy.paragraphs.map((paragraph,index)=><p key={index}>{paragraph}</p>)}
    </section>)}
    <ComplaintDraftForm/>
    <footer>Operator identity, verified complaint contact, final terms and enforcement require approval before release.</footer>
  </main>;
}

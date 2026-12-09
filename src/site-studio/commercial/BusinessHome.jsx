import React, { useState } from "react";
import "./business-home.css";
import {CommercialPriceGuide} from "./CommercialPriceShowcase.jsx";

function BusinessExample({ shop }) {
  const [opened, setOpened] = useState(false);
  const [question, setQuestion] = useState("Are weekend seats available?");
  const [submitted, setSubmitted] = useState("");
  return <article className={shop ? "bh-example bh-shop" : "bh-example bh-course"}>
    <small>Fictional {shop ? "BioStudio shop" : "SkillBridge course"} example</small>
    <h2>{shop ? "Clay & Kiln" : "Orbit Maths"}</h2>
    <p>{shop ? "Handmade ceramics · Jaipur" : "Small-group tuition · Pune"}</p>
    <div className="bh-listing">
      <strong>{shop ? "Speckled chai cup" : "Class 10 algebra"}</strong>
      <span>{shop ? "₹350 · Stoneware" : "Weekend batch · 6 weeks"}</span>
    </div>
    <button type="button" aria-expanded={opened} onClick={() => setOpened(!opened)}>
      {opened ? "Close example" : shop ? "Preview WhatsApp enquiry" : "Preview course enquiry"}
    </button>
    {opened && <div className="bh-result" role="status">{shop ?
      <>The buyer’s WhatsApp draft reads “Hi, is the speckled chai cup available?” The buyer chooses whether to send it.</> :
      <form onSubmit={event => { event.preventDefault(); setSubmitted(question); }}>
        <label>Sample question <select value={question} onChange={event => { setQuestion(event.target.value); setSubmitted(""); }}>
          <option>Are weekend seats available?</option><option>Can I attend a trial class?</option>
        </select></label>
        <button type="submit">Try a sample submission</button>
        {submitted && <p><strong>Example tutor inbox</strong><br/>Class 10 algebra · “{submitted}”</p>}
      </form>}
    </div>}
  </article>;
}

export default function BusinessHome() {
  const commercialPreview = import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && import.meta.env.VITE_SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co";
  return <main className="bh">
    <nav aria-label="Main navigation"><a className="bh-brand" href="/"><span aria-hidden="true" className="bh-brand-symbol">B</span> Bring My Web</a><div className="bh-nav-actions"><a href="#examples">How it works</a>{commercialPreview&&<a href="#pricing">Pricing</a>}<a href="/login">Sign in</a><a className="bh-primary bh-nav-cta" href="/signup">Get started</a></div></nav>
    <header className="bh-hero">
      <div className="bh-hero-copy"><span className="bh-kicker">YOUR BUSINESS. YOUR OWN LINK.</span>
      <h1>Turn your ideas into a <em>website worth sharing.</em></h1>
      <p>A ready-to-edit website for your products or courses. Share one link, start conversations with customers, and grow at your own pace.</p>
      <div className="bh-actions"><a className="bh-primary" href="/signup">Create your website →</a><a className="bh-outline" href="#examples">Explore examples</a></div>
      <div className="bh-trust"><span>✓ Build and save before paying</span><span>✓ Hosting included during active access</span><span>✓ No automatic renewal</span></div></div>
      <div className="bh-hero-art" aria-hidden="true"><div className="bh-art-glow"></div><div className="bh-art-window"><div className="bh-art-top"><i/><i/><i/><span>YOUR WEBSITE</span></div><div className="bh-art-cover"><span>YOUR BUSINESS</span><strong>Make it yours.</strong><small>Products · Courses · Your story</small></div><div className="bh-art-items"><div><span>01</span><b>Show what you offer</b></div><div><span>02</span><b>Connect with customers</b></div></div><div className="bh-art-button">Share your link ↗</div></div><div className="bh-art-label">Designed by you. Hosted by Bring My Web.</div></div>
    </header>
    <section className="bh-value" aria-label="Why Bring My Web"><div><span>01</span><strong>Ready to customize</strong><p>Start from a business-focused design, not a blank page.</p></div><div><span>02</span><strong>Made for real enquiries</strong><p>WhatsApp product messages or course forms, depending on your template.</p></div><div><span>03</span><strong>Pay for publishing</strong><p>Keep editing your website. Pay for the time you want it public.</p></div></section>
    <div className="bh-section-heading"><span className="bh-kicker">TWO WAYS TO START</span><h2>Choose what fits your business.</h2><p>Explore these fictional examples before choosing your template in Site Studio.</p></div>
    <section id="examples" aria-label="Explore the two website examples"><BusinessExample shop/><BusinessExample shop={false}/></section>
    {commercialPreview&&<section id="pricing" className="bh-pricing"><CommercialPriceGuide/><a className="bh-primary" href="/signup">Create an account to review your price →</a></section>}
    <section className="bh-details"><h2>From your first draft to a shareable link</h2>
      <ol><li>Choose your website and add your products or courses.</li><li>Preview your page and review publishing options in My Sites.</li><li>Publish and share the website address with customers.</li></ol>
      <details><summary>What does publishing include?</summary><p>Publishing covers hosting and a Bring My Web address for the active period. You can edit and republish the same website during that period.</p></details>
      <details><summary>Can I see the price before paying?</summary><p>Yes. Your workspace shows the available publishing periods and the price before you start checkout.</p></details>
      <details><summary>Do I receive a personal domain?</summary><p>The included address uses Bring My Web. A personal .in or .com registration is separate.</p></details>
      {import.meta.env.VITE_SITE_TEMPLATE_ON_DEMAND_ENABLED === "true" && <details>
        <summary>Can someone help me choose a template?</summary><p>Sign in, open Templates and select “Request a custom template” to request one free 15-minute introductory call. We’ll confirm a time with you. Custom work is quoted separately from publishing.</p>
      </details>}
      <a className="bh-primary" href="/signup">Create your website</a>
    </section>
    <footer className="bh-footer"><a className="bh-brand" href="/">Bring My Web</a><span>Build. Publish. Share.</span><a href="/login">Sign in</a></footer>
  </main>;
}

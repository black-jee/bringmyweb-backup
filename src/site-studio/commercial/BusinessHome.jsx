import React, { useState } from "react";
import "./business-home.css";

export default function BusinessHome({legalPreview=false}) {
  const [goal,setGoal]=useState("sell");
  const [theme,setTheme]=useState(0);
  const [mobile,setMobile]=useState(false);
  const [enquiry,setEnquiry]=useState(false);
  const seller=goal==="sell";
  const palettes=["#4338CA","#235E51","#315D9D"];
  const chooseGoal=next=>{setGoal(next);setEnquiry(false);};
  return <main className="bh">
    <nav aria-label="Main navigation"><a className="bh-brand" href="/"><span aria-hidden="true" className="bh-brand-symbol">B</span> Bring My Web</a><div className="bh-nav-actions"><a href="#why-us">Why us</a><a href="#about">About us</a><a href="/login">Sign in</a><a className="bh-primary bh-nav-cta" href="/signup">Get started</a></div></nav>
    <header className="bh-hero">
      <div className="bh-hero-copy"><span className="bh-kicker">YOUR IDEAS. YOUR DIGITAL PRESENCE.</span>
      <h1>Your business deserves <em>its own website.</em></h1>
      <p>What would you like your website to do? Choose a goal and try the sample — no account needed.</p>
      <div className="bh-goals" role="group" aria-label="Your business goal"><button type="button" aria-pressed={seller} onClick={()=>chooseGoal("sell")}><strong>Sell my products</strong><small>Give shoppers a catalogue and a WhatsApp enquiry path.</small></button><button type="button" aria-pressed={!seller} onClick={()=>chooseGoal("teach")}><strong>Grow my coaching business</strong><small>Show courses and receive student enquiries.</small></button></div>
      <div className="bh-actions"><a className="bh-primary" href="/signup">Start creating for free →</a><a className="bh-outline" href="#why-us">Why BringMyWeb?</a></div>
      <div className="bh-trust"><span>✓ No coding required</span><span>✓ Free editing and saving</span><span>✓ Publish when you're ready</span></div></div>
      <section className="bh-interactive" aria-label="Try a sample website">
        <div className="bh-demo-toolbar"><strong>{seller?"BioStudio":"My SkillBridge"}</strong><div role="group" aria-label="Preview size"><button type="button" aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop</button><button type="button" aria-pressed={mobile} onClick={()=>setMobile(true)}>Mobile</button></div></div>
        <div className="bh-demo-stage"><div className={"bh-demo-site"+(mobile?" is-mobile":"")} style={{"--demo-accent":palettes[theme]}}>
          <div className="bh-demo-banner"><small>{seller?"THE EVERYDAY STORE":"THE LEARNING STUDIO"}</small><h2>{seller?"Find your everyday favourites.":"Build a brighter future."}</h2><p>{seller?"Explore our collection.":"Find the right course for you."}</p></div>
          <div className="bh-demo-items">{(seller?[["01","Everyday collection"],["02","Signature collection"]]:[["01","Foundation batch"],["02","Exam preparation"]]).map(([number,title])=><article key={title}><span aria-hidden="true">{number}</span><strong>{title}</strong><small>Sample {seller?"product":"course"}</small></article>)}</div>
          <button type="button" className="bh-demo-action" onClick={()=>setEnquiry(true)}>{seller?"Try a WhatsApp enquiry":"Try a course enquiry"} →</button>
          {enquiry&&<p className="bh-demo-feedback" role="status">{seller?"On your published BioStudio website, a product enquiry can open WhatsApp with product details.":"On your published SkillBridge website, course enquiries can appear in your website management area."} Nothing was sent in this sample.</p>}
        </div></div>
        <div className="bh-demo-toolbar bh-demo-footer"><span>Try a colour</span><div role="group" aria-label="Sample colours">{palettes.map((color,index)=><button type="button" key={color} aria-label={"Colour "+(index+1)} aria-pressed={theme===index} style={{background:color}} onClick={()=>setTheme(index)}>{theme===index?"✓":""}</button>)}</div><small>Illustrative sample</small></div>
      </section>
    </header>
    <section id="why-us" className="bh-value" aria-label="Why Bring My Web"><div><span>01 / SIMPLICITY</span><strong>No technical barriers</strong><p>Start from a ready-to-customize design without coding or configuring a hosting server.</p></div><div><span>02 / FREEDOM</span><strong>Create at your own pace</strong><p>Edit, save and preview your private website for free before you decide to make it public.</p></div><div><span>03 / CONTROL</span><strong>Your website, your time</strong><p>Choose when to publish, update or renew your website. No automatic renewal.</p></div></section>
    <div className="bh-section-heading"><span className="bh-kicker">WHAT WE PROVIDE</span><h2>Everything you need to build your online presence.</h2><p>One workspace for creating, publishing and managing your website.</p></div>
    <section className="bh-service-grid" aria-label="Platform capabilities">
      <article><span>01</span><h3>Website builder</h3><p>Personalize layouts, content and colours with visual editing tools.</p></article>
      <article><span>02</span><h3>Hosting & shareable link</h3><p>Bring your website online with included hosting during active publishing access.</p></article>
      <article><span>03</span><h3>Business tools</h3><p>Connect with visitors through contact and enquiry features available in your selected design.</p></article>
      <article><span>04</span><h3>Easy management</h3><p>Manage saved websites, publishing status and billing from one account.</p></article>
    </section>
    <section className="bh-details" id="how-it-works"><span className="bh-kicker">HOW IT WORKS</span><h2>From idea to online presence.</h2>
      <ol><li><strong>Create your account.</strong> Open your private workspace.</li><li><strong>Choose and customize a design.</strong> Edit, save and preview for free.</li><li><strong>Publish when ready.</strong> Review the available publishing options and share your website link.</li></ol>
    </section>
    <section id="about" className="bh-about"><span className="bh-kicker">ABOUT US</span><h2>Built to make the web more accessible.</h2><p>BringMyWeb's mission is to make it easier for individuals and small businesses to create a digital presence without needing technical expertise. We believe creating a website should be approachable, flexible and within your control.</p></section>
    <section className="bh-details"><h2>Frequently asked questions</h2>
      <details><summary>Do I need coding experience?</summary><p>No. The visual editor lets you customize your website without writing code.</p></details>
      <details><summary>Can I edit my website for free?</summary><p>Yes. Create, customize, save and preview a private draft without purchasing publishing access. Content and upload limits may apply.</p></details>
      <details><summary>When do I need to pay?</summary><p>You review publishing options when you choose a design. You only select paid access when you are ready to publish, unless you qualify for free publishing access.</p></details>
      <details><summary>What does publishing include?</summary><p>Hosting and a BringMyWeb address for the active period. You can edit and republish the same website during that period.</p></details>
      <details><summary>Is a personal domain included?</summary><p>The included address uses BringMyWeb. A personal .in or .com registration is separate and is not included.</p></details>
      <a className="bh-primary" href="/signup">Create your website for free →</a>
    </section>
    <footer className="bh-footer"><a className="bh-brand" href="/">Bring My Web</a><span>Build. Publish. Share.</span><div className="bh-footer-links">{legalPreview&&<a href="/?legal-preview=1">Review policy drafts</a>}<a href="/login">Sign in</a></div></footer>
  </main>;
}

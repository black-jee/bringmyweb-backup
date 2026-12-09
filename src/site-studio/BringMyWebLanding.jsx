import React, { useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Layers3, MonitorSmartphone, MousePointer2, ShieldCheck, Sparkles } from "lucide-react";
import "./bringmyweb-landing.css";

const features = [
  {
    number: "01",
    Icon: Layers3,
    title: "Start with a strong foundation",
    copy: "Choose a thoughtfully designed starting point instead of staring at a blank page."
  },
  {
    number: "02",
    Icon: MousePointer2,
    title: "Make it yours",
    copy: "Shape your pages, content and visual details in a workspace made for hands-on editing."
  },
  {
    number: "03",
    Icon: MonitorSmartphone,
    title: "Look right on every screen",
    copy: "Preview your work across desktop and mobile before you share it with the world."
  }
];

const steps = [
  ["Choose", "Find a starting design that fits your business."],
  ["Create", "Personalise the pages and details that matter."],
  ["Share", "Review your website and get it ready to publish."]
];

export default function BringMyWebLanding() {
  const [goal, setGoal] = useState("seller");
  const [palette, setPalette] = useState(0);
  const [mobile, setMobile] = useState(false);
  const [demoAction, setDemoAction] = useState(false);
  const seller = goal === "seller";
  const accents = ["#4338ca", "#235e51", "#315d9d"];
  function chooseGoal(next) { setGoal(next); setDemoAction(false); }
  return (
    <main className="bmw-landing">
      <header className="bmw-header">
        <a className="bmw-brand" href="/" aria-label="Bring My Web home">
          <span className="bmw-brand-mark"><span /></span>
          <span>bringmy<span>web</span></span>
        </a>
        <nav className="bmw-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#features">What you can do</a>
        </nav>
        <div className="bmw-header-actions">
          <a className="bmw-login-link" href="/login">Log in</a>
          <a className="bmw-header-cta" href="/signup">Get started <ArrowUpRight size={15}/></a>
        </div>
      </header>

      <section className="bmw-hero">
        <div className="bmw-hero-copy">
          <div className="bmw-eyebrow"><span className="bmw-eyebrow-dot"/> A clearer way to build your website</div>
          <h1>Your business.<br/><em>Your own website.</em></h1>
          <p className="bmw-hero-description">What do you want your website to do? Pick your goal and experience a sample before creating an account.</p>
          <div className="bmw-goals" role="group" aria-label="Choose your business goal">
            <button type="button" aria-pressed={seller} onClick={() => chooseGoal("seller")}>Sell products <ArrowRight size={16}/><small>Show products and start WhatsApp conversations</small></button>
            <button type="button" aria-pressed={!seller} onClick={() => chooseGoal("teacher")}>Grow my coaching business <ArrowRight size={16}/><small>Show courses and collect student enquiries</small></button>
          </div>
          <div className="bmw-hero-actions">
            <a className="bmw-primary-cta" href="/signup">Create my website <ArrowRight size={17}/></a>
            <a className="bmw-secondary-cta" href="#how-it-works">See how it works</a>
          </div>
          <div className="bmw-hero-note"><ShieldCheck size={16}/> Explore the sample freely. Publishing terms are shown before purchase.</div>
        </div>

        <div className="bmw-live-demo">
          <div className="bmw-demo-toolbar">
            <strong>{seller ? "BioStudio" : "My SkillBridge"}</strong>
            <div role="group" aria-label="Preview size">
              <button type="button" aria-pressed={!mobile} onClick={() => setMobile(false)}>Desktop</button>
              <button type="button" aria-pressed={mobile} onClick={() => setMobile(true)}>Mobile</button>
            </div>
          </div>
          <div className="bmw-demo-stage">
            <div className={"bmw-demo-site" + (mobile ? " bmw-demo-mobile" : "")} style={{"--demo-accent": accents[palette]}}>
              <div className="bmw-demo-banner"><small>{seller ? "THE EVERYDAY STORE" : "THE LEARNING STUDIO"}</small><h2>{seller ? "Everyday favourites." : "Build a brighter future."}</h2><p>{seller ? "Discover our collection." : "Find a course that fits your goals."}</p></div>
              <div className="bmw-demo-items">
                {(seller ? ["Everyday collection", "Signature collection"] : ["Foundation batch", "Exam preparation"]).map((name, index) => <article key={name}><div className="bmw-demo-symbol" aria-hidden="true">{seller ? "0" + (index+1) : <Layers3 size={28}/>}</div><strong>{name}</strong><small>Sample {seller ? "product" : "course"}</small></article>)}
              </div>
              <button type="button" className="bmw-demo-action" onClick={() => setDemoAction(true)}>{seller ? "Try WhatsApp enquiry" : "Try course enquiry"} <ArrowRight size={16}/></button>
              {demoAction && <p role="status" className="bmw-demo-feedback">{seller ? "A real product enquiry opens WhatsApp with product details." : "A real course enquiry appears in the website owner's enquiries."} This is a demonstration; nothing was sent.</p>}
            </div>
          </div>
          <div className="bmw-demo-footer"><span>Try a colour</span><div role="group" aria-label="Sample website colours">{accents.map((color, index) => <button key={color} type="button" aria-label={"Colour " + (index+1)} aria-pressed={palette===index} style={{background:color}} onClick={() => setPalette(index)}>{palette===index && <Check size={15}/>}</button>)}</div><small>Illustrative sample</small></div>
        </div>
      </section>

      <section className="bmw-proof-strip" aria-label="Platform highlights">
        <span><Sparkles size={16}/> Thoughtful templates</span>
        <span><MousePointer2 size={16}/> Visual editing</span>
        <span><MonitorSmartphone size={16}/> Mobile-ready previews</span>
        <span><ShieldCheck size={16}/> Secure account access</span>
      </section>

      <section className="bmw-section bmw-features" id="features">
        <div className="bmw-section-heading">
          <span className="bmw-section-kicker">A better way to begin</span>
          <h2>Everything you need to<br/><em>make it yours.</em></h2>
          <p>From your first idea to a website you're proud to share, keep the process clear and focused.</p>
        </div>
        <div className="bmw-feature-grid">
          {features.map(({number, Icon, title, copy}) => (
            <article className="bmw-feature-card" key={number}>
              <div className="bmw-feature-top"><span>{number}</span><Icon size={21}/></div>
              <h3>{title}</h3>
              <p>{copy}</p>
              <div className="bmw-feature-rule"/>
            </article>
          ))}
        </div>
      </section>

      <section className="bmw-how" id="how-it-works">
        <div className="bmw-how-intro"><span className="bmw-section-kicker">Simple by design</span><h2>Three steps.<br/><em>A world of possibility.</em></h2></div>
        <div className="bmw-steps">
          {steps.map(([title, copy], index) => (
            <article className="bmw-step" key={title}>
              <span className="bmw-step-number">0{index + 1}</span>
              <div><h3>{title}</h3><p>{copy}</p></div>
              {index < steps.length - 1 ? <ArrowRight className="bmw-step-arrow" size={20}/> : null}
            </article>
          ))}
        </div>
      </section>

      <section className="bmw-final-cta">
        <div><span className="bmw-section-kicker">Your idea deserves a home</span><h2>Ready when<br/><em>you are.</em></h2></div>
        <div className="bmw-final-cta-side"><p>Start with a workspace and take your next step at your own pace.</p><a className="bmw-primary-cta" href="/signup">Get started <ArrowRight size={17}/></a></div>
        <div className="bmw-cta-decoration" aria-hidden="true">b.</div>
      </section>

      <footer className="bmw-footer">
        <a className="bmw-brand" href="/" aria-label="Bring My Web home"><span className="bmw-brand-mark"><span/></span><span>bringmy<span>web</span></span></a>
        <span>Make something worth sharing.</span>
        <div><a href="/login">Log in</a><a href="/signup">Create account</a></div>
        <small>© {new Date().getFullYear()} Bring My Web</small>
      </footer>
    </main>
  );
}

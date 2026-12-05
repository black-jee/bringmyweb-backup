import React from "react";
import { ArrowRight, ArrowUpRight, Check, Layers3, MonitorSmartphone, MousePointer2, ShieldCheck, Sparkles, WandSparkles } from "lucide-react";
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
  ["Choose a template", "Sign in and pick a design that fits your business."],
  ["Make it yours", "Add your content and preview your website on different screens."],
  ["Publish", "Choose an available publishing option, then share your website."]
];

export default function BringMyWebLanding() {
  return (
    <main className="bmw-landing">
      <a className="bmw-skip-link" href="#main-content">Skip to main content</a>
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

      <section className="bmw-hero" id="main-content">
        <div className="bmw-hero-copy">
          <div className="bmw-eyebrow"><span className="bmw-eyebrow-dot"/> A clearer way to build your website</div>
          <h1>Your next website<br/>starts <em>right here.</em></h1>
          <p className="bmw-hero-description">Choose a template, add your content, preview your website and publish when you're ready.</p>
          <div className="bmw-hero-actions">
            <a className="bmw-primary-cta" href="/signup">Create your workspace <ArrowRight size={17}/></a>
            <a className="bmw-secondary-cta" href="#how-it-works">See how it works</a>
          </div>
          <div className="bmw-hero-note"><ShieldCheck size={16}/> Sign in to create and manage your website.</div>
        </div>

        <div className="bmw-hero-art" aria-label="Illustration of a website being created">
          <div className="bmw-art-glow"/>
          <div className="bmw-art-orbit bmw-art-orbit-one"/>
          <div className="bmw-art-orbit bmw-art-orbit-two"/>
          <div className="bmw-browser-card">
            <div className="bmw-browser-top"><span/><span/><span/><i>yourwebsite.com</i><b>↗</b></div>
            <div className="bmw-browser-content">
              <div className="bmw-mock-nav"><strong>YOUR BRAND</strong><span>ABOUT&nbsp;&nbsp; SERVICES&nbsp;&nbsp; CONTACT</span><b>LET'S TALK</b></div>
              <div className="bmw-mock-hero">
                <div className="bmw-mock-kicker">MADE FOR WHAT'S NEXT</div>
                <div className="bmw-mock-heading">Make room<br/>for <i>great ideas.</i></div>
                <div className="bmw-mock-line"/>
                <div className="bmw-mock-button">DISCOVER MORE ↗</div>
              </div>
              <div className="bmw-mock-bottom"><span>01 / A NEW PERSPECTIVE</span><span>SCROLL TO EXPLORE ↓</span></div>
            </div>
          </div>
          <div className="bmw-float-card bmw-float-edit"><span className="bmw-float-icon"><WandSparkles size={16}/></span><span><strong>Make it yours</strong><small>Every detail, your way</small></span></div>
          <div className="bmw-float-card bmw-float-ready"><span className="bmw-ready-check"><Check size={15}/></span><span><strong>Looking good</strong><small>Preview your progress</small></span></div>
          <div className="bmw-art-caption">A little imagination. A website that feels like you.</div>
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
        <div className="bmw-final-cta-side"><p>Create an account, choose a template and build before you decide when to publish.</p><a className="bmw-primary-cta" href="/signup">Get started <ArrowRight size={17}/></a></div>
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

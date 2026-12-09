import React from "react";
import "./business-home.css";

export default function BusinessHome({legalPreview=false}) {
  return <main className="bh">
    <nav aria-label="Main navigation"><a className="bh-brand" href="/"><span aria-hidden="true" className="bh-brand-symbol">B</span> Bring My Web</a><div className="bh-nav-actions"><a href="#why-us">Why us</a><a href="#about">About us</a><a href="/login">Sign in</a><a className="bh-primary bh-nav-cta" href="/signup">Get started</a></div></nav>
    <header className="bh-hero">
      <div className="bh-hero-copy"><span className="bh-kicker">YOUR IDEAS. YOUR DIGITAL PRESENCE.</span>
      <h1>Your business deserves <em>its own website.</em></h1>
      <p>Create a professional website that feels like you. Customize it in your own time, bring your ideas online and share your business with the world.</p>
      <div className="bh-actions"><a className="bh-primary" href="/signup">Start creating for free →</a><a className="bh-outline" href="#why-us">Why BringMyWeb?</a></div>
      <div className="bh-trust"><span>✓ No coding required</span><span>✓ Free editing and saving</span><span>✓ Publish when you're ready</span></div></div>
      <div className="bh-hero-art" aria-hidden="true"><div className="bh-art-glow"></div><div className="bh-art-window"><div className="bh-art-top"><i/><i/><i/><span>YOUR CREATIVE SPACE</span></div><div className="bh-art-cover"><span>YOUR BRAND. YOUR STORY.</span><strong>Make it yours.</strong><small>Build · Customize · Share</small></div><div className="bh-art-items"><div><span>01</span><b>Create with confidence</b></div><div><span>02</span><b>Connect with your audience</b></div></div><div className="bh-art-button">Your digital presence ↗</div></div><div className="bh-art-label">An illustrative website-building experience.</div></div>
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

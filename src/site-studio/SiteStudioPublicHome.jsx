import React from "react";
import { ArrowRight, Eye, LayoutTemplate, Sparkles, WandSparkles } from "lucide-react";
import "./public-template-gallery.css";

export default function SiteStudioPublicHome() {
  return <main className="studio-app studio-public-home">
    <header className="studio-public-gallery-header">
      <a className="studio-public-gallery-brand" href="/"><Sparkles size={20}/> BRING MY WEB</a>
      <nav><a href="/templates">Templates</a><a href="/login">Log in</a><a className="studio-primary" href="/signup">Get started <ArrowRight size={15}/></a></nav>
    </header>
    <section className="studio-public-home-hero">
      <div className="studio-public-home-copy">
        <span className="studio-kicker"><WandSparkles size={14}/> YOUR IDEA. YOUR WEBSITE.</span>
        <h1>A website that feels like <em>you.</em></h1>
        <p>Choose a design, make it yours, and bring your corner of the internet to life. Explore templates freely—no account needed.</p>
        <div className="studio-public-home-actions"><a className="studio-primary" href="/templates">Explore templates <ArrowRight size={16}/></a><a className="studio-public-home-secondary" href="/signup">Create an account</a></div>
        <div className="studio-public-home-proof"><span><Eye size={15}/> Browse before you sign up</span><span><LayoutTemplate size={15}/> Ready-to-customise designs</span></div>
      </div>
      <div className="studio-public-home-art" aria-label="Preview of website templates">
        <div className="studio-public-home-window"><div className="studio-public-home-window-bar"><i/><i/><i/><span>yourwebsite.com</span></div><div className="studio-public-home-window-content"><span>YOUR NEXT CHAPTER</span><strong>Make room for<br/>something wonderful.</strong><div className="studio-public-home-window-line"/><div className="studio-public-home-window-tiles"><i/><i/><i/></div></div></div>
        <div className="studio-public-home-float">Made to be yours <Sparkles size={15}/></div>
      </div>
    </section>
    <section className="studio-public-home-next"><div><span className="studio-kicker">START WITH A LOOK</span><h2>Find your starting point.</h2><p>Preview the designs, explore colour palettes and pick the one that fits your idea.</p></div><a href="/templates">See all templates <ArrowRight size={16}/></a></section>
    <footer className="studio-public-gallery-footer"><span>BRING MY WEB</span><a href="/templates">Browse templates <ArrowRight size={15}/></a></footer>
  </main>;
}

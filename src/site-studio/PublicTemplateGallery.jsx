import React from "react";
import { ArrowLeft, ArrowRight, Check, Layers3, Sparkles } from "lucide-react";
import { SITE_STUDIO_TEMPLATE_REGISTRY } from "./packages/registry.js";
import { TemplateShowcaseCarousel } from "./packages/TemplateShowcaseCarousel.jsx";
import "./public-template-gallery.css";

const templates = SITE_STUDIO_TEMPLATE_REGISTRY.list();

function TemplateCard({ template }) {
  const { metadata, manifest, defaultDocument } = template;
  return (
    <article className="public-template-card">
      <div className="public-template-preview">
        <TemplateShowcaseCarousel
          templatePackage={template}
          document={defaultDocument}
          ariaLabel={metadata.name + " template preview"}
          loadOnView
        />
        <span className="public-template-category">{metadata.category}</span>
      </div>
      <div className="public-template-copy">
        <div className="public-template-meta"><span>{metadata.tier === "premium" ? "Premium" : "Free to start"}</span><span>{manifest.packageVersion}</span></div>
        <h2>{metadata.name}</h2>
        <p>{metadata.description}</p>
        <div className="public-template-tags">{(metadata.useCases || []).slice(0, 4).map((item) => <span key={item}>{item}</span>)}</div>
        <a className="public-template-cta" href={"/signup?template=" + encodeURIComponent(metadata.id)}>
          Start with this template <ArrowRight size={16}/>
        </a>
      </div>
    </article>
  );
}

export default function PublicTemplateGallery() {
  return (
    <main className="public-template-gallery">
      <header className="public-gallery-header">
        <a className="public-gallery-brand" href="/"><span className="public-gallery-mark">b.</span> bringmy<span>web</span></a>
        <nav><a href="/">Home</a><a href="/login">Log in</a><a className="public-gallery-signup" href="/signup">Create account <ArrowRight size={15}/></a></nav>
      </header>
      <section className="public-gallery-hero">
        <a className="public-gallery-back" href="/"><ArrowLeft size={15}/> Back to home</a>
        <div className="public-gallery-eyebrow"><Sparkles size={15}/> THE TEMPLATE COLLECTION</div>
        <h1>A good-looking start<br/><em>for what comes next.</em></h1>
        <p>Explore the available website designs, preview their sections and choose a starting point. You can browse everything here without creating an account.</p>
        <div className="public-gallery-points"><span><Check size={15}/> Browse without signing in</span><span><Check size={15}/> Preview before choosing</span><span><Check size={15}/> Make it your own</span></div>
      </section>
      <section className="public-gallery-list" aria-label="Available website templates">
        <div className="public-gallery-list-heading"><div><span>THE COLLECTION</span><h2>Find your starting point</h2></div><span className="public-gallery-count"><Layers3 size={15}/> {templates.length} available {templates.length === 1 ? "template" : "templates"}</span></div>
        {templates.length ? <div className="public-template-grid">{templates.map((template) => <TemplateCard key={template.manifest.packageId} template={template}/>)}</div> : <p className="public-gallery-empty">New templates are being prepared. Please check back soon.</p>}
      </section>
      <section className="public-gallery-bottom"><div><span>READY WHEN YOU ARE</span><h2>Your website can start here.</h2><p>Create a free account when you’re ready. Your selected template will be carried into signup.</p></div><a href="/signup">Get started <ArrowRight size={16}/></a></section>
      <footer className="public-gallery-footer"><a href="/">bringmyweb</a><span>Make something worth sharing.</span><a href="/login">Log in</a></footer>
    </main>
  );
}

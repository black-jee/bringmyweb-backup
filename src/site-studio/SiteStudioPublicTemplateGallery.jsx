import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Search, Sparkles } from "lucide-react";
import { SITE_STUDIO_TEMPLATE_REGISTRY } from "./packages/registry.js";
import { getTemplatePreviewPalettes, applyTemplatePreviewPalette } from "./packages/template-preview-themes.js";
import { TemplateShowcaseCarousel } from "./packages/TemplateShowcaseCarousel.jsx";
import { StudioTemplateCard } from "./refresh/StudioTemplateCard.jsx";
import "./site-studio-app.css";
import "./public-template-gallery.css";
import "./site-studio-design-system.css";
import "./site-studio-lavender-refresh.css";
import "./refresh/studio-refresh-theme.css";

const templatePackages = SITE_STUDIO_TEMPLATE_REGISTRY.list()
  .filter((item) => item.metadata.status === "active" && item.manifest.packageId !== "tpl_imported_website_v1");

function PublicTemplatePreview({ templatePackage, document = templatePackage.defaultDocument }) {
  return <div className="studio-template-gallery-live-preview" role="group" aria-label={templatePackage.metadata.name + " template sections"}>
    <TemplateShowcaseCarousel templatePackage={templatePackage} document={document} assetUrls={{}} ariaLabel={templatePackage.metadata.name + " template sections"} loadOnView />
  </div>;
}

function signupForTemplate(packageId, paletteId = "") {
  const params = new URLSearchParams({ page: "template-preview", template: packageId });
  if (paletteId) params.set("palette", paletteId);
  const next = "/studio?" + params.toString();
  window.location.assign("/signup?next=" + encodeURIComponent(next));
}

export default function SiteStudioPublicTemplateGallery() {
  const params = new URLSearchParams(window.location.search);
  const requestedTemplate = params.get("template");
  const selectedTemplate = templatePackages.find((item) => item.manifest.packageId === requestedTemplate) || null;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [tier, setTier] = useState("all");
  const [palettes, setPalettes] = useState({});
  const visibleTemplates = useMemo(() => templatePackages.filter((item) => {
    const terms = [item.metadata.name, item.metadata.description, item.metadata.category, ...(item.metadata.tags || []), ...(item.metadata.useCases || [])];
    const matchesQuery = !query.trim() || terms.some((value) => String(value || "").toLowerCase().includes(query.trim().toLowerCase()));
    return matchesQuery && (category === "all" || item.metadata.category.toLowerCase() === category)
      && (tier === "all" || (item.metadata.tier || "free") === tier);
  }), [query, category, tier]);
  const categories = ["all", ...new Set(templatePackages.map((item) => item.metadata.category.toLowerCase()))];
  const tiers = ["all", ...new Set(templatePackages.map((item) => item.metadata.tier || "free"))];

  if (selectedTemplate) {
    const packageId = selectedTemplate.manifest.packageId;
    const options = getTemplatePreviewPalettes(packageId);
    const paletteId = params.get("palette") || options[0]?.id || "";
    const sourceDocument = selectedTemplate.defaultDocument;
    const previewDocument = applyTemplatePreviewPalette(packageId, sourceDocument, paletteId);
    const Renderer = selectedTemplate.Renderer;
    return <main className="studio-app studio-template-preview studio-public-template-preview">
      <header className="studio-nav">
        <a className="studio-back" href="/templates"><ArrowLeft size={16}/> All templates</a>
        <span className="studio-brand"><Sparkles size={17}/> {selectedTemplate.metadata.name}</span>
        <button className="studio-primary" type="button" onClick={() => signupForTemplate(packageId, paletteId)}>Use this template <ArrowRight size={16}/></button>
      </header>
      {options.length > 0 && <nav className="studio-template-preview-palette" aria-label="Choose a colour palette">
        <span>Colour palette</span>
        {options.map((option) => <a key={option.id} href={"/templates?template=" + encodeURIComponent(packageId) + "&palette=" + encodeURIComponent(option.id)} aria-current={paletteId === option.id ? "true" : undefined}>{option.label}</a>)}
      </nav>}
      <div className="studio-template-preview-frame is-desktop">
        <Renderer document={previewDocument} preview />
      </div>
      <div className="studio-public-template-cta"><h2>Make this design yours</h2><p>Create a free account to start personalising this template.</p><button className="studio-primary" type="button" onClick={() => signupForTemplate(packageId)}>Create my website <ArrowRight size={16}/></button></div>
    </main>;
  }

  return <main className="studio-app studio-public-template-gallery">
    <header className="studio-public-gallery-header">
      <a className="studio-public-gallery-brand" href="/"><Sparkles size={20}/> BRING MY WEB</a>
      <nav><a href="/">Home</a><a href="/login">Log in</a><a className="studio-primary" href="/signup">Get started <ArrowRight size={15}/></a></nav>
    </header>
    <section className="studio-dashboard studio-public-gallery-content">
      <div className="studio-heading studio-heading-v2">
        <div><span className="studio-kicker">THE TEMPLATE COLLECTION</span><h1>Find a look that feels like you.</h1><p>Explore our website designs, preview every layout and choose a starting point. No account needed to browse.</p></div>
      </div>
      <div className="studio-public-gallery-search"><Search size={18}/><input type="search" aria-label="Search templates" placeholder="Search by style, business or category…" value={query} onChange={(event) => setQuery(event.target.value)}/></div>
      <div className="studio-template-gallery-filters" role="group" aria-label="Filter templates by category">
        {categories.map((value) => <button key={value} type="button" className={category === value ? "is-active" : ""} aria-pressed={category === value} onClick={() => setCategory(value)}>{value === "all" ? "All categories" : value.replace(/\b\w/g, (letter) => letter.toUpperCase())}</button>)}
      </div>
      <div className="studio-template-gallery-filters studio-template-gallery-tier-filters" role="group" aria-label="Filter templates by plan">
        {tiers.map((value) => <button key={value} type="button" className={tier === value ? "is-active" : ""} aria-pressed={tier === value} onClick={() => setTier(value)}>{value === "all" ? "All plans" : value.charAt(0).toUpperCase() + value.slice(1)}</button>)}
      </div>
      <p className="studio-public-gallery-count" role="status">{visibleTemplates.length} of {templatePackages.length} templates</p>
      {visibleTemplates.length ? <div className="studio-template-gallery-grid">
        {visibleTemplates.map((templatePackage) => {
          const packageId = templatePackage.manifest.packageId;
          const paletteOptions = getTemplatePreviewPalettes(packageId);
          const selectedPaletteId = palettes[packageId] || paletteOptions[0]?.id || "";
          const previewDocument = applyTemplatePreviewPalette(packageId, templatePackage.defaultDocument, selectedPaletteId);
          return <StudioTemplateCard key={packageId} templatePackage={templatePackage} Preview={PublicTemplatePreview}
            selectedPaletteId={selectedPaletteId} onPaletteChange={(value) => setPalettes((current) => ({ ...current, [packageId]: value }))}
            onPreview={(id, paletteId) => window.location.assign("/templates?template=" + encodeURIComponent(id) + "&palette=" + encodeURIComponent(paletteId || ""))}
            onUse={() => signupForTemplate(packageId, selectedPaletteId)} busy={false}/>;
        })}
      </div> : <section className="studio-empty"><Search size={24}/><h2>No matching templates</h2><p>Try another search or clear your filters.</p><button className="studio-secondary" type="button" onClick={() => { setQuery(""); setCategory("all"); setTier("all"); }}>Clear filters</button></section>}
      <footer className="studio-public-gallery-footer"><span>Ready when you are.</span><a href="/signup">Create your website <ArrowRight size={15}/></a></footer>
    </section>
  </main>;
}

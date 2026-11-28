import React, { useEffect, useMemo, useRef, useState } from "react";
import { buildAdvancedElementLayoutCss } from "../../renderer/advanced-element-layout-css.js";
import { buildProfessionalLayoutCss } from "../../professional-editor/layout-renderer.js";
import LUMEN_FOLIO_MANIFEST from "./schema.json";
import { resolveLumenFolioTheme } from "./theme-presets.js";
import "./lumen-folio.css";

const safeHref = (value, fallback = "#sec_contact") => {
  if (typeof value !== "string") return fallback;
  const candidate = value.trim();
  if (/^#sec_[a-z0-9_-]+$/i.test(candidate)) return candidate;
  try {
    const url = new URL(candidate);
    if (url.username || url.password) return fallback;
    if (url.protocol === "https:") return url.toString();
    if (url.protocol === "mailto:" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(url.pathname)) return url.toString();
    if (url.protocol === "tel:" && /^\+?[0-9().\-\s]{5,24}$/.test(url.pathname)) return url.toString();
  } catch {}
  return fallback;
};

function ProjectArtwork({ variant = "ledger" }) {
  if (variant === "audio") return <svg viewBox="0 0 640 400" aria-hidden="true" focusable="false"><rect width="640" height="400" fill="#ECEAE3"/><rect x="84" y="44" width="472" height="312" rx="12" fill="#18181B"/><rect x="120" y="84" width="84" height="22" rx="11" fill="#27272A"/><circle cx="136" cy="95" r="4" fill="#3B5BDB"/><rect x="120" y="132" width="290" height="26" rx="4" fill="#FAF9F6"/><rect x="120" y="170" width="220" height="26" rx="4" fill="#A1A1AA"/><circle cx="464" cy="236" r="56" fill="none" stroke="#3F3F46" strokeWidth="2"/><circle cx="464" cy="236" r="24" fill="#3B5BDB"/><path d="M120 296h240" stroke="#3F3F46" strokeWidth="2"/></svg>;
  if (variant === "film") return <svg viewBox="0 0 640 400" aria-hidden="true" focusable="false"><rect width="640" height="400" fill="#F4F3EF"/><rect x="72" y="56" width="496" height="288" rx="14" fill="#fff" stroke="#E4E4E7" strokeWidth="2"/><rect x="96" y="80" width="448" height="192" rx="8" fill="#18181B"/><path d="M304 154v44l40-22z" fill="#FAF9F6"/><rect x="96" y="294" width="448" height="8" rx="4" fill="#E4E4E7"/><rect x="96" y="294" width="196" height="8" rx="4" fill="#3B5BDB"/><circle cx="292" cy="298" r="8" fill="#fff" stroke="#3B5BDB" strokeWidth="3"/></svg>;
  if (variant === "systems") return <svg viewBox="0 0 640 400" aria-hidden="true" focusable="false"><rect width="640" height="400" fill="#EFECE6"/><path d="M200 200 320 120M200 200l120 80M320 120l132 80M320 280l132-80" fill="none" stroke="#A1A1AA" strokeWidth="2" strokeDasharray="6 6"/><path d="M320 120 452 200" stroke="#3B5BDB" strokeWidth="3"/><rect x="128" y="168" width="124" height="64" rx="12" fill="#fff" stroke="#E4E4E7" strokeWidth="2"/><rect x="268" y="88" width="124" height="64" rx="12" fill="#fff" stroke="#3B5BDB" strokeWidth="3"/><rect x="268" y="248" width="124" height="64" rx="12" fill="#fff" stroke="#E4E4E7" strokeWidth="2"/><rect x="408" y="168" width="124" height="64" rx="12" fill="#18181B"/><circle cx="470" cy="200" r="10" fill="#3B5BDB"/></svg>;
  return <svg viewBox="0 0 640 400" aria-hidden="true" focusable="false"><rect width="640" height="400" fill="#F2F1EC"/><rect x="64" y="48" width="512" height="304" rx="14" fill="#fff" stroke="#E4E4E7" strokeWidth="2"/><circle cx="92" cy="74" r="5" fill="#D4D4D8"/><circle cx="110" cy="74" r="5" fill="#D4D4D8"/><circle cx="128" cy="74" r="5" fill="#D4D4D8"/><path d="M64 98h512" stroke="#E4E4E7" strokeWidth="2"/><rect x="92" y="124" width="160" height="16" rx="4" fill="#18181B"/><rect x="92" y="152" width="110" height="10" rx="3" fill="#A1A1AA"/><rect x="448" y="124" width="100" height="32" rx="16" fill="#3B5BDB"/><rect x="92" y="192" width="216" height="128" rx="10" fill="#FAF9F6" stroke="#E4E4E7"/><rect x="332" y="192" width="216" height="128" rx="10" fill="#FAF9F6" stroke="#E4E4E7"/><path d="m116 286 42-38 38 20 52-48 34 16" fill="none" stroke="#3B5BDB" strokeWidth="3" strokeLinecap="round"/><rect x="356" y="220" width="90" height="12" rx="3" fill="#18181B"/><rect x="356" y="246" width="164" height="10" rx="3" fill="#D4D4D8"/><rect x="356" y="268" width="132" height="10" rx="3" fill="#D4D4D8"/></svg>;
}

function Header({ section }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);
  const navRef = useRef(null);
  const p = section.props;
  useEffect(() => {
    if (!open) return undefined;
    navRef.current?.querySelector("a")?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
      if (event.key === "Tab" && navRef.current) {
        const links = [...navRef.current.querySelectorAll("a")];
        const first = links[0], last = links[links.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.document.addEventListener("keydown", onKeyDown);
    return () => window.document.removeEventListener("keydown", onKeyDown);
  }, [open]);
  const links = [
    { label: p.workLabel, href: safeHref(p.workHref, "#sec_projects") },
    { label: p.servicesLabel, href: safeHref(p.servicesHref, "#sec_services") },
    { label: p.contactLabel, href: safeHref(p.contactHref, "#sec_contact") }
  ];
  return <header className="lf-header" id={section.id} data-av-path="props.backgroundColor" style={{ backgroundColor: p.backgroundColor || undefined }} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="lf-container lf-header-inner">
      <a className="lf-brand" href={safeHref(p.brandHref, "#sec_hero")} data-av-path="props.brandName"><span>{p.brandName}</span><span hidden data-av-path="props.brandHref"/></a>
      <nav className="lf-nav" aria-label="Main navigation">{links.map((link, i) => <a key={i} href={link.href} data-av-path={["props.workLabel","props.servicesLabel","props.contactLabel"][i]}>{link.label}</a>)}</nav>
      <a className="lf-header-cta" href={safeHref(p.ctaHref)} data-av-path="props.ctaLabel">{p.ctaLabel}<span hidden data-av-path="props.ctaHref"/></a>
      <button ref={toggleRef} className="lf-menu-toggle" type="button" aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open} aria-controls="lf-mobile-nav" onClick={() => setOpen((value) => !value)}>{open ? "×" : "☰"}</button>
    </div>
    {open && <nav ref={navRef} className="lf-mobile-nav" id="lf-mobile-nav" aria-label="Mobile navigation">{links.map((link, i) => <a key={i} href={link.href} data-av-path={["props.workLabel","props.servicesLabel","props.contactLabel"][i]} onClick={() => setOpen(false)}>{link.label}</a>)}<a href={safeHref(p.ctaHref)} data-av-path="props.ctaLabel" onClick={() => setOpen(false)}>{p.ctaLabel}</a></nav>}
  </header>;
}

function Projects({ section, assetUrls = {} }) {
  const p = section.props;
  return <section className="lf-section" id={section.id} data-av-path="props.backgroundColor" style={{ backgroundColor: p.backgroundColor || undefined }} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="lf-container">
      <div className="lf-section-head"><div><span className="lf-eyebrow" data-av-path="props.eyebrow">{p.eyebrow}</span><h2 data-av-path="props.title">{p.title}</h2></div><span className="lf-count" data-av-path="props.countLabel">{p.countLabel}</span></div>
      <div className="lf-project-grid">{(p.items || []).map((item) => <article className="lf-project" key={item.id}>
        <a className="lf-project-art" href={safeHref(item.url)} aria-label={"View " + item.title} data-av-path={"props.items.@" + item.id + ".assetId"}>{item.assetId && assetUrls?.[item.assetId] ? <img data-av-path={"props.items.@" + item.id + ".assetId"} src={assetUrls[item.assetId]} alt={item.imageAlt || item.title} style={{ objectPosition: item.imagePosition || "center" }}/> : <ProjectArtwork variant={item.artworkVariant}/>}</a>
        <div className="lf-project-info"><div className="lf-project-copy">
          <span className="lf-project-category" data-av-path={"props.items.@" + item.id + ".category"}>{item.category}</span>
          <h3 data-av-path={"props.items.@" + item.id + ".title"}>{item.title}</h3>
          <p data-av-path={"props.items.@" + item.id + ".description"}>{item.description}</p>
          <span hidden data-av-path={"props.items.@" + item.id + ".url"}/><span hidden data-av-path={"props.items.@" + item.id + ".imageAlt"}/><span hidden data-av-path={"props.items.@" + item.id + ".imagePosition"}/><span hidden data-av-path={"props.items.@" + item.id + ".artworkVariant"}/>
        </div><a className="lf-project-link" href={safeHref(item.url)} aria-label={"Open " + item.title} data-av-path={"props.items.@" + item.id + ".url"}>↗</a></div>
      </article>)}</div>
    </div>
  </section>;
}

function Services({ section }) {
  const p = section.props;
  return <section className="lf-section" id={section.id} data-av-path="props.backgroundColor" style={{ backgroundColor: p.backgroundColor || undefined }} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="lf-container"><div className="lf-section-head"><div><span className="lf-eyebrow" data-av-path="props.eyebrow">{p.eyebrow}</span><h2 data-av-path="props.title">{p.title}</h2></div></div>
      <div className="lf-services-grid">{(p.items || []).map((item, index) => <article className="lf-service" key={item.id}>
        <span className="lf-service-number">{String(index + 1).padStart(2, "0")}</span>
        <h3 data-av-path={"props.items.@" + item.id + ".title"}>{item.title}</h3>
        <ul>{["pointOne","pointTwo","pointThree"].map((field) => <li key={field} data-av-path={"props.items.@" + item.id + "." + field}>{item[field]}</li>)}</ul>
      </article>)}</div>
    </div>
  </section>;
}

function Stats({ section }) {
  return <section className="lf-section" id={section.id} data-av-path="props.backgroundColor" style={{ backgroundColor: section.props.backgroundColor || undefined }} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="lf-container lf-stats">{(section.props.items || []).map((item) => <div className="lf-stat" key={item.id}>
      <strong data-av-path={"props.items.@" + item.id + ".value"}>{item.value}</strong>
      <span data-av-path={"props.items.@" + item.id + ".label"}>{item.label}</span>
    </div>)}</div>
  </section>;
}

function Contact({ section }) {
  const p = section.props;
  const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email || "") ? p.email.trim() : "";
  const phone = String(p.whatsappNumber || "").replace(/\D/g, "");
  const whatsappHref = phone.length >= 8 ? "https://wa.me/" + phone : "";
  const social = [
    { label: p.xLabel, url: p.xUrl, labelPath: "props.xLabel", urlPath: "props.xUrl" },
    { label: p.linkedinLabel, url: p.linkedinUrl, labelPath: "props.linkedinLabel", urlPath: "props.linkedinUrl" },
    { label: p.archiveLabel, url: p.archiveUrl, labelPath: "props.archiveLabel", urlPath: "props.archiveUrl" }
  ];
  return <footer className="lf-section" id={section.id} data-av-path="props.backgroundColor" style={{ backgroundColor: p.backgroundColor || undefined }} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="lf-container"><div className="lf-contact-wrap"><div className="lf-contact-layout">
      <div className="lf-contact-copy"><span className="lf-contact-eyebrow" data-av-path="props.eyebrow">{p.eyebrow}</span><h2 data-av-path="props.headline">{p.headline}</h2><p data-av-path="props.subtext">{p.subtext}</p>
        <div className="lf-contact-actions">{email && <a className="lf-button lf-button-primary" href={"mailto:" + email} data-av-path="props.email">{email}</a>}{whatsappHref && <a className="lf-button lf-button-secondary" href={whatsappHref} target="_blank" rel="noreferrer" data-av-path="props.whatsappLabel">{p.whatsappLabel}<span hidden data-av-path="props.whatsappNumber"/></a>}</div>
      </div>
      <div className="lf-contact-meta"><nav className="lf-social" aria-label="Social links">{social.filter((item) => item.url && /^https:\/\//i.test(item.url)).map((item) => <a key={item.url} href={safeHref(item.url, "")} target="_blank" rel="noreferrer" data-av-path={item.labelPath}>{item.label}<span hidden data-av-path={item.urlPath}/></a>)}</nav><p className="lf-copyright" data-av-path="props.copyrightText">{p.copyrightText}</p></div>
    </div></div></div>
  </footer>;
}

function Hero({ section, editorMode = false }) {
  const p = section.props;
  const [copyStatus, setCopyStatus] = useState("");
  const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email || "") ? p.email.trim() : "";
  const copyEmail = async () => {
    if (!email) { setCopyStatus("Add a valid email address in the editor first."); return; }
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(email);
      setCopyStatus("Email address copied.");
    } catch {
      setCopyStatus("Copy is unavailable here. Use the email link in the contact section.");
    }
  };
  return <section className="lf-hero" id={section.id} data-av-path="props.backgroundColor" style={{ backgroundColor: p.backgroundColor || undefined }} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="lf-container"><div className="lf-hero-copy">
      <div className="lf-availability"><span className="lf-live-dot" aria-hidden="true"/><span data-av-path="props.availabilityText">{p.availabilityText}</span></div>
      <h1><span data-av-path="props.headlineLine1">{p.headlineLine1}</span><span className="lf-muted-line" data-av-path="props.headlineLine2">{p.headlineLine2}</span></h1>
      <p data-av-path="props.bio">{p.bio}</p>
      <div className="lf-hero-actions"><a className="lf-button lf-button-primary" href={safeHref(p.primaryCtaHref)} data-av-path="props.primaryCtaLabel">{p.primaryCtaLabel}<span hidden data-av-path="props.primaryCtaHref"/></a>{(email || editorMode) && <button className="lf-button lf-button-secondary" type="button" data-av-path="props.copyEmailLabel" onClick={() => { if (!editorMode) copyEmail(); }}><span aria-hidden="true">⌘</span> {p.copyEmailLabel}</button>}</div>
      <p className="lf-copy-status" role="status" aria-live="polite">{copyStatus}</p>
      <span hidden data-av-path="props.email"/>
    </div></div>
  </section>;
}

export default function LumenFolioRenderer({ document, preview = true, advancedEditor = false, editorMode = false, assetUrls = {} }) {
  const advancedLayoutCss = useMemo(() => buildAdvancedElementLayoutCss(document), [document]);
  const professionalLayoutCss = useMemo(() => buildProfessionalLayoutCss(document, LUMEN_FOLIO_MANIFEST), [document]);
  const sections = Array.isArray(document?.sections) ? document.sections.filter((section) => section && section.enabled !== false) : [];
  useEffect(() => {
    if (preview || typeof window === "undefined") return undefined;
    const page = window.document;
    const previousTitle = page.title;
    const title = document?.site?.title?.trim();
    const description = document?.site?.description?.trim();
    const existingMeta = page.querySelector('meta[name="description"]');
    const meta = existingMeta || (description ? page.createElement("meta") : null);
    const previousDescription = existingMeta?.getAttribute("content") || "";
    if (title) page.title = title;
    if (meta && description) {
      meta.setAttribute("name", "description");
      meta.setAttribute("content", description);
      if (!existingMeta) page.head.appendChild(meta);
    }
    return () => {
      page.title = previousTitle;
      if (existingMeta) existingMeta.setAttribute("content", previousDescription);
      else meta?.remove();
    };
  }, [document?.site?.title, document?.site?.description, preview]);
  const theme = resolveLumenFolioTheme(document?.metadata?.theme);
  const themeStyle = {
    "--lf-bg": theme.tokens.canvas,
    "--lf-ink": theme.tokens.ink,
    "--lf-muted": theme.tokens.muted,
    "--lf-border": theme.tokens.border,
    "--lf-accent": theme.tokens.accent,
    "--lf-surface": theme.tokens.surface,
    "--lf-display-font": theme.displayFont,
    "--lf-body-font": theme.bodyFont
  };
  const renderSection = (section) => {
    switch (section.type) {
      case "header": return <Header key={section.id} section={section}/>;
      case "hero": return <Hero key={section.id} section={section} editorMode={advancedEditor || editorMode}/>;
      case "projects": return <Projects key={section.id} section={section} assetUrls={assetUrls}/>;
      case "services": return <Services key={section.id} section={section}/>;
      case "stats": return <Stats key={section.id} section={section}/>;
      case "contact": return <Contact key={section.id} section={section}/>;
      default: return null;
    }
  };
  return <main className="lumen-folio" style={themeStyle}>
    <style>{advancedLayoutCss}{professionalLayoutCss}</style>
    {sections.map(renderSection)}
  </main>;
}

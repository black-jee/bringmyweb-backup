import React, { useEffect, useState } from "react";
import { validateEnquiryContact } from "../../renderer/enquiry-validation.js";
import "./maison-velour.css";
import { resolveMaisonVelourTheme } from "./theme-presets.js";

const images = {
  hero: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=85",
  about: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80",
  creations: [
    "https://images.unsplash.com/photo-1535254973040-607b474cb50d?auto=format&fit=crop&w=700&q=80",
    "https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&w=700&q=80",
    "https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=700&q=80"
  ],
  gallery: [
    "https://images.unsplash.com/photo-1562440499-64c9a111f713?auto=format&fit=crop&w=600&q=80",
    "https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=600&q=80",
    "https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?auto=format&fit=crop&w=600&q=80"
  ]
};
const safeHref = (value, sections = []) => {
  if (typeof value !== "string") return "#";
  const target = value.trim();
  if (/^#[a-z0-9_-]{1,40}$/i.test(target)) {
    const legacy = target.match(/^#sec_([a-z0-9_-]+)$/i);
    if (legacy) {
      const section = sections.find((item) => item.type === legacy[1]);
      return section?.id ? "#" + section.id : "#";
    }
    return sections.some((section) => section.id === target.slice(1)) ? target : "#";
  }
  try { const url = new URL(target); if (!url.username && !url.password && ["https:", "mailto:", "tel:"].includes(url.protocol)) return url.toString(); } catch {}
  return "#";
};
const asset = (id, fallback, assetUrls) => id && assetUrls?.[id] ? assetUrls[id] : fallback;
const getSection = (sections, type) => sections.find((section) => section.type === type)?.props || {};

function EnquiryForm({ props, contact, preview, onSubmitEnquiry, sectionOrder, contactSection, enquirySection }) {
  const [busy, setBusy] = useState(false);
  const now = new Date();
  const minimumDate = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (preview || busy || typeof onSubmitEnquiry !== "function") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const email = String(data.get("email") || "").trim();
    const issue = validateEnquiryContact({ phone, phoneRequired: true });
    if (issue) { setError(issue); return; }
    const celebrationDate = String(data.get("date") || "");
    if (!celebrationDate || celebrationDate < minimumDate) { setError("Please choose today or a future celebration date."); return; }
    setBusy(true); setError(""); setSuccess("");
    try {
      await onSubmitEnquiry({
        sender_name: name, sender_phone: phone, sender_email: email,
        message: "Creation type: " + String(data.get("type") || "") + "\nCelebration date: " + celebrationDate + "\nDetails: " + String(data.get("notes") || "")
      });
      form.reset();
      setSuccess(props.successMessage || "Thank you. Your enquiry has been received.");
    } catch {
      setError("We couldn't send your enquiry. Please try again.");
    } finally { setBusy(false); }
  };
  return <section className="mv-section mv-contact-section" style={{ order: sectionOrder }}>
    <div className={"mv-container mv-contact-grid" + (!contactSection || !enquirySection ? " mv-contact-grid--single" : "")}>
      {contactSection && <div className="mv-boutique-info" style={{ backgroundColor: contactSection?.props?.backgroundColor || undefined }} id={contactSection.id} data-av-section-id={contactSection?.id} data-av-section-type="contact_info" data-av-section-root="true">
        <span className="mv-eyebrow-badge" data-av-path="props.eyebrow">{contact.eyebrow}</span>
        <h2 data-av-path="props.title">{contact.title}</h2>
        <p className="mv-muted" data-av-path="props.intro">{contact.intro}</p>
        {contact.address && <div className="mv-info-item"><h4 data-av-path="props.addressLabel">{contact.addressLabel || "Boutique Address"}</h4><p data-av-path="props.address">{contact.address}</p></div>}
        {(contact.phone || contact.email) && <div className="mv-info-item"><h4 data-av-path="props.orderDeskLabel">{contact.orderDeskLabel || "Direct Order Desk"}</h4>{contact.phone && <p><strong data-av-path="props.phoneLabel">{contact.phoneLabel || "Phone / WhatsApp:"}</strong> <a data-av-path="props.phone" href={safeHref("tel:" + contact.phone)}>{contact.phone}</a></p>}{contact.email && <p><strong data-av-path="props.emailLabel">{contact.emailLabel || "Email:"}</strong> <a data-av-path="props.email" href={safeHref("mailto:" + contact.email)}>{contact.email}</a></p>}</div>}
        {contact.hours && <div className="mv-info-item"><h4 data-av-path="props.hoursLabel">{contact.hoursLabel || "Opening Hours"}</h4><p data-av-path="props.hours" style={{ whiteSpace: "pre-line" }}>{contact.hours}</p></div>}
      </div>}
      {enquirySection && <div className="mv-enquiry-card" style={{ backgroundColor: enquirySection?.props?.backgroundColor || undefined }} id={enquirySection?.id} data-av-section-id={enquirySection?.id} data-av-section-type="enquiry_form" data-av-section-root="true">
        <h3 data-av-path="props.title">{props.title}</h3>
        <p className="mv-muted mv-form-intro" data-av-path="props.description">{props.description}</p>
        <form onSubmit={submit}>
          <div className="mv-form-row">
            <label data-av-path="props.nameLabel">{props.nameLabel}<input name="name" autoComplete="name" required maxLength="100" disabled={preview || busy} data-av-path="props.namePlaceholder" placeholder={props.namePlaceholder}/></label>
            <label data-av-path="props.phoneLabel">{props.phoneLabel}<input name="phone" type="tel" autoComplete="tel" required minLength="7" maxLength="30" disabled={preview || busy} data-av-path="props.phonePlaceholder" placeholder={props.phonePlaceholder}/></label>
          </div>
          <label className="mv-full-field" data-av-path="props.emailLabel">{props.emailLabel || "Email address (optional)"}<input name="email" type="email" autoComplete="email" maxLength="254" disabled={preview || busy} data-av-path="props.emailPlaceholder" placeholder={props.emailPlaceholder}/></label>
          <div className="mv-form-row">
            <label data-av-path="props.typeLabel">{props.typeLabel}<select name="type" disabled={preview || busy}>{(props.typeOptions || []).map((item) => <option key={item.id} value={item.title}>{item.title}</option>)}</select></label>
            <label data-av-path="props.dateLabel">{props.dateLabel}<input name="date" type="date" min={minimumDate} required disabled={preview || busy}/></label>
          </div>
          <label className="mv-full-field" data-av-path="props.notesLabel">{props.notesLabel}<textarea name="notes" rows="3" required maxLength="1200" disabled={preview || busy} data-av-path="props.notesPlaceholder" placeholder={props.notesPlaceholder}/></label>
          <button className="mv-btn mv-btn-primary mv-full-field" type="submit" data-av-path="props.submitButtonLabel" disabled={preview || busy || typeof onSubmitEnquiry !== "function"}>{busy ? "Sending…" : props.submitButtonLabel}</button>
          {preview && <p className="mv-form-note mv-full-field">The enquiry form becomes active on the published website.</p>}
          {success && <p className="mv-success mv-full-field" role="status">{success}</p>}
          {error && <p className="mv-error mv-full-field" role="alert">{error}</p>}
        </form>
      </div>}
    </div>
  </section>;
}

export default function MaisonVelourRenderer({ document, preview = true, onSubmitEnquiry, assetUrls = {} }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEffect(() => {
    const id = "maison-velour-editorial-fonts";
    if (window.document.getElementById(id)) return undefined;
    const link = window.document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Playfair+Display:wght@400;500;600;700&family=Lora:wght@400;500;600;700&family=Manrope:wght@400;500;600;700&display=swap";
    window.document.head.appendChild(link);
    return () => link.remove();
  }, []);

  const sections = (document?.sections || []).filter((section) => section && section.enabled !== false);
  const announcement = getSection(sections, "announcement");
  const header = getSection(sections, "header");
  const hero = getSection(sections, "hero");
  const about = getSection(sections, "about");
  const creations = getSection(sections, "creations");
  const gallery = getSection(sections, "gallery");
  const testimonials = getSection(sections, "testimonials");
  const contact = getSection(sections, "contact_info");
  const form = getSection(sections, "enquiry_form");
  const contactSection = sections.find((section) => section.type === "contact_info");
  const enquirySection = sections.find((section) => section.type === "enquiry_form");
  const footer = getSection(sections, "footer");
  // Template-specific Ready-Made Parts were retired. Keep the original registered renderer layout.
  const HeaderPartRenderer = null;
  const HeroPartRenderer = null;
  const FooterPartRenderer = null;
  const theme = resolveMaisonVelourTheme(document?.metadata?.theme);
  const tokens = theme.tokens;
  const themeStyle = {
    "--rose-100": tokens.rose100, "--rose-300": tokens.rose300, "--rose-500": tokens.rose500,
    "--rose-700": tokens.rose700, "--rose-900": tokens.rose900, "--bg-canvas": tokens.canvas,
    "--bg-surface": tokens.surface, "--bg-tint": tokens.tint, "--text-primary": tokens.textPrimary,
    "--text-secondary": tokens.textSecondary, "--border-soft": tokens.border,
    "--font-serif": '"' + theme.displayFont + '", Georgia, serif',
    "--font-sans": '"' + theme.bodyFont + '", Arial, sans-serif'
  };
  return <main className="maison-velour" style={themeStyle}>
    {sections.some((section) => section.type === "announcement") && <div className="mv-announcement" id={sections.find((section) => section.type === "announcement")?.id} data-av-section-id={sections.find((section) => section.type === "announcement")?.id} data-av-section-type="announcement" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "announcement"), backgroundColor: announcement.backgroundColor || undefined }} data-av-path="props.text">{announcement.text}</div>}
    {sections.some((section) => section.type === "header") && (
      HeaderPartRenderer ? (
      <header className="mv-header mv-ready-made-header" id={sections.find((section) => section.type === "header")?.id} data-av-section-id={sections.find((section) => section.type === "header")?.id} data-av-section-type="header" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "header"), backgroundColor: header.backgroundColor || undefined }}><HeaderPartRenderer props={header} sections={sections}/></header>
    ) : (
      <header className="mv-header" id={sections.find((section) => section.type === "header")?.id} data-av-section-id={sections.find((section) => section.type === "header")?.id} data-av-section-type="header" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "header"), backgroundColor: header.backgroundColor || undefined }}><div className="mv-container mv-nav-bar">
        <a href={safeHref("#sec_hero", sections)} className="mv-brand-title" data-av-path="props.brandName">{header.brandName}</a>
        <button type="button" className="mv-mobile-menu-toggle" aria-expanded={mobileMenuOpen} aria-controls="mv-primary-navigation" onClick={() => setMobileMenuOpen((open) => !open)}>{mobileMenuOpen ? "Close menu" : "Menu"}</button>
        <nav id="mv-primary-navigation" aria-label="Main navigation" className={"mv-nav-links" + (mobileMenuOpen ? " is-open" : "")}>{(header.navItems || []).map((item) => <a key={item.id} href={safeHref(item.href, sections)} onClick={() => setMobileMenuOpen(false)} data-av-path={"props.navItems.@" + item.id + ".href"}><span data-av-path={"props.navItems.@" + item.id + ".title"}>{item.title}</span></a>)}</nav>
        <a href={safeHref(header.ctaHref, sections)} className="mv-btn mv-btn-primary mv-nav-cta" data-av-path="props.ctaLabel">{header.ctaLabel}</a>
      </div></header>
      )
    )}
    {sections.some((section) => section.type === "hero") && (
      HeroPartRenderer ? (
        <section className="mv-hero-section mv-ready-made-hero" id={sections.find((section) => section.type === "hero")?.id} data-av-section-id={sections.find((section) => section.type === "hero")?.id} data-av-section-type="hero" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "hero"), backgroundColor: hero.backgroundColor || undefined }}><HeroPartRenderer props={hero} assetUrls={assetUrls} fallbackImage={images.hero} sections={sections}/></section>
      ) : (
        <section className="mv-hero-section" id={sections.find((section) => section.type === "hero")?.id} data-av-section-id={sections.find((section) => section.type === "hero")?.id} data-av-section-type="hero" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "hero"), backgroundColor: hero.backgroundColor || undefined }}><div className="mv-container mv-hero-grid">
          <div className="mv-hero-copy"><span className="mv-eyebrow-badge" data-av-path="props.eyebrow">{hero.eyebrow}</span><h1 data-av-path="props.headline">{hero.headline}</h1><p data-av-path="props.description">{hero.description}</p><div className="mv-hero-cta-group"><a href={safeHref(hero.primaryCtaHref || "#sec_enquiry", sections)} className="mv-btn mv-btn-primary" data-av-path="props.primaryCta">{hero.primaryCta}</a><a href={safeHref(hero.secondaryCtaHref || "#sec_creations", sections)} className="mv-btn mv-btn-secondary" data-av-path="props.secondaryCta">{hero.secondaryCta}</a></div></div>
          <div className="mv-hero-arch-wrapper"><div className="mv-hero-arch-inner"><img data-av-path="props.assetId" src={asset(hero.assetId, images.hero, assetUrls)} alt={hero.imageAlt || ""} style={{ objectPosition: hero.imagePosition || "center" }}/></div><div className="mv-floating-badge"><strong data-av-path="props.badgeTitle">{hero.badgeTitle}</strong><span data-av-path="props.badgeCaption">{hero.badgeCaption}</span></div></div>
        </div></section>
      )
    )}
    {sections.some((section) => section.type === "about") && <section className="mv-section mv-about-section" id={sections.find((section) => section.type === "about")?.id} data-av-section-id={sections.find((section) => section.type === "about")?.id} data-av-section-type="about" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "about"), backgroundColor: about.backgroundColor || undefined }}><div className="mv-container mv-about-grid">
      <div className="mv-about-frame"><img data-av-path="props.assetId" src={asset(about.assetId, images.about, assetUrls)} alt={about.imageAlt || ""} style={{ objectPosition: about.imagePosition || "center" }}/></div>
      <div><span className="mv-eyebrow-badge" data-av-path="props.eyebrow">{about.eyebrow}</span><h2 data-av-path="props.title">{about.title}</h2><p className="mv-muted mv-about-copy" data-av-path="props.paragraphOne">{about.paragraphOne}</p><p className="mv-muted" data-av-path="props.paragraphTwo">{about.paragraphTwo}</p>
        <div className="mv-stat-pills">{(about.stats || []).map((item) => <div className="mv-stat-pill" key={item.id}><div className="mv-stat-num" data-av-path={"props.stats.@" + item.id + ".value"}>{item.value}</div><div className="mv-stat-label" data-av-path={"props.stats.@" + item.id + ".label"}>{item.label}</div></div>)}</div>
      </div>
    </div></section>}
    {sections.some((section) => section.type === "creations") && <section className="mv-section" id={sections.find((section) => section.type === "creations")?.id} data-av-section-id={sections.find((section) => section.type === "creations")?.id} data-av-section-type="creations" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "creations"), backgroundColor: creations.backgroundColor || undefined }}><div className="mv-container"><div className="mv-section-header"><span className="mv-eyebrow-badge" data-av-path="props.eyebrow">{creations.eyebrow}</span><h2 data-av-path="props.title">{creations.title}</h2><p className="mv-muted" data-av-path="props.subtitle">{creations.subtitle}</p></div><div className="mv-creations-grid">{(creations.items || []).map((item, index) => <article className="mv-creation-card" key={item.id}><div className="mv-creation-img"><img data-av-path={"props.items.@" + item.id + ".assetId"} src={asset(item.assetId, images.creations[index % images.creations.length], assetUrls)} alt={item.imageAlt || item.title} style={{ objectPosition: item.imagePosition || "center" }}/><span hidden data-av-path={"props.items.@" + item.id + ".imageAlt"} /><span hidden data-av-path={"props.items.@" + item.id + ".imagePosition"} /><span className="mv-price-tag" data-av-path={"props.items.@" + item.id + ".price"}>{item.price}</span></div><div className="mv-creation-body"><div><h3 data-av-path={"props.items.@" + item.id + ".title"}>{item.title}</h3><p data-av-path={"props.items.@" + item.id + ".description"}>{item.description}</p></div><a href={safeHref(item.ctaHref || "#sec_enquiry", sections)} className="mv-btn mv-btn-secondary" data-av-path={"props.items.@" + item.id + ".ctaHref"}><span data-av-path={"props.items.@" + item.id + ".ctaLabel"}>{item.ctaLabel || "Request details"}</span></a></div></article>)}</div></div></section>}
    {sections.some((section) => section.type === "gallery") && <section className="mv-section mv-gallery-section" id={sections.find((section) => section.type === "gallery")?.id} data-av-section-id={sections.find((section) => section.type === "gallery")?.id} data-av-section-type="gallery" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "gallery"), backgroundColor: gallery.backgroundColor || undefined }}><div className="mv-container"><div className="mv-section-header"><span className="mv-eyebrow-badge" data-av-path="props.eyebrow">{gallery.eyebrow}</span><h2 data-av-path="props.title">{gallery.title}</h2></div><div className="mv-gallery-grid">{(gallery.items || []).map((item, index) => <figure className="mv-gallery-card" key={item.id}><img data-av-path={"props.items.@" + item.id + ".assetId"} src={asset(item.assetId, images.gallery[index % images.gallery.length], assetUrls)} alt={item.imageAlt || item.caption} style={{ objectPosition: item.imagePosition || "center" }}/><span hidden data-av-path={"props.items.@" + item.id + ".imageAlt"} /><span hidden data-av-path={"props.items.@" + item.id + ".imagePosition"} /><figcaption className="mv-gallery-label" data-av-path={"props.items.@" + item.id + ".caption"}>{item.caption}</figcaption></figure>)}</div></div></section>}
    {sections.some((section) => section.type === "testimonials") && <section className="mv-section mv-testimonials-band" id={sections.find((section) => section.type === "testimonials")?.id} data-av-section-id={sections.find((section) => section.type === "testimonials")?.id} data-av-section-type="testimonials" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "testimonials"), backgroundColor: testimonials.backgroundColor || undefined }}><div className="mv-container"><div className="mv-section-header"><span className="mv-eyebrow-badge" data-av-path="props.eyebrow">{testimonials.eyebrow}</span><h2 data-av-path="props.title">{testimonials.title}</h2></div><div className="mv-quote-grid">{(testimonials.items || []).map((item) => <article className="mv-quote-card" key={item.id}><div><div className="mv-quote-stars" aria-label="5 out of 5 stars">★★★★★</div><p className="mv-quote-text" data-av-path={"props.items.@" + item.id + ".quote"}>“{item.quote}”</p></div><div><div className="mv-quote-author" data-av-path={"props.items.@" + item.id + ".author"}>{item.author}</div><div className="mv-quote-occasion" data-av-path={"props.items.@" + item.id + ".occasion"}>{item.occasion}</div></div></article>)}</div></div></section>}
    {(contactSection || enquirySection) && <EnquiryForm props={form} contact={contact} preview={preview} onSubmitEnquiry={onSubmitEnquiry} sectionOrder={Math.min(...[contactSection, enquirySection].filter(Boolean).map((section) => sections.findIndex((item) => item.id === section.id)))} contactSection={contactSection} enquirySection={enquirySection}/>}
    {sections.some((section) => section.type === "footer") && (FooterPartRenderer ? (
      <footer className="mv-footer mv-ready-made-footer" id={sections.find((section) => section.type === "footer")?.id} data-av-section-id={sections.find((section) => section.type === "footer")?.id} data-av-section-type="footer" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "footer"), backgroundColor: footer.backgroundColor || undefined }}><FooterPartRenderer props={footer} palette={[tokens.rose100,tokens.rose300,tokens.rose500,tokens.rose700,tokens.rose900]}/></footer>
    ) : (
      <footer className="mv-footer" id={sections.find((section) => section.type === "footer")?.id} data-av-section-id={sections.find((section) => section.type === "footer")?.id} data-av-section-type="footer" data-av-section-root="true" style={{ order: sections.findIndex((section) => section.type === "footer"), backgroundColor: footer.backgroundColor || undefined }}><div className="mv-container mv-footer-inner"><div><div className="mv-footer-brand" data-av-path="props.brandName">{footer.brandName}</div><p data-av-path="props.tagline">{footer.tagline}</p></div>{footer.paletteVisible && <div className="mv-palette-preview"><span>Theme Palette:</span>{[tokens.rose100,tokens.rose300,tokens.rose500,tokens.rose700,tokens.rose900].map((color) => <span key={color} className="mv-swatch" style={{ background: color }} title={color}/>)}</div>}<div className="mv-footer-copy" data-av-path="props.copyrightText">{footer.copyrightText}</div></div></footer>
    ))}
  </main>;
}

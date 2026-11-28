import { buildAdvancedElementLayoutCss } from "../../renderer/advanced-element-layout-css.js";
import { buildProfessionalLayoutCss } from "../../professional-editor/layout-renderer.js";
import SERENE_STUDIO_MANIFEST from "./schema.json";
import { validateEnquiryContact } from "../../renderer/enquiry-validation.js";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import "./serene-studio.css";

const safeNavigationHref = (value) => {
  if (typeof value !== "string") return "#";
  const candidate = value.trim();
  if (/^#sec_[a-z0-9_-]+$/i.test(candidate)) return candidate;
  try {
    const url = new URL(candidate);
    if (url.username || url.password) return "#";
    if (url.protocol === "https:") return url.toString();
    if (url.search || url.hash) return "#";
    if (url.protocol === "mailto:" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(url.pathname)) return url.toString();
    if (url.protocol === "tel:" && /^\+?[0-9().\-\s]{5,24}$/.test(url.pathname)) return url.toString();
  } catch {}
  return "#";
};

function SectionTitle({ eyebrow, title, subtitle, titlePath, eyebrowPath, subtitlePath }) {
  return <div className="ss-section-heading">{eyebrow && <span className="ss-eyebrow" data-av-path={eyebrowPath}>{eyebrow}</span>}<h2 data-av-path={titlePath}>{title}</h2>{subtitle && <p data-av-path={subtitlePath}>{subtitle}</p>}</div>;
}

function Header({ props, sections, assetUrls = {} }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);
  const drawerRef = useRef(null);
  const menuId = useId();
  const links = sections.filter((s) => s.enabled !== false && ["about", "services", "gallery", "testimonials", "contact_info"].includes(s.type));
  const labels = { about: "About", services: "Services", gallery: "Gallery", testimonials: "Reviews", contact_info: "Contact" };
  const navItems = Array.isArray(props.navItems) && props.navItems.length ? props.navItems : links.map((section) => ({ id: "nav_" + section.id, title: labels[section.type], url: "#" + section.id }));
  useEffect(() => {
    if (!open) return undefined;
    const first = drawerRef.current?.querySelector("a");
    first?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
      if (event.key === "Tab" && drawerRef.current) {
        const items = [...drawerRef.current.querySelectorAll("a, button")].filter((item) => !item.hasAttribute("disabled"));
        if (!items.length) return;
        const firstItem = items[0];
        const lastItem = items[items.length - 1];
        if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem.focus(); }
        else if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem.focus(); }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);
  const closeMenu = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };
  return <header id="sec_header" className="ss-header"><a className="ss-brand" href="#sec_hero">{props.logoAssetId && assetUrls?.[props.logoAssetId] && <img width="42" height="34" className="ss-brand-logo" data-av-path="props.logoAssetId" src={assetUrls[props.logoAssetId]} alt={props.logoAltText || props.brandName || "Studio logo"} loading="eager" decoding="async" />}<span data-av-path="props.brandName">{props.brandName}</span><span hidden data-av-path="props.logoAltText" /></a><nav className="ss-desktop-nav" aria-label="Main navigation">{navItems.map((item) => <a key={item.id} data-av-path={"props.navItems.@" + item.id + ".title"} href={safeNavigationHref(item.url)}>{item.title}<span hidden data-av-path={"props.navItems.@" + item.id + ".url"} /></a>)}</nav><div className="ss-header-actions">{props.showCta && <a className="ss-button ss-button-small" data-av-path="props.ctaLabel" href={safeNavigationHref(props.ctaHref || "#sec_enquiry")}>{props.ctaLabel}<span hidden data-av-path="props.ctaHref" /></a>}<button ref={toggleRef} className="ss-menu-toggle" type="button" aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen((value) => !value)}><span /><span /><span /></button></div>{open && <nav id={menuId} ref={drawerRef} className="ss-mobile-drawer" aria-label="Mobile navigation">{navItems.map((item) => <a key={item.id} href={safeNavigationHref(item.url)} onClick={closeMenu}>{item.title}</a>)}</nav>}</header>;
}
function Hero({ props }) {
  return <section className={"ss-hero" + (props.layoutVariant === "centered" ? " ss-hero-centered" : "")} id="sec_hero"><div className="ss-hero-copy">{props.eyebrow && <span className="ss-eyebrow" data-av-path="props.eyebrow">{props.eyebrow}</span>}<h1 data-av-path="props.headline">{props.headline}</h1><p data-av-path="props.subheadline">{props.subheadline}</p><a className="ss-button" data-av-path="props.primaryCtaLabel" href={safeNavigationHref(props.primaryCtaHref || "#sec_enquiry")}>{props.primaryCtaLabel}<span hidden data-av-path="props.primaryCtaHref" /></a></div><div className="ss-hero-art" aria-hidden="true"><div className="ss-art-orb" /><div className="ss-art-card"><span>✳</span><strong data-av-path="props.artTitle">{props.artTitle}</strong><small data-av-path="props.artSubtitle">{props.artSubtitle}</small></div></div></section>;
}
function About({ props, sections }) {
  const brandInitial = sections.find((section) => section.type === "header")?.props?.brandName?.trim()?.charAt(0) || "S";
  return <section className="ss-section ss-about" id="sec_about"><div className="ss-about-art" aria-hidden="true">{brandInitial}</div><div><SectionTitle eyebrow={props.eyebrow} title={props.title} titlePath="props.title" eyebrowPath="props.eyebrow" /><p className="ss-long-copy" data-av-path="props.body">{props.body}</p>{Array.isArray(props.highlights) && props.highlights.length > 0 && <div className="ss-highlights">{props.highlights.slice(0, 3).map((item) => <div className="ss-highlight" key={item.id || item.label}><strong data-av-path={"props.highlights.@" + item.id + ".value"}>{item.value}</strong><span data-av-path={"props.highlights.@" + item.id + ".label"}>{item.label}</span></div>)}</div>}</div></section>;
}
function Services({ props, assetUrls }) { return <section className="ss-section ss-tinted" id="sec_services"><SectionTitle title={props.title} subtitle={props.subtitle} titlePath="props.title" subtitlePath="props.subtitle" /><div className="ss-card-grid">{(props.items || []).map((item) => <article className="ss-card" key={item.id}>{item.assetId && assetUrls?.[item.assetId] ? <img width="640" height="400" className="ss-service-image" data-av-path={"props.items.@" + item.id + ".assetId"} src={assetUrls[item.assetId]} alt={item.altText || item.title || "Service image"} loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <div className="ss-service-image-placeholder" data-av-path={"props.items.@" + item.id + ".assetId"} role="img" aria-label={item.altText || item.title || "Service image not uploaded yet"}><span>Service image</span></div>}<span hidden data-av-path={"props.items.@" + item.id + ".altText"} /><span className="ss-card-mark">✳</span><h3 data-av-path={"props.items.@" + item.id + ".title"}>{item.title}</h3><p data-av-path={"props.items.@" + item.id + ".description"}>{item.description}</p>{(item.priceOrMeta || item.label) && <span className="ss-service-meta" data-av-path={"props.items.@" + item.id + ".priceOrMeta"}>{item.priceOrMeta || item.label}</span>}<span hidden data-av-path={"props.items.@" + item.id + ".label"} /></article>)}</div></section>; }
function Gallery({ props, assetUrls }) {
  const images = Array.isArray(props.images) ? props.images : [];
  return <section className="ss-section" id="sec_gallery"><SectionTitle title={props.title} subtitle={props.subtitle} titlePath="props.title" subtitlePath="props.subtitle" />{images.length ? <div className="ss-gallery-grid">{images.map((item) => {
    const imageUrl = item.assetId ? assetUrls?.[item.assetId] : null;
    return <figure className="ss-gallery-item" key={item.id}>{imageUrl ? <img width="800" height="600" data-av-path={"props.images.@" + item.id + ".assetId"} src={imageUrl} alt={item.altText || item.caption || "Business gallery image"} loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <div className="ss-gallery-placeholder" data-av-path={"props.images.@" + item.id + ".assetId"} role="img" aria-label={item.altText || item.caption || "Gallery image not uploaded yet"}><span>Image preview</span></div>}<span hidden data-av-path={"props.images.@" + item.id + ".altText"} />{item.caption && <figcaption data-av-path={"props.images.@" + item.id + ".caption"}>{item.caption}</figcaption>}</figure>;
  })}</div> : <div className="ss-gallery-empty">Your selected studio and portfolio images will appear here.</div>}</section>;
}
function Testimonials({ props }) { return <section className="ss-section ss-white" id="sec_testimonials"><SectionTitle title={props.title} titlePath="props.title" />{(props.items || []).length ? <div className="ss-card-grid">{props.items.map((item) => <article className="ss-card" key={item.id}><span className="ss-stars">★★★★★</span><p data-av-path={"props.items.@" + item.id + ".quote"}>“{item.quote}”</p><strong data-av-path={"props.items.@" + item.id + ".authorName"}>{item.authorName}</strong>{item.authorRole && <small data-av-path={"props.items.@" + item.id + ".authorRole"}>{item.authorRole}</small>}</article>)}</div> : <p className="ss-muted">Client feedback can be added here when available.</p>}</section>; }
function Contact({ props }) {
  return <section className="ss-section ss-tinted ss-contact" id="sec_contact_info"><div><SectionTitle title={props.title} titlePath="props.title" /><p data-av-path="props.addressLine">{props.addressLine}</p><p><a data-av-path="props.phone" href={"tel:" + props.phone}>{props.phone}</a></p><p><a data-av-path="props.email" href={"mailto:" + props.email}>{props.email}</a></p>{Array.isArray(props.businessHours) && props.businessHours.length > 0 && <dl className="ss-hours">{props.businessHours.map((item) => <div key={item.id || item.days}><dt data-av-path={"props.businessHours.@" + item.id + ".days"}>{item.days}</dt><dd data-av-path={"props.businessHours.@" + item.id + ".hours"}>{item.hours}</dd></div>)}</dl>}</div><div className="ss-contact-note"><span data-av-path="props.noteTitle">{props.noteTitle}</span><strong data-av-path="props.noteBody">{props.noteBody}</strong></div></section>;
}
function Enquiry({ props, preview, onSubmitEnquiry }) {
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    if (preview || typeof onSubmitEnquiry !== "function" || submitting) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const payload = {
      sender_name: String(values.get("name") || "").trim(),
      sender_phone: String(values.get("phone") || "").trim(),
      sender_email: String(values.get("email") || "").trim(),
      message: String(values.get("message") || "").trim()
    };
    const contactError = validateEnquiryContact(payload);
    if (contactError) {
      setError(contactError);
      return;
    }
    setSubmitting(true); setError(""); setSuccess("");
    try {
      await onSubmitEnquiry(payload);
      form.reset();
      setSuccess(props.successMessage || "Thank you. Your enquiry has been received.");
    } catch {
      setError("We couldn't send your enquiry just now. Please try again in a moment.");
    } finally { setSubmitting(false); }
  };
  return <section className="ss-section ss-enquiry" id="sec_enquiry"><div className="ss-form-card"><SectionTitle title={props.title} subtitle={props.description} titlePath="props.title" subtitlePath="props.description" /><form onSubmit={submit}>
    <label><span data-av-path="props.nameLabel">{props.nameLabel}</span><input data-av-path="props.namePlaceholder" name="name" autoComplete="name" placeholder={props.namePlaceholder} maxLength="100" required disabled={preview || submitting} /><span hidden data-av-path="props.namePlaceholder" /></label>
    <label><span data-av-path="props.phoneLabel">{props.phoneLabel}</span><input data-av-path="props.phonePlaceholder" name="phone" type="tel" autoComplete="tel" placeholder={props.phonePlaceholder} minLength="7" maxLength="30" disabled={preview || submitting} /><span hidden data-av-path="props.phonePlaceholder" /></label>
    <label><span data-av-path="props.emailLabel">{props.emailLabel}</span><input data-av-path="props.emailPlaceholder" name="email" type="email" autoComplete="email" placeholder={props.emailPlaceholder} maxLength="254" disabled={preview || submitting} /><span hidden data-av-path="props.emailPlaceholder" /></label>
    <label><span data-av-path="props.messageLabel">{props.messageLabel}</span><textarea data-av-path="props.messagePlaceholder" name="message" rows="4" placeholder={props.messagePlaceholder} maxLength="4000" required disabled={preview || submitting} /><span hidden data-av-path="props.messagePlaceholder" /></label>
    <button className="ss-button" data-av-path="props.submitButtonLabel" type="submit" disabled={preview || submitting || typeof onSubmitEnquiry !== "function"}>{submitting ? "Sending…" : props.submitButtonLabel}</button>
    {preview && <p className="ss-preview-note">Enquiries are sent securely from the published website.</p>}
    <span hidden data-av-path="props.successMessage" />{success && <p className="ss-enquiry-success" role="status" aria-live="polite">{success}</p>}
    {error && <p className="ss-enquiry-error" role="alert">{error}</p>}
  </form></div></section>;
}
function Footer({ props, sections }) { const brand = sections.find((section) => section.type === "header")?.props?.brandName || "Serene Studio"; return <footer id="sec_footer" className="ss-footer"><div><strong>{brand}</strong><p data-av-path="props.tagline">{props.tagline}</p></div><nav className="ss-footer-social" aria-label="Social links">{(props.socialLinks || []).map((link) => <a key={link.id} data-av-path={"props.socialLinks.@" + link.id + ".title"} href={safeNavigationHref(link.url)} target={String(link.url || "").startsWith("https://") ? "_blank" : undefined} rel="noreferrer">{link.title}<span hidden data-av-path={"props.socialLinks.@" + link.id + ".url"} /></a>)}</nav><small data-av-path="props.copyrightText">{props.copyrightText}</small></footer>; }

const COMPONENTS = { header: Header, hero: Hero, about: About, services: Services, gallery: Gallery, testimonials: Testimonials, contact_info: Contact, enquiry_form: Enquiry, footer: Footer };

export default function SereneStudioRenderer({ document, preview = true, advancedEditor = false, onSubmitEnquiry, assetUrls = {} }) {
  const advancedLayoutCss = useMemo(() => buildAdvancedElementLayoutCss(document), [document]);
  const professionalLayoutCss = useMemo(() => buildProfessionalLayoutCss(document, SERENE_STUDIO_MANIFEST), [document]);
  const sections = Array.isArray(document?.sections) ? document.sections.filter((s) => s && s.enabled !== false) : [];
  const header = sections.find((section) => section.type === "header");
  const footer = sections.find((section) => section.type === "footer");
  const content = sections.filter((section) => section.type !== "header" && section.type !== "footer");
  return <div className="serene-studio">{!advancedEditor && <style data-advanced-element-layouts>{advancedLayoutCss}</style>}<style data-professional-layouts>{professionalLayoutCss}</style><a className="ss-skip" href="#main-content">Skip to main content</a>{header && <Header props={header.props || {}} sections={sections} assetUrls={assetUrls} />}<main id="main-content">{content.map((section) => {
    const Component = COMPONENTS[section.type];
    if (!Component) return null;
    return <Component key={section.id} props={section.props || {}} sections={sections} preview={preview} onSubmitEnquiry={onSubmitEnquiry} assetUrls={assetUrls} />;
  })}</main>{footer && <Footer props={footer.props || {}} sections={sections} />}</div>;
}

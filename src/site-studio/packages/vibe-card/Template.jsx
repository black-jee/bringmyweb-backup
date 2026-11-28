import React from "react";
import { buildAdvancedElementLayoutCss } from "../../renderer/advanced-element-layout-css.js";
import { buildProfessionalLayoutCss } from "../../professional-editor/layout-renderer.js";
import "./vibe-card.css";
import { VIBE_CARD_PALETTES } from "./theme-presets.js";

const safeHref = (value, fallback = "") => {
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
const whatsappHref = (number, message = "") => {
  const raw = typeof number === "string" ? number.trim() : "";
  if (!raw || !/^\+?[0-9().\-\s]+$/.test(raw)) return "";
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length < 8 || digits.length > 15) return "";
  return "https://wa.me/" + digits + (message ? "?text=" + encodeURIComponent(message) : "");
};
const sections = (document) => (document?.sections || []).filter((section) => section.enabled !== false);
const get = (document, type) => sections(document).find((section) => section.type === type);

function Avatar({ profile, assetUrls }) {
  const src = profile.avatarAssetId && assetUrls?.[profile.avatarAssetId];
  return <div className="vc-avatar" data-av-path="props.avatarAssetId">
    {src ? <img data-av-path="props.avatarAssetId" src={src} alt={profile.name + " profile"} /> : <span aria-hidden="true">{(profile.name || "C").trim().charAt(0).toUpperCase()}</span>}
  </div>;
}

function Profile({ section, assetUrls }) {
  const p = section.props;
  const socials = [
    ["Instagram", safeHref(p.instagramUrl), "ig"],
    ["YouTube", safeHref(p.youtubeUrl), "yt"],
    ["X", safeHref(p.xUrl), "x"],
    ["WhatsApp", whatsappHref(p.whatsappNumber), "wa"]
  ].filter((item) => item[1]);
  return <section className="vc-card vc-profile" id={section.id} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="vc-profile-glow" aria-hidden="true"/>
    <Avatar profile={p} assetUrls={assetUrls}/>
    <h1 data-av-path="props.name">{p.name}</h1>
    {p.nicheTag && <span className="vc-niche" data-av-path="props.nicheTag">{p.nicheTag}</span>}
    <p className="vc-bio" data-av-path="props.bio">{p.bio}</p>
    {socials.length > 0 && <nav className="vc-socials" aria-label="Social links">{socials.map(([label, href, key]) => <a key={key} href={href} target="_blank" rel="noreferrer" aria-label={label} data-av-path={"props." + ({ ig:"instagramUrl", yt:"youtubeUrl", x:"xUrl", wa:"whatsappNumber" }[key])}>{label}</a>)}</nav>}
  </section>;
}

function Spotlight({ section, assetUrls }) {
  const p = section.props;
  const image = p.imageAssetId && assetUrls?.[p.imageAssetId];
  return <section className="vc-card vc-spotlight" id={section.id} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="vc-spotlight-art" data-av-path="props.imageAssetId">
      {image ? <img data-av-path="props.imageAssetId" src={image} alt="" /> : <div className="vc-art-fallback" aria-hidden="true"><span>✦</span><strong>YOUR NEXT BIG IDEA</strong><i>Featured work / resource</i></div>}
      {p.badge && <span className="vc-badge" data-av-path="props.badge">{p.badge}</span>}
    </div>
    <h2 data-av-path="props.title">{p.title}</h2>
    <p data-av-path="props.description">{p.description}</p>
    {p.ctaLabel && <a className="vc-primary-link" href={safeHref(p.ctaUrl, "#sec_inquiry")} data-av-path="props.ctaLabel">{p.ctaLabel}<span aria-hidden="true">↗</span></a>}
  </section>;
}

function Links({ section }) {
  const p = section.props;
  const items = (p.items || []).filter((item) => safeHref(item.url));
  return <section className="vc-links" id={section.id} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    {p.title && <h2 data-av-path="props.title">{p.title}</h2>}
    {items.map((item) => <a className="vc-card vc-link-card" key={item.id} href={safeHref(item.url)} target={/^https:\/\//i.test(item.url || "") ? "_blank" : undefined} rel="noreferrer" data-av-path={"props.items.@" + item.id + ".url"}>
      <span className="vc-link-icon" aria-hidden="true" data-av-path={"props.items.@" + item.id + ".label"}>{item.label || "↗"}</span>
      <span className="vc-link-copy"><strong data-av-path={"props.items.@" + item.id + ".title"}>{item.title}</strong>{item.description && <small data-av-path={"props.items.@" + item.id + ".description"}>{item.description}</small>}</span>
      <span className="vc-link-arrow" aria-hidden="true">↗</span>
    </a>)}
  </section>;
}

function Gallery({ section }) {
  const p = section.props;
  const items = p.items || [];
  return <section className="vc-card vc-gallery" id={section.id} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <div className="vc-gallery-head"><h2 data-av-path="props.title">{p.title}</h2>{p.handle && <span data-av-path="props.handle">{p.handle}</span>}</div>
    <div className="vc-gallery-grid">{items.map((item, index) => <a key={item.id} className={"vc-gallery-tile vc-gallery-tile-" + index} href={safeHref(item.url, "#sec_spotlight")} aria-label={item.title} data-av-path={"props.items.@" + item.id + ".url"}><span data-av-path={"props.items.@" + item.id + ".title"}>{item.title}</span></a>)}</div>
  </section>;
}

function Inquiry({ section }) {
  const p = section.props;
  const email = typeof p.email === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email.trim()) ? p.email.trim() : "";
  const whatsapp = whatsappHref(p.whatsappNumber, p.whatsappMessage);
  return <section className="vc-card vc-inquiry" id={section.id} data-av-section-id={section.id} data-av-section-type={section.type} data-av-section-root="true">
    <h2 data-av-path="props.headline">{p.headline}</h2>
    <p data-av-path="props.subtext">{p.subtext}</p>
    <div className="vc-contact-actions">
      {email && <a className="vc-primary-link" href={"mailto:" + email}>Email me <span aria-hidden="true">↗</span></a>}
      {whatsapp && <a className="vc-secondary-link" href={whatsapp} target="_blank" rel="noreferrer">Chat on WhatsApp <span aria-hidden="true">↗</span></a>}
      {!email && !whatsapp && <span className="vc-contact-empty">Add an email address or WhatsApp number in the editor to enable contact.</span>}
    </div>
  </section>;
}

export default function VibeCardRenderer({ document, preview = false, assetUrls = {}, advancedLayout = {}, professionalLayout = {} }) {
  const profile = get(document, "profile");
  if (!profile) return <main className="vc-page"><p>This Vibe Card draft is missing its profile section.</p></main>;
  const visible = sections(document);
  const themePresets = VIBE_CARD_PALETTES;
  const selectedTheme = document?.metadata?.theme || {};
  const preset = themePresets[selectedTheme.preset] || themePresets.violet;
  const themeStyle = Object.fromEntries(Object.entries({ ...preset, ...(selectedTheme.overrides || {}) })
    .filter(([key, value]) => ["canvas","ink","accent","soft","surface","muted","border"].includes(key) && typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value))
    .map(([key, value]) => ["--vc-" + key, value]));
  const layoutCss = [
    buildAdvancedElementLayoutCss(advancedLayout),
    buildProfessionalLayoutCss(professionalLayout, document, "vibe-card")
  ].filter(Boolean).join("\n");
  return <main className={"vc-page" + (preview ? " vc-preview" : "")} style={themeStyle}>
    {layoutCss && <style>{layoutCss}</style>}
    <div className="vc-shell">
      {visible.map((section) => {
        if (section.type === "profile") return <Profile key={section.id} section={section} assetUrls={assetUrls}/>;
        if (section.type === "spotlight") return <Spotlight key={section.id} section={section} assetUrls={assetUrls}/>;
        if (section.type === "links") return <Links key={section.id} section={section}/>;
        if (section.type === "gallery") return <Gallery key={section.id} section={section}/>;
        if (section.type === "inquiry") return <Inquiry key={section.id} section={section}/>;
        return null;
      })}
      <footer className="vc-footer">Made with <strong>Site Studio</strong></footer>
    </div>
  </main>;
}

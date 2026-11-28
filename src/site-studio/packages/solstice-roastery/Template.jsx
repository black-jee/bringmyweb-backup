import { buildAdvancedElementLayoutCss } from "../../renderer/advanced-element-layout-css.js";
import { buildProfessionalLayoutCss } from "../../professional-editor/layout-renderer.js";
import SOLSTICE_ROASTERY_MANIFEST from "./schema.json";
import { validateEnquiryContact } from "../../renderer/enquiry-validation.js";
import React, { useEffect, useMemo, useState } from "react";
import "./solstice-roastery.css";

const jump = (id) => "#" + id;
const SOLSTICE_MENU_FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=300&q=80",
  "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=80",
  "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=300&q=80",
  "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=300&q=80"
];
const SOLSTICE_MENU_FALLBACK_SRCSETS = [
  "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=192&q=76 192w, https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=300&q=80 300w",
  "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=192&q=76 192w, https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=80 300w",
  "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=192&q=76 192w, https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=300&q=80 300w",
  "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=192&q=76 192w, https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=300&q=80 300w"
];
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


function Eyebrow({ children, teal = false, path }) { return <span className={"solstice-badge" + (teal ? " is-teal" : "")} data-av-path={path}>{children}</span>; }
function Heading({ eyebrow, title, subtitle, teal = false, eyebrowPath, titlePath, subtitlePath }) { return <div className="solstice-section-heading">{eyebrow && <Eyebrow teal={teal} path={eyebrowPath}>{eyebrow}</Eyebrow>}<h2 data-av-path={titlePath}>{title}</h2>{subtitle && <p data-av-path={subtitlePath}>{subtitle}</p>}</div>; }
function Enquiry({ props, preview, onSubmitEnquiry }) {
  const [busy,setBusy]=useState(false),[success,setSuccess]=useState(""),[error,setError]=useState("");
  const submit=async(event)=>{event.preventDefault();if(preview||busy||typeof onSubmitEnquiry!=="function")return;const form=event.currentTarget;const data=new FormData(form);const name=String(data.get("name")||"").trim(),phone=String(data.get("phone")||"").trim(),type=String(data.get("type")||"table"),date=String(data.get("date")||"").trim(),notes=String(data.get("notes")||"").trim();const contactError=validateEnquiryContact({phone,phoneRequired:true});if(contactError){setError(contactError);return;}setBusy(true);setError("");setSuccess("");try{await onSubmitEnquiry({sender_name:name,sender_phone:phone,sender_email:"",message:"Enquiry type: "+type+"\nPreferred date/time: "+date+"\nGuest count and notes: "+notes});form.reset();setSuccess(props.successMessage||"Thank you. Your enquiry has been received.");}catch{setError("We couldn't send your enquiry. Please try again.");}finally{setBusy(false);}};
  return <section className="solstice-section solstice-contact" id="sec_enquiry"><div className="solstice-enquiry-card"><Heading eyebrow={props.eyebrow} title={props.title} subtitle={props.description} eyebrowPath="props.eyebrow" titlePath="props.title" subtitlePath="props.description"/><form onSubmit={submit}><div className="solstice-form-grid"><label><span data-av-path="props.nameLabel">{props.nameLabel}</span><input data-av-path="props.namePlaceholder" name="name" required maxLength="100" placeholder={props.namePlaceholder} disabled={preview||busy}/><span hidden data-av-path="props.namePlaceholder" /></label><label><span data-av-path="props.phoneLabel">{props.phoneLabel}</span><input data-av-path="props.phonePlaceholder" name="phone" required type="tel" minLength="7" maxLength="30" placeholder={props.phonePlaceholder} disabled={preview||busy}/><span hidden data-av-path="props.phonePlaceholder" /></label><label><span data-av-path="props.typeLabel">{props.typeLabel}</span><select data-av-path="props.typeOptions" name="type" disabled={preview||busy}>{(props.typeOptions||[]).map((option)=><option key={option.id} value={option.value} data-av-path={"props.typeOptions.@" + option.id + ".title"}>{option.title}</option>)}</select>{(props.typeOptions||[]).map((option)=><span key={option.id + "_value"} hidden data-av-path={"props.typeOptions.@" + option.id + ".value"} />)}</label><label><span data-av-path="props.dateLabel">{props.dateLabel}</span><input data-av-path="props.datePlaceholder" name="date" required maxLength="100" placeholder={props.datePlaceholder} disabled={preview||busy}/><span hidden data-av-path="props.datePlaceholder" /></label></div><label><span data-av-path="props.notesLabel">{props.notesLabel}</span><textarea data-av-path="props.notesPlaceholder" name="notes" rows="3" maxLength="1500" placeholder={props.notesPlaceholder} disabled={preview||busy}/><span hidden data-av-path="props.notesPlaceholder" /></label><button className="solstice-btn is-primary" data-av-path="props.submitButtonLabel" type="submit" disabled={preview||busy||typeof onSubmitEnquiry!=="function"}>{busy?"Sending…":props.submitButtonLabel}</button>{preview&&<p className="solstice-form-note">The enquiry form becomes active on the published website.</p>}<span hidden data-av-path="props.successMessage" />{success&&<p role="status" className="solstice-success">{success}</p>}{error&&<p role="alert" className="solstice-error">{error}</p>}</form></div></section>;
}
export default function SolsticeRoasteryRenderer({document,preview=true,advancedEditor=false,onSubmitEnquiry,assetUrls={}}) {
 const advancedLayoutCss = useMemo(() => buildAdvancedElementLayoutCss(document), [document]);
 const professionalLayoutCss = useMemo(() => buildProfessionalLayoutCss(document, SOLSTICE_ROASTERY_MANIFEST), [document]);
 const [mobileOpen,setMobileOpen]=useState(false);
 useEffect(() => {
  const browserDocument = window.document;
  const head = browserDocument.head;
  if (!head || head.querySelector("link[data-solstice-fonts]")) return undefined;
  const preconnects = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"].map((href) => {
   const link = browserDocument.createElement("link");
   link.rel = "preconnect";
   link.href = href;
   if (href.includes("gstatic")) link.crossOrigin = "anonymous";
   head.appendChild(link);
   return link;
  });
  const fontStylesheet = browserDocument.createElement("link");
  fontStylesheet.rel = "stylesheet";
  fontStylesheet.href = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Syne:wght@600;700;800&display=swap";
  fontStylesheet.media = "print";
  fontStylesheet.dataset.solsticeFonts = "true";
  fontStylesheet.onload = () => { fontStylesheet.media = "all"; };
  head.appendChild(fontStylesheet);
  return () => {
   fontStylesheet.remove();
   preconnects.forEach((link) => link.remove());
  };
 }, []);
 const sections=Array.isArray(document?.sections)?document.sections.filter(s=>s&&s.enabled!==false):[];
 const get=(type)=>sections.find(s=>s.type===type)?.props||{};
 const announcement=get("announcement"),header=get("header"),hero=get("hero"),about=get("about"),menu=get("menu"),gallery=get("gallery"),reviews=get("testimonials"),contact=get("contact_info"),form=get("enquiry_form"),footer=get("footer");
 const enabled=(type)=>sections.some(s=>s.type===type&&s.enabled!==false);
 const renderContentSection=(section)=>{
  switch(section.type){
    case "hero": return (<section className={"solstice-hero" + (hero.layoutVariant === "centered" ? " solstice-hero--centered" : "")} id="sec_hero"><div className="solstice-container solstice-hero-grid"><div className="solstice-hero-copy"><Eyebrow path="props.eyebrow">{hero.eyebrow}</Eyebrow><h1><span data-av-path="props.headline">{hero.headline}</span> <span data-av-path="props.accentText">{hero.accentText}</span> <span data-av-path="props.headlineSuffix">{hero.headlineSuffix}</span></h1><p data-av-path="props.subheadline">{hero.subheadline}</p><div className="solstice-actions"><a className="solstice-btn is-primary" data-av-path="props.primaryCta" href={safeNavigationHref(hero.primaryCtaHref || jump("sec_menu"))}>{hero.primaryCta}<span hidden data-av-path="props.primaryCtaHref" /></a><a className="solstice-btn is-sand" data-av-path="props.secondaryCta" href={safeNavigationHref(hero.secondaryCtaHref || jump("sec_enquiry"))}>{hero.secondaryCta}<span hidden data-av-path="props.secondaryCtaHref" /></a></div></div><div className="solstice-hero-card"><img width="900" height="968" data-av-path="props.assetId" src={assetUrls?.[hero.assetId] || "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=900&q=85"} srcSet={!assetUrls?.[hero.assetId] ? "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=480&q=80 480w, https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=720&q=82 720w, https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=900&q=85 900w" : undefined} sizes="(max-width: 820px) 100vw, 50vw" alt={hero.imageAlt||""} fetchPriority="high" decoding="async"/><span hidden data-av-path="props.imageAlt" /><div className="solstice-stamp" data-av-path="props.stamp">{hero.stamp}</div></div></div></section>);
    case "about": return (<section className="solstice-section solstice-about" id="sec_about"><div className="solstice-container solstice-about-grid"><div className="solstice-about-image"><img width="800" height="600" data-av-path="props.assetId" src={assetUrls?.[about.assetId] || "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80"} srcSet={!assetUrls?.[about.assetId] ? "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=480&q=75 480w, https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80 800w" : undefined} sizes="(max-width: 820px) 100vw, 45vw" alt={about.imageAlt||""} loading="lazy" decoding="async"/><span hidden data-av-path="props.imageAlt" /></div><div className="solstice-about-copy"><Eyebrow teal path="props.eyebrow">{about.eyebrow}</Eyebrow><h2 data-av-path="props.title">{about.title}</h2>{(about.paragraphs||[]).map((p,index)=><p key={p.id} data-av-path={"props.paragraphs.@" + p.id + ".body"}>{p.body}</p>)}<div className="solstice-stats">{(about.stats||[]).map((s,index)=><div key={s.id}><strong data-av-path={"props.stats.@" + s.id + ".value"}>{s.value}</strong><span data-av-path={"props.stats.@" + s.id + ".label"}>{s.label}</span></div>)}</div></div></div></section>);
    case "menu": return (<section className="solstice-section solstice-menu" id="sec_menu"><div className="solstice-container"><Heading eyebrow={menu.eyebrow} title={menu.title} subtitle={menu.subtitle} eyebrowPath="props.eyebrow" titlePath="props.title" subtitlePath="props.subtitle"/><div className="solstice-menu-grid">{(menu.items||[]).map((item,index)=><article className="solstice-menu-card" key={item.id}><img width="96" height="96" data-av-path={"props.items.@" + item.id + ".assetId"} src={assetUrls?.[item.assetId] || SOLSTICE_MENU_FALLBACK_IMAGES[index % SOLSTICE_MENU_FALLBACK_IMAGES.length]} srcSet={!assetUrls?.[item.assetId] ? SOLSTICE_MENU_FALLBACK_SRCSETS[index % SOLSTICE_MENU_FALLBACK_SRCSETS.length] : undefined} sizes="96px" alt={item.imageAlt||""} loading="lazy" decoding="async"/><span hidden data-av-path={"props.items.@" + item.id + ".imageAlt"} /><div className="solstice-menu-body"><div className="solstice-menu-title"><h3 data-av-path={"props.items.@" + item.id + ".title"}>{item.title}</h3><span data-av-path={"props.items.@" + item.id + ".price"}>{item.price}</span></div><p data-av-path={"props.items.@" + item.id + ".description"}>{item.description}</p>{item.tag&&<small data-av-path={"props.items.@" + item.id + ".tag"}>{item.tag}</small>}</div></article>)}</div></div></section>);
    case "gallery": return (<section className="solstice-section solstice-gallery" id="sec_gallery"><div className="solstice-container"><Heading eyebrow={gallery.eyebrow} title={gallery.title} subtitle={gallery.subtitle} teal eyebrowPath="props.eyebrow" titlePath="props.title" subtitlePath="props.subtitle"/><div className="solstice-gallery-grid">{(gallery.items||[]).map((item,index)=><figure key={item.id}><img width="700" height="525" data-av-path={"props.items.@" + item.id + ".assetId"} src={assetUrls?.[item.assetId] || ["https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=700&q=80","https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=700&q=80","https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=700&q=80"][index % 3]} srcSet={!assetUrls?.[item.assetId] ? ["https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=360&q=75 360w, https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=700&q=80 700w","https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=360&q=75 360w, https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=700&q=80 700w","https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=360&q=75 360w, https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=700&q=80 700w"][index % 3] : undefined} sizes="(max-width: 820px) 100vw, 33vw" alt={item.imageAlt||""} loading="lazy" decoding="async"/><span hidden data-av-path={"props.items.@" + item.id + ".imageAlt"} /><figcaption data-av-path={"props.items.@" + item.id + ".caption"}>{item.caption}<i/></figcaption></figure>)}</div></div></section>);
    case "testimonials": return (<section className="solstice-section solstice-reviews" id="sec_testimonials"><div className="solstice-container"><Heading eyebrow={reviews.eyebrow} title={reviews.title} eyebrowPath="props.eyebrow" titlePath="props.title"/><div className="solstice-review-grid">{(reviews.items||[]).map((item,index)=><article key={item.id}><div className="solstice-stars" aria-label="5 out of 5 stars">★★★★★</div><p data-av-path={"props.items.@" + item.id + ".quote"}>“{item.quote}”</p><footer><strong data-av-path={"props.items.@" + item.id + ".author"}>{item.author}</strong><span data-av-path={"props.items.@" + item.id + ".role"}>{item.role}</span></footer></article>)}</div></div></section>);
    case "contact_info": return (<section className="solstice-section solstice-contact" id="sec_contact_info"><div className="solstice-container solstice-contact-grid"><article className="solstice-hours-card"><Heading eyebrow={contact.eyebrow} title={contact.title} teal eyebrowPath="props.eyebrow" titlePath="props.title"/><p data-av-path="props.intro">{contact.intro}</p><div className="solstice-info"><div><strong data-av-path="props.addressLabel">{contact.addressLabel}</strong><p data-av-path="props.address">{contact.address}</p></div><div><strong data-av-path="props.hoursLabel">{contact.hoursLabel}</strong><p data-av-path="props.hours">{contact.hours}</p></div><div><strong data-av-path="props.directLineLabel">{contact.directLineLabel}</strong><p><a data-av-path="props.phone" href={"tel:"+contact.phone}>{contact.phone}</a><br/><a data-av-path="props.email" href={"mailto:"+contact.email}>{contact.email}</a></p></div></div></article>{enabled("enquiry_form")&&<Enquiry props={form} preview={preview} onSubmitEnquiry={onSubmitEnquiry}/>}</div></section>);
    default:return null;
  }
 };
 return <div className="solstice-roastery">
 {!advancedEditor && <style data-advanced-element-layouts>{advancedLayoutCss}</style>}
 <style data-professional-layouts>{professionalLayoutCss}</style>
 {enabled("announcement")&&<div id="sec_announcement" className="solstice-ticker" data-av-path="props.text">{announcement.text}</div>}
 {enabled("header")&&<header id="sec_header" className="solstice-header"><div className="solstice-container solstice-nav"><a className="solstice-brand" href="#sec_hero">{header.logoAssetId && assetUrls?.[header.logoAssetId] && <img width="42" height="34" className="solstice-brand-logo" data-av-path="props.logoAssetId" src={assetUrls[header.logoAssetId]} alt={header.logoAltText || header.brandName || "Roastery logo"} loading="eager" decoding="async" />}<span data-av-path="props.brandName">{header.brandName}</span><span hidden data-av-path="props.logoAltText" /></a><nav className={mobileOpen?"is-open":""} onClick={()=>setMobileOpen(false)}>{(header.navItems?.length?header.navItems:[{id:"nav_about",title:"Our Craft",url:jump("sec_about")},{id:"nav_menu",title:"Seasonal Menu",url:jump("sec_menu")},{id:"nav_gallery",title:"The Bakehouse",url:jump("sec_gallery")},{id:"nav_reviews",title:"Community",url:jump("sec_testimonials")},{id:"nav_contact",title:"Visit Us",url:jump("sec_contact_info")}]).map((item)=><a key={item.id} data-av-path={"props.navItems.@" + item.id + ".title"} href={safeNavigationHref(item.url)}>{item.title}<span hidden data-av-path={"props.navItems.@" + item.id + ".url"} /></a>)}</nav><button className="solstice-menu-toggle" type="button" aria-expanded={mobileOpen} aria-label={mobileOpen?"Close navigation":"Open navigation"} onClick={()=>setMobileOpen(value=>!value)}>☰</button><a className="solstice-btn is-primary solstice-nav-cta" data-av-path="props.ctaLabel" href={safeNavigationHref(header.ctaHref || jump("sec_enquiry"))}>{header.ctaLabel}<span hidden data-av-path="props.ctaHref" /></a></div></header>}  <main>{sections.map((section)=>{
   const rendered=renderContentSection(section);
   return rendered ? <React.Fragment key={section.id}>{rendered}</React.Fragment> : null;
  })}</main>
  {enabled("footer")&&<footer id="sec_footer" className="solstice-footer"><div className="solstice-container solstice-footer-inner"><div><strong data-av-path="props.brandName">{footer.brandName}</strong><p><span data-av-path="props.tagline">{footer.tagline}</span> <span data-av-path="props.copyrightText">{footer.copyrightText}</span></p></div><div className="solstice-social">{(footer.socialLinks||[]).map((link,index)=><a key={link.id} data-av-path={"props.socialLinks.@" + link.id + ".title"} href={link.url?.startsWith("https://")?link.url:"#"} target={link.url?.startsWith("https://")?"_blank":undefined} rel="noreferrer">{link.title}<span hidden data-av-path={"props.socialLinks.@" + link.id + ".url"} /></a>)}</div></div></footer>}
 </div>;
}

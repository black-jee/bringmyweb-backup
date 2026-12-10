import React, { useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Globe2, GraduationCap, ShoppingBag, MessageCircle, BookOpen, Sparkles, Link2, Palette, Headphones, Handshake, X } from "lucide-react";
import "./business-home.css";

const businesses = {
  sell: { packageId:"tpl_biostudio_v1", name:"BioStudio", choice:"I sell products", detail:"Turn your products into a shareable catalogue.", brand:"Sunday Studio", heading:"Good things, made with care.", description:"Discover our everyday favourites.", action:"Try a WhatsApp enquiry", response:"On your published BioStudio website, this opens WhatsApp with product details. Nothing was sent in this sample.", items:["Everyday essentials","Signature collection"] },
  teach: { packageId:"tpl_skillbridge_education_v1", name:"My SkillBridge", choice:"I teach or coach", detail:"Show your courses and receive student enquiries.", brand:"The Learning Room", heading:"Make your next step count.", description:"Find a course that fits your goals.", action:"Try a course enquiry", response:"On your published SkillBridge website, course enquiries can appear in your website management area. Nothing was sent in this sample.", items:["Foundation course","Exam preparation"] }
};
const colours=[{name:"Lavender",value:"#6750a4",soft:"#ede7fa"},{name:"Ocean blue",value:"#2f5ca6",soft:"#e3ecfb"},{name:"Forest green",value:"#286653",soft:"#e4f1e9"}];
const helpHref="/login?next="+encodeURIComponent("/studio?page=help");
const affiliateHref="/login?next="+encodeURIComponent("/studio?page=affiliate");
const photos={sell:{src:"https://images.pexels.com/photos/6621462/pexels-photo-6621462.jpeg?auto=compress&cs=tinysrgb&w=640",alt:"Amber skincare bottles on a light surface",credit:"https://www.pexels.com/photo/set-of-skincare-products-placed-on-white-table-6621462/",author:"Monstera Production"},teach:{src:"https://images.pexels.com/photos/6931032/pexels-photo-6931032.jpeg?auto=compress&cs=tinysrgb&w=640",alt:"Notebook and laptop on a study desk",credit:"https://www.pexels.com/photo/a-person-writing-on-the-notebook-on-the-work-desk-6931032/",author:"Mikhail Nilov"}};
const startHref=goal=>"/signup?next="+encodeURIComponent("/studio?page=template-preview&template="+businesses[goal].packageId);

export default function BusinessHome({legalPreview=false,affiliateEnabled=false,supportEnabled=false}) {
 const [goal,setGoal]=useState("sell");
 const [theme,setTheme]=useState(0);
 const [mobile,setMobile]=useState(false);
 const [enquiry,setEnquiry]=useState(false);
 const [failedPhoto,setFailedPhoto]=useState("");
 const seller=goal==="sell", business=businesses[goal], colour=colours[theme], photo=photos[goal];
 function chooseGoal(next){setGoal(next);setEnquiry(false);}
 return <main className="bh">
   <nav className="bh-nav" aria-label="Main navigation">
     <a className="bh-brand" href="/"><span className="bh-brand-symbol" aria-hidden="true"><Globe2 size={21}/></span><span>BringMyWeb<span className="bh-brand-dot">.</span></span></a>
     <div className="bh-nav-links"><a href="/">Home</a>{affiliateEnabled&&<a href="/studio?page=affiliate">Affiliate Program</a>}{supportEnabled&&<a href="/studio?page=help">Support</a>}</div><div className="bh-nav-actions">{affiliateEnabled&&<a className="bh-nav-link" href={affiliateHref}>Affiliates</a>}{supportEnabled&&<a className="bh-nav-link" href={helpHref}>Support</a>}<a className="bh-signin" href="/login">Sign in</a><a className="bh-primary bh-nav-cta" href={startHref(goal)}>Start free <ArrowUpRight size={15}/></a></div>
   </nav>
   <header className="bh-hero">
     <div className="bh-hero-copy">
       <span className="bh-kicker"><Sparkles size={14}/> A LITTLE IDEA. A REAL WEBSITE.</span>
       <h1>Your business.<br/><em>Now online.</em></h1>
       <p className="bh-lead">Create a beautiful website for your business. Make it yours, share your link and get discovered.</p>
       <div className="bh-goal-label">What do you do?</div>
       <div className="bh-goals" role="group" aria-label="Your business goal">
         {Object.entries(businesses).map(([key,item])=>{const Icon=key==="sell"?ShoppingBag:GraduationCap;return <button key={key} type="button" aria-pressed={goal===key} onClick={()=>chooseGoal(key)}><span className="bh-goal-icon"><Icon size={21}/></span><span className="bh-goal-copy"><strong>{item.choice}</strong><small>{item.detail}</small></span><span className="bh-goal-check" aria-hidden="true">{goal===key?<Check size={16}/>:<ArrowRight size={16}/>}</span></button>;})}
       </div>
       <a className="bh-primary bh-main-cta" href={startHref(goal)}>Create my free website <ArrowRight size={20}/></a>
       <div className="bh-trust"><span><Check size={14}/> No coding</span><span><Check size={14}/> No card to start</span><span><Check size={14}/> Free editing</span></div>
       <p className="bh-fineprint">Create and save a private website free. Eligible accounts get a 24-hour free publishing trial; continued public hosting requires a paid plan. <a href="#free-access">How free access works</a></p>
     </div>
     <section className="bh-interactive" aria-label="Try a sample website">
       <div className="bh-demo-toolbar"><div className="bh-demo-heading"><span className="bh-demo-live"><i/> Illustrative sample</span><strong>{business.name}</strong></div><div className="bh-device-switch" role="group" aria-label="Preview size"><button type="button" aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop</button><button type="button" aria-pressed={mobile} onClick={()=>setMobile(true)}>Mobile</button></div></div>
       <div className="bh-demo-stage" style={{"--demo-accent":colour.value,"--demo-soft":colour.soft}}>
         <div className="bh-stage-orb bh-stage-orb-one"/><div className="bh-stage-orb bh-stage-orb-two"/>
         <div className={"bh-demo-site"+(mobile?" is-mobile":"")}>
           <div className="bh-demo-browser" aria-hidden="true"><i/><i/><i/><span><Link2 size={11}/> Your business link</span></div>
           <div className="bh-sample-nav"><span><span className="bh-sample-mark">{seller?"S":"L"}</span>{business.brand}</span><span className="bh-sample-mark" aria-hidden="true"><Link2 size={13}/></span></div>
           <div className="bh-demo-banner"><small>{seller?"THOUGHTFULLY CURATED":"LEARN WITH CONFIDENCE"}</small><h2>{business.heading}</h2><p>{business.description}</p><div className="bh-sample-photo">{failedPhoto!==goal?<img key={goal} src={photo.src} alt={photo.alt} width={320} height={240} decoding="async" referrerPolicy="no-referrer" onError={()=>setFailedPhoto(goal)}/>:<div className="bh-photo-fallback" aria-label={photo.alt}>{seller?<ShoppingBag size={38}/>:<GraduationCap size={38}/>}</div>}</div></div>
           <div className="bh-demo-items">{business.items.map((title,index)=><article key={title}><span className={"bh-item-art item-"+index} aria-hidden="true">{seller?<ShoppingBag size={22}/>:<BookOpen size={22}/>}</span><strong>{title}</strong><small>Sample {seller?"product":"course"}</small></article>)}</div>
           <button type="button" className="bh-demo-action" aria-expanded={enquiry} onClick={()=>enquiry?setEnquiry(false):setEnquiry(true)}>{seller?<MessageCircle size={16}/>:<BookOpen size={16}/>} {business.action} {enquiry?<X size={14}/>:<ArrowUpRight size={14}/>}</button>
           {enquiry&&<p className="bh-demo-feedback" role="status">{business.response}</p>}
         </div>
       </div>
       <div className="bh-demo-toolbar bh-demo-footer"><span><Palette size={16}/> Try a colour</span><div role="group" aria-label="Sample colours">{colours.map((c,i)=><button key={c.name} type="button" aria-label={c.name} title={c.name} aria-pressed={theme===i} style={{backgroundColor:c.value}} onClick={()=>setTheme(i)}>{theme===i&&<Check size={17}/>}</button>)}</div></div>
       <p className="bh-photo-credit">Sample photo by <a href={photo.credit} target="_blank" rel="noopener noreferrer">{photo.author} / Pexels</a></p>
     </section>
   </header>
   <section id="why-us" className="bh-simple" aria-label="How it works">
     <div className="bh-section-heading"><span className="bh-kicker">THREE SIMPLE STEPS</span><h2>From an idea to your own link.</h2></div>
     <div className="bh-steps">
       <article><span className="bh-step-icon"><Palette size={23}/></span><div><h3>Make it yours.</h3><p>Choose a design and add your content. Edit and save free.</p></div></article>
       <article><span className="bh-step-icon"><Globe2 size={23}/></span><div><h3>Go online.</h3><p>Try free publishing if eligible, or choose your publishing period.</p></div></article>
       <article><span className="bh-step-icon"><Link2 size={23}/></span><div><h3>Share one link.</h3><p>Put your website in your bio, send it to customers or students.</p></div></article>
     </div>
   </section>
   <section className="bh-free" id="free-access"><div><span className="bh-kicker">START WITHOUT COMMITMENT</span><h2>Make something you're proud to share.</h2><p>Build and preview your private website for free. No payment details required to start.</p><details><summary>How free publishing and paid access work</summary><p>One 24-hour free publishing trial per eligible account. After it ends, your public website pauses unless you purchase publishing access. Your saved draft remains available. Paid publishing includes a BringMyWeb address and hosting during the purchased period; no automatic renewal. A personal domain is not included. Content and upload limits may apply. Current plans and prices are shown in your workspace before payment.</p></details></div><a className="bh-primary" href={startHref(goal)}>Start creating for free <ArrowRight size={18}/></a></section>
   {(affiliateEnabled||supportEnabled)&&<section className="bh-connect" aria-label="Partner and support">{affiliateEnabled&&<a href={affiliateHref}><span className="bh-connect-icon"><Handshake size={23}/></span><span><strong>Become an affiliate</strong><small>Explore the referral programme in your account.</small></span><ArrowRight size={18}/></a>}{supportEnabled&&<a href={helpHref}><span className="bh-connect-icon"><Headphones size={23}/></span><span><strong>Need a hand?</strong><small>Sign in to open your support workspace.</small></span><ArrowRight size={18}/></a>}</section>}
   <footer className="bh-footer" id="about"><a className="bh-brand" href="/">BringMyWeb<span className="bh-brand-dot">.</span></a><span>Helping small businesses build, publish and share.</span><div className="bh-footer-links">{affiliateEnabled&&<a href="/studio?page=affiliate">Affiliate Program</a>}{supportEnabled&&<a href="/studio?page=help">Support</a>}{legalPreview&&<a href="/?legal-preview=1">Review policy drafts</a>}{affiliateEnabled&&<a href={affiliateHref}>Affiliates</a>}{supportEnabled&&<a href={helpHref}>Support</a>}<a href="/login">Sign in</a><a href="#free-access">Free access terms</a></div></footer>
 </main>;
}

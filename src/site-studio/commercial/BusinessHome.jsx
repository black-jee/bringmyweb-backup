import React, { useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Globe2, GraduationCap, ShoppingBag, MessageCircle, BookOpen, Link2, Palette, Headphones, Handshake, Monitor, Smartphone, X, LayoutDashboard, PencilLine, Users, Lock, Bell, ArrowDown, RotateCcw } from "lucide-react";
import "./business-home.css";
import {selectFeaturedTemplates,featuredSignupHref,templateGallerySignupHref} from "./landing-featured-templates.js";

// All content below is illustrative. Never use these data to create a draft or send an enquiry.
const photo=(id,slug,alt,fallback)=>({id,src:"https://images.pexels.com/photos/"+id+"/pexels-photo-"+id+".jpeg?auto=compress&cs=tinysrgb&w=640",credit:"https://www.pexels.com/photo/"+slug+"-"+id+"/",alt,fallback:"/sample-content/"+fallback+".svg"});
const businesses={
 sell:{packageId:"tpl_biostudio_v1",name:"BioStudio",connection:"whatsapp",contentLabel:"Manage products",choice:"I sell products",detail:"Turn your products into a shareable catalogue.",brand:"Sunday Studio",heading:"Small treasures. Everyday joy.",description:"Thoughtful jewellery, carefully chosen for your everyday style.",action:"Try a WhatsApp enquiry",response:"On your published BioStudio website, this opens WhatsApp with product details. Nothing was sent in this sample.",section:"The collection",sectionNote:"A little something for every day.",about:"Thoughtfully curated accessories, made to be loved and shared.",hero:photo("20858950","close-up-of-a-necklace","Gold necklace displayed in a jewellery store","shop-service"),items:[{title:"Pearl necklace",detail:"Timeless everyday elegance",photo:photo("8100401","close-up-photo-of-an-elegant-necklace","Pearl necklace on a marble and gold stand","shop-product")},{title:"Aquamarine bracelet",detail:"Handmade beaded accessory",photo:photo("11121558","close-up-of-a-bracelet","Aquamarine beaded bracelet","shop-product")}]},
 teach:{packageId:"tpl_skillbridge_education_v1",name:"My SkillBridge",connection:"form",contentLabel:"Manage courses",choice:"I teach or coach",detail:"Show your courses and receive student enquiries.",brand:"The Learning Room",heading:"Make your next step count.",description:"Find your learning path with focused lessons and guided practice.",action:"Try a course enquiry",response:"On your published SkillBridge website, course enquiries can appear in your website management area. Nothing was sent in this sample.",section:"Explore our courses",sectionNote:"Find the right starting point for your goals.",about:"A supportive learning space for building confidence and understanding.",hero:photo("8419196","teacher-and-students-in-classroom","Teacher guiding students in a classroom","study"),items:[{title:"Foundation course",detail:"Build strong fundamentals",photo:photo("7510780","photo-of-a-notebook-near-laptop","Notebook and laptop on a study desk","study")},{title:"Exam preparation",detail:"Guided practice and feedback",photo:photo("6325982","photo-of-teacher-teaching-his-student","Teacher helping a student","mentor")}]}
};
// Fictional, immutable example; never populated from a customer or an input.
const SAMPLE_ENQUIRY=Object.freeze({name:"Priya Sharma",email:"priya@example.com",course:"Foundation course",message:"I would like to know the class timings."});
const colours=[{name:"Champagne & Obsidian",value:"#252321",soft:"#F5F0E8",metal:"#B69B72",detail:"#E4D6C3"},{name:"Petrol & Platinum",value:"#153F46",soft:"#F0F5F5",metal:"#8AABB0",detail:"#D5E3E4"},{name:"Midnight & Silver",value:"#202C46",soft:"#F0F2F7",metal:"#9BA8BF",detail:"#D8DFEB"}];
const helpHref="/login?next="+encodeURIComponent("/studio?page=help");
const affiliateHref="/login?next="+encodeURIComponent("/studio?page=affiliate");
const startHref=goal=>"/signup?next="+encodeURIComponent("/studio?page=template-preview&template="+businesses[goal].packageId);

export default function BusinessHome({legalPreview=false,affiliateEnabled=false,supportEnabled=false,featuredReleases=[]}){
 const [goal,setGoal]=useState("sell");
 const [theme,setTheme]=useState(0);
 const [mobile,setMobile]=useState(false);
 const [enquiry,setEnquiry]=useState(false);
 const [sampleReceived,setSampleReceived]=useState(false);
 const [sampleDetails,setSampleDetails]=useState(false);
 const [failedPhotos,setFailedPhotos]=useState({});
 const seller=goal==="sell",business=businesses[goal],colour=colours[theme];
 const featured=selectFeaturedTemplates(undefined,undefined,featuredReleases);
 function resetSample(){setEnquiry(false);setSampleReceived(false);setSampleDetails(false);}
 function chooseGoal(next){setGoal(next);resetSample();}
 const formSample=business.connection==="form",whatsAppSample=business.connection==="whatsapp";
 function trySampleContact(){
  if(!formSample&&!whatsAppSample)return;
  if(formSample)setSampleReceived(true);
  if(enquiry)setEnquiry(false);else setEnquiry(true);
 }
 const renderPhoto=(p,hero=false,scope="demo")=>{const photoKey=scope==="demo"?p.id:scope+"-"+p.id;return failedPhotos[photoKey]===2?<div className="bh-photo-fallback" role="img" aria-label={p.alt}>{seller?<ShoppingBag size={38}/>:<GraduationCap size={38}/>}<small>{p.alt}</small></div>:<img key={p.id} src={failedPhotos[photoKey]===1?p.fallback:p.src} alt={p.alt} width={320} height={240} loading={hero?"eager":"lazy"} fetchPriority={hero&&failedPhotos[photoKey]!==1?"high":"auto"} decoding="async" referrerPolicy="no-referrer" onError={()=>setFailedPhotos(v=>({...v,[photoKey]:Math.min(2,(v[photoKey]||0)+1)}))}/>;};
 return <div className="bh">
   <div className="bh-nav-wrap"><nav className="bh-nav" aria-label="Main navigation">
     <a className="bh-brand" href="/"><span className="bh-brand-symbol" aria-hidden="true"><Globe2 size={20}/></span><span>BringMyWeb<span className="bh-brand-dot">.</span></span></a>
     <a className="bh-signin" href="/login">Sign in <ArrowUpRight size={15} aria-hidden="true"/></a>
   </nav></div>
   <main>
    <header className="bh-hero">
     <div className="bh-hero-copy">
       <span className="bh-hero-eyebrow">Website &amp; management platform</span>
       <h1>Your website.<br/><em>Your personal dashboard.</em></h1>
       <p className="bh-lead">Get online, connect with customers and manage your business website from one place.</p>
       <div className="bh-cta-stack"><a className="bh-primary bh-main-cta" href={startHref(goal)}>Create my website — free <ArrowRight size={20}/></a>
       <div className="bh-trust"><span><Check size={15}/> No coding</span><span><Check size={15}/> No card to start</span></div>
       <p className="bh-start-context">Start with <strong>{business.name}</strong> or <a href={templateGallerySignupHref}>explore all templates</a>.</p></div>
       <p className="bh-fineprint">Create, edit and save privately for free. Eligible accounts get a 24-hour free publishing trial; continued public hosting requires a paid plan. <a href="#free-access">How free access works</a></p>
     </div>
    </header>
    <section className="bh-value" aria-labelledby="bh-value-title">
     <h2 id="bh-value-title" className="bh-visually-hidden">What you get</h2>
     <div className="bh-value-panel">
      <div className="bh-value-item"><span className="bh-value-icon"><Globe2 size={25} aria-hidden="true"/></span><div><h3>Your professional website</h3><p>Show what you offer. Share one link.</p></div></div>
      <div className="bh-value-item bh-value-dashboard"><span className="bh-value-icon"><LayoutDashboard size={25} aria-hidden="true"/></span><div><h3>Your personal dashboard</h3><p>Manage your site and content in your signed-in workspace.</p></div></div>
      <div className="bh-value-item"><span className="bh-value-icon"><Users size={25} aria-hidden="true"/></span><div><h3>Customer connections</h3><p>View supported enquiries or connect on WhatsApp.</p></div></div>
     </div>
    </section>
    {featured.length>0&&<section className="bh-featured" aria-labelledby="bh-featured-title">
     <div className="bh-featured-heading"><div><h2 id="bh-featured-title">Featured Templates</h2><p>Choose a design for your business. Sign up to explore the full collection.</p></div><a className="bh-featured-browse" href={templateGallerySignupHref}>Explore all templates <ArrowRight size={16} aria-hidden="true"/></a></div>
     <div className="bh-featured-grid">{featured.map(item=>{const Icon=item.icon==="shop"?ShoppingBag:item.icon==="education"?GraduationCap:Globe2;const sample=Object.values(businesses).find(b=>b.packageId===item.packageId);return <article className="bh-featured-card" key={item.packageId} data-package-id={item.packageId}><div className="bh-featured-cover"><div className="bh-cover-chrome"><i/><i/><i/><span>Website sample</span></div>{sample?<div className="bh-cover-site"><div className="bh-cover-photo">{renderPhoto(sample.hero,false,"featured-"+item.packageId)}</div><div className="bh-cover-copy"><small>{sample.brand}</small><strong>{sample.heading}</strong><span>{sample.section}</span></div></div>:<div className="bh-cover-generic"><Icon size={32} aria-hidden="true"/><strong>{item.name}</strong><span>{item.category}</span></div>}</div><div className="bh-featured-info"><small>{item.category}</small><h3>{item.name}</h3><p>{item.description}</p><span className="bh-featured-connection">{item.connection}</span><a href={featuredSignupHref(item.packageId)}>Choose {item.name} <ArrowRight size={15} aria-hidden="true"/></a></div></article>;})}</div>
     <p className="bh-featured-note">Template previews open after sign-in. Publishing availability and plans are checked in your workspace. {featured.map(item=>{const sample=Object.values(businesses).find(b=>b.packageId===item.packageId);return sample?<span key={item.packageId}> <a href={sample.hero.credit} target="_blank" rel="noopener noreferrer">{item.name} sample photograph</a>.</span>:null;})}</p>
    </section>}
     <section className="bh-interactive" aria-labelledby="bh-experience-title">
       <div className="bh-experience-head"><div><span className="bh-hero-eyebrow">EXPERIENCE BRINGMYWEB</span><h2 id="bh-experience-title">More than just a website.</h2><p>See how a customer connects with your business.</p></div><div className="bh-goal-wrap"><div className="bh-goal-label">Try a sample website</div><div className="bh-goals" role="group" aria-label="Your business goal">
         {Object.entries(businesses).map(([key,item])=>{const Icon=key==="sell"?ShoppingBag:GraduationCap;return <button key={key} type="button" aria-pressed={goal===key} onClick={()=>chooseGoal(key)}><span className="bh-goal-top"><span className="bh-goal-icon"><Icon size={20}/></span><span className="bh-goal-check" aria-hidden="true"><Check size={14}/></span></span><span className="bh-goal-copy"><strong>{item.choice}</strong><small>{item.detail}</small></span></button>;})}
       </div></div></div>
       <div className="bh-demo-toolbar"><div className="bh-demo-heading" aria-live="polite"><span className="bh-demo-live"><i/> Illustrative sample</span><strong>{business.name}</strong></div><div className="bh-device-switch" role="group" aria-label="Preview size"><button type="button" aria-pressed={!mobile} onClick={()=>setMobile(false)}><Monitor size={13}/> Desktop</button><button type="button" aria-pressed={mobile} onClick={()=>setMobile(true)}><Smartphone size={13}/> Mobile</button></div></div>
       <div className="bh-demo-toolbar bh-demo-footer"><span className="bh-palette-label"><Palette size={16}/> <span>Try a colour <strong>{colour.name}</strong></span></span><div className="bh-swatches" role="group" aria-label="Sample colours">{colours.map((c,i)=><button key={c.name} type="button" aria-label={c.name} title={c.name} aria-pressed={theme===i} style={{backgroundColor:c.value,backgroundImage:"linear-gradient(135deg,"+c.value+" 0%,"+c.value+" 58%,"+c.metal+" 58%,"+c.metal+" 78%,"+c.soft+" 78%)"}} onClick={()=>setTheme(i)}>{theme===i&&<Check size={15}/>}</button>)}</div></div>
       <div className="bh-demo-pair"><div className="bh-public-preview"><div className="bh-demo-view-label"><Globe2 size={15} aria-hidden="true"/> <span>What your customers see</span><span className="bh-demo-view-hint">Public</span></div>
       <div className="bh-demo-stage" style={{"--demo-accent":colour.value,"--demo-soft":colour.soft,"--demo-metal":colour.metal,"--demo-detail":colour.detail}}>
         <div className="bh-stage-orb bh-stage-orb-one"/><div className="bh-stage-orb bh-stage-orb-two"/>
         <div className={"bh-demo-site"+(mobile?" is-mobile":"")}>
           <div className="bh-demo-browser" aria-hidden="true"><div className="bh-demo-dots"><i/><i/><i/></div><span className="bh-demo-url"><Link2 size={11}/> Your business link</span></div>
           <div className="bh-sample-nav"><span><span className="bh-sample-mark">{seller?"S":"L"}</span>{business.brand}</span><span className="bh-sample-share" aria-hidden="true"><Link2 size={13}/></span></div>
           <div className="bh-demo-banner"><div className="bh-sample-photo">{renderPhoto(business.hero,true)}</div><div className="bh-demo-banner-copy"><small>{seller?"THOUGHTFULLY CURATED":"LEARN WITH CONFIDENCE"}</small><h2>{business.heading}</h2><p>{business.description}</p><span className="bh-sample-caption">{seller?"Explore our jewellery":"Discover your courses"} <ArrowRight size={11}/></span></div></div>
           <div className="bh-collection-head"><h3>{business.section}</h3><p>{business.sectionNote}</p></div>
           <div className="bh-demo-items">{business.items.map(item=><article key={item.title}><div className="bh-item-art">{renderPhoto(item.photo)}</div><strong>{item.title}</strong><small>{item.detail}</small></article>)}</div>
           <div className="bh-mini-about"><strong>{seller?"Made for everyday moments":"Learning with purpose"}</strong><p>{business.about}</p></div>
           {(formSample||whatsAppSample)&&<button type="button" className="bh-demo-action" aria-expanded={enquiry} aria-controls="bh-demo-feedback" onClick={trySampleContact}>{whatsAppSample?<MessageCircle size={16} aria-hidden="true"/>:<BookOpen size={16} aria-hidden="true"/>} {business.action} {enquiry?<X size={14} aria-hidden="true"/>:<ArrowUpRight size={14} aria-hidden="true"/>}</button>}
           <div id="bh-demo-feedback" hidden={!enquiry}>{enquiry&&<p className="bh-demo-feedback" role="status">{business.response}{formSample&&" See the fictional enquiry in the dashboard immediately below."}</p>}</div>
           <div className="bh-mini-footer"><strong>{business.brand}</strong><small>Example website · Built with BringMyWeb</small></div>
         </div>
       </div>
       </div><div className="bh-demo-bridge"><ArrowRight size={21} aria-hidden="true"/><span>{formSample?"Sample enquiry":whatsAppSample?"Your control":"Manage"}</span></div>
       <section className="bh-demo-dashboard" aria-labelledby="bh-demo-dashboard-title">
        <div className="bh-demo-dashboard-heading"><span className="bh-demo-dashboard-icon"><LayoutDashboard size={21} aria-hidden="true"/></span><div><h3 id="bh-demo-dashboard-title">Your personal dashboard</h3><p>Private workspace · Sample</p></div><Lock size={17} aria-hidden="true"/></div>
        <p className="bh-demo-dashboard-business">{business.brand}</p>
        {formSample&&<div className="bh-demo-inbox">
         <div className="bh-demo-inbox-heading"><div><h4><Bell size={16} aria-hidden="true"/> Customer enquiries</h4><p>Sample enquiries only</p></div><strong className="bh-demo-count" aria-live="polite" aria-atomic="true" aria-label={sampleReceived?"1 sample enquiry":"0 sample enquiries"}>{sampleReceived?1:0}</strong></div>
         {!sampleReceived?<p className="bh-demo-empty">No sample enquiries yet. Try a course enquiry on the website above.</p>:<div className="bh-demo-enquiry"><div className="bh-demo-person"><span aria-hidden="true">PS</span><div><strong>{SAMPLE_ENQUIRY.name}</strong><p>{SAMPLE_ENQUIRY.course}</p></div><small>New sample</small></div>
          <button type="button" className="bh-demo-detail-button" aria-expanded={sampleDetails} aria-controls="bh-demo-customer-details" onClick={()=>setSampleDetails(v=>!v)}>{sampleDetails?"Hide customer details":"View customer details"} <ArrowRight size={14} aria-hidden="true"/></button>
          <div id="bh-demo-customer-details" hidden={!sampleDetails}>{sampleDetails&&<dl className="bh-demo-detail-list"><dt>Name</dt><dd>{SAMPLE_ENQUIRY.name}</dd><dt>Email</dt><dd>{SAMPLE_ENQUIRY.email}</dd><dt>Interested in</dt><dd>{SAMPLE_ENQUIRY.course}</dd><dt>Message</dt><dd>{SAMPLE_ENQUIRY.message}</dd></dl>}</div>
         </div>}
        </div>}
        {whatsAppSample&&<div className="bh-demo-whatsapp"><h4><MessageCircle size={17} aria-hidden="true"/> Direct WhatsApp contact</h4><p>Customers contact you on WhatsApp. Conversations stay there, outside this dashboard.</p>{enquiry&&<div className="bh-demo-message"><strong>Example message · Not sent</strong><p>Hi! I am interested in the pearl necklace.</p></div>}</div>}
        <ul className="bh-demo-management" aria-label="Illustrative management tools"><li><PencilLine size={16} aria-hidden="true"/> Edit website</li>{business.contentLabel&&<li><BookOpen size={16} aria-hidden="true"/> {business.contentLabel}</li>}<li><Globe2 size={16} aria-hidden="true"/> Manage publishing</li></ul>
        <div className="bh-demo-disclaimer"><small>Fictional data only. No messages sent or customer information collected.</small>{(enquiry||sampleReceived)&&<button type="button" className="bh-demo-reset" onClick={resetSample}><RotateCcw size={14} aria-hidden="true"/> Reset demonstration</button>}</div>
       </section>
       </div><div className="bh-demo-next"><a className="bh-primary" href={startHref(goal)}>Start with {business.name} <ArrowRight size={16}/></a><p>Free private creation · Sign in to customize</p></div>
       <p className="bh-photo-credit">Sample photographs: {[business.hero,...business.items.map(x=>x.photo)].map((p,i)=><span key={p.id}>{i>0&&" · "}<a href={p.credit} target="_blank" rel="noopener noreferrer">Pexels {i+1}</a></span>)}</p>
     </section>
    <section className="bh-difference" aria-labelledby="bh-difference-title"><div className="bh-section-heading"><span className="bh-hero-eyebrow">WHY BRINGMYWEB</span><h2 id="bh-difference-title">Your website works with you.</h2><p>A website is only the beginning. Keep control as your business changes.</p></div>
     <div className="bh-comparison"><div><h3>A basic static website</h3><p>Display information online</p><p>Updates may require a developer</p><p>Customer tools may be separate</p></div><div><h3>With BringMyWeb</h3><p><Check size={16}/> Update it yourself</p><p><Check size={16}/> Manage products or courses where supported</p><p><Check size={16}/> Your own management dashboard</p></div></div>
     <div className="bh-value-connections"><div className="bh-value-connection"><MessageCircle size={18} aria-hidden="true"/><div><strong>Direct WhatsApp contact</strong><p>BioStudio lets customers contact you on WhatsApp. Conversations stay in WhatsApp, not a BringMyWeb enquiry inbox.</p></div></div><div className="bh-value-connection"><BookOpen size={18} aria-hidden="true"/><div><strong>Enquiries in your dashboard</strong><p>SkillBridge lets you view submitted customer details when supplied through enabled enquiry forms.</p></div></div><p className="bh-value-note">Available tools depend on your template and enabled features.</p></div>
    </section>
    <section id="why-us" className="bh-simple" aria-label="How it works"><div className="bh-section-heading"><span className="bh-kicker">THREE SIMPLE STEPS</span><h2>Choose. Customize. Publish &amp; manage.</h2></div>
     <div className="bh-steps">{[[Palette,"01","Choose your template.","Create an account and select a design for your business."],[PencilLine,"02","Make it yours.","Add your content. Preview, edit and save your private website for free."],[Globe2,"03","Publish and manage.","Try free publishing if eligible or choose a paid publishing period. Share your link and manage your site."]].map(([Icon,num,title,detail])=><article key={num}><div className="bh-step-top"><span className="bh-step-icon"><Icon size={22}/></span><span className="bh-step-num">{num}</span></div><div><h3>{title}</h3><p>{detail}</p></div></article>)}</div>
    </section>
    <section className="bh-free" id="free-access" aria-labelledby="bh-free-title">
     <div><span className="bh-kicker">START WITHOUT COMMITMENT</span><h2 id="bh-free-title">Start free. Publish when ready.</h2><p>No payment details required to start. Choose when to make your website public.</p>
      <ol className="bh-access-stages">
       <li><span className="bh-access-number" aria-hidden="true">1</span><div><h3>Create, edit &amp; save</h3><p>Free private website creation and preview.</p></div><strong>Free</strong></li>
       <li><span className="bh-access-number" aria-hidden="true">2</span><div><h3>Try public publishing</h3><p>One 24-hour free publishing trial per eligible account.</p></div><strong>24 hours</strong></li>
       <li><span className="bh-access-number" aria-hidden="true">3</span><div><h3>Keep your website online</h3><p>Choose a paid hosting period. Current plans and prices are shown in your workspace before payment.</p></div><strong>Paid plan</strong></li>
      </ol>
      <p className="bh-access-important">After the trial ends, your public website pauses unless you purchase publishing access. Your saved draft remains available. No automatic renewal.</p>
      <details><summary>What is included in paid publishing?</summary><p>Paid publishing includes a BringMyWeb address and hosting during the purchased period. A personal domain is not included. Content and upload limits may apply.</p></details>
     </div><div className="bh-free-action"><a className="bh-primary" href={startHref(goal)}>Start creating for free <ArrowRight size={18}/></a><p>Start with {business.name}. No payment at signup.</p></div>
    </section>
    <section className="bh-trust-note" aria-label="Your control and privacy"><Lock size={20} aria-hidden="true"/><div><h2>Your website, your control.</h2><p>Manage your content and supported customer enquiries in your signed-in workspace. Public visitors see your published website, not your private dashboard. The landing-page demonstration uses fictional data only.</p></div></section>
    {(affiliateEnabled||supportEnabled)&&<section className="bh-connect" aria-label="Partner and support">{affiliateEnabled&&<a href={affiliateHref}><span className="bh-connect-icon"><Handshake size={22}/></span><span><strong>Become an affiliate</strong><small>Explore the referral programme in your account.</small></span><ArrowRight size={18}/></a>}{supportEnabled&&<a href={helpHref}><span className="bh-connect-icon"><Headphones size={22}/></span><span><strong>Help &amp; support</strong><small>Sign in to get help in your support workspace.</small></span><ArrowRight size={18}/></a>}</section>}
   </main>
   <footer className="bh-footer" id="about"><div className="bh-footer-left"><a className="bh-brand" href="/">BringMyWeb<span className="bh-brand-dot">.</span></a><span>Helping small businesses build, publish and share.</span></div><div className="bh-footer-links">{legalPreview&&<a href="/?legal-preview=1">Review policy drafts</a>}{affiliateEnabled&&<a href={affiliateHref}>Affiliate Program</a>}{supportEnabled&&<a href={helpHref}>Support</a>}<a href="/login">Sign in</a><a href="#why-us">How it works</a><a href="#free-access">Free access terms</a></div></footer>
 </div>;
}

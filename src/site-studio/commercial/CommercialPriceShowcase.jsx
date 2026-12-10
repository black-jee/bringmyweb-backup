import React,{useEffect,useState} from "react";
import {ArrowRight,Check,Clock3,Globe2,ShieldCheck,Sparkles} from "lucide-react";
import {FIXED_TERMS,validateCatalogue,validateDraftReview,publishingCards,flexReview,priceLabel,shortPlanReview} from "./commercial-plan-presentation.mjs";
import "./commercial-price-showcase.css";

const money=minor=>(minor/100).toLocaleString("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2});

// Both screens use the same selected-template catalogue. An owned draft also
// permits the server to confirm the exact current account-specific price.
function usePlanReview(client,packageId,draftId){
 const empty=()=>({rows:[],quotes:{},paymentEnabled:false,shortPlans:shortPlanReview(null,packageId),loading:true,failed:false,quoteFailed:false});
 const [result,setResult]=useState(empty);
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  let active=true;
  setResult(empty());
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  const get=async()=>{
   try{
    const {data,error}=await client.rpc("commercial_test_template_catalogue",{p_package:packageId}).abortSignal(controller.signal);
    if(error)throw Error("Catalogue unavailable");
    const rows=validateCatalogue(data,packageId);
    const shortPlans=shortPlanReview(data,packageId),paymentEnabled=data.payment_enabled===true;
    if(!active)return;
    setResult({rows,quotes:{},shortPlans,paymentEnabled,loading:!!draftId,failed:false,quoteFailed:false});
    if(!draftId)return;
    const reviews=await Promise.allSettled(FIXED_TERMS.filter(term=>rows.some(row=>row.days===term)).map(async term=>{
     const {data,error}=await client.rpc("commercial_test_review_my_price",{p_draft:draftId,p_days:term}).abortSignal(controller.signal);
     if(error)throw Error("Price unavailable");
     return [term,validateDraftReview(data,term)];
    }));
    if(active)setResult({rows,shortPlans,paymentEnabled,quotes:Object.fromEntries(reviews.filter(r=>r.status==="fulfilled").map(r=>r.value)),loading:false,failed:false,quoteFailed:reviews.some(r=>r.status==="rejected")});
   }catch{if(active)setResult({...empty(),loading:false,failed:true});}
   finally{clearTimeout(timer);}
  };
  void get();
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[client,packageId,draftId,refresh]);
 // Recheck the catalogue at real campaign boundaries and on return to the tab.
 useEffect(()=>{
  if(result.loading||result.failed)return;
  const deadlines=[...result.rows,result.shortPlans.monthly,result.shortPlans.flex].filter(Boolean).map(r=>Date.parse(r.campaign?.ends_at||"")).filter(t=>Number.isFinite(t)&&t>Date.now());
  if(!deadlines.length)return;
  const delay=Math.min(...deadlines)-Date.now()+100;
  const timer=setTimeout(()=>setRefresh(v=>v+1),Math.min(Math.max(100,delay),2147483647));
  return()=>clearTimeout(timer);
 },[result.rows,result.shortPlans,result.loading,result.failed]);
 useEffect(()=>{
  let last=Date.now();
  const recheck=()=>{if(document.visibilityState==="visible"&&Date.now()-last>=15000){last=Date.now();setRefresh(v=>v+1);}};
  document.addEventListener("visibilitychange",recheck);
  return()=>document.removeEventListener("visibilitychange",recheck);
 },[packageId,draftId]);
 return {...result,retry:()=>setRefresh(v=>v+1)};
}
function PlanValueStrip(){
 return <div className="bmw-plan-value-strip">
  <span><Globe2 size={17}/> Hosting & public link</span><span><Check size={17}/> Unlimited updates during access</span><span><ShieldCheck size={17}/> One-time payment · no auto-renewal</span>
 </div>;
}
function FixedPlanCard({card,loading,publish,onSelect,canSelect=false,selectionDisabled=false,selected=false}){
 const price=card.displayMinor;
 if(publish)return <article className={"bmw-compact-plan"+(selected?" is-selected":"")}>
  <div className="bmw-compact-plan-name"><h3>{card.title}</h3><p>{card.days} days · {card.bestDailyValue?"Best daily value":"One-time payment"}</p>{card.discountMinor>0&&<span className="bmw-compact-offer">{card.campaign?.title||(card.kind==="monthly"?"Eligible offer":priceLabel(card.reason))}</span>}</div>
  <div className="bmw-compact-plan-price"><strong>{card.unavailable?(loading?"Checking…":"Unavailable"):money(price)}</strong>{!card.unavailable&&<small>{card.discountMinor>0?"Regular renewal "+money(card.standardMinor):"Total for "+card.days+" days"}</small>}</div>
  {canSelect&&<button type="button" className="studio-primary bmw-plan-select" disabled={selectionDisabled} onClick={()=>onSelect({kind:card.kind,days:card.days})} aria-pressed={selected}>{selected?"Selected":"Choose "+card.title}</button>}
 </article>;
 return <article className={"bmw-plan-card"+(card.bestDailyValue?" is-best-value":"")+(selected?" is-selected":"")}>
  <div className="bmw-plan-card-top"><span className="bmw-plan-kicker">{card.days===30?"MONTHLY FLEXIBILITY":card.days===90?"GROW YOUR BUSINESS":"LONG-TERM VALUE"}</span>
   {card.bestDailyValue&&<span className="bmw-plan-value-label">Best daily value</span>}</div>
  <h3>{card.title}</h3><p>{card.subtitle}</p>
  {card.unavailable?<strong className="bmw-plan-amount">{loading?"Checking…":"Unavailable"}</strong>:<>
   {card.discountMinor>0&&<div className="bmw-plan-offer"><span>{card.campaign?.title||priceLabel(card.reason)}</span><span>Save {money(card.discountMinor)}</span></div>}
   <div className="bmw-plan-price-row">{card.discountMinor>0&&<del>{money(card.standardMinor)}</del>}<strong className="bmw-plan-amount">{money(price)}</strong><small>/ {card.days} days</small></div>
   <p className="bmw-plan-daily">About {money(Math.round(price/card.days))}/day · paid once</p>
   {card.kind==="monthly"?<>{card.campaign&&<p className="bmw-plan-note">First eligible purchase only · offer ends {new Date(card.campaign.ends_at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})} IST. Current regular price {money(card.standardMinor)}.</p>}<p className="bmw-plan-note">{card.source==="proposal"?"Reference price only.":card.paymentEnabled?"30 days of access. Exact price confirmed at checkout.":"Catalogue price · checkout not yet available for this account."}</p></>:<>
    {!card.accountReviewed&&!card.verified&&card.firstMinor<card.standardMinor&&<p className="bmw-plan-first-offer">First eligible purchase: <b>{money(card.firstMinor)}</b> · eligibility confirmed before payment.</p>}
    {card.campaign&&<p className="bmw-plan-note">Offer ends {new Date(card.campaign.ends_at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})} IST. Subject to eligibility at checkout.</p>}
    {card.discountMinor>0&&<p className="bmw-plan-note">For this eligible purchase only. Regular renewal: {money(card.standardMinor)} / {card.days} days.</p>}
    {card.changed&&<p className="bmw-plan-note" role="status">Your verified price has changed. Review this updated amount before purchasing.</p>}
    {publish&&card.verified&&<p className="bmw-plan-verified"><Check size={14}/> Account price checked</p>}
    {publish&&!card.verified&&<p className="bmw-plan-note">{loading?"Checking your exact price…":"Reference price only · exact price not verified"}</p>}
   </>}
  </>}
  <div className="bmw-plan-card-foot"><Check size={14}/> One website · all template tools</div>
  {canSelect&&<button type="button" className="studio-primary bmw-plan-select" disabled={selectionDisabled} onClick={()=>onSelect({kind:card.kind,days:card.days})} aria-pressed={selected}>{selected?"Selected":"Choose "+card.title}</button>}
 </article>;
}
function FlexPlan({packageId,shortPlans,onSelect,canSelect=false,selectionDisabled=false,selection}){
 const [mode,setMode]=useState("days"),[days,setDays]=useState("7"),[budget,setBudget]=useState("100");
 const result=flexReview(packageId,mode,mode==="days"?days:budget,shortPlans);
 if(!result)return null;
 return <article className={"bmw-commercial-flex bmw-flex-card"+(selection?.kind==="flex"&&selection.days===result.days?" is-selected":"")}>
  <div className="bmw-flex-heading"><div><span className="bmw-plan-kicker">SHORT CAMPAIGNS & SMALL BUDGETS</span><h3>Flex Publish</h3><p>Choose exactly how long you need to stay online.</p></div><div><strong>{money(result.dailyMinor)}</strong><small> / day</small></div></div>
  {shortPlans.flex?.campaign&&<><div className="bmw-plan-offer"><span>{shortPlans.flex.campaign.title}</span><span>Save {money(shortPlans.flex.regularMinor-result.dailyMinor)}/day</span></div><p className="bmw-plan-note">First eligible purchase only · regular {money(shortPlans.flex.regularMinor)}/day · ends {new Date(shortPlans.flex.campaign.ends_at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})} IST.</p></>}
  <div className="bmw-commercial-toggle" role="group" aria-label="Calculate by days or budget"><button type="button" aria-pressed={mode==="days"} onClick={()=>setMode("days")}>Choose days</button><button type="button" aria-pressed={mode==="budget"} onClick={()=>setMode("budget")}>Set budget</button></div>
  {mode==="days"?<label>Publishing duration <span className="bmw-flex-slider"><input type="range" min="1" max="30" value={days} onChange={e=>setDays(e.target.value)}/><b>{days} days</b></span></label>:<label>Your budget (₹)<input type="number" min="0" step=".01" value={budget} onChange={e=>setBudget(e.target.value)}/></label>}
  <div className="bmw-flex-total"><div><small>Estimated total</small><strong>{money(result.totalMinor)}</strong></div><div><b>{result.days} {result.days===1?"day":"days"}</b>{result.unspentMinor!==null&&<p>Unspent budget: {money(result.unspentMinor)}</p>}</div></div>
  <p>1–30 consecutive days. {shortPlans.flex?.paymentEnabled?"Review the exact quote before reserving. Unspent budget is never charged.":"This calculator is illustrative until Flex is released."}</p>
  {canSelect&&<button type="button" className="studio-primary bmw-plan-select" disabled={selectionDisabled||result.days<1} onClick={()=>onSelect({kind:"flex",days:result.days,totalMinor:result.totalMinor,unspentMinor:result.unspentMinor})} aria-pressed={selection?.kind==="flex"&&selection.days===result.days}>{selection?.kind==="flex"&&selection.days===result.days?"Selected":"Choose "+result.days+(result.days===1?" day":" days")}</button>}
 </article>;
}
// Shared cards and pricing hierarchy: no separate plan arrays per screen.
export function PublishingPlanReview({client,packageId,draftId,templateName,trialAction,trialStatus,paidAccess=false,checkoutUi=false,publish=false,onSelectPlan,selectionDisabled=false,flexUi=false,selection=null,checkoutOccupied=false}){
 const {rows,quotes,shortPlans,paymentEnabled,loading,failed,quoteFailed,retry}=usePlanReview(client,packageId,draftId);
 const released=checkoutUi&&paymentEnabled;
 const visibleShort={monthly:shortPlans.monthly?{...shortPlans.monthly,paymentEnabled:released&&shortPlans.monthly.paymentEnabled}:null,flex:shortPlans.flex?{...shortPlans.flex,paymentEnabled:released&&flexUi&&shortPlans.flex.paymentEnabled}:null};
 const cards=publishingCards(packageId,rows,quotes,visibleShort);
 const selectionReady=publish&&released&&typeof onSelectPlan==="function"&&!loading&&!failed;
 const trialAvailable=!publish||(!paidAccess&&trialStatus==="eligible");
 const trialActive=publish&&!paidAccess&&trialStatus==="active";
 if(publish){
  if(checkoutOccupied||selection||paidAccess)return null;
  return <section id="commercial-publishing-options" className="bmw-commercial-guide bmw-compact-publish" aria-label="Publishing options">
   <header className="bmw-plan-review-heading"><h2>Choose a plan</h2><p>{templateName||"Your website"} · Hosting included · Pay once</p></header>
   {trialAction&&(trialAvailable||trialActive)&&<div className="bmw-compact-trial"><div><strong>{trialActive?"Your free trial is active":"Free 24-hour trial"}</strong><p>{trialActive?"Update your website without another payment.":"One trial per eligible account."}</p></div>{trialAction}</div>}
   {loading?<p role="status">Checking your publishing prices…</p>:failed?<div role="alert"><p>Prices are unavailable. Please retry before paying.</p><button type="button" className="studio-secondary" onClick={retry}>Retry price check</button></div>:<>
    {!released&&<p className="bmw-money-info" role="status">Preview pricing · payment is not available for this account yet.</p>}
    <div className="bmw-compact-plan-list">{cards.map(card=><FixedPlanCard key={card.days} card={card} loading={loading} publish onSelect={onSelectPlan} canSelect={selectionReady&&!card.unavailable&&(card.kind==="monthly"?card.paymentEnabled===true:card.verified)} selectionDisabled={selectionDisabled}/>)}</div>
    {visibleShort.flex&&<details className="bmw-compact-flex"><summary>Need only a few days? Flex Publish <span>1–30 days</span></summary><FlexPlan packageId={packageId} shortPlans={visibleShort} onSelect={onSelectPlan} canSelect={selectionReady&&visibleShort.flex?.paymentEnabled===true} selectionDisabled={selectionDisabled}/></details>}
    {quoteFailed&&<div role="alert"><p>Some exact prices could not be confirmed.</p><button className="studio-secondary" type="button" onClick={retry}>Retry price check</button></div>}
   </>}
   <details className="bmw-plan-terms"><summary>What's included and renewal terms</summary><PlanValueStrip/><p>One website and its selected template. No automatic renewal or custom domain. Future prices may change. Final price is verified before payment.</p></details>
  </section>;
 }
 return <section id="commercial-publishing-options" className="bmw-commercial-guide bmw-plan-review" aria-label="Publishing options">
  <header className="bmw-plan-review-heading"><span className="bmw-commercial-tag">PUBLISH ON YOUR TERMS</span><h2>{publish?"Choose your publishing period":"Publishing options"}</h2><p>{templateName||"Your selected website"} · all plans include hosting and the same editing tools.</p>{publish&&<ol className="bmw-money-steps" aria-label="Checkout steps"><li aria-current="step">1. Select plan</li><li>2. Review total</li><li>3. Secure payment</li></ol>}</header>
  <div className={"bmw-plan-trial"+(!trialAvailable&&!trialActive?" is-trial-unavailable":"")}><div className="bmw-plan-trial-copy"><span className="bmw-plan-kicker"><Sparkles size={15}/> {trialActive?"YOUR CURRENT TRIAL":trialAvailable?"TRY YOUR LIVE WEBSITE FIRST":"TRIAL INFORMATION"}</span><h3>24-hour free trial</h3><p>{paidAccess?"You already have publishing access. Use Publish changes to update your live website.":trialActive?"Your trial is already active. Editing does not restart it.":publish&&trialStatus==="expired"?"Your previous publishing period has ended. Check the paid options below.":publish&&trialStatus==="checking"?"Checking your trial eligibility.":publish&&!trialAvailable?"Trial eligibility is not currently confirmed for this website.": "One trial per eligible account. Editing does not start the trial."}</p></div><div className="bmw-plan-trial-price"><strong>₹0</strong><small>for 24 hours</small></div>{trialAction}</div>
  <div className="bmw-commercial-guide-grid bmw-fixed-plan-grid">{cards.map(card=><FixedPlanCard key={card.days} card={card} loading={loading} publish={publish} onSelect={onSelectPlan} canSelect={selectionReady&&!card.unavailable&&(card.kind==="monthly"?card.paymentEnabled===true:card.verified)} selectionDisabled={selectionDisabled} selected={selection?.kind===card.kind&&selection.days===card.days}/>)}</div>
  <FlexPlan packageId={packageId} shortPlans={visibleShort} onSelect={onSelectPlan} canSelect={selectionReady&&visibleShort.flex?.paymentEnabled===true} selectionDisabled={selectionDisabled} selection={selection}/>
  <PlanValueStrip/>
  {loading&&<p role="status">Checking the current catalogue{publish?" and your account price":""}…</p>}
  {(failed||quoteFailed)&&<div className="bmw-plan-status" role="alert"><p>{failed?"The price catalogue is temporarily unavailable.":"Some account-specific prices could not be verified."} {publish?"No new payment can be made until the exact price is verified.":"You can still start editing for free."}</p><button type="button" className="studio-secondary" disabled={loading} onClick={retry}>Retry price check</button></div>}
  <details className="bmw-plan-terms"><summary>Price, access and offer details</summary><p>All amounts are for one website and its selected template. Introductory and personal offers apply only when eligible. Final account price and availability are verified before checkout. Editing and saving private drafts are free. A BringMyWeb address is included during active access; a personal domain is not included. Future renewal prices may change.</p></details>
  <div className="bmw-plan-status bmw-plan-release-note"><Clock3 size={17}/><p>{released?"Choose a plan when ready to publish. The secure checkout rechecks the exact amount and account eligibility.":"Preview review only. New commercial checkout is not yet released."} Existing payment recovery and paid access remain unchanged.</p></div>
 </section>;
}
export function TemplateStartReview({client,packageId,templateName,busy,error,onBack,onContinue,checkoutUi=false,flexUi=false}){
 return <section className="bmw-template-start" aria-labelledby="bmw-template-start-heading">
  <button className="studio-back" type="button" onClick={onBack} disabled={busy}>← Back to designs</button>
  <header className="bmw-template-start-hero"><span className="bmw-commercial-tag">YOUR SELECTED DESIGN · {templateName}</span><h1 id="bmw-template-start-heading">Create for free.<br/>Go live when you're ready.</h1><p>Build your website first. Only choose publishing access when you're happy with your design.</p><div className="bmw-template-start-steps"><span>01 · Choose design</span><span>02 · Edit for free</span><span>03 · Publish</span></div></header>
  <section className="bmw-template-start-free"><div><span className="bmw-commercial-tag">NO PAYMENT REQUIRED</span><h2>Start creating today</h2><p>No plan selection or payment is collected here.</p></div><ul><li><Check size={16}/> Customize layouts & colours</li><li><Check size={16}/> Add content & images within limits</li><li><Check size={16}/> Save and preview your private draft</li><li><Check size={16}/> Return to editing whenever you want</li></ul></section>
  <PublishingPlanReview client={client} packageId={packageId} templateName={templateName} checkoutUi={checkoutUi} flexUi={flexUi}/>
  {error&&<div className="studio-alert" role="alert">{error}</div>}
  <footer className="bmw-template-start-continue"><button className="studio-primary" type="button" disabled={busy} aria-busy={busy} onClick={onContinue}>{busy?"Preparing your private draft…":<>Start editing for free <ArrowRight size={18}/></>}</button><p>No payment required now. No plan commitment.</p></footer>
 </section>;
}
export function CommercialPriceShowcase({client,draftId,packageId,templateName,trialAction,trialStatus,paidAccess,checkoutUi,onSelectPlan,selectionDisabled,flexUi,selection,checkoutOccupied}){
 return <PublishingPlanReview client={client} draftId={draftId} packageId={packageId} templateName={templateName} trialAction={trialAction} trialStatus={trialStatus} paidAccess={paidAccess} checkoutUi={checkoutUi} flexUi={flexUi} onSelectPlan={onSelectPlan} selectionDisabled={selectionDisabled} selection={selection} checkoutOccupied={checkoutOccupied} publish/>;
}

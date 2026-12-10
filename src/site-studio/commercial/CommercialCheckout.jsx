import React, {useEffect,useRef,useState} from "react";
import {selectedPublishingTerm} from "./commercial-plan-presentation.mjs";
import {FlexPublishReview} from "./FlexPublishReview.jsx";
import {validateQuote,validateCheckoutState,reservationAction,submitCheckout,reconcileCheckout,verifyCheckout,checkoutCustomerMessage} from "./commercial-test-client.js";
const FLEX_UI = import.meta.env.VITE_FLEX_PUBLISH_REVIEW !== "false" && import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview" && import.meta.env.VITE_SUPABASE_URL === "https://vctyqqzedytovfsayqae.supabase.co";
const money=v=>(v/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const messages={verified:"Payment verified. Refresh My Sites and Billing to check the current publishing access.",captured:"Payment received. Publication is still pending. Do not pay again.",unpaid:"The same order is not paid. Continue it only after checking its status.",unknown:"Payment status is uncertain. Do not start another payment. Check the same order."};

export function CommercialCheckout({client,projectId,draftId,disabled,loadCheckout,reviewPolicies,confirmPayment,onBusy,onVerified,requestedSelection,onClearSelection,onCheckoutState,sharedPlanSelection=false}){
 const [term,setTerm]=useState(sharedPlanSelection?null:"90"),monthly=term==="monthly",days=monthly?30:Number(term),[state,setState]=useState(null),[quote,setQuote]=useState(null);
 const [refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [loadError,setLoadError]=useState(false);
 const [clock,setClock]=useState(Date.now);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[]);
 const lock=useRef(false),alive=useRef(false),request=useRef(null),flexSelection=useRef(null);
 const [handledSelection,setHandledSelection]=useState(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(lock.current)onBusy(false);};},[]);
 useEffect(()=>{
   let current=true;
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   setState(null);setQuote(null);setLoadError(false);
   (async()=>{
     try{
       const result=await client.rpc("commercial_test_my_checkout_state").abortSignal(controller.signal);
       if(result.error)throw result.error;
       const next=validateCheckoutState(result.data);
       if(current){setState(next);onCheckoutState?.(next);}
       let nextQuote=null;
       if(term!==null&&!next.reservation&&next.enabled&&((monthly&&next.monthly_enabled!==true)||(!monthly&&days<=30&&(!FLEX_UI||next.flex_enabled!==true)))){if(current){flexSelection.current=null;setTerm(sharedPlanSelection?null:"90");setRefresh(v=>v+1);}return;}
       if(term!==null&&!next.reservation&&next.enabled){
         const result=monthly?await client.rpc("commercial_test_prepare_monthly_quote",{p_draft:draftId}).abortSignal(controller.signal):await client.rpc("commercial_test_prepare_quote",{p_draft:draftId,p_days:days}).abortSignal(controller.signal);
         if(result.error)throw result.error;
         nextQuote=validateQuote(result.data,days,monthly?"monthly":days<=30?"flex":"fixed");
         if(current&&!monthly&&flexSelection.current&&days<=30&&nextQuote.due_minor!==flexSelection.current.due_minor)setMessage("The daily price changed. Review the new exact amount before reserving; your earlier budget is not automatically charged.");
       }
       if(current){setState(next);setQuote(nextQuote);}
     }catch(error){if(current){setLoadError(true);setMessage(checkoutCustomerMessage(error));}}
   finally{clearTimeout(timer);}
   })();
   return()=>{current=false;clearTimeout(timer);controller.abort();};
 },[client,draftId,term,refresh]);
 // A card selection only changes the reviewed term. Saved orders always win.
 const pendingSelection=!!requestedSelection&&requestedSelection!==handledSelection;
 useEffect(()=>{
  if(!pendingSelection||!state||busy||disabled)return;
  setHandledSelection(requestedSelection);
  const next=selectedPublishingTerm(requestedSelection,state);
  if(!next||(next.flex&&!FLEX_UI)){
   onClearSelection?.();
   setMessage(state.reservation?"Resolve your existing saved order before choosing another plan.":"This publishing option is not currently available. Refresh the price and order status.");
   return;
  }
  flexSelection.current=next.flex;
  setQuote(null);setState(null);setTerm(next.term);setRefresh(v=>v+1);
  setMessage("Checking the exact current price for your selection.");
  requestAnimationFrame(()=>document.getElementById("commercial-publishing-checkout")?.scrollIntoView({block:"start"}));
 },[requestedSelection,pendingSelection,state,busy,disabled]);
 const r=state?.reservation;
 const action=reservationAction(state,{projectId,draftId},clock);
 const sameSite=r&&r.project_id===projectId&&r.draft_id===draftId;
 const finish=()=>{
   lock.current=false;
   if(alive.current){setState(null);setQuote(null);setBusy(false);onBusy(false);setRefresh(v=>v+1);}
 };
 const report=async status=>{
   if(!alive.current)return;
   setMessage(messages[status]||messages.unknown);
   if(status==="verified"){if(sharedPlanSelection){setTerm(null);onClearSelection?.();flexSelection.current=null;request.current=null;}await onVerified();}
 };
 async function perform(task){
   if(lock.current||disabled||pendingSelection)return;
   lock.current=true;setBusy(true);onBusy(true);setMessage("");
   let modalOpened=false;
   try{modalOpened=await task()===true;}
   catch(error){if(alive.current)setMessage(checkoutCustomerMessage(error));}
   finally{if(!modalOpened)finish();}
 }
 const budgetExceeded=quote?.price_reason==="flex"&&flexSelection.current?.unspent_budget_minor!=null&&quote.due_minor>flexSelection.current.due_minor+flexSelection.current.unspent_budget_minor;
 const reserve=()=>perform(async()=>{
   if((quote?.price_reason==="monthly"&&state?.monthly_enabled!==true)||(quote?.price_reason==="exceptional"&&state?.exception_enabled!==true)||budgetExceeded||action!=="reserve"||!quote||Date.parse(quote.expires_at)<=Date.now()||(quote.price_reason==="flex"&&(!FLEX_UI||state.flex_enabled!==true)))throw Error();
   if(request.current?.quote!==quote.quote_id)request.current={quote:quote.quote_id,id:crypto.randomUUID()};
   const result=await client.rpc("commercial_test_reserve_quote",{p_quote:quote.quote_id,p_request:request.current.id});
   if(result.error)throw result.error;
   if(result.data?.status!=="reserved")throw Error();
   setMessage("Price reserved. Review the exact amount before opening Test Mode checkout.");
 });
 const cancel=()=>perform(async()=>{
   if(!sameSite||!r.can_cancel)throw Error();
   const result=await client.rpc("commercial_test_cancel_reservation",{p_id:r.id});
   if(result.error)throw result.error;
   if(result.data!==true)throw Error();
   request.current=null;if(sharedPlanSelection){setTerm(null);onClearSelection?.();flexSelection.current=null;}setMessage("Reservation released. Choose another plan when ready.");
 });
 const check=()=>perform(async()=>{if(!sameSite||!r.order_id)throw Error();await report(await reconcileCheckout(client,r.order_id));});
 const checkout=()=>perform(async()=>{
   if(!sameSite||!["checkout","check_then_resume"].includes(action))throw Error();
   if(r.status==="reserved"&&Date.parse(r.expires_at)<=Date.now())throw Error();
   if(!await reviewPolicies()||!alive.current)return;
   if(!await confirmPayment("Confirm Test Mode payment",money(r.due_minor)+" for "+r.days+" days of publishing on this website. No automatic renewal. "+(["monthly","flex"].includes(r.price_reason)?"Future purchases are quoted at the then-current rate.":"The current renewal price is "+money(r.renewal_minor)+"."))||!alive.current)return;
   // An existing created order must be checked with the provider before reopening.
   if(action==="check_then_resume"){
     const status=await reconcileCheckout(client,r.order_id);
     if(status!=="unpaid"){await report(status);return;}
   }
   const order=await submitCheckout(client,r);
   if(!alive.current)return;
   // Even a fresh submit may have replayed a created order from another tab.
   const status=await reconcileCheckout(client,order.orderRecordId);
   if(status!=="unpaid"){await report(status);return;}
   const Razorpay=await loadCheckout();
   if(!alive.current)return;
   let finalizing=false,closed=false;
   const done=()=>{if(!closed){closed=true;finish();}};
   const instance=new Razorpay({key:order.keyId,order_id:order.orderId,amount:order.amount,currency:order.currency,
     name:"BringMyWeb",description:r.days+" days of publishing (Test Mode)",theme:{color:"#6D5CE8"},
     modal:{ondismiss:()=>{if(finalizing)return;if(alive.current)setMessage("Checkout closed. No payment confirmed. Check or continue the same order.");done();}},
     handler:async payment=>{
       if(finalizing||closed)return;
       finalizing=true;
       try{await report(await verifyCheckout(client,order,payment));}
       catch{if(alive.current)setMessage(messages.unknown);}
       finally{done();}
     }});
   instance.on("payment.failed",()=>{if(alive.current)setMessage("Payment not confirmed. Close checkout and check the same order.");});
   instance.open();return true;
 });
 const locked=busy||disabled||!state||pendingSelection;
 const quoteExpired=Boolean(quote&&Date.parse(quote.expires_at)<=clock);
 const remaining=quote&&!quoteExpired?Math.max(0,Math.ceil((Date.parse(quote.expires_at)-clock)/60000)):0;
 const label=entry=>entry.price_reason==="monthly"?"Monthly access":entry.price_reason==="flex"?"Flex Publish":entry.days===365?"Annual access":"90-day access";
 const returnToPlans=()=>{if(busy||disabled||r)return;setTerm(null);setQuote(null);setMessage("");onClearSelection?.();flexSelection.current=null;request.current=null;requestAnimationFrame(()=>document.getElementById("commercial-publishing-options")?.scrollIntoView({block:"start"}));};
 const chooseFlex=review=>{if(locked||r||!FLEX_UI||state?.flex_enabled!==true||!Number.isInteger(review?.days)||review.days<1||review.days>30)return;flexSelection.current=review;setState(null);setQuote(null);setTerm(String(review.days));setMessage("Checking the current price for your selected Flex duration.");setRefresh(v=>v+1);};
 if(sharedPlanSelection&&term===null&&!r&&state&&!loadError&&!message&&!pendingSelection)return null;
 return <section id="commercial-publishing-checkout" className="bmw-billing-message bmw-money-checkout" aria-label="Commercial publishing checkout" aria-busy={busy||!state&&!loadError}>
   <header className="bmw-money-heading"><span className="bmw-money-eyebrow">SECURE CHECKOUT · TEST MODE</span><h2>{r?"Your saved order":quote?"Review your payment":"Order & payment"}</h2><p>One website. One-time payment. No automatic renewal.</p></header>
   {loadError?<p role="alert">Unable to confirm the current order or quote. Refresh before starting a new payment.</p>:!state?<p role="status">Checking your account’s current quote and payment…</p>:null}
   {state&&!state.enabled&&<p role="status">New commercial checkout is not released. Existing payment recovery remains available.</p>}
   {r&&!sameSite&&<p role="status">A reservation or payment belongs to another saved website. Return to that website in My Sites to resolve it.</p>}
   {!r&&state?.enabled&&term===null&&<p className="bmw-money-info">Choose a plan above to review its exact price. No payment has been initiated.</p>}
   {!r&&state?.enabled&&term!==null&&<>
     {!sharedPlanSelection&&<label>Publishing period <select disabled={locked} value={term} onChange={e=>{flexSelection.current=null;setState(null);setQuote(null);setTerm(e.target.value);}}>{!monthly&&days<=30&&<option value={term}>Flex · {days} {days===1?"day":"days"}</option>}{state.monthly_enabled===true&&<option value="monthly">Monthly · 30 days</option>}<option value="90">90 days</option><option value="365">365 days</option></select></label>}
     {quote&&<><div className="bmw-money-total"><div><span>{label(quote)} · {quote.days} days</span><small>Total for this order (INR)</small></div><strong>{money(quote.due_minor)}</strong></div>
       {quote.price_reason==="exceptional"&&<p>Private {quote.exception_discount_bps/100}% discount for this purchase only. Renewal uses the current regular price shown below.</p>}
       {quote.price_reason==="flex"&&<p>{money(quote.flex_daily_minor)} per day. {flexSelection.current?.unspent_budget_minor!==null&&flexSelection.current?.unspent_budget_minor!==undefined&&<span>Selected budget: {money(flexSelection.current.due_minor+flexSelection.current.unspent_budget_minor)}. {quote.due_minor>flexSelection.current.due_minor+flexSelection.current.unspent_budget_minor?"New price exceeds your earlier budget.":"Unspent budget: "+money(flexSelection.current.due_minor+flexSelection.current.unspent_budget_minor-quote.due_minor)+"."}</span>}</p>}
       <p>{["monthly","flex"].includes(quote.price_reason)?"This amount applies to this purchase only. Future purchases use the then-current rate.":<>Current renewal price: {money(quote.renewal_minor)} for {quote.days} days. Future prices may change.</>}</p>
       <p className="bmw-money-info" role="status">{quoteExpired?"Price review expired. Refresh to get the latest price.":"Price review expires in about "+remaining+" min. No payment yet."}</p>
       <button className="studio-primary bmw-money-primary" type="button" disabled={locked||quoteExpired||budgetExceeded||(quote.price_reason==="monthly"&&state.monthly_enabled!==true)||(quote.price_reason==="exceptional"&&state.exception_enabled!==true)} onClick={reserve}>{busy?"Checking…":"Continue with "+money(quote.due_minor)}</button>
       
       {budgetExceeded&&<p role="alert">This price exceeds your selected budget. Review a new Flex duration or budget before reserving.</p>}</>}
   </>}
   {!sharedPlanSelection&&!r&&state&&FLEX_UI&&<FlexPublishReview key={projectId+":"+draftId} client={client} projectId={projectId} draftId={draftId} disabled={busy||disabled} onChoose={state.enabled&&state.flex_enabled===true?chooseFlex:null}/>}
   {sameSite&&<>
     <div className="bmw-money-total"><div><span>{label(r)} · {r.days} days</span><small>Reserved order total (INR)</small></div><strong>{money(r.due_minor)}</strong></div>
     {r.price_reason==="exceptional"&&<p>Private {r.exception_discount_bps/100}% one-time discount. {state.exception_enabled!==true?"New exceptional payments are disabled; use recovery or release the unstarted reservation.":""}</p>}
     {r.price_reason==="monthly"&&state.monthly_enabled!==true&&<p>New monthly payments are disabled. Resolve or release the existing order.</p>}
     {r.price_reason==="flex"&&<p>Frozen daily price: {money(r.flex_daily_minor)}. {state.flex_enabled!==true?"New Flex payments are disabled; use recovery or release the unstarted reservation.":""}</p>}
     <p>{["monthly","flex"].includes(r.price_reason)?"Future purchases use the then-current rate.":<>Current renewal price: {money(r.renewal_minor)}.</>} No automatic renewal.</p>
     <p className="bmw-money-info" role="status">{r.status==="reserved"?"Price held until "+new Date(r.expires_at).toLocaleString()+". Payment has not started.":r.order_status==="captured_pending_fulfillment"?"Payment received. Publishing is pending. Do not pay again.":r.order_status==="created"?"A payment order already exists. Check the same order before continuing.":r.order_status==="provider_unknown"||r.order_status==="requesting"?"Payment status is not confirmed. Check this order; do not create another.":"Your order is saved. Payment is not confirmed."}</p>
     {["checkout","check_then_resume"].includes(action)&&<button type="button" className="studio-primary bmw-money-primary" disabled={locked} onClick={checkout}>{action==="check_then_resume"?"Check and continue same order":"Pay "+money(r.due_minor)+" · Test Mode"}</button>}
     {r.order_id&&r.order_status!=="pending"&&<button type="button" className="studio-secondary" disabled={locked} onClick={check}>Check payment status</button>}
     {r.can_cancel&&<button type="button" className="studio-secondary" disabled={locked} onClick={cancel}>Release unstarted reservation</button>}
     {action==="expired"&&<p>Quote expired. Refresh before reserving again.</p>}
   </>}
   {sharedPlanSelection&&!r&&term!==null&&<button type="button" className="studio-secondary" disabled={busy||disabled} onClick={returnToPlans}>Choose a different plan</button>}
   {message&&<p className="bmw-money-info" role="status">{message}</p>}
   <button type="button" className="studio-secondary" disabled={busy||disabled} onClick={()=>setRefresh(v=>v+1)}>Refresh order and price</button>
 </section>;
}

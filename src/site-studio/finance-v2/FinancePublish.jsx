import {REFUND_POLICY_VERSION,REFUND_POLICY_COPY,validateCheckoutRefundPolicy} from "./refund-checkout-policy.js";
// New customer financial page; only one catalogue and one payment action.
import React,{useEffect,useRef,useState} from "react";
import {CheckCircle2,Globe2,ShieldCheck,ArrowRight} from "lucide-react";
import "./finance-v2-publish.css";
import "./publishing-interior.css";
import {checkSiteLegacyPayments} from "./site-payment-recovery.mjs";
import CustomerIdentityPanel,{customerIdentityPreview} from "./CustomerIdentityPanel.jsx";
import {validateBillingCapability,billingPurchaseRevision} from "./customer-identity-model.js";
const policySelected=import.meta.env.VITE_FINANCE_V2_REFUNDS_ENABLED==="true"&&import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT==="preview"&&import.meta.env.VITE_SUPABASE_URL==="https://vctyqqzedytovfsayqae.supabase.co";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const id=v=>typeof v==="string"&&UUID.test(v);
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2});
const amount=n=>Number.isSafeInteger(n)&&n>=1000&&n<=10000000;
const term=x=>x&&id(x.plan_id)&&Number.isSafeInteger(x.revision)&&x.revision>0&&Number.isSafeInteger(x.days)&&x.days>=1&&x.days<=3650&&amount(x.amount_minor)&&amount(x.regular_minor)&&x.regular_minor>=x.amount_minor&&x.currency==="INR"&&typeof x.label==="string"&&["first_purchase","regular","personal_offer"].includes(x.price_reason);
const same=(o,p)=>o?.project_id===p.project_id&&o.draft_id===p.draft_id;
const blocks={other_checkout:"Another website has an open checkout. Finish it in My Sites before starting a new payment.",bound_elsewhere:"This website has an access restriction. Your draft is saved.",legacy_order_review:"Your draft is saved. An earlier checkout needs verification before a new payment can begin.",legacy_access_review:"Your existing publishing access is protected. Renewal through the new system is not yet available.",site_review:"This website needs an access review before payment.",checkout_closed:"Checkout is temporarily unavailable. Your draft is saved; no payment has been requested."};
export function validatePublishState(s,scope){
 if(!s||s.draft_id!==scope.draftId||s.project_id!==scope.projectId||s.package_id!==scope.packageId||s.currency!=="INR"||!Number.isSafeInteger(s.draft_revision)||s.draft_revision<1||typeof s.payment_enabled!=="boolean"||!(s.block===null||Object.hasOwn(blocks,s.block))||!Array.isArray(s.plans)||!("order" in s))throw Error("state");
 if(s.block!==null&&s.payment_enabled)throw Error("blocked payment state");
 if(s.plans.some(p=>!term(p)||!same(p,s)||p.package_id!==s.package_id||p.draft_revision!==s.draft_revision)||new Set(s.plans.map(p=>p.plan_id)).size!==s.plans.length)throw Error("plans");
 if(s.order!==null&&(!term(s.order)||!id(s.order.id)||!id(s.order.project_id)||!id(s.order.draft_id)||s.order.status!=="reserved"||s.order.payment_mode!=="test"||!Number.isSafeInteger(s.order.draft_revision)||typeof s.order.can_cancel!=="boolean"||![null,"requesting","provider_unknown","created","captured"].includes(s.order.provider_status)||s.order.can_cancel!==(s.order.provider_status===null)||s.plans.length!==0))throw Error("order");
 return s;
}
export default function FinancePublish({client,projectId,draftId,packageId,templateName,disabled=false,trialAction,activeAccess,accessExpiresAt,entitlementStatus,entitlementType,onTrial,onBilling,onAccountBilling,onMySites,loadCheckout,reviewPolicies,confirmPayment,onBusy,onVerified}){
 const [state,setState]=useState(null),[selection,setSelection]=useState(null),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[resumeOrder,setResumeOrder]=useState(null),[recoveryHelp,setRecoveryHelp]=useState(false),[extendOpen,setExtendOpen]=useState(false);
 const lock=useRef(false),alive=useRef(false),request=useRef(null),autoRecoveryScope=useRef(null);
 const [billingCapability,setBillingCapability]=useState(customerIdentityPreview?null:false),[billingRevision,setBillingRevision]=useState(null),[billingError,setBillingError]=useState(false);
 useEffect(()=>{if(!customerIdentityPreview)return;let live=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  setBillingCapability(null);setBillingRevision(null);setBillingError(false);
  (async()=>{try{const r=await client.rpc("finance_v2_billing_checkout_capability").abortSignal(controller.signal);if(r.error)throw r.error;const required=validateBillingCapability(r.data);if(live)setBillingCapability(required);}catch{if(live)setBillingError(true);}finally{clearTimeout(timer);}})();
  return()=>{live=false;clearTimeout(timer);controller.abort();};
 },[client,projectId,draftId,refresh]);
 const billingReady=billingCapability===false||billingCapability===true&&Number.isSafeInteger(billingRevision)&&billingRevision>0;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(lock.current)onBusy?.(false);};},[]);
 useEffect(()=>{let current=true;const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);setState(null);setSelection(null);setError("");
 (async()=>{try{const r=await client.rpc("finance_v2_publish_state",{p_draft:draftId}).abortSignal(controller.signal);if(r.error)throw r.error;const s=validatePublishState(r.data,{projectId,draftId,packageId});if(current){setState(s);if(!s.order&&[null,"checkout_closed","legacy_order_review","other_checkout"].includes(s.block)){const defaultPlan=s.plans.find(p=>p.days===30)||s.plans[0];setSelection(defaultPlan?.plan_id||null);}}}catch{if(current)setError("Unable to confirm pricing and payment status. Refresh before paying.");}finally{clearTimeout(timeout);}})();
 return()=>{current=false;clearTimeout(timeout);controller.abort();};},[client,projectId,draftId,packageId,refresh]);
 const finish=()=>{lock.current=false;if(alive.current){setBusy(false);onBusy?.(false);setState(null);setRefresh(v=>v+1);}};
 async function run(task){if(lock.current||disabled)return;lock.current=true;setBusy(true);onBusy?.(true);setMessage("");setResumeOrder(null);let open=false;try{open=await task()===true;}catch{if(alive.current)setMessage("Action not confirmed. Check your saved order before trying again.");}finally{if(!open)finish();}}
 async function endpoint(action,orderId,fields={}){const r=await client.functions.invoke("finance-v2-provider",{body:{action,orderRecordId:orderId,...fields}});if(r.error||!r.data||r.data.orderRecordId!==orderId)throw Error("provider");return r.data;}
 async function report(r){if(!alive.current)return;if(r.status==="fulfilled"&&r.evidenceRecorded===true&&r.projectId===projectId&&typeof r.expiresAt==="string"&&Number.isFinite(Date.parse(r.expiresAt))){request.current=null;setMessage("Payment verified. Publishing validity confirmed.");await onVerified?.();}else if(r.status==="captured_publication_pending"&&r.evidenceRecorded===true)setMessage("Payment received. Publishing is pending. Do not pay again.");else if(r.status==="not_paid"&&r.sameOrder===true){setResumeOrder(r.resumeAllowed===true&&!orderDraftChanged?r.orderRecordId:null);setMessage(r.resumeAllowed===true&&!orderDraftChanged?"No payment confirmed. Continue this same order when ready.":"This order is not paid. Do not create another order.");}else setMessage("Payment status is uncertain. Check the same order.");}
 const chosen=state?.plans.find(p=>p.plan_id===selection),order=state?.order,matching=order&&same(order,{project_id:projectId,draft_id:draftId}),orderDraftChanged=Boolean(matching&&order.draft_revision!==state.draft_revision),locked=busy||disabled||!state;
 async function openPayment(saved,action="submit"){const result=await endpoint(action,saved.id);
 if(result.status){await report(result);return false;}
 if(!alive.current)return false;
 if(result.mode!=="test"||typeof result.keyId!=="string"||!/^rzp_test_[A-Za-z0-9]+$/.test(result.keyId)||typeof result.orderId!=="string"||!/^order_[A-Za-z0-9_-]{1,120}$/.test(result.orderId)||result.amount!==saved.amount_minor||result.currency!=="INR")throw Error("identity");
 const Razorpay=await loadCheckout();if(!alive.current)return false;
 let closed=false,finalizing=false;
 const done=()=>{if(!closed){closed=true;finish();}};
 const checkout=new Razorpay({key:result.keyId,order_id:result.orderId,amount:result.amount,currency:"INR",name:"BringMyWeb",description:saved.days+" days of publishing (Test Mode)",theme:{color:"#5751bb"},modal:{ondismiss:()=>{if(finalizing)return;if(alive.current)setMessage("Checkout closed. Check the same order before paying again.");done();}},handler:async payment=>{if(closed||finalizing)return;finalizing=true;try{if(payment?.razorpay_order_id!==result.orderId)throw Error("payment identity");await report(await endpoint("verify",saved.id,{paymentId:payment.razorpay_payment_id,signature:payment.razorpay_signature}));}catch{if(alive.current)setMessage("Payment status uncertain. Check the same order; do not pay again.");}finally{done();}}});
 checkout.on("payment.failed",()=>{if(alive.current)setMessage("Payment not confirmed. Check the same order.");});checkout.open();return true;
 }
 const pay=()=>run(async()=>{if(!chosen||!state.payment_enabled||order)throw Error("not payable");
 let policy=null;
 if(policySelected){const result=await client.rpc("finance_v2_refund_checkout_policy");if(result.error)throw result.error;policy=validateCheckoutRefundPolicy(result.data);}
 if(!alive.current)return false;
 const confirmedBilling=billingPurchaseRevision(billingCapability,billingRevision);
 if(!await reviewPolicies()||!alive.current)return false;
 if(!await confirmPayment("Confirm Test Mode payment",money(chosen.amount_minor)+" for "+chosen.days+" days of publishing. No automatic renewal."+(policy?.required?" "+REFUND_POLICY_COPY:""))||!alive.current)return false;
 const identity=[draftId,state.draft_revision,chosen.plan_id,chosen.revision,chosen.amount_minor,policy?.required?REFUND_POLICY_VERSION:"legacy",confirmedBilling??"no-billing-snapshot"].join(":");
 if(request.current?.identity!==identity)request.current={identity,id:crypto.randomUUID()};
 const reservation={p_draft:draftId,p_plan:chosen.plan_id,p_revision:chosen.revision,p_expected_amount_minor:chosen.amount_minor,p_expected_draft_revision:state.draft_revision,p_request:request.current.id};
 const r=confirmedBilling!==null?await client.rpc("finance_v2_reserve_order_with_billing_identity",{...reservation,p_billing_revision:confirmedBilling,p_policy:policy?.required?REFUND_POLICY_VERSION:null}):policy?.required?await client.rpc("finance_v2_reserve_order_with_refund_policy",{...reservation,p_policy:REFUND_POLICY_VERSION}):await client.rpc("finance_v2_reserve_order",reservation);
 const saved=r.data;
 if(r.error||!term(saved)||!id(saved.id)||!same(saved,{project_id:projectId,draft_id:draftId})||saved.plan_id!==chosen.plan_id||saved.revision!==chosen.revision||saved.amount_minor!==chosen.amount_minor||saved.days!==chosen.days||saved.status!=="reserved"||saved.payment_mode!=="test")throw Error("reservation");
 if(!alive.current)return false;return await openPayment(saved);
 });
 const resume=()=>run(async()=>{if(!matching||!order.can_cancel||!state.payment_enabled||orderDraftChanged)throw Error("resume");if(!await reviewPolicies()||!alive.current)return false;if(!await confirmPayment("Confirm Test Mode payment",money(order.amount_minor)+" for "+order.days+" days. No automatic renewal.")||!alive.current)return false;return await openPayment(order);});
 const cancel=()=>run(async()=>{if(!matching||!order.can_cancel)throw Error("cancel");const r=await client.rpc("finance_v2_cancel_unstarted",{p_order:order.id});if(r.error||r.data!==true)throw Error("cancel");request.current=null;setMessage("Unstarted order cancelled. Choose another plan.");});
 const check=()=>run(async()=>{if(!matching||order.can_cancel)throw Error("check");await report(await endpoint("check",order.id));});
 const recoverEditedPublication=()=>run(async()=>{
  if(!matching||!orderDraftChanged||order.provider_status!=="captured")throw Error("recovery");
  if(!await reviewPolicies()||!alive.current)return false;
  if(!await confirmPayment("Complete existing payment","Use your already received payment of "+money(order.amount_minor)+" for this saved website revision. No new charge. Existing published content is retained for renewals and extensions.")||!alive.current)return false;
  const r=await client.rpc("finance_v2_confirm_publication_recovery",{p_order:order.id,p_draft:draftId,p_expected_revision:state.draft_revision});
  if(r.error||r.data?.confirmed!==true||r.data.order_id!==order.id||r.data.project_id!==projectId||r.data.draft_id!==draftId||r.data.draft_revision!==state.draft_revision)throw Error("recovery confirmation");
  await report(await endpoint("check",order.id));
 });
 const checkLegacy=()=>run(async()=>{
  if(state?.block!=="legacy_order_review")throw Error("recovery unavailable");
  setRecoveryHelp(false);
  try{
   const result=await checkSiteLegacyPayments(client,{projectId,draftId});
   if(!alive.current)return false;
   if(result.kind==="checked"&&result.verified>0)await onVerified?.();
   if(result.kind==="checked"&&result.pending>0)setMessage("A payment is still being verified. Please do not pay again.");
   else if(result.kind==="checked"&&result.unpaid>0)setMessage("No payment was confirmed. We still need to resolve the earlier checkout before you can pay.");
   else if(result.kind==="checked"&&result.verified>0)setMessage("Earlier payment verified. Checking publishing access again.");
   else if(result.kind==="checked"&&result.closed>0)setMessage("Earlier checkout closed. Checking available plans again.");
   else setMessage("We could not resolve a payment on this website. Your draft is saved.");
   setRecoveryHelp(result.kind!=="checked"||result.pending>0||result.unpaid>0);
  }catch{if(alive.current){setMessage("Payment verification is unavailable. Your website is saved; no new payment was created.");setRecoveryHelp(true);}}
 });
 // Attempt recovery once per mounted website, not once per state refresh.
 // A successful closure must be followed by a fresh authoritative quote.
 // No automatic checkout, provider submission or retry loop.
 useEffect(()=>{
  const scope=projectId+":"+draftId;
  if(disabled||busy||lock.current||!state||state.order||state.block!=="legacy_order_review"||state.project_id!==projectId||state.draft_id!==draftId||autoRecoveryScope.current===scope)return;
  autoRecoveryScope.current=scope;
  void checkLegacy();
 },[client,projectId,draftId,state,disabled,busy]);
 const hasExistingAccess=Boolean(activeAccess||trialAction==="republish");
 // An active website and a new purchase are separate actions. The publish RPC
 // must still enforce current server-side entitlement, ownership and policy.
 const showExistingAccess=hasExistingAccess&&state&&(!order?[null,"checkout_closed","legacy_access_review","other_checkout"].includes(state.block):Boolean(matching));
 const expiry=typeof accessExpiresAt==="string"&&Number.isFinite(Date.parse(accessExpiresAt))?new Date(accessExpiresAt).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):null;
 const renewing=entitlementStatus==="expired"&&Boolean(expiry)&&!hasExistingAccess;
 const purchaseAction=hasExistingAccess?" & Extend":renewing?" & Renew":" & Publish";
 const continuePayment=()=>run(async()=>{if(!matching||order.provider_status!=="created"||!state.payment_enabled||orderDraftChanged||resumeOrder!==order.id)throw Error("resume");if(!await reviewPolicies()||!alive.current)return false;if(!await confirmPayment("Continue same Test Mode payment",money(order.amount_minor)+" for "+order.days+" days. No new order.")||!alive.current)return false;return await openPayment(order,"resume");});
 return <section className="fv2-publish bmw-renewal-interior" aria-label="Finance V2 publishing" aria-busy={busy||(!state&&!error)}>
 <header className="fv2-hero"><div className="fv2-hero-top"><span className="fv2-kicker"><Globe2 size={15} aria-hidden="true"/> Publishing</span><span className="fv2-mode">Test Mode</span></div><h1>{hasExistingAccess?"Manage publishing":renewing?"Renew publishing":"Publish your website"}</h1><p className="fv2-site-name">{templateName}</p><div className="fv2-benefits" aria-label="Included with publishing"><span><CheckCircle2 size={15} aria-hidden="true"/> Hosting included</span><span><CheckCircle2 size={15} aria-hidden="true"/> Unlimited updates while active</span><span><CheckCircle2 size={15} aria-hidden="true"/> No automatic renewal</span></div></header>
 {message&&<p role="status" className="fv2-info">{message}</p>}
 {showExistingAccess&&order&&<div className="fv2-access"><div><span className="fv2-access-label"><CheckCircle2 size={16} aria-hidden="true"/> Active access</span><strong>Your publishing access is active</strong>{expiry&&<p>Valid until {expiry}</p>}<p>Publish changes at no extra charge. Your pending extension is separate; check it below before making another payment.</p></div><button type="button" className="studio-primary" disabled={locked} onClick={onTrial}>Publish changes</button></div>}
 {error?<div role="alert" className="fv2-info">{error}<button type="button" className="studio-secondary" onClick={()=>setRefresh(v=>v+1)} disabled={busy||disabled}>Retry</button></div>:!state?<p role="status">Checking publishing access…</p>:order?<div className="fv2-card"><h2>Existing order</h2>{!matching?<><p>Open the original website in My Sites to resolve its order.</p>{onMySites&&<button type="button" className="studio-primary fv2-pay" disabled={locked} onClick={onMySites}>Open My Sites</button>}</>:<>
 <p>{order.label} · {order.days} days</p><strong className="fv2-amount">{money(order.amount_minor)}</strong>
 <p className="fv2-info">{orderDraftChanged?(order.can_cancel?"Your saved website changed after this order was prepared. Cancel the unstarted order and select a plan again.":"Your saved website changed after checkout. Check the original payment status before paying again."):order.can_cancel?"No payment has started. Continue or cancel this order to choose another plan.":order.provider_status==="captured"?"Payment received; publishing may still be pending. Do not pay again.":"Your previous payment attempt is saved. Check its status before continuing the same order."}</p>
 {orderDraftChanged&&order.provider_status==="captured"&&<><p className="fv2-info">Your payment is already received. Confirm the current saved revision to recover publishing using that payment. No new payment is required.</p><button type="button" className="studio-primary" disabled={locked} onClick={recoverEditedPublication}>Complete existing payment</button></>}
 {order.can_cancel?<><button type="button" className="studio-primary" disabled={locked||!state.payment_enabled||orderDraftChanged} onClick={resume}>Pay {money(order.amount_minor)}{purchaseAction}</button><button type="button" className="studio-secondary" disabled={locked} onClick={cancel}>Cancel unstarted order</button></>:<>{resumeOrder===order.id&&order.provider_status==="created"&&state.payment_enabled&&!orderDraftChanged?<button type="button" className="studio-primary" disabled={locked} onClick={continuePayment}>Continue same payment</button>:<button type="button" className="studio-primary" disabled={locked} onClick={check}>Check payment status</button>}</>}
 </>}</div>:<>
 {(showExistingAccess||(!hasExistingAccess&&trialAction&&!["bound_elsewhere","legacy_order_review","site_review","other_checkout"].includes(state.block)))&&<div className="fv2-access"><div><span className="fv2-access-label"><CheckCircle2 size={16} aria-hidden="true"/> {hasExistingAccess?"Active access":"Available access"}</span><strong>{hasExistingAccess?"Your publishing access is active":"Free publishing access"}</strong>{hasExistingAccess&&expiry&&<p>Valid until {expiry}</p>}<p>{hasExistingAccess?"Publish changes at no extra charge.":"Publish using your available trial or complimentary access."}</p></div><button type="button" className="studio-primary" disabled={locked} onClick={onTrial}>{hasExistingAccess?"Publish changes":"Start free publishing"}</button></div>}
 {showExistingAccess&&state.block===null&&<button type="button" className="studio-secondary" aria-expanded={extendOpen} disabled={locked} onClick={()=>setExtendOpen(v=>!v)}>{extendOpen?"Hide extension plans":"Extend publishing validity"}</button>}
 {showExistingAccess&&state.block===null&&!extendOpen?null:state.block==="bound_elsewhere"?<div className="fv2-card"><h2>Use your existing website</h2><p role="status" className="fv2-info">This website has an existing access restriction. Your purchased time is protected. Paid websites can have independent plans; check your existing access before making a payment.</p><button type="button" className="studio-primary fv2-pay" disabled={locked} onClick={onMySites||onBilling}>{onMySites?"Open My Sites":"View payment history"}</button><p className="fv2-footnote">Open the affected website to review its publishing access.</p></div>:state.block==="legacy_access_review"?<div className="fv2-card"><h2>{showExistingAccess?"Extensions temporarily unavailable":"Renewal needs verification"}</h2><p role="status" className="fv2-info">{showExistingAccess?"You can still publish changes during your existing validity. No additional payment is needed. Extensions for this older plan are temporarily unavailable.":"Your saved website is protected. We need to verify the earlier publishing plan before accepting a new payment."}</p>{!showExistingAccess&&onBilling&&<button type="button" className="studio-primary fv2-pay" disabled={locked} onClick={onBilling}>Check previous payment</button>}</div>:state.block==="site_review"?<div className="fv2-card"><h2>Publishing access needs review</h2><p role="status" className="fv2-info">{blocks.site_review}</p><button type="button" className="studio-primary fv2-pay" disabled={locked} onClick={onAccountBilling||onBilling}>Review payment history</button></div>:<div className="fv2-card fv2-plan-card"><div className="fv2-section-heading"><h2>{hasExistingAccess?"Extend publishing validity":renewing?"Choose a renewal plan":"Choose a plan"}</h2><p>{hasExistingAccess&&["paid","trial"].includes(entitlementType)&&state.payment_enabled?"Your remaining publishing time is kept. The new period is added to your current validity.":renewing?"Your saved website stays intact. Renew to restore publishing access.":"One payment for the publishing period you choose."}</p>{renewing&&<p>Previous validity ended {expiry}.</p>}</div>
 {state.block&&<p role="status" className="fv2-info">{blocks[state.block]}</p>}
 {state.plans.length===0?<p>No publishing plans are available right now.</p>:<fieldset className="fv2-plans"><legend className="fv2-sr">Publishing period</legend>{state.plans.map(p=><label className={"fv2-plan"+(selection===p.plan_id?" is-selected":"")} key={p.plan_id}><input type="radio" name="finance-v2-plan" checked={selection===p.plan_id} onChange={()=>setSelection(p.plan_id)} disabled={locked}/><span className="fv2-plan-description"><b>{p.label}</b><small>{p.days} days of publishing{p.price_reason==="first_purchase"?" · First purchase":p.price_reason==="personal_offer"?" · Personal offer":""}</small></span><span className="fv2-plan-price">{p.regular_minor>p.amount_minor&&<del>{money(p.regular_minor)}</del>}<strong>{money(p.amount_minor)}</strong></span></label>)}</fieldset>}
 <div className="fv2-checkout-summary" aria-label="Order summary">
 {chosen&&<><div className="fv2-total"><span><b>{state.payment_enabled?"Total payable":"Selected plan price"}</b><small>{chosen.days} days · One-time payment</small></span><strong>{money(chosen.amount_minor)}</strong></div>{chosen.regular_minor>chosen.amount_minor&&<p className="fv2-savings">You save {money(chosen.regular_minor-chosen.amount_minor)} on this purchase.</p>}</>}
 {customerIdentityPreview&&state.payment_enabled&&chosen&&billingCapability===true&&<CustomerIdentityPanel key={projectId+":"+draftId+":"+refresh} mode="checkout" client={client} disabled={locked} onConfirmed={setBillingRevision}/>}
 {customerIdentityPreview&&state.payment_enabled&&billingCapability===null&&<p role={billingError?"alert":"status"} className="fv2-info">{billingError?<>Billing readiness could not be verified. No new payment will be started. <button type="button" className="studio-secondary" disabled={locked} onClick={()=>setRefresh(v=>v+1)}>Retry billing check</button></>:"Checking billing requirements…"}</p>}
 <button type="button" className="studio-primary fv2-pay" disabled={locked||!state.payment_enabled||!chosen||!billingReady} onClick={pay}>{busy?"Checking payment…":!state.payment_enabled?state.block==="legacy_order_review"?"Payment verification required":state.block==="other_checkout"?"Finish open checkout first":"Checkout unavailable":!chosen?"Select a plan":"Pay "+money(chosen.amount_minor)+purchaseAction}</button>
 {state.block==="legacy_order_review"&&<button type="button" className="studio-secondary" disabled={locked} onClick={checkLegacy}>{busy?"Checking payment…":"Check payment status"}</button>}
 {state.block==="legacy_order_review"&&recoveryHelp&&<div className="fv2-info"><p>Need to check an earlier checkout? Open your saved websites or review the affected website’s payment history.</p><button type="button" className="studio-secondary" disabled={locked} onClick={onBilling}>This website’s payments</button>{onMySites&&<button type="button" className="studio-secondary" disabled={locked} onClick={onMySites}>My Sites</button>}{onAccountBilling&&<button type="button" className="studio-secondary" disabled={locked} onClick={onAccountBilling}>Account payment help</button>}</div>}
 {state.block==="other_checkout"&&onMySites&&<button type="button" className="studio-secondary" disabled={locked} onClick={onMySites}>Open My Sites</button>}
 {state.block==="checkout_closed"&&<button type="button" className="studio-secondary" disabled={locked} onClick={()=>setRefresh(v=>v+1)}>Check checkout availability</button>}
 <p className="fv2-footnote fv2-secure"><ShieldCheck size={15} aria-hidden="true"/> Razorpay Test Mode · No real charges</p>
 </div></div>}
 </>}
 {state&&state.block!=="legacy_order_review"&&(matching||hasExistingAccess||Boolean(expiry))&&onBilling&&<button type="button" className="studio-secondary fv2-billing" disabled={busy||disabled} onClick={onBilling}>View payment history <ArrowRight size={15} aria-hidden="true"/></button>}
 </section>;
}

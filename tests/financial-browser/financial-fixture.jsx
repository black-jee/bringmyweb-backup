import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {CommercialPriceShowcase} from "../../src/site-studio/commercial/CommercialPriceShowcase.jsx";
import {CommercialCheckout} from "../../src/site-studio/commercial/CommercialCheckout.jsx";
import "../../src/site-studio/commercial/commercial-price-showcase.css";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const draftId=id(1),projectId=id(2),packageId="tpl_biostudio_v1";
const stats=window.fixture={quotes:0,reserves:0,submits:0,checks:0,verifies:0,opened:0,verified:0,closed:false,enabled:!new URLSearchParams(location.search).has("closed")};
let currentQuote=null,reservation=null;
const terms=days=>({days,due_minor:days===90?54900:days===365?199900:days===30?39900:days*1500,renewal_minor:days===90?69900:days===365?199900:days===30?39900:days*1500,price_reason:days===90?"introductory":days===365?"standard":days===30?"monthly":"flex",currency:"INR",revision:1});
const wrap=data=>{const promise=Promise.resolve({data,error:null});promise.abortSignal=()=>promise;return promise;};
const client={rpc(name,args){
 if(name==="commercial_test_template_catalogue")return wrap({review_only:true,currency:"INR",package_id:packageId,payment_enabled:stats.enabled,prices:[{days:90,revision:1,first_minor:54900,standard_minor:69900,account_price:{due_minor:54900,price_reason:"introductory"}},{days:365,revision:1,first_minor:199900,standard_minor:199900,account_price:{due_minor:199900,price_reason:"standard"}}],monthly:{kind:"monthly",sku:"commercial_test_monthly",days:30,revision:1,amount_minor:39900,review_only:true,payment_enabled:stats.enabled},flex:{kind:"flex",sku:"commercial_test_flex",max_days:30,revision:1,daily_minor:1500,review_only:true,payment_enabled:stats.enabled}});
 if(name==="commercial_test_review_my_price")return wrap({...terms(args.p_days),review_only:true});
 if(name==="commercial_test_my_checkout_state")return wrap({enabled:stats.enabled,monthly_enabled:stats.enabled,flex_enabled:stats.enabled,exception_enabled:false,reservation});
 if(name==="commercial_test_prepare_quote"||name==="commercial_test_prepare_monthly_quote"){
  stats.quotes++;const days=name.endsWith("monthly_quote")?30:args.p_days;
  const data=terms(days);if(name==="commercial_test_prepare_quote"&&days<=30)Object.assign(data,{due_minor:days*1500,renewal_minor:days*1500,price_reason:"flex",flex_daily_minor:1500});
  currentQuote={...data,quote_id:id(10+stats.quotes),review_only:true,expires_at:new Date(Date.now()+900000).toISOString()};return wrap(currentQuote);
 }
 if(name==="commercial_test_reserve_quote"){stats.reserves++;if(args.p_quote!==currentQuote.quote_id)throw Error("quote mismatch");reservation={...currentQuote,id:id(3),project_id:projectId,draft_id:draftId,status:"reserved",can_cancel:true,reconciliation_required:false};return wrap({status:"reserved"});}
 if(name==="commercial_test_cancel_reservation"){reservation=null;return wrap(true);}
 throw Error("Unexpected RPC "+name);
},functions:{async invoke(name,args){
 if(name==="create-site-test-payment-order"){stats.submits++;if(args.body.reservationId!==reservation.id||args.body.quoteId!==reservation.quote_id)throw Error("identity mismatch");reservation={...reservation,status:"submitted",order_status:"created",order_id:id(4),can_cancel:false};return {data:{orderRecordId:id(4),orderId:"order_fixture",keyId:"rzp_test_fixture",mode:"test",projectId,quoteId:reservation.quote_id,reservationId:reservation.id,amount:reservation.due_minor,currency:"INR",durationDays:reservation.days,planId:reservation.price_reason==="monthly"?"commercial_test_monthly":reservation.price_reason==="flex"?"commercial_test_flex":reservation.days===90?"commercial_test_90d":"commercial_test_365d"}};}
 if(name==="reconcile-site-test-payment-order"){stats.checks++;if(args.body.orderId!==id(4))throw Error("order mismatch");return {data:{ok:true,reconciled:true,payment:"not_paid"}};}
 if(name==="verify-site-test-payment"){stats.verifies++;reservation=null;return {data:{ok:true,published:true}};}
 throw Error("Unexpected function "+name);
}}};
class FakeRazorpay{constructor(options){this.options=options;}on(){}open(){stats.opened++;window.fixtureDismiss=()=>this.options.modal.ondismiss();window.fixturePay=()=>this.options.handler({razorpay_order_id:"order_fixture",razorpay_payment_id:"pay_fixture",razorpay_signature:"a".repeat(64)});}}
function App(){const [selection,setSelection]=useState(null),[busy,setBusy]=useState(false);return <main style={{maxWidth:1040,margin:"auto",padding:12,fontFamily:"system-ui,sans-serif"}}><CommercialPriceShowcase client={client} draftId={draftId} packageId={packageId} templateName="BioStudio" trialStatus="unavailable" checkoutUi flexUi selection={selection} selectionDisabled={busy} onSelectPlan={setSelection}/><CommercialCheckout client={client} draftId={draftId} projectId={projectId} requestedSelection={selection} onClearSelection={()=>setSelection(null)} sharedPlanSelection disabled={false} loadCheckout={async()=>FakeRazorpay} reviewPolicies={async()=>true} confirmPayment={async()=>true} onBusy={setBusy} onVerified={async()=>{stats.verified++;}}/></main>}
createRoot(document.getElementById("root")).render(<App/>);

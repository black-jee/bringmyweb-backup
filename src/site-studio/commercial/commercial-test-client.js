// Client checks are defense in depth; the database and Edge authorize all payments.
function validId(v){return typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)}

function validMoney(v){return Number.isSafeInteger(v)&&v>=50000&&v<=10000000}

function validTime(v){return typeof v==="string"&&Number.isFinite(Date.parse(v))}

function validTerms(v){return !!v&&v.currency==="INR"&&typeof v.expires_at==="string"&&Number.isFinite(Date.parse(v.expires_at))&&(v.price_reason==="exceptional"?[90,365].includes(v.days)&&v.flex_daily_minor==null&&Number.isInteger(v.exception_discount_bps)&&v.exception_discount_bps>=1&&v.exception_discount_bps<=9000&&Number.isSafeInteger(v.renewal_minor)&&v.renewal_minor>=50000&&v.renewal_minor<=10000000&&v.due_minor===Math.ceil(v.renewal_minor*(10000-v.exception_discount_bps)/10000):v.exception_discount_bps!=null?false:v.price_reason==="monthly"?v.days===30&&v.flex_daily_minor==null&&Number.isSafeInteger(v.due_minor)&&v.due_minor>=1000&&v.due_minor<=10000000&&v.renewal_minor===v.due_minor:v.price_reason==="flex"?Number.isInteger(v.days)&&v.days>=1&&v.days<=30&&Number.isInteger(v.flex_daily_minor)&&v.flex_daily_minor>=1000&&v.flex_daily_minor<=10000&&v.due_minor===v.days*v.flex_daily_minor&&v.renewal_minor===v.due_minor:[90,365].includes(v.days)&&Number.isSafeInteger(v.due_minor)&&v.due_minor>=50000&&v.due_minor<=10000000&&Number.isSafeInteger(v.renewal_minor)&&v.renewal_minor>=v.due_minor&&v.renewal_minor<=10000000&&v.flex_daily_minor==null&&["standard","personal","introductory"].includes(v.price_reason))}

export function validateQuote(v,days,kind=days<=30?"flex":"fixed"){if(!validTerms(v)||v.review_only!==true||!validId(v.quote_id)||v.days!==days||(kind==="monthly"?v.price_reason!=="monthly":kind==="flex"?v.price_reason!=="flex":kind!=="fixed"||["monthly","flex"].includes(v.price_reason)))throw Error("commercial_quote_invalid");return v}

export function validateCheckoutState(v){
 if(!v||typeof v.enabled!=="boolean"||["monthly_enabled","flex_enabled","exception_enabled"].some(flag=>v[flag]!==undefined&&typeof v[flag]!=="boolean")||!("reservation" in v))throw Error("commercial_state_invalid");
 const r=v.reservation;
 if(r!==null){
  if(!validTerms(r)||![r.id,r.quote_id,r.project_id,r.draft_id].every(validId)||!["reserved","submitted"].includes(r.status)||typeof r.can_cancel!=="boolean"||typeof r.reconciliation_required!=="boolean")throw Error("commercial_reservation_invalid");
  if(r.status==="submitted"&&(!validId(r.order_id)||!["pending","requesting","provider_unknown","created","captured_pending_fulfillment"].includes(r.order_status)))throw Error("commercial_reservation_invalid");
 }
 return v;
}

export function reservationAction(state,scope,now=Date.now()){
 const r=state?.reservation;
 if(!state)return "loading";
 if(!r)return state.enabled?"reserve":"disabled";
 if(r.project_id!==scope.projectId||r.draft_id!==scope.draftId)return "other_site";
 const enabled=state.enabled&&(r.price_reason!=="flex"||state.flex_enabled===true)&&(r.price_reason!=="exceptional"||state.exception_enabled===true)&&(r.price_reason!=="monthly"||state.monthly_enabled===true);
 if(r.status==="reserved")return !enabled?"disabled":Date.parse(r.expires_at)<=now?"expired":"checkout";
 if(r.order_status==="pending")return enabled?"checkout":"disabled";
 if(r.order_status==="created")return enabled?"check_then_resume":"recover";
 return "recover";
}

export function validateCheckoutOrder(o,r){
 if(!validTerms(r)||!o||!validId(o.orderRecordId)||typeof o.orderId!=="string"||!/^order_[A-Za-z0-9_-]{1,120}$/.test(o.orderId)||typeof o.keyId!=="string"||!/^rzp_test_[A-Za-z0-9]+$/.test(o.keyId)||o.mode!=="test"||o.projectId!==r.project_id||o.quoteId!==r.quote_id||o.reservationId!==r.id||o.amount!==r.due_minor||o.currency!==r.currency||o.durationDays!==r.days||o.planId!==(r.price_reason==="monthly"?"commercial_test_monthly":r.price_reason==="flex"?"commercial_test_flex":r.days===90?"commercial_test_90d":"commercial_test_365d")||(r.order_id&&o.orderRecordId!==r.order_id))throw Error("commercial_checkout_contract_mismatch");
 return o;
}

export function classifyReconciliation(v){if(v?.ok!==true||v.reconciled!==true)return "unknown";if(v.payment==="verified"&&v.published===true)return "verified";if(v.payment==="not_paid")return "unpaid";if(v.payment==="captured_publication_pending")return "captured";return "unknown"}

export async function submitCheckout(client,r){const {data,error}=await client.functions.invoke("create-site-test-payment-order",{body:{quoteId:r.quote_id,reservationId:r.id}});if(error)throw Error("commercial_checkout_needs_status_check");return validateCheckoutOrder(data,r)}

export async function reconcileCheckout(client,id){if(!validId(id))throw Error("commercial_order_invalid");try{const {data,error}=await client.functions.invoke("reconcile-site-test-payment-order",{body:{orderId:id}});return error?"unknown":classifyReconciliation(data)}catch{return "unknown"}}

export async function verifyCheckout(client,o,payment){
 if(payment?.razorpay_order_id!==o.orderId||typeof payment?.razorpay_payment_id!=="string"||!/^pay_[A-Za-z0-9_-]{1,120}$/.test(payment.razorpay_payment_id)||typeof payment?.razorpay_signature!=="string"||! /^[a-f0-9]{64}$/i.test(payment.razorpay_signature))return reconcileCheckout(client,o.orderRecordId);
 try{const {data,error}=await client.functions.invoke("verify-site-test-payment",{body:{orderRecordId:o.orderRecordId,paymentId:payment.razorpay_payment_id,signature:payment.razorpay_signature}});if(!error&&data?.ok===true&&data.published===true)return "verified";if(!error&&data?.payment==="captured_publication_pending")return "captured"}catch{}
 return reconcileCheckout(client,o.orderRecordId);
}

// Translate only known, server-authored business outcomes. Never display
// arbitrary provider/SQL/transport errors or suggest a second payment.
export function checkoutCustomerMessage(error){
 const code=typeof error?.message==="string"?error.message:"";
 switch(code){
  case "commercial_account_already_bound_to_site":
  case "access_account_already_bound":
    return "Your account already has a website linked to publishing access. Open that website in My Sites to renew or manage it.";
  case "commercial_existing_order_requires_resolution":
  case "commercial_existing_reservation_requires_resolution":
  case "commercial_upgrade_submission_requires_resolution":
  case "commercial_existing_upgrade_reservation_requires_resolution":
    return "You have an unfinished order. Resolve the saved payment or reservation before starting another.";
  case "commercial_quote_changed":
  case "commercial_offer_changed":
  case "Refresh the changed quote":
  case "Refresh the expired quote":
  case "commercial_reservation_expired_or_released":
    return "The price or reservation has changed. Refresh and review the current amount before paying.";
  case "commercial_quote_checkout_unavailable":
  case "monthly_checkout_unavailable":
  case "flex_checkout_unavailable":
  case "exception_checkout_unavailable":
    return "This payment option is not available for your account right now. Existing payment recovery remains available.";
  case "commercial_site_not_payable":
    return "This website is not ready for a new payment. Check your saved website, publishing access and required policy steps.";
  default:
    return "Could not confirm this action. Refreshing the saved order; do not create another payment.";
 }
}

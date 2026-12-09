import { buildCommercialTestOrderPayload } from "./commercial-test-order-payload.js";
import { createClaimedBaseOrder } from "./claimed-base-order.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROVIDER = /^order_[A-Za-z0-9_-]{1,120}$/;
const safeErrors = new Set(["commercial_quote_checkout_unavailable","flex_checkout_unavailable","monthly_checkout_unavailable","exception_checkout_unavailable","commercial_quote_changed","commercial_offer_changed","commercial_reservation_expired_or_released","commercial_existing_order_requires_resolution","commercial_existing_reservation_requires_resolution","commercial_account_already_bound_to_site","commercial_site_not_payable","account_unavailable"]);

export function isCommercialTestCheckoutEnabled({ url, flag, lane, mode, keyId }) {
  // Canonical Testing001 project only. No custom domain, embedded credentials,
  // alternate port, query string or path accepted for commercial checkout.
  return (url === "https://vctyqqzedytovfsayqae.supabase.co" || url === "https://vctyqqzedytovfsayqae.supabase.co/") &&
    flag === "true" && lane === "true" && mode === "test" &&
    typeof keyId === "string" && /^rzp_test_[A-Za-z0-9]+$/.test(keyId);
}

export function parseCommercialCheckoutRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
    Object.keys(body).length !== 2 || !Object.hasOwn(body,"quoteId") || !Object.hasOwn(body,"reservationId") ||
    typeof body.quoteId !== "string" || !UUID.test(body.quoteId) ||
    typeof body.reservationId !== "string" || !UUID.test(body.reservationId)) throw new TypeError("commercial_request_invalid");
  return {quoteId:body.quoteId,reservationId:body.reservationId};
}

export async function runCommercialTestCheckout({ request, config, userClient, admin, post }) {
  const result=(status,body)=>({status,body});
  if (!isCommercialTestCheckoutEnabled(config)) return result(503,{error:"commercial_quote_checkout_unavailable"});
  let input;
  try { input=parseCommercialCheckoutRequest(request); } catch { return result(400,{error:"commercial_request_invalid"}); }
  let order;
  try {
    const rpc=await userClient.rpc("commercial_test_submit_reservation",{p_quote:input.quoteId,p_reservation:input.reservationId});
    if (rpc.error) {
      const code=safeErrors.has(rpc.error.message)?rpc.error.message:rpc.error.code==="42501"?"site_not_available":"commercial_order_unavailable";
      return result(code==="account_unavailable"?403:code==="site_not_available"?404:code==="commercial_quote_checkout_unavailable"||code==="flex_checkout_unavailable"||code==="monthly_checkout_unavailable"||code==="exception_checkout_unavailable"||code==="commercial_order_unavailable"?503:409,{error:code});
    }
    order=rpc.data;
  } catch { return result(503,{error:"commercial_order_unavailable"}); }
  let payload;
  try {
    payload=buildCommercialTestOrderPayload(order);
    if (order.quote_id!==input.quoteId || order.reservation_id!==input.reservationId ||
      typeof order.project_id!=="string" || !UUID.test(order.project_id) ||
      order.plan_id!==(order.price_reason==="monthly"?"commercial_test_monthly":order.price_reason==="flex"?"commercial_test_flex":order.duration_days===90?"commercial_test_90d":"commercial_test_365d") ||
      !["pending","requesting","provider_unknown","created","paid","failed","captured_pending_fulfillment"].includes(order.order_status)) throw new TypeError("commercial_order_mismatch");
  } catch { return result(503,{error:"commercial_order_contract_mismatch"}); }
  const recover=(error)=>result(409,{error,orderRecordId:order.order_id,reconciliationRequired:true});
  const checkout=providerId=>result(200,{orderRecordId:order.order_id,orderId:providerId,projectId:order.project_id,quoteId:order.quote_id,reservationId:order.reservation_id,amount:order.amount_minor,currency:order.currency,planId:order.plan_id,durationDays:order.duration_days,keyId:config.keyId,mode:"test"});
  if (order.order_status==="paid") return result(409,{error:"commercial_order_already_paid",orderRecordId:order.order_id,alreadyPaid:true});
  if (order.order_status==="captured_pending_fulfillment") return recover("commercial_capture_pending_fulfillment");
  if (order.order_status==="created" && typeof order.provider_order_id==="string" && PROVIDER.test(order.provider_order_id)) return checkout(order.provider_order_id);
  if (["requesting","provider_unknown","created"].includes(order.order_status)) return recover("test_payment_order_reconciliation_pending");
  if (order.order_status!=="pending") return result(409,{error:"commercial_order_not_retryable",orderRecordId:order.order_id});
  if (order.provider_order_id!==null) return recover("test_payment_order_reconciliation_pending");
  const outcome=await createClaimedBaseOrder("test",admin,order,()=>post(payload));
  if (outcome.status!==200) return result(outcome.status,outcome.body);
  return checkout(outcome.providerId);
}

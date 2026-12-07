// Review-only core; caller must authenticate and parse the signed raw envelope first.
function single(data){return Array.isArray(data)&&data.length===1&&data[0]&&typeof data[0]==="object"?data[0]:null}
export async function processPaidOrder(rpc,event,hash){
 const reply=(status,body)=>({status,body});
 const ctx=await rpc("classify_site_live_paid_order",{p_provider_order_id:event.orderId});
 const row=single(ctx.data);
 if(ctx.error||!row||!["base","upgrade"].includes(row.lane)||typeof row.internal_order_id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.internal_order_id))return reply(503,{error:"order_lane_unresolved"});
 if(!Number.isSafeInteger(Number(row.amount_minor))||Number(row.amount_minor)!==event.amountPaise||row.currency!=="INR"||event.currency!=="INR")return reply(409,{error:"order_amount_or_currency_mismatch"});
 const upgrade=row.lane==="upgrade", idKey=upgrade?"upgrade_order_id":"order_id";
 const args={p_event_id:event.eventId,p_provider_order_id:event.orderId,p_provider_payment_id:event.paymentId,p_amount_minor:event.amountPaise,p_currency:event.currency,p_event_created_at:event.eventCreatedAt,p_payload_sha256:hash,p_verification_source:"webhook"};
 const evidence=await rpc(upgrade?"record_site_live_payment_upgrade_evidence":"record_site_live_publishing_payment_evidence",upgrade?{...args,p_upgrade_order_id:row.internal_order_id}:args);
 const ev=single(evidence.data);
 if(evidence.error||!ev||ev.recorded!==true||typeof ev.duplicate_event!=="boolean"||ev[idKey]!==row.internal_order_id)return reply(503,{error:"payment_evidence_unavailable"});
 const fulfillment=await rpc(upgrade?"fulfill_site_live_payment_upgrade_evidence":"fulfill_site_live_publishing_payment_evidence",{p_event_id:event.eventId});
 const result=single(fulfillment.data);
 if(!upgrade&&fulfillment.error?.code==="42501"&&typeof fulfillment.error.message==="string"&&fulfillment.error.message.includes("account_unavailable"))return reply(200,{ok:true,evidenceRecorded:true,fulfillmentPending:true,reason:"account_unavailable",eventId:event.eventId});
 if(fulfillment.error||!result||typeof result.applied!=="boolean"||result[idKey]!==row.internal_order_id||typeof result.project_id!=="string")return reply(503,{error:"payment_fulfillment_pending",evidenceRecorded:true,eventId:event.eventId});
 return reply(200,{ok:true,evidenceRecorded:true,fulfilled:true,lane:row.lane,alreadyFinalized:result.applied===false,duplicateEvent:ev.duplicate_event,eventId:event.eventId});
}

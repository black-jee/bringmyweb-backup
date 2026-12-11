// Bounded refund inventory, not a payout authorization or refund writer.
// Fetches only the requested payment's provider records. A stable payment total
// and exact inventory match are required even to report a complete review.
const paymentId=/^pay_[A-Za-z0-9_-]{1,120}$/;
const orderId=/^order_[A-Za-z0-9_-]{1,120}$/;
const refundId=/^rfnd_[A-Za-z0-9_-]{1,120}$/;
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000;
function paymentFacts(result,id){
 const p=result?.body;
 if(!result?.ok||p?.id!==id||p.entity!=="payment"||typeof p.order_id!=="string"||!orderId.test(p.order_id)||p.currency!=="INR"||!money(p.amount)||p.amount===0||!money(p.amount_refunded)||p.amount_refunded>p.amount||p.captured!==true||!["captured","refunded"].includes(p.status))throw Error("refund_inventory_payment_invalid");
 return {id,orderId:p.order_id,amountMinor:p.amount,refundedMinor:p.amount_refunded,status:p.status};
}
export async function discoverCommercialTestRefunds({payment,providerGet,maxPages=3,includeReceiptEvidence=false}){
 if(typeof payment!=="string"||!paymentId.test(payment)||!Number.isInteger(maxPages)||maxPages<1||maxPages>10)throw Error("refund_inventory_request_invalid");
 const first=paymentFacts(await providerGet("payments/"+payment),payment);
 const seen=new Set(),items=[];let ended=false;
 for(let page=0;page<maxPages;page++){
  const response=await providerGet("payments/"+payment+"/refunds?count=100&skip="+page*100);
  const body=response?.body;
  if(!response?.ok||body?.entity!=="collection"||!Array.isArray(body.items)||body.count!==body.items.length||body.items.length>100)throw Error("refund_inventory_page_invalid");
  for(const r of body.items){
   if(!r||r.entity!=="refund"||typeof r.id!=="string"||!refundId.test(r.id)||seen.has(r.id)||r.payment_id!==payment||r.currency!=="INR"||!money(r.amount)||r.amount===0||r.amount>first.amountMinor||!["processed","pending","failed"].includes(r.status))throw Error("refund_inventory_item_invalid");
   seen.add(r.id);items.push({id:r.id,amountMinor:r.amount,status:r.status,...(includeReceiptEvidence?{receipt:typeof r.receipt==="string"&&r.receipt.length<=40?r.receipt:null}:{})});
  }
  if(body.items.length<100){ended=true;break;}
 }
 const last=paymentFacts(await providerGet("payments/"+payment),payment);
 const stable=Object.keys(first).every(k=>first[k]===last[k]);
 const processed=items.filter(r=>r.status==="processed");
 const pending=items.filter(r=>r.status==="pending");
 const processedMinor=processed.reduce((sum,r)=>sum+r.amountMinor,0);
 if(processedMinor>first.amountMinor||processedMinor>last.amountMinor)throw Error("refund_inventory_exceeds_capture");
 // A pending refund, missing page, changing payment total or mismatched sum is
 // an unresolved review. Individual processed IDs still require independent
 // provider lookup and immutable recording through the existing adapter.
 return {payment,providerOrder:last.orderId,capturedMinor:last.amountMinor,reportedRefundedMinor:last.refundedMinor,processedMinor,processedIds:processed.map(r=>r.id),pendingCount:pending.length,
 complete:ended&&stable&&pending.length===0&&processedMinor===last.refundedMinor,payable:false,...(includeReceiptEvidence?{items,stableInventory:ended&&stable&&processedMinor===last.refundedMinor}:{})};
}

// An internal request names exactly one provider identifier. Never accept amounts,
// pagination parameters, local user IDs, credentials, or release overrides.
export function parseCommercialRefundReviewRequest(body){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==1)throw Error("invalid_refund_review_request");
 if(typeof body.refundId==="string"&&refundId.test(body.refundId))return {kind:"refund",id:body.refundId};
 if(typeof body.paymentId==="string"&&paymentId.test(body.paymentId))return {kind:"inventory",id:body.paymentId};
 throw Error("invalid_refund_review_request");
}

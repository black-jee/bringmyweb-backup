import {paymentGroup} from "./billing-history-presentation.js";

// Presentation filters only. A visible refund row is not a refund eligibility decision.
export function billingHistoryRowVisible(row,{tab="payments",filter="all",website="all",refundEvidence=false}={}){
 if(tab==="refunds"){
  return ["fulfilled","captured_pending","late_payment_review","refunded_abandoned"].includes(row.status)
   ||(refundEvidence&&["full","partial","review_required"].includes(row.refund_state));
 }
 return (website==="all"||row.project_id===website)&&(filter==="all"||paymentGroup(row)===filter);
}
export function billingHistoryNeedsAttention(rows){
 return rows.some(row=>paymentGroup(row)==="attention");
}

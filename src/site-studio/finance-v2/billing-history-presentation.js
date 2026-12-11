// Pure presentation of validated records. Never infer a capture, refund, or access entitlement.
export const paymentGroups=Object.freeze([
 {id:"attention",label:"Needs attention",description:"Resolve an existing payment before starting another checkout."},
 {id:"paid",label:"Verified payments",description:"Successful payments with confirmed publishing purchases."},
 {id:"refunds",label:"Refunds",description:"Payments with recorded refund evidence; bank credit may take longer."},
 {id:"attempts",label:"Checkout history",description:"Earlier attempts, abandoned checkouts and cancelled orders."}
]);
export function paymentGroup(row){
 if(row.refund_state==="review_required"||row.validity_review_required===true)return "attention";
 if(row.refund_state==="full"||row.status==="refunded_abandoned")return "refunds";
 if(["reserved","reconciliation_required","payment_pending","captured_pending","late_payment_review"].includes(row.status))return "attention";
 if(row.refund_state==="partial")return "refunds";
 if(row.status==="fulfilled")return "paid";
 return "attempts";
}
export function legacyPaymentGroup(row){
 if(["checking_payment","awaiting_payment","preparing","payment_review","captured_pending_fulfillment","refund_review"].includes(row.payment_status)||row.refund_review_status==="open")return "attention";
 if(["paid","historical_recorded_paid"].includes(row.payment_status))return "paid";
 return "attempts";
}
export function sortHistory(rows,field="created_at",order="newest",key="id"){
 return [...rows].sort((a,b)=>{
  const delta=Date.parse(a[field])-Date.parse(b[field]);
  return (order==="oldest"?delta:-delta)||String(a[key]).localeCompare(String(b[key]));
 });
}
export function groupHistory(rows,{filter="all",website="all",order="newest",legacy=false}={}){
 const classify=legacy?legacyPaymentGroup:paymentGroup;
 const scoped=rows.filter(r=>website==="all"||r.project_id===website);
 const groups=paymentGroups.map(g=>({...g,rows:sortHistory(scoped.filter(r=>classify(r)===g.id),legacy?"order_created_at":"created_at",order,legacy?"order_id":"id")}));
 return {count:scoped.length,groups,visible:groups.filter(g=>g.rows.length&&(filter==="all"||g.id===filter))};
}
export function paymentAmountPresentation(row,hasRefundHistory){
 if(hasRefundHistory&&row.refund_state==="review_required")return {amount:row.amount_minor,label:"Order amount · under review"};
 if(hasRefundHistory&&row.refund_state==="full")return {amount:row.refunded_minor,label:"Verified refunded amount"};
 if(hasRefundHistory&&row.refund_state==="partial")return {amount:row.net_paid_minor,label:"Net recorded payment"};
 if(row.status==="refunded_abandoned")return {amount:row.amount_minor,label:"Original order amount"};
 if(hasRefundHistory&&Number.isSafeInteger(row.captured_minor))return {amount:row.captured_minor,label:"Verified payment amount"};
 if(["fulfilled","captured_pending","late_payment_review"].includes(row.status))return {amount:row.amount_minor,label:"Recorded captured amount"};
 return {amount:row.amount_minor,label:"Order amount · payment not confirmed"};
}

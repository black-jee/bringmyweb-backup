import {refundId} from "./refund-ui-model.js";
const events=["requested","approved","rejected","processed"];
const currency=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
export function validateRefundNotifications(rows){
 if(!Array.isArray(rows)||rows.length>100)throw Error("refund_notifications_invalid");
 const seen=new Set();
 for(const r of rows){
  const key=r?.request_id+":"+r?.event;
  if(!refundId(r?.request_id)||!refundId(r.order_id)||!events.includes(r.event)||!Number.isFinite(Date.parse(r.occurred_at))||seen.has(key))throw Error("refund_notifications_invalid");
  if(r.event==="requested"?r.amount_minor!==null:r.event==="rejected"?r.amount_minor!==0:!Number.isSafeInteger(r.amount_minor)||r.amount_minor<=0)throw Error("refund_notification_amount_invalid");
  seen.add(key);
 }
 return rows;
}
export function refundNotificationCopy(event){
 switch(event.event){
 case "requested":return {title:"Refund request received",body:"We will review your request. A refund is not guaranteed."};
 case "approved":return {title:"Refund approved",body:currency(event.amount_minor)+" approved. Payment processing and verification are still pending."};
 case "rejected":return {title:"Refund request declined",body:"Open payment history to review the request or contact support."};
 case "processed":return {title:"Refund processed",body:currency(event.amount_minor)+" verified as processed. Your bank or payment provider may take additional time to credit your account."};
 default:throw Error("refund_notification_event_invalid");
 }
}

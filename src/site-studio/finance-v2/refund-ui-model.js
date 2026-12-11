export const refundReasons=Object.freeze({
 changed_mind:"Changed my mind",accidental_purchase:"Accidental purchase",duplicate_charge:"Duplicate payment",incorrect_charge:"Incorrect amount charged",service_not_delivered:"Service not delivered",technical_failure:"Website or publishing problem",legal_exception:"Consumer rights or legal issue",other:"Other issue"
});
export const refundStatuses=Object.freeze({under_review:"Under review",approved:"Approved · awaiting processing",processing:"Processing",reconciling:"Payment verified · updating records",review_required:"Needs further review",processed:"Processed",rejected:"Rejected"});
export const refundId=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const time=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const minor=v=>Number.isSafeInteger(v)&&v>=0&&v<=10000000;
export function validateRefundTracking(rows){
 if(!Array.isArray(rows)||rows.length>100)throw Error("refund_tracking_invalid");
 const ids=new Set();
 for(const r of rows){
  if(!refundId(r?.id)||ids.has(r.id)||!Object.hasOwn(refundReasons,r.reason)||!Object.hasOwn(refundStatuses,r.status)||!time(r.requested_at)||!time(r.standard_deadline)||typeof r.within_window!=="boolean"||r.within_window!==(Date.parse(r.requested_at)<=Date.parse(r.standard_deadline))||!(r.approved_minor===null||minor(r.approved_minor)))throw Error("refund_tracking_invalid");
  ids.add(r.id);
 }
 return rows;
}
export function refundRequestInput(reason,details){
 const text=typeof details==="string"?details.trim():"";
 return Object.hasOwn(refundReasons,reason)&&text.length>=5&&text.length<=2000?{reason,details:text}:null;
}
export function normalizeRefundMobile(value){
 const mobile=typeof value==="string"?value.trim().replace(/[\s()-]/g,""):"";
 return /^[+]?[0-9]{10,15}$/.test(mobile)?mobile:null;
}
export function supportRefundRequestInput(reason,details,mobile){
 const input=refundRequestInput(reason,details),normalized=normalizeRefundMobile(mobile);
 return input&&normalized?{...input,mobile:normalized}:null;
}
export function rupeesToRefundMinor(value){
 if(typeof value!=="string"||!/^\d{1,6}(?:\.\d{1,2})?$/.test(value))return null;
 const [whole,decimal=""]=value.split(".");
 const n=Number(whole)*100+Number(decimal.padEnd(2,"0"));
 return minor(n)?n:null;
}
export function refundDecisionInput(decision,amount,remaining,reason,confirmed){
 const why=typeof reason==="string"?reason.trim():"";
 const n=decision==="rejected"?0:rupeesToRefundMinor(amount);
 if(!["approved","rejected"].includes(decision)||!confirmed||!minor(remaining)||n===null||n>remaining||(decision==="approved"&&n<100)||why.length<8||why.length>1000)return null;
 return {decision,amount_minor:n,reason:why};
}
export function validateRefundOwnerRows(rows){
 if(!Array.isArray(rows)||rows.length>50)throw Error("refund_queue_invalid");
 const ids=new Set();
 for(const r of rows){
 if(!refundId(r?.id)||ids.has(r.id)||!refundId(r.order_id)||!refundId(r.project_id)||typeof r.plan_label!=="string"||typeof r.details!=="string"||r.details.length>2000||!Object.hasOwn(refundReasons,r.reason)||!Object.hasOwn(refundStatuses,r.status)||!time(r.requested_at)||!time(r.standard_deadline)||typeof r.within_window!=="boolean"||!minor(r.captured_minor)||!minor(r.remaining_minor)||r.remaining_minor>r.captured_minor||!(r.approved_minor===null||minor(r.approved_minor)))throw Error("refund_queue_invalid");
 ids.add(r.id);
 }
 return rows;
}

// The payment-history projection is authoritative. Completed request records
// also prevent a stale history snapshot from offering an exhausted balance.
export function refundRequestAvailability(order,rows){
 if(order?.refund_state==="review_required")return "review";
 if(order?.refund_state==="full")return "exhausted";
 const captured=order?.captured_minor;
 if(minor(captured)&&captured>0&&Array.isArray(rows)){
  const completed=rows.reduce((sum,r)=>sum+(r.status==="processed"&&minor(r.approved_minor)?r.approved_minor:0),0);
  if(completed>captured)return "review";
  if(completed===captured)return "exhausted";
 }
 return "available";
}

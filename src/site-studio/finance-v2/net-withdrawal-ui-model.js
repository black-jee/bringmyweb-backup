import {refundId} from "./refund-ui-model.js";
const minor=v=>Number.isSafeInteger(v)&&v>=0;
const statuses=["requested","approved","recorded","rejected"];
export const testVpa=v=>typeof v==="string"&&/^[a-z0-9._-]{2,80}@test$/.test(v);
export const netReference=v=>typeof v==="string"&&/^SIM-NET-[A-Z0-9-]{8,70}$/.test(v);
const token=v=>typeof v==="string"&&/^[a-f0-9]{32}$/.test(v);
const amounts=r=>minor(r?.gross_minor)&&minor(r?.recovery_minor)&&minor(r?.cash_minor)&&r.cash_minor>=50000&&r.gross_minor-r.recovery_minor===r.cash_minor;
const basic=r=>refundId(r?.id)&&statuses.includes(r.status)&&amounts(r);
const historical=r=>basic(r)&&Number.isFinite(Date.parse(r.requested_at))&&(r.status==="recorded"?netReference(r.reference):r.reference===null);
export function validateNetBalance(d){
 if(d?.simulation!==true||d.payable!==false||!["gross_minor","recovery_due_minor","credit_review_minor","net_minor"].every(k=>minor(d[k]))||d.net_minor!==Math.max(0,d.gross_minor-d.recovery_due_minor)||typeof d.eligible!=="boolean"||typeof d.review_required!=="boolean"||d.eligible!==(!d.review_required&&d.net_minor>=50000)||!token(d.token)||!(d.open_request===null||basic(d.open_request)&&["requested","approved"].includes(d.open_request.status))||!(d.destination===null||testVpa(d.destination?.vpa)&&["pending","approved","rejected"].includes(d.destination.status))||!Array.isArray(d.requests)||d.requests.length>100||d.requests.some(r=>!historical(r))||new Set(d.requests.map(r=>r.id)).size!==d.requests.length)throw Error("net_balance_invalid");
 return d;
}
export function validateNetOwnerQueue(rows){
 if(!Array.isArray(rows)||rows.length>50||rows.some(r=>!historical(r)||!refundId(r.affiliate_id)||!testVpa(r.destination))||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("net_queue_invalid");
 return rows;
}
export function validateNetResult(d,id,cash,status){
 if(d?.id!==id||d.cash_minor!==cash||d.status!==status||d.simulation!==true||d.payable!==false)throw Error("net_action_unconfirmed");
 return d;
}

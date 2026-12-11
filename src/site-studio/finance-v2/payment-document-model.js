import {stateLabel,cleanCustomerName} from "./customer-identity-model.js";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const date=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const minor=v=>Number.isSafeInteger(v)&&v>=0;
const ref=(v,p)=>typeof v==="string"&&new RegExp("^"+p+"_[A-Za-z0-9_-]{1,120}$").test(v);
export function validatePaymentDocuments(v,order){
 if(v===null)return null;
 if(!v||v.version!==1||v.mode!=="test"||v.document_type!=="payment_evidence"||!uuid(v.order_id)||!uuid(v.project_id)||v.order_id!==order.id||v.project_id!==order.project_id||v.reference!=="BMW-TEST-P-"+v.order_id||v.currency!=="INR"||typeof v.plan_label!=="string"||v.plan_label!==order.label||!Number.isSafeInteger(v.duration_days)||v.duration_days!==order.days||!minor(v.paid_minor)||v.paid_minor!==order.amount_minor||v.paid_minor<1000||v.paid_minor>10000000||!minor(v.regular_minor)||v.regular_minor<v.paid_minor||v.regular_minor>10000000||!ref(v.provider_payment_reference,"pay")||!date(v.provider_created_at)||!date(v.recorded_at)||!Array.isArray(v.refunds)||v.refunds.length>100||!minor(v.refunded_minor)||!minor(v.net_paid_minor))throw Error("payment_document_invalid");
 if(v.billing!==null&&(!v.billing||cleanCustomerName(v.billing.billing_name)!==v.billing.billing_name||v.billing.country_code!=="IN"||!stateLabel(v.billing.state_code)||typeof v.billing.verified_email!=="string"||v.billing.verified_email.length>320||!v.billing.verified_email.includes("@")))throw Error("payment_document_billing_invalid");
 let sum=0;const seen=new Set();
 for(const r of v.refunds){if(!r||!ref(r.provider_refund_reference,"rfnd")||r.reference!=="BMW-TEST-R-"+r.provider_refund_reference||seen.has(r.reference)||!minor(r.amount_minor)||r.amount_minor===0||!date(r.provider_created_at)||!date(r.recorded_at))throw Error("payment_document_refund_invalid");seen.add(r.reference);sum+=r.amount_minor;}
 if(sum>v.paid_minor||sum!==v.refunded_minor||v.net_paid_minor!==v.paid_minor-sum)throw Error("payment_document_balance_invalid");
 return v;
}
const money=n=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const time=v=>new Date(v).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST";
const escape=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Plain static HTML, no scripts, links, remote fonts, images or network access.
export function printablePaymentDocument(v,refundReference=null){
 const refund=refundReference===null?null:v.refunds.find(r=>r.reference===refundReference);
 if(refundReference!==null&&!refund)throw Error("unknown_refund_document");
 const title=refund?"Refund acknowledgement":"Payment receipt";
 const reference=refund?refund.reference:v.reference;
 const lines=[
 ["Document reference",reference],
 ...(refund?[["Original payment receipt",v.reference]]:[]),
 ["Billing name",v.billing?.billing_name??"Not recorded at purchase"],
 ["Billing location",v.billing?stateLabel(v.billing.state_code)+", India":"Not recorded at purchase"],
 ["Billing email",v.billing?.verified_email??"Not recorded at purchase"],
 ["Plan",v.plan_label],["Purchased duration",v.duration_days+" days"],
 ["Payment reference",v.provider_payment_reference],
 ...(refund?[["Refund reference",refund.provider_refund_reference],["Provider refund date",time(refund.provider_created_at)],["Refund evidence recorded",time(refund.recorded_at)],["Verified refund amount",money(refund.amount_minor)]]:[["Provider payment date",time(v.provider_created_at)],["Capture evidence recorded",time(v.recorded_at)],["Original listed price",money(v.regular_minor)],["Discount",money(v.regular_minor-v.paid_minor)],["Verified amount paid",money(v.paid_minor)]])
 ];
 return {filename:reference+".html",html:'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>'+escape(title)+'</title><style>body{font:15px system-ui,sans-serif;color:#28233f;margin:36px auto;max-width:680px;padding:0 18px}h1{font-size:26px;margin:12px 0}header{border-bottom:2px solid #51449b;padding-bottom:16px}strong.brand{font-size:24px;color:#51449b}.warning{font-weight:bold;color:#79500b}dl{display:grid;grid-template-columns:minmax(100px,1fr) minmax(0,2fr);gap:12px 16px;padding:18px 0}dt{color:#655e77}dd{margin:0;overflow-wrap:anywhere}footer{border-top:1px solid #ddd;padding-top:16px;font-size:13px;line-height:1.5}@media print{body{margin:0;max-width:none}}</style></head><body><header><strong class="brand">BringMyWeb.</strong><h1>'+escape(title)+'</h1><p class="warning">TEST MODE — NOT A TAX INVOICE OR CREDIT NOTE</p></header><dl>'+lines.map(([k,x])=>'<dt>'+escape(k)+'</dt><dd>'+escape(x)+'</dd>').join("")+'</dl><footer>'+escape(refund?"Provider refund evidence has been recorded. Bank credit timing may differ.":"This records verified payment capture only. It does not establish current publishing validity. Refund evidence, when available, is documented separately.")+' No real money is charged in Test Mode.</footer></body></html>'};
}

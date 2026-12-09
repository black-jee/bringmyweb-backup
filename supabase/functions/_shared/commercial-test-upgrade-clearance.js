// Read-only candidate for trusted Test Mode upgrade clearance.
// Inputs MUST come from immutable database evidence, never a customer request.
// No settlement, capture, refund, clearance recording, or order creation.
import {discoverCommercialTestRefunds} from "./commercial-test-refund-discovery.js";
const pay=/^pay_[A-Za-z0-9_-]{1,120}$/;
const order=/^order_[A-Za-z0-9_-]{1,120}$/;
const dispute=/^disp_[A-Za-z0-9_-]{1,120}$/;
const minor=n=>Number.isSafeInteger(n)&&n>=1&&n<=10000000;
const time=n=>Number.isSafeInteger(n)&&n>0;
const str=(v,re)=>typeof v==="string"&&re.test(v);
const statusSet=new Set(["open","under_review","won","lost","closed"]);
const fail=()=>{throw Error("commercial_upgrade_provider_review_required");};

function capturedFacts(response,expected,now){
 const p=response?.body;
 if(response?.ok!==true||p?.entity!=="payment"||p.id!==expected.provider_payment_id||p.order_id!==expected.provider_order_id||p.amount!==expected.captured_minor||
 p.currency!=="INR"||p.captured!==true||p.status!=="captured"||p.amount_refunded!==0||p.refund_status!==null||!time(p.created_at)||p.created_at*1000>now)fail();
 return {id:p.id,order_id:p.order_id,amount:p.amount,currency:p.currency,created_at:p.created_at,status:p.status,captured:p.captured,amount_refunded:p.amount_refunded,refund_status:p.refund_status};
}
async function paymentReview(providerGet,e,now){
 const first=capturedFacts(await providerGet("payments/"+e.provider_payment_id),e,now());
 const response=await providerGet("orders/"+e.provider_order_id);
 const o=response?.body;
 if(response?.ok!==true||o?.entity!=="order"||o.id!==e.provider_order_id||o.currency!=="INR"||o.status!=="paid"||o.amount!==e.captured_minor||o.amount_paid!==e.captured_minor||o.amount_due!==0||!time(o.created_at)||o.created_at>first.created_at)fail();
 // Require exactly one captured payment on the order, and reject incomplete
 // collection boundaries. The documented endpoint may return only a default page.
 const list=await providerGet("orders/"+e.provider_order_id+"/payments");
 const b=list?.body;
 // Deliberately accept only a single returned attempt and matching order.attempts.
 // Multiple attempts require manual reconciliation until pagination is supported.
 if(list?.ok!==true||b?.entity!=="collection"||b.count!==1||!Array.isArray(b.items)||b.items.length!==1||o.attempts!==1)fail();
 const linked=capturedFacts({ok:true,body:b.items[0]},e,now());
 if(JSON.stringify(linked)!==JSON.stringify(first))fail();
 const refunds=await discoverCommercialTestRefunds({payment:e.provider_payment_id,providerGet,maxPages:3});
 if(!refunds.complete||refunds.providerOrder!==e.provider_order_id||refunds.capturedMinor!==e.captured_minor||refunds.reportedRefundedMinor!==0||refunds.processedMinor!==0||refunds.pendingCount!==0)fail();
 const last=capturedFacts(await providerGet("payments/"+e.provider_payment_id),e,now());
 if(JSON.stringify(first)!==JSON.stringify(last))fail();
 return {provider_order_id:e.provider_order_id,provider_payment_id:e.provider_payment_id,captured_minor:e.captured_minor,currency:"INR",mode:"test",refunded_minor:0,pending_refunds:0,open_disputes:0,refund_inventory_complete:true,dispute_inventory_complete:true};
}
async function disputeSweep(providerGet,targets,maxPages,now){
 const seen=new Set();const inventory=[];let ended=false;
 for(let page=0;page<maxPages;page++){
  const r=await providerGet("disputes?count=100&skip="+page*100),b=r?.body;
  if(r?.ok!==true||b?.entity!=="collection"||!Array.isArray(b.items)||b.count!==b.items.length||b.items.length>100)fail();
  for(const d of b.items){
   // Retain only non-sensitive identity/state for stability checks, not documents.
   if(d?.entity!=="dispute"||!str(d.id,dispute)||seen.has(d.id)||!str(d.payment_id,pay)||!statusSet.has(d.status)||!time(d.created_at)||d.created_at*1000>now())fail();
   seen.add(d.id);
   // Any dispute on a source/capture, including closed, won or lost, requires
   // manual review. Zero open disputes alone is not proof of no financial loss.
   if(targets.has(d.payment_id))fail();
   inventory.push([d.id,d.payment_id,d.status,d.created_at]);
  }
  if(b.items.length<100){ended=true;break;}
 }
 if(!ended)fail();
 return JSON.stringify(inventory.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0));
}

export async function reviewCommercialUpgradeProvider({mode,expectedPayments,providerGet,maxDisputePages=3,now=Date.now}){
 if(mode!=="test"||typeof providerGet!=="function"||typeof now!=="function"||!Array.isArray(expectedPayments)||expectedPayments.length<2||expectedPayments.length>33||
 !Number.isInteger(maxDisputePages)||maxDisputePages<1||maxDisputePages>10)throw Error("commercial_upgrade_provider_request_invalid");
 const payments=new Set(),orders=new Set();
 for(const e of expectedPayments){
  if(!e||!str(e.provider_payment_id,pay)||!str(e.provider_order_id,order)||!minor(e.captured_minor)||e.currency!=="INR"||payments.has(e.provider_payment_id)||orders.has(e.provider_order_id))throw Error("commercial_upgrade_provider_request_invalid");
  payments.add(e.provider_payment_id);orders.add(e.provider_order_id);
 }
 const started=now();if(!Number.isFinite(started))fail();
 const checkDeadline=()=>{const t=now();if(!Number.isFinite(t)||t<started||t-started>90000)fail();};
 const read=async path=>{checkDeadline();const response=await providerGet(path);checkDeadline();return response;};
 const before=await disputeSweep(read,payments,maxDisputePages,now);
 const facts=[];
 for(const e of expectedPayments)facts.push(await paymentReview(read,e,now));
 const after=await disputeSweep(read,payments,maxDisputePages,now);
 if(before!==after)fail();
 // Re-read every capture after the second dispute sweep, rather than assuming
 // an earlier successful read is current. Still not a provider-atomic snapshot.
 for(const e of expectedPayments)capturedFacts(await read("payments/"+e.provider_payment_id),e,now());
 const finished=now();if(!Number.isFinite(finished)||finished<started||finished-started>90000)fail();
 facts.sort((a,b)=>a.provider_payment_id<b.provider_payment_id?-1:a.provider_payment_id>b.provider_payment_id?1:0);
 return {review_complete:true,verified_at:new Date(finished).toISOString(),facts,settlement_authorized:false,clearance_recorded:false,requires_atomic_database_revalidation:true};
}

import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {verifyLegacyFixedPayment} from "../../supabase/functions/_shared/finance-v2-legacy-verifier.mjs";
import {runFinanceV2Provider,parseFinanceV2Request,checkFinanceV2LegacyReadiness,enableFinanceV2GlobalCheckout} from "../../supabase/functions/_shared/finance-v2-provider.mjs";
const id="00000000-0000-4000-8000-000000000001",actor="00000000-0000-4000-8000-000000000002",receipt="fv2_"+id.replaceAll("-",""),keySecret="fixture_only";
const config={url:"https://vctyqqzedytovfsayqae.supabase.co",mode:"test",lane:"true",keyId:"rzp_test_fixture",keySecret,submitFlag:"true"};
const base={order_id:id,payment_mode:"test",currency:"INR",amount_minor:25000,receipt,status:"requesting",provider_order_id:null,claimed:true,project_id:"00000000-0000-4000-8000-000000000003"};
const provider={id:"order_fixture",receipt,amount:25000,currency:"INR",status:"created",amount_paid:0,amount_due:25000,attempts:0};
const payment={id:"pay_fixture",order_id:provider.id,amount:25000,currency:"INR",status:"captured",captured:true,created_at:1796889600,amount_refunded:0,refund_status:null};
function fixture(overrides={}){
 const calls=[],requests=[];
 const admin={async rpc(name,args){calls.push({name,args});if(name==="finance_v2_legacy_provider_anchor")return overrides.anchorResult||{data:{required:false}};if(name==="finance_v2_legacy_provider_observe")return overrides.observationResult||{data:id};if(name==="finance_v2_claim_provider")return {data:{...base,...overrides.claim}};if(name==="finance_v2_record_capture")return {data:{recorded:true,publication_pending:true}};if(name==="finance_v2_ingest_processed_refund")return {data:{recorded:true,duplicate:false,order_id:id}};if(name==="finance_v2_fulfill")return overrides.fulfillment||{error:{message:"finance_v2_fulfillment_closed"}};return {data:true};}};
 const userClient={async rpc(name,args){calls.push({name,args});return {data:{...base,status:"created",provider_order_id:provider.id,...overrides.context}};}};
 const request=async(path,method,body)=>{requests.push({path,method,body});if(overrides.request)return overrides.request(path,method,body);if(method==="POST")return {ok:true,body:provider};if(path.endsWith("/payments"))return {ok:true,body:{count:1,items:[payment]}};if(path.startsWith("payments/"))return {ok:true,body:payment};return {ok:true,body:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}};};
 return {calls,requests,run:(body={action:"submit",orderRecordId:id},cfg=config)=>runFinanceV2Provider({body,actor,config:cfg,userClient,admin,request})};
}
test("request rejects browser-supplied prices and unknown fields",()=>{assert.throws(()=>parseFinanceV2Request({action:"submit",orderRecordId:id,amount:1}));});
test("wrong project, Live Mode and disabled flag never reach provider",async()=>{for(const cfg of [{...config,url:"https://other.supabase.co"},{...config,mode:"live"},{...config,submitFlag:"false"}]){const f=fixture();assert.equal((await f.run(undefined,cfg)).status,503);assert.equal(f.calls.length,0);assert.equal(f.requests.length,0);}});
test("submission claims once and uses exact frozen amount and receipt",async()=>{const f=fixture();const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.amount,25000);assert.deepEqual(f.requests,[{path:"orders",method:"POST",body:{amount:25000,currency:"INR",receipt,partial_payment:false}}]);assert.deepEqual(f.calls.map(x=>x.name),["finance_v2_legacy_provider_anchor","finance_v2_claim_provider","finance_v2_attach_provider"]);});
test("existing or uncertain claim never posts a second order",async()=>{for(const status of ["requesting","provider_unknown","created","captured"]){const f=fixture({claim:{claimed:false,status}});assert.equal((await f.run()).status,409);assert.equal(f.requests.length,0);}});
test("provider timeout and mismatched amount are retained as uncertainty",async()=>{for(const request of [()=>{throw Error("timeout");},()=>({ok:true,body:{...provider,amount:1}})]){const f=fixture({request});assert.equal((await f.run()).status,409);assert.equal(f.calls.at(-1).name,"finance_v2_provider_unknown");}});
test("invalid signature does not read provider or persist evidence",async()=>{const f=fixture();assert.equal((await f.run({action:"verify",orderRecordId:id,paymentId:payment.id,signature:"a".repeat(64)})).status,401);assert.equal(f.requests.length,0);});
test("signed exact captured payment records evidence without publication claim",async()=>{const f=fixture();const signature=createHmac("sha256",keySecret).update(provider.id+"|"+payment.id).digest("hex");const r=await f.run({action:"verify",orderRecordId:id,paymentId:payment.id,signature});assert.equal(r.status,202);assert.equal(r.body.status,"captured_publication_pending");assert.equal(f.calls.at(-3).name,"finance_v2_record_capture");assert.equal(f.calls.at(-3).args.p_amount,25000);assert.equal(f.calls.at(-1).name,"finance_v2_fulfill");assert.equal(r.body.published,undefined);});
test("check recovers exact capture without callback or duplicate provider POST",async()=>{const f=fixture();assert.equal((await f.run({action:"check",orderRecordId:id})).status,202);assert.ok(f.requests.every(r=>r.method==="GET"));});
test("incorrect amount, partial payment, duplicate captures or unknown order do not record evidence",async()=>{for(const request of [(path)=>({ok:true,body:{...provider,status:"paid",amount_paid:1,amount_due:24999}}),(path)=>path.endsWith("/payments")?{ok:true,body:{count:2,items:[payment,{...payment,id:"pay_other"}]}}:{ok:true,body:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}},(path)=>path.endsWith("/payments")?{ok:true,body:{count:1,items:[{...payment,amount:1}]}}:{ok:true,body:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}}]){const f=fixture({request});assert.equal((await f.run({action:"check",orderRecordId:id})).status,409);assert.ok(!f.calls.some(c=>c.name==="finance_v2_record_capture"));}});
test("unpaid order is identified without initiating another provider order",async()=>{const f=fixture({request:path=>({ok:true,body:path.endsWith("/payments")?{count:0,items:[]}:provider})});const result=await f.run({action:"check",orderRecordId:id});assert.equal(result.body.status,"not_paid");assert.equal(result.body.sameOrder,true);assert.ok(f.requests.every(r=>r.method==="GET"));});

test("verified capture is committed before exact fulfillment response",async()=>{
 const f=fixture({fulfillment:{data:{applied:true,order_id:id,project_id:base.project_id,expires_at:"2027-01-24T00:00:00.000Z"}}});
 const r=await f.run({action:"check",orderRecordId:id});assert.equal(r.status,200);assert.equal(r.body.status,"fulfilled");assert.equal(r.body.evidenceRecorded,true);assert.equal(r.body.alreadyFinalized,false);assert.deepEqual(f.calls.slice(-3).map(x=>x.name),["finance_v2_record_capture","finance_v2_legacy_provider_anchor","finance_v2_fulfill"]);
});
test("malformed fulfillment or another project cannot claim successful fulfillment",async()=>{
 const f=fixture({fulfillment:{data:{applied:true,order_id:id,project_id:actor,expires_at:"2027-01-24T00:00:00.000Z"}}});const r=await f.run({action:"check",orderRecordId:id});assert.equal(r.status,202);assert.equal(r.body.status,"captured_publication_pending");
});

const unpaid=path=>({ok:true,body:path.endsWith("/payments")?{count:0,items:[]}:provider});
test("resume reopens only the same provider order after fresh server eligibility and complete attempt check",async()=>{
 const f=fixture({context:{resume_allowed:true},request:unpaid});const r=await f.run({action:"resume",orderRecordId:id});assert.equal(r.status,200);assert.equal(r.body.orderId,provider.id);assert.equal(r.body.amount,25000);assert.ok(f.requests.every(r=>r.method==="GET"));assert.ok(!f.calls.some(x=>x.name==="finance_v2_claim_provider"));
});
test("closed resume cannot access provider",async()=>{const f=fixture({context:{resume_allowed:false},request:unpaid});assert.equal((await f.run({action:"resume",orderRecordId:id})).status,503);assert.equal(f.requests.length,0);});
test("authorized or incomplete attempt list blocks resumption",async()=>{for(const items of [[{...payment,status:"authorized",captured:false}],[]]){const f=fixture({context:{resume_allowed:true},request:path=>({ok:true,body:path.endsWith("/payments")?{count:items.length,items}:{...provider,attempts:1}})});assert.equal((await f.run({action:"resume",orderRecordId:id})).status,409);assert.ok(f.requests.every(x=>x.method==="GET"));}});
test("unknown order can be located by exact receipt without another POST",async()=>{const f=fixture({context:{status:"provider_unknown",provider_order_id:null,resume_allowed:true},request:path=>({ok:true,body:path.includes("receipt=")?{count:1,items:[provider]}:path.endsWith("/payments")?{count:0,items:[]}:provider})});const r=await f.run({action:"check",orderRecordId:id});assert.equal(r.body.resumeAllowed,true);assert.equal(f.calls.filter(x=>x.name==="finance_v2_attach_provider").length,1);assert.ok(f.requests.every(x=>x.method==="GET"));});
test("absent, duplicate or mismatched receipt match never creates or attaches a new provider order",async()=>{for(const items of [[],[provider,provider],[{...provider,amount:1}],[{...provider,receipt:"wrong"}]]){const f=fixture({context:{status:"provider_unknown",provider_order_id:null},request:()=>({ok:true,body:{count:items.length,items}})});assert.equal((await f.run({action:"check",orderRecordId:id})).status,409);assert.equal(f.requests.length,1);assert.ok(!f.calls.some(x=>x.name==="finance_v2_attach_provider"));}});
test("refund evidence prevents automatic fulfillment while capture evidence is retained",async()=>{const f=fixture({request:path=>({ok:true,body:path.endsWith("/payments")?{count:1,items:[{...payment,amount_refunded:100,refund_status:"partial"}]}:path.startsWith("payments/")?{...payment,amount_refunded:100,refund_status:"partial"}:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}})});assert.equal((await f.run({action:"check",orderRecordId:id})).status,202);assert.ok(f.calls.some(x=>x.name==="finance_v2_record_capture"));assert.ok(!f.calls.some(x=>x.name==="finance_v2_fulfill"));});

const legacyProject=base.project_id;
const legacyAnchor={account_id:actor,project_id:legacyProject,source_order_id:id,first_purchase_order_id:id,source_kind:"fixed_purchase",pricing_version:"dimw-test-one-time-v1",package_id:"tpl_biostudio_v1",currency:"INR",amount_minor:30000,provider_amount_minor:30000,provider_order_id:"order_legacy",provider_payment_id:"pay_legacy",provider_receipt:"legacy_receipt",source_paid_at:"2026-12-01T00:00:00Z",starts_at:"2026-12-01T00:00:00Z",expires_at:"2026-12-31T00:00:00Z"};
function legacyFixture({anchor=legacyAnchor,configOverride={},actorOverride=actor,projectOverride=legacyProject,alter=(path,body)=>body}={}){
 const calls=[];
 const order={id:anchor.provider_order_id,receipt:anchor.provider_receipt,currency:"INR",amount:anchor.provider_amount_minor,amount_paid:anchor.provider_amount_minor,amount_due:0,status:"paid",attempts:2};
 const paid={id:anchor.provider_payment_id,order_id:order.id,currency:"INR",amount:anchor.provider_amount_minor,status:"captured",captured:true,created_at:Math.floor(Date.parse(anchor.source_paid_at)/1000),amount_refunded:0,refund_status:null};
 const failed={id:"pay_failed",order_id:order.id,status:"failed",captured:false};
 return {calls,run:()=>verifyLegacyFixedPayment({anchor,actor:actorOverride,project:projectOverride,config:{...config,...configOverride},request:async(path,method)=>{calls.push({path,method});const value=path.endsWith("/payments")?{count:2,items:[paid,failed]}:path.startsWith("payments/")?paid:order;return {ok:true,body:alter(path,structuredClone(value))};}})};
}
test("legacy verification matches exact capture without payment mutation",async()=>{
 const f=legacyFixture(),r=await f.run();
 assert.equal(r.status,"capture_matched");assert.equal(r.capturedMinor,30000);assert.match(r.evidenceHash,/^[0-9a-f]{64}$/);
 assert.equal(f.calls.length,3);assert.ok(f.calls.every(c=>c.method==="GET"));assert.equal(r.published,undefined);
});
test("legacy upgrade verifies captured difference not advertised plan amount",async()=>{
 const f=legacyFixture({anchor:{...legacyAnchor,source_kind:"fixed_upgrade",amount_minor:70000,provider_amount_minor:45000}});
 const r=await f.run();assert.equal(r.status,"capture_matched");assert.equal(r.capturedMinor,45000);
});
test("legacy verification denies wrong identity, environment and inconsistent source amount before provider calls",async()=>{
 for(const opts of [{actorOverride:id},{projectOverride:id},{configOverride:{mode:"live"}},{configOverride:{url:"https://production.supabase.co"}},{configOverride:{lane:"false"}},{anchor:{...legacyAnchor,provider_order_id:"../payments"}},{anchor:{...legacyAnchor,provider_amount_minor:1}},{anchor:{...legacyAnchor,source_kind:"fixed_upgrade",provider_amount_minor:40000}},{anchor:{...legacyAnchor,expires_at:"2026-11-30T00:00:00Z"}}]){
  const f=legacyFixture(opts);assert.equal((await f.run()).status,"review_required");assert.equal(f.calls.length,0);
 }
});
test("legacy verification rejects order mismatch, unpaid balances and refunds",async()=>{
 for(const alter of [(p,b)=>p==="orders/order_legacy"?{...b,receipt:"wrong"}:b,(p,b)=>p==="orders/order_legacy"?{...b,amount_due:1}:b,(p,b)=>p==="orders/order_legacy"?{...b,amount_paid:1}:b,(p,b)=>p==="payments/pay_legacy"?{...b,amount_refunded:100}:b,(p,b)=>p==="payments/pay_legacy"?{...b,refund_status:"partial"}:b,(p,b)=>p==="payments/pay_legacy"?{...b,amount_refunded:undefined}:b,(p,b)=>p==="payments/pay_legacy"?{...b,created_at:b.created_at+1}:b]){
  const f=legacyFixture({alter});assert.equal((await f.run()).status,"review_required");
 }
});
test("legacy verification rejects incomplete or competing payment attempts",async()=>{
 for(const alter of [(p,b)=>p.endsWith("/payments")?{...b,count:1}:b,(p,b)=>p.endsWith("/payments")?{count:1,items:[b.items[0]]}:b,(p,b)=>p.endsWith("/payments")?{...b,items:[b.items[0],b.items[0]]}:b,(p,b)=>p.endsWith("/payments")?{...b,items:[b.items[0],{...b.items[1],status:"authorized"}]}:b,(p,b)=>p.endsWith("/payments")?{...b,items:[{...b.items[0],amount_refunded:100},b.items[1]]}:b]){
  const f=legacyFixture({alter});assert.equal((await f.run()).status,"review_required");
 }
});
test("legacy verification converts provider errors to review, never a successful entitlement",async()=>{
 const f=legacyFixture({alter:()=>{throw Error("provider timeout");}});assert.deepEqual(await f.run(),{status:"review_required"});
});

test("paid order requires complete matching collection even for a valid callback",async()=>{
 const signature=createHmac("sha256",keySecret).update(provider.id+"|"+payment.id).digest("hex");
 for(const items of [[],[{...payment,id:"pay_other"}],[payment,{...payment,id:"pay_duplicate"}]]){
  const f=fixture({request:path=>({ok:true,body:path.endsWith("/payments")?{count:items.length,items}:path.startsWith("payments/")?payment:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}})});
  assert.equal((await f.run({action:"verify",orderRecordId:id,paymentId:payment.id,signature})).status,409);
  assert.ok(!f.calls.some(c=>c.name==="finance_v2_record_capture"));
 }
});
test("missing refund status or inconsistent attempts cannot grant publishing",async()=>{
 for(const capture of [{...payment,refund_status:undefined},{...payment,amount_refunded:100}]){
  const f=fixture({request:path=>({ok:true,body:path.endsWith("/payments")?{count:1,items:[capture]}:path.startsWith("payments/")?payment:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}})});
  assert.equal((await f.run({action:"check",orderRecordId:id})).status,202);
  assert.ok(f.calls.some(c=>c.name==="finance_v2_record_capture"));assert.ok(!f.calls.some(c=>c.name==="finance_v2_fulfill"));
 }
});
test("inconsistent individual payment GET does not record capture",async()=>{
 const f=fixture({request:path=>({ok:true,body:path.endsWith("/payments")?{count:1,items:[payment]}:path.startsWith("payments/")?{...payment,created_at:payment.created_at+1}:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}})});
 assert.equal((await f.run({action:"check",orderRecordId:id})).status,409);
 assert.ok(!f.calls.some(c=>c.name==="finance_v2_record_capture"));
});

test("reported partial refund persists review before independent refund inventory and ledger write",async()=>{
 const refunded={...payment,entity:"payment",amount_refunded:100,refund_status:"partial"};
 const refund={id:"rfnd_fixture",entity:"refund",payment_id:payment.id,currency:"INR",amount:100,status:"processed",created_at:1796889601};
 const f=fixture({request:path=>({ok:true,body:path.startsWith("refunds/")?refund:path.includes("/refunds?")?{entity:"collection",count:1,items:[refund]}:path.endsWith("/payments")?{count:1,items:[refunded]}:path.startsWith("payments/")?refunded:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}})});
 const r=await f.run({action:"check",orderRecordId:id});
 assert.equal(r.status,202);
 const names=f.calls.map(c=>c.name);
 assert.ok(names.indexOf("finance_v2_record_capture")<names.indexOf("finance_v2_record_provider_review"));
 assert.ok(names.indexOf("finance_v2_record_provider_review")<names.indexOf("finance_v2_ingest_processed_refund"));
 const evidence=f.calls.find(c=>c.name==="finance_v2_ingest_processed_refund").args;
 assert.equal(evidence.p_amount,100);assert.equal(evidence.p_order,id);assert.equal(evidence.p_payment,payment.id);assert.match(evidence.p_hash,/^[0-9a-f]{64}$/);
 assert.ok(!names.includes("finance_v2_fulfill"));assert.ok(f.requests.every(r=>r.method==="GET"));
});
test("missing refund fields create a persistent review even without refund inventory",async()=>{
 const unknown={...payment,refund_status:undefined};
 const f=fixture({request:path=>({ok:true,body:path.endsWith("/payments")?{count:1,items:[unknown]}:path.startsWith("payments/")?unknown:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}})});
 const r=await f.run({action:"check",orderRecordId:id});assert.equal(r.status,202);
 assert.equal(f.calls.find(c=>c.name==="finance_v2_record_provider_review").args.p_reason,"refund_status_unconfirmed");
 assert.ok(!f.calls.some(c=>c.name==="finance_v2_fulfill"));
});

function renewalFixture({refund=false,observationResult,anchorResult,fulfillment,unpaid=false}={}){
 const oldPayment={id:legacyAnchor.provider_payment_id,order_id:legacyAnchor.provider_order_id,currency:"INR",amount:30000,status:"captured",captured:true,created_at:Math.floor(Date.parse(legacyAnchor.source_paid_at)/1000),amount_refunded:refund?100:0,refund_status:refund?"partial":null};
 const oldOrder={id:legacyAnchor.provider_order_id,receipt:legacyAnchor.provider_receipt,currency:"INR",amount:30000,amount_paid:30000,amount_due:0,status:"paid",attempts:1};
 return fixture({anchorResult:anchorResult||{data:{required:true,anchor:legacyAnchor}},observationResult,fulfillment,context:{resume_allowed:true},request:(path,method)=>{
  if(path==="orders/order_legacy")return {ok:true,body:oldOrder};
  if(path==="payments/pay_legacy")return {ok:true,body:oldPayment};
  if(path==="orders/order_legacy/payments")return {ok:true,body:{count:1,items:[oldPayment]}};
  if(method==="POST")return {ok:true,body:provider};
  if(path.endsWith("/payments"))return {ok:true,body:unpaid?{count:0,items:[]}:{count:1,items:[payment]}};
  if(path.startsWith("payments/"))return {ok:true,body:payment};
  return {ok:true,body:unpaid?provider:{...provider,status:"paid",amount_paid:25000,amount_due:0,attempts:1}};
 }});
}
test("legacy renewal verifies original exact payment before new provider order",async()=>{
 const f=renewalFixture(),r=await f.run();assert.equal(r.status,200);
 assert.deepEqual(f.requests.map(x=>x.method),["GET","GET","GET","POST"]);
 const names=f.calls.map(x=>x.name);assert.ok(names.indexOf("finance_v2_legacy_provider_observe")<names.indexOf("finance_v2_claim_provider"));
 assert.equal(f.calls.find(x=>x.name==="finance_v2_legacy_provider_observe").args.p_provider_payment,"pay_legacy");
});
test("unverified historical payment or unavailable proof never creates a new provider order",async()=>{
 for(const opts of [{refund:true},{observationResult:{error:{code:"55000"}}},{anchorResult:{data:{required:true,anchor:{...legacyAnchor,account_id:id}}}},{anchorResult:{error:{code:"42883"}}}]){
  const f=renewalFixture(opts);assert.equal((await f.run()).status,409);assert.ok(f.requests.every(x=>x.method==="GET"));assert.ok(!f.calls.some(x=>x.name==="finance_v2_claim_provider"));
 }
});
test("renewal resume checks fresh historical proof before returning checkout",async()=>{
 const f=renewalFixture({refund:true,unpaid:true});
 assert.equal((await f.run({action:"resume",orderRecordId:id})).status,409);
 assert.ok(f.requests.every(x=>x.method==="GET"));
});
test("historical mismatch after capture retains new payment evidence and blocks fulfillment",async()=>{
 const f=renewalFixture({refund:true});const r=await f.run({action:"check",orderRecordId:id});
 assert.equal(r.status,202);assert.equal(r.body.evidenceRecorded,true);
 assert.ok(f.calls.some(x=>x.name==="finance_v2_record_capture"));assert.ok(!f.calls.some(x=>x.name==="finance_v2_fulfill"));
});
test("historical proof refreshed after new capture before settlement",async()=>{
 const f=renewalFixture({fulfillment:{data:{applied:true,order_id:id,project_id:legacyProject,expires_at:"2027-01-24T00:00:00.000Z"}}});
 const r=await f.run({action:"check",orderRecordId:id});assert.equal(r.status,200);
 assert.deepEqual(f.calls.slice(-4).map(x=>x.name),["finance_v2_record_capture","finance_v2_legacy_provider_anchor","finance_v2_legacy_provider_observe","finance_v2_fulfill"]);
});

test("owner historical diagnostic uses exact installed Test Mode transport without returning payment identifiers",async()=>{
 const calls=[],requests=[];
 const oldPayment={id:legacyAnchor.provider_payment_id,order_id:legacyAnchor.provider_order_id,currency:"INR",amount:30000,status:"captured",captured:true,created_at:Math.floor(Date.parse(legacyAnchor.source_paid_at)/1000),amount_refunded:0,refund_status:null};
 const oldOrder={id:legacyAnchor.provider_order_id,receipt:legacyAnchor.provider_receipt,currency:"INR",amount:30000,amount_paid:30000,amount_due:0,status:"paid",attempts:1};
 const r=await checkFinanceV2LegacyReadiness({email:"TEST@example.invalid",config:{...config,submitFlag:"false"},userClient:{async rpc(name,args){calls.push({name,args});return {data:{account_id:actor}};}},admin:{async rpc(name,args){calls.push({name,args});return {data:{status:"local_match",anchor:legacyAnchor,enabled_plans:0}};}},request:async(path,method)=>{requests.push({path,method});return {ok:true,body:path.endsWith("/payments")?{count:1,items:[oldPayment]}:path.startsWith("payments/")?oldPayment:oldOrder};}});
 assert.equal(r.status,200);assert.equal(r.body.status,"verified");assert.equal(r.body.enabledPlans,0);assert.equal(r.body.checkoutSwitch,false);assert.equal(r.body.readOnly,true);
 assert.deepEqual(calls.map(c=>c.name),["finance_v2_owner_offer_recipient","finance_v2_legacy_readiness_anchor"]);assert.equal(calls[0].args.p_email,"test@example.invalid");assert.ok(requests.every(x=>x.method==="GET"));assert.equal(requests.length,3);assert.doesNotMatch(JSON.stringify(r.body),/pay_legacy|order_legacy|legacy_receipt/);
});
test("owner diagnostic denies missing owner assurance before privileged lookup",async()=>{
 const r=await checkFinanceV2LegacyReadiness({email:"test@example.invalid",config,userClient:{async rpc(){return {error:{code:"42501"}};}},admin:{rpc(){throw Error("must not call");}},request(){throw Error("must not call");}});
 assert.equal(r.status,403);assert.equal(r.body.status,"owner_verification_required");
});
test("owner historical diagnostic reports missing provider evidence without claiming verified",async()=>{
 const r=await checkFinanceV2LegacyReadiness({email:"test@example.invalid",config,userClient:{async rpc(){return {data:{account_id:actor}};}},admin:{async rpc(){return {data:{status:"local_match",anchor:legacyAnchor,enabled_plans:1}};}},request:async()=>({ok:false,body:null})});
 assert.equal(r.status,200);assert.equal(r.body.status,"provider_review_required");assert.equal(r.body.enabledPlans,1);
});

function globalSwitchFixture({cfg=config,status={},ownerError=false,probeOK=true}={}){
 const calls=[],requests=[];
 const staged={target:"Testing001",release_revision:4,global_customer_checkout:true,provider_ready:true,fulfillment_ready:true,cutover_ready:true,legacy_new_orders_retired:true,pilot_selected:false};
 return {calls,requests,run:()=>enableFinanceV2GlobalCheckout({actor,revision:4,reason:"Enable customer testing",config:cfg,userClient:{async rpc(name){calls.push(name);return ownerError?{error:{code:"42501"}}:{data:{...staged,...status}};}},admin:{async rpc(name,args){calls.push(name);assert.equal(args.p_actor,actor);assert.equal(args.p_expected_revision,4);return {data:{target:"Testing001",enabled:true,revision:5,global_customer_checkout:true}};}},request:async(path,method)=>{requests.push({path,method});return {ok:probeOK,body:{count:0,items:[]}};}})};
}
test("global activation requires owner, staged release and fresh Test Mode provider probe",async()=>{
 const f=globalSwitchFixture();const r=await f.run();assert.equal(r.status,200);assert.equal(r.body.enabled,true);assert.deepEqual(f.calls,["finance_v2_owner_release_status","finance_v2_service_enable_global_checkout"]);assert.deepEqual(f.requests,[{path:"orders?count=1",method:"GET"}]);
});
test("global activation cannot bypass disabled secret, Live Mode, MFA, stale release or failed provider probe",async()=>{
 for(const opts of [{cfg:{...config,submitFlag:"false"}},{cfg:{...config,mode:"live"}},{ownerError:true},{status:{release_revision:3}},{status:{global_customer_checkout:false}},{status:{fulfillment_ready:false}},{status:{pilot_selected:true}},{probeOK:false}]){
  const f=globalSwitchFixture(opts);assert.notEqual((await f.run()).status,200);assert.ok(!f.calls.includes("finance_v2_service_enable_global_checkout"));assert.ok(f.requests.every(x=>x.method==="GET"));
 }
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateRefundTracking,validateRefundOwnerRows,refundRequestInput,refundDecisionInput,rupeesToRefundMinor} from "../../src/site-studio/finance-v2/refund-ui-model.js";
const id="00000000-0000-4000-8000-000000000001";
const row={id,reason:"technical_failure",status:"under_review",requested_at:"2026-12-11T00:00:00Z",standard_deadline:"2026-12-13T00:00:00Z",within_window:true,approved_minor:null};
test("refund tracking rejects unknown or duplicated status evidence",()=>{
 assert.deepEqual(validateRefundTracking([row]),[row]);
 for(const rows of [[row,row],[{...row,status:"paid"}],[{...row,approved_minor:-1}],[{...row,within_window:false}]])assert.throws(()=>validateRefundTracking(rows));
});
test("refund amounts are integer paise without floating point multiplication",()=>{
 assert.equal(rupeesToRefundMinor("123.45"),12345);
 for(const bad of ["1e2","-1","0.001","NaN","Infinity","1,000","999999"])assert.equal(rupeesToRefundMinor(bad),null);
 assert.equal(refundDecisionInput("approved","100",9999,"Verified owner review",true),null);
 assert.equal(refundDecisionInput("approved","0.99",10000,"Verified owner review",true),null);
 assert.equal(refundDecisionInput("approved","100",10000,"Verified owner review",false),null);
 assert.deepEqual(refundDecisionInput("approved","100",10000,"Verified owner review",true),{decision:"approved",amount_minor:10000,reason:"Verified owner review"});
 assert.equal(refundDecisionInput("rejected","invalid",10000,"Verified owner review",true).amount_minor,0);
 assert.equal(refundRequestInput("fake","This is invalid"),null);
});
test("owner queue refuses malformed and cross-amount records",()=>{
 const owner={...row,order_id:id,project_id:id,plan_label:"30 days",details:"Service issue",captured_minor:30000,remaining_minor:10000};
 assert.deepEqual(validateRefundOwnerRows([owner]),[owner]);
 assert.throws(()=>validateRefundOwnerRows([{...owner,remaining_minor:30001}]));
 assert.throws(()=>validateRefundOwnerRows([owner,owner]));
});
test("existing screens gate unfinished refund interfaces by explicit adapter",()=>{
 for(const file of ["FinanceHistory.jsx","FinanceReviewCentre.jsx"]){
  const source=readFileSync(new URL("../../src/site-studio/finance-v2/"+file,import.meta.url),"utf8");
  assert.match(source,/refundApi=null/);assert.match(source,/activeRefundApi\?\.released===true/);
 }
 const panels=readFileSync(new URL("../../src/site-studio/finance-v2/RefundPanels.jsx",import.meta.url),"utf8");
 const orchestration=readFileSync(new URL("../../src/site-studio/finance-v2/simple-refund-orchestration.mjs",import.meta.url),"utf8");
 assert.match(orchestration,/money_moved!==false/);assert.match(panels,/crypto.randomUUID\(\)/);
});

import {loadRefundApi} from "../../src/site-studio/finance-v2/refund-api.js";
test("refund adapter requires exact Preview and database capability",async()=>{
 const calls=[];
 const client={rpc:async(name,args)=>{calls.push({name,args});return {data:name==="finance_v2_refund_capability"?{mode:"test",target:"Testing001",released:true}:[]};}};
 const config={deployment:"preview",url:"https://vctyqqzedytovfsayqae.supabase.co",flag:"true"};
 assert.equal(await loadRefundApi(client,{...config,deployment:"production"}),null);
 assert.equal(await loadRefundApi(client,{...config,flag:"false"}),null);
 assert.equal(await loadRefundApi(client,{...config,url:"https://example.com"}),null);
 assert.equal(calls.length,0);
 assert.equal(await loadRefundApi({rpc:async()=>({data:{mode:"test",target:"Testing001",released:false}})},config),null);
 const api=await loadRefundApi(client,config);assert.equal(api.released,true);
 await api.list(id);assert.deepEqual(calls.at(-1),{name:"finance_v2_list_refund_requests",args:{p_order:id}});
 await assert.rejects(()=>api.decide({request_id:id,decision:"approved",amount_minor:99,reason:"Verified owner review"}));
 await assert.rejects(()=>api.request({order_id:id,request_key:"invalid",reason:"technical_failure",details:"Verified issue"}));
 await assert.rejects(()=>api.request({order_id:id,request_key:id,reason:"technical_failure",details:"Verified issue"}));
 assert.equal(calls.length,2);
 await api.request({order_id:id,request_key:id,reason:"technical_failure",details:"Verified issue",mobile:"+91 98765 43210"});
 assert.deepEqual(calls.at(-1),{name:"finance_v2_submit_support_refund_request",args:{p_order:id,p_key:id,p_reason:"technical_failure",p_details:"Verified issue",p_mobile:"+919876543210"}});
});

import {refundRequestAvailability} from "../../src/site-studio/finance-v2/refund-ui-model.js";
test("completed full refunds retain tracking but prevent new requests, including stale parent history",()=>{
 const processed={...row,status:"processed",approved_minor:10000};
 assert.equal(refundRequestAvailability({refund_state:"full",captured_minor:30000},[]),"exhausted");
 assert.equal(refundRequestAvailability({refund_state:"review_required",captured_minor:30000},[]),"review");
 assert.equal(refundRequestAvailability({refund_state:"partial",captured_minor:30000},[processed]),"available");
 assert.equal(refundRequestAvailability({refund_state:"partial",captured_minor:30000},[processed,{...processed,approved_minor:20000}]),"exhausted");
 assert.equal(refundRequestAvailability({refund_state:"partial",captured_minor:30000},[processed,{...processed,approved_minor:30000}]),"review");
 assert.equal(refundRequestAvailability({refund_state:"none",captured_minor:30000},[{...processed,status:"approved",approved_minor:30000}]),"available");
});

test("intake-only adapter records requests but cannot invoke any financial mutation",async()=>{
 const calls=[];const client={rpc:async(name,args)=>{calls.push(name);return {data:[]};},functions:{invoke:async()=>{throw Error("unexpected provider operation")}}};
 const {createRefundApi}=await import("../../src/site-studio/finance-v2/refund-api.js");
 const api=createRefundApi(client,{target:"Testing001",mode:"test",released:false,intake_ready:true});
 assert.equal(api.released,true);assert.equal(api.executionReady,false);
 await api.request({order_id:id,request_key:id,reason:"technical_failure",details:"Verified issue",mobile:"+919876543210"});
 await api.list(id);await api.queue({limit:50,offset:0});await api.notifications();
 const before=calls.length;
 await assert.rejects(()=>api.decide({request_id:id,decision:"approved",amount_minor:24900,reason:"Verified owner review"}),/refund_execution_closed/);
 await assert.rejects(()=>api.execute(id,"submit-refund"),/refund_execution_closed/);
 await assert.rejects(()=>api.execute(id,"recover-refund"),/refund_execution_closed/);
 await assert.rejects(()=>api.finalizeFull(id),/refund_execution_closed/);
 await assert.rejects(()=>api.finalize({}),/refund_execution_closed/);
 await assert.rejects(()=>api.finalizationContext(id),/refund_execution_closed/);assert.equal(calls.length,before);
});

test("isolated refund controls bind only one request and never use general financial mutations",async()=>{
 const calls=[];const scope={request_id:id,amount_minor:24900,may_decide:true,may_submit:true,may_recover:false};
 const client={rpc:async(name,args)=>{calls.push(name);return {data:name==="finance_v2_single_refund_status"?scope:[]};},functions:{invoke:async(name,args)=>{calls.push(args.body.action);return {data:{requestId:id,moneyConfirmed:false,status:"provider_observed"}};}}};
 const {createRefundApi}=await import("../../src/site-studio/finance-v2/refund-api.js");const base=createRefundApi(client,{target:"Testing001",mode:"test",released:false,intake_ready:true});const s=await base.isolatedScope();
 assert.equal(base.forRequest({id:"00000000-0000-4000-8000-000000000002",captured_minor:24900},s),null);assert.equal(base.forRequest({id,captured_minor:10000},s),null);
 const a=base.forRequest({id,captured_minor:24900},s);assert.equal(a.isolated,true);
 await assert.rejects(()=>a.decide({request_id:id,decision:"approved",amount_minor:10000,reason:"Verified test reason"}));await assert.rejects(()=>a.finalize({}));
 await a.decide({request_id:id,decision:"approved",amount_minor:24900,reason:"Verified test reason"});await a.execute(id,"submit-refund");
 assert.deepEqual(calls,["finance_v2_single_refund_status","finance_v2_single_refund_decide","single-submit-refund"]);
});

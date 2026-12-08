import test from "node:test";
import assert from "node:assert/strict";
import {inspectAffiliateProviderEvidence} from "../../supabase/functions/_shared/affiliate-provider-evidence.js";
import {requestAffiliateProviderEvidence} from "../../supabase/functions/_shared/affiliate-provider-transport.js";
const paymentId="pay_fixture";
const opts={paymentId,keyId:"rzp_live_fixture",keySecret:"fixture-only"};
const collection=items=>({entity:"collection",count:items.length,items});
const mock=(refunds=[],disputes=[])=>async(url,init)=>{
 assert.equal(init.method,"GET");assert.equal(init.redirect,"error");
 assert.ok(["https://api.razorpay.com/v1/payments/pay_fixture/refunds?count=100","https://api.razorpay.com/v1/disputes"].includes(url));
 return {ok:true,json:async()=>collection(url.includes("/refunds")?refunds:disputes)};
};
test("empty lists are never sufficient clearance",async()=>assert.deepEqual(await inspectAffiliateProviderEvidence({...opts,fetchImpl:mock()}),{complete:false,hasRefund:false,hasDispute:false}));
test("detect a matching refund and dispute",async()=>assert.deepEqual(await inspectAffiliateProviderEvidence({...opts,fetchImpl:mock([{entity:"refund",payment_id:paymentId,id:"rfnd_fixture"}],[{entity:"dispute",payment_id:paymentId,id:"disp_fixture"}])}),{complete:false,hasRefund:true,hasDispute:true}));
test("unrelated dispute does not match but clearance remains incomplete",async()=>assert.deepEqual(await inspectAffiliateProviderEvidence({...opts,fetchImpl:mock([],[{entity:"dispute",payment_id:"pay_other",id:"disp_fixture"}])}),{complete:false,hasRefund:false,hasDispute:false}));
test("malformed or unavailable evidence fails closed",async()=>{
 for(const fetchImpl of [mock([{entity:"refund",payment_id:"pay_other",id:"rfnd_fixture"}]),async()=>({ok:true,json:async()=>({entity:"collection",count:2,items:[]})}),async()=>({ok:false,json:async()=>({})}),async()=>{throw Error("network");}])
 assert.deepEqual(await inspectAffiliateProviderEvidence({...opts,fetchImpl}),{complete:false,hasRefund:null,hasDispute:null});
});
test("provider paths enforce live mode and prohibit writes",async()=>{
 let called=0;const fetchImpl=async()=>{called++;throw Error("unexpected");};
 for(const patch of [{mode:"test",keyId:"rzp_test_fixture"},{method:"POST",body:{}},{path:"disputes?unexpected=true"},{path:"payments/pay_fixture/refunds?count=101"}])
 await assert.rejects(requestAffiliateProviderEvidence({path:"disputes",mode:"live",keyId:opts.keyId,keySecret:opts.keySecret,fetchImpl,...patch}),/razorpay_api_path_not_allowed|razorpay_live_credentials_required/);
 assert.equal(called,0);
});

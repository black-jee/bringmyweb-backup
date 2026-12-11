import test from 'node:test';
import assert from 'node:assert/strict';
import {decideAndStartRefund,verifyAndFinalizeRefund,finishVerifiedFullRefund} from '../../src/site-studio/finance-v2/simple-refund-orchestration.mjs';
import {supportRefundRequestInput} from '../../src/site-studio/finance-v2/refund-ui-model.js';
const id='00000000-0000-4000-8000-000000000001';
const row={id,status:'under_review',remaining_minor:30000};
const input={decision:'approved',amount_minor:30000,reason:'Reviewed customer request'};
function fixture(overrides={}){
 const calls=[];
 const api={released:true,decide:async i=>{calls.push('decide');return {request_id:id,status:i.decision,approved_minor:i.amount_minor,money_moved:false}},execute:async(i,a)=>{calls.push(a);return {requestId:id,status:a==='submit-refund'?'provider_observed':'reconciling',providerProcessed:a==='recover-refund',moneyConfirmed:false}},finalizationContext:async()=>{calls.push('context');return {request_id:id,approved_minor:30000,full_refund:true,referred:false,captured_minor:30000,cumulative_minor:30000}},finalizeFull:async i=>{calls.push('finalize');assert.equal(i,id);return {request_id:id,status:'processed',refunded_minor:30000,duplicate:false}},...overrides};return {api,calls};
}
test('single approval -> submission -> verified lookup -> reconciliation',async()=>{const {api,calls}=fixture();assert.equal((await decideAndStartRefund(api,row,input)).status,'processed');assert.deepEqual(calls,['decide','submit-refund','recover-refund','context','finalize']);});
test('rejection never calls provider',async()=>{const {api,calls}=fixture();assert.equal((await decideAndStartRefund(api,row,{...input,decision:'rejected',amount_minor:0})).status,'rejected');assert.deepEqual(calls,['decide']);});
test('unconfirmed approval never calls provider',async()=>{const {api,calls}=fixture({decide:async()=>{throw Error('timeout')}});await assert.rejects(decideAndStartRefund(api,row,input));assert.deepEqual(calls,[]);});
test('closed release prevents all requests',async()=>{const {api,calls}=fixture({released:false});await assert.rejects(decideAndStartRefund(api,row,input));assert.deepEqual(calls,[]);});
test('cannot approve above remaining amount',async()=>{const {api,calls}=fixture();await assert.rejects(decideAndStartRefund(api,row,{...input,amount_minor:30001}));assert.deepEqual(calls,[]);});
test('submission timeout does not repeat or claim money returned',async()=>{let count=0;const {api}=fixture({execute:async()=>{count++;throw Error('timeout')}});assert.equal((await decideAndStartRefund(api,row,input)).status,'review_required');assert.equal(count,1);});
test('pending provider state does not finalize',async()=>{const {api,calls}=fixture({execute:async(i,a)=>({requestId:id,status:a==='submit-refund'?'provider_observed':'review_required',moneyConfirmed:false})});assert.equal((await decideAndStartRefund(api,row,input)).status,'processing');assert.deepEqual(calls,['decide']);});
test('referred full refund uses server reconciliation without cost guesses',async()=>{const {api,calls}=fixture({finalizationContext:async()=>({request_id:id,approved_minor:30000,full_refund:true,referred:true,captured_minor:30000,cumulative_minor:30000})});assert.equal((await decideAndStartRefund(api,row,input)).status,'processed');assert.ok(calls.includes('finalize'));});
test('partial refund needs explicit validity decision',async()=>{const {api,calls}=fixture({finalizationContext:async()=>({request_id:id,approved_minor:15000,full_refund:false,referred:false,captured_minor:30000,cumulative_minor:15000})});assert.equal((await decideAndStartRefund(api,row,{...input,amount_minor:15000})).status,'review_required');assert.ok(!calls.includes('finalize'));});
test('recovery performs lookup and finalizes',async()=>{const {api,calls}=fixture();assert.equal((await verifyAndFinalizeRefund(api,id,30000)).status,'processed');assert.deepEqual(calls,['recover-refund','context','finalize']);});
test('unverified evidence cannot finalize',async()=>{const {api,calls}=fixture({execute:async()=>({requestId:id,status:'reconciling',moneyConfirmed:false})});assert.equal((await verifyAndFinalizeRefund(api,id,30000)).status,'processing');assert.deepEqual(calls,[]);});
test('ambiguous completion stays in review',async()=>{const {api}=fixture({finalizeFull:async()=>({request_id:id,status:'processed',refunded_minor:100,duplicate:false})});assert.equal((await finishVerifiedFullRefund(api,id,30000)).status,'review_required');});
test('mobile mandatory and normalized',()=>{assert.equal(supportRefundRequestInput('other','Valid reason',''),null);assert.equal(supportRefundRequestInput('other','Valid reason','abc'),null);assert.equal(supportRefundRequestInput('other','Valid reason','+91 98765 43210').mobile,'+919876543210');});

test('missing commission evidence fails closed at the server',async()=>{const {api}=fixture({finalizationContext:async()=>({request_id:id,approved_minor:30000,full_refund:true,referred:true,captured_minor:30000,cumulative_minor:30000}),finalizeFull:async()=>{throw Error('refund_commission_cost_changed')}});assert.equal((await decideAndStartRefund(api,row,input)).status,'review_required');});

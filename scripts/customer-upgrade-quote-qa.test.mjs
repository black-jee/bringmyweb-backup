import test from 'node:test';
import assert from 'node:assert/strict';
import {START,END,micros,validateQuote,runUpgradeQuotes} from './customer-upgrade-quote-qa.mjs';
const q={source_plan_id:'publish_1_month',source_amount_minor:30000,source_period_start:START,source_period_end:END,target_plan_id:'publish_3_months',target_amount_minor:70000,target_duration_days:90,unused_credit_minor:29000,amount_due_minor:41000,quote_as_of:'2026-12-09T15:25:14.707146+00:00',package_id:'tpl_biostudio_v1',package_version:'1.0.0',schema_version:1,published_version_id:'11111111-1111-4111-8111-111111111111'};
test('exact microsecond arithmetic and both permitted plan quotes',()=>{
 assert.equal(micros(END)-micros(START),30n*86400n*1000000n);
 assert.equal(validateQuote(q,['publish_3_months',70000,90]),q.published_version_id);
 assert.equal(validateQuote({...q,target_plan_id:'publish_6_months',target_amount_minor:120000,target_duration_days:180,amount_due_minor:91000},['publish_6_months',120000,180]),q.published_version_id);
});
test('reject mismatched credit, price, source period, package or expired quote',()=>{
 for(const patch of [{unused_credit_minor:29001},{amount_due_minor:40999},{target_duration_days:30},{source_period_start:'2026-12-07T15:25:14.707146Z'},{package_id:'wrong'},{quote_as_of:END},{quote_as_of:'2026-12-08T15:25:14.707145Z'}])assert.throws(()=>validateQuote({...q,...patch},['publish_3_months',70000,90]));
});
test('before start and at expiry no network or authentication request occurs',async()=>{
 for(const time of [Date.parse(START)-1,Date.parse(END)+1]){
  let calls=0;assert.equal(await runUpgradeQuotes({email:'fixture',password:'fixture',now:()=>time,request:async()=>{calls++;throw Error('unexpected');},log:()=>{}}),false);assert.equal(calls,0);
 }
});

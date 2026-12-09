import test from "node:test";
import assert from "node:assert/strict";
import {rupeesToMinor,flexInput,validateFlexReview,validateFlexCatalog} from "../../src/site-studio/commercial/flex-publish-client.js";
test("whole-day selections and exact rupee arithmetic",()=>{
 assert.equal(rupeesToMinor("100.01"),10001);
 assert.equal(rupeesToMinor("0"),0);
 for(const bad of ["-1","1.001","1e2","100001","NaN",""])assert.throws(()=>rupeesToMinor(bad));
 for(let d=1;d<=30;d++)assert.equal(flexInput("days",String(d)).p_days,d);
 for(const bad of ["0","31","1.5"])assert.throws(()=>flexInput("days",bad));
});
test("budget review cannot change scope, price, duration or payment mode",()=>{
 const input=flexInput("budget","100"),scope={projectId:"p",draftId:"d"};
 const v={review_only:true,payment_enabled:false,auto_renew:false,currency:"INR",project_id:"p",draft_id:"d",package_id:"tpl_biostudio_v1",revision:1,daily_minor:1500,maximum_days:30,minimum_minor:1500,days:6,duration_hours:144,due_minor:9000,unspent_budget_minor:1000,first_paid_purchase:true,commission_rule:"first_eligible_paid_purchase_only",comparison_90d_minor:54900,comparison_90d_introductory:true};
 assert.equal(validateFlexReview(v,scope,input).days,6);
 for(const bad of [{due_minor:1},{payment_enabled:true},{project_id:"other"},{draft_id:"other"},{unspent_budget_minor:0},{days:7},{duration_hours:143},{commission_rule:"each_purchase"},{currency:"USD"}])assert.throws(()=>validateFlexReview({...v,...bad},scope,input));
});
test("catalogue requires both exact launch templates",()=>{
 assert.equal(validateFlexCatalog([{package_id:"tpl_biostudio_v1",revision:1,daily_minor:1500},{package_id:"tpl_skillbridge_education_v1",revision:1,daily_minor:1900}]).length,2);
 assert.throws(()=>validateFlexCatalog([]));
});

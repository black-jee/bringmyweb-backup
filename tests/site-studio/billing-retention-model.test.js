import test from "node:test";import assert from "node:assert/strict";
import {RETENTION_CATEGORIES,validateBillingRetentionSummary} from "../../src/site-studio/finance-v2/billing-retention-model.js";
const counts=Object.fromEntries(RETENTION_CATEGORIES.map(([key])=>[key,key==="no_snapshot"?6:0]));
const v={version:1,mode:"test",billing_required:false,disposal_enabled:false,counts:{total_orders:6,...counts}};
test("retention report is aggregate, Test Mode only, and does not authorize disposal",()=>{assert.deepEqual(validateBillingRetentionSummary(v),{billingRequired:false,totalOrders:6,counts});for(const value of [{...v,mode:"live"},{...v,disposal_enabled:true},{...v,billing_required:null},{...v,counts:{...v.counts,total_orders:7}},{...v,counts:{...v.counts,no_snapshot:-1}},{...v,counts:{...v.counts,preserve_financial:undefined}}])assert.throws(()=>validateBillingRetentionSummary(value));});

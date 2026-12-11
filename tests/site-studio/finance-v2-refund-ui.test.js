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
  assert.match(source,/refundApi=null/);assert.match(source,/refundApi\?\.released===true/);
 }
 const panels=readFileSync(new URL("../../src/site-studio/finance-v2/RefundPanels.jsx",import.meta.url),"utf8");
 assert.match(panels,/money_moved!==false/);assert.match(panels,/crypto.randomUUID\(\)/);
});

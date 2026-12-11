import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateNetBalance,validateNetOwnerQueue,validateNetResult} from "../../src/site-studio/finance-v2/net-withdrawal-ui-model.js";
const id="00000000-0000-4000-8000-000000000001";
const row={id,status:"requested",gross_minor:130000,recovery_minor:60000,cash_minor:70000,requested_at:"2026-12-11T00:00:00Z",reference:null};
const balance={gross_minor:130000,recovery_due_minor:60000,credit_review_minor:0,net_minor:70000,eligible:true,review_required:false,token:"a".repeat(32),open_request:null,destination:{vpa:"fixture@test",status:"approved"},requests:[row],simulation:true,payable:false};
test("net balance never accepts arithmetic errors, fake money or unknown history",()=>{
 assert.deepEqual(validateNetBalance(balance),balance);
 for(const d of [{...balance,net_minor:130000},{...balance,review_required:true},{...balance,payable:true},{...balance,requests:[row,row]},{...balance,destination:{vpa:"real@bank",status:"approved"}},{...balance,requests:[{...row,status:"recorded"}]}])assert.throws(()=>validateNetBalance(d));
});
test("owner queue and receipt enforce exact net amounts and simulation identity",()=>{
 const owner={...row,affiliate_id:id,destination:"fixture@test"};
 assert.deepEqual(validateNetOwnerQueue([owner]),[owner]);
 assert.throws(()=>validateNetOwnerQueue([{...owner,cash_minor:130000}]));
 assert.throws(()=>validateNetResult({id,status:"recorded",cash_minor:70000,simulation:true,payable:true},id,70000,"recorded"));
 assert.equal(validateNetResult({id,status:"recorded",cash_minor:70000,simulation:true,payable:false},id,70000,"recorded").status,"recorded");
});
test("cutover selection is exclusive and unavailable net capability cannot mutate",()=>{
 for(const file of ["affiliate/FinanceAffiliateOverview.jsx","finance-v2/FinanceTestWithdrawalRequests.jsx"]){
 const source=readFileSync(new URL("../../src/site-studio/"+file,import.meta.url),"utf8");assert.match(source,/const status=useWithdrawalCapability\(client/);
 assert.match(source,/status\.mode==="net"\?<Net[^>]+\/>:status\.mode==="legacy"\?<Legacy[^>]+\/>:<WithdrawalReleaseStatus/);
 }
 const source=readFileSync(new URL("../../src/site-studio/finance-v2/NetWithdrawalPanels.jsx",import.meta.url),"utf8");
 assert.match(source,/VITE_FINANCE_V2_REFUNDS_ENABLED==="true"/);
 assert.match(source,/api\?\.released!==true\)return/);
 assert.doesNotMatch(source,/finance_v2_request_test_withdrawal|finance_v2_owner_review_test_withdrawal/);
});

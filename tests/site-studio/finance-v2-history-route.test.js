import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
test("V2 payment history is account-scoped and separates captured from fulfilled",()=>{
 const ui=read("finance-v2/FinanceHistory.jsx"),workspace=read("SiteStudioWorkspace.jsx");
 assert.match(ui,/client\.rpc\("finance_v2_my_history",\{p_project:projectId\}\)/);
 assert.match(ui,/r\.project_id!==projectId/);
 assert.match(ui,/captured_pending:"Payment received · publishing pending"/);
 assert.match(ui,/r\.status==="fulfilled"/);
 assert.match(ui,/Do not pay again/);
 assert.equal((workspace.match(/<FinanceHistory /g)||[]).length,2);
 assert.equal((workspace.match(/<CommercialBillingHistory /g)||[]).length,2);
 assert.match(workspace,/onRecover=\{\(\)=>setScreen\("publish-plans"\)\}/);
 assert.match(workspace,/Cancel unstarted legacy order/);
 assert.match(ui,/Earlier payment records/);
});

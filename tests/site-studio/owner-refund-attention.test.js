import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {validateRefundAttention} from "../../src/site-studio/finance-v2/refund-attention-model.js";
const v={version:1,mode:"test",awaiting_review:2,awaiting_completion:1,evidence_mismatch:1};
test("refund attention counts all unresolved statuses; rejects unverified or live counts",()=>{assert.deepEqual(validateRefundAttention(v),{awaitingReview:2,awaitingCompletion:1,evidenceMismatch:1,total:4});for(const invalid of [{...v,mode:"live"},{...v,awaiting_review:-1},{...v,awaiting_completion:null},{...v,evidence_mismatch:0.1},{...v,customer_email:"unnecessary"}])assert.throws(()=>validateRefundAttention(invalid));});
test("owner navigation, priority card and notification panel expose dedicated refund queue behind MFA",()=>{
 const app=readFileSync(new URL("../../src/site-studio/BhavishyaDashboardApp.jsx",import.meta.url),"utf8");
 assert.match(app,/bhavishya-refund-tab/);assert.match(app,/bhavishya-refund-priority/);assert.match(app,/bhavishya-refund-notification/);assert.match(app,/combinedNotificationTotal=notificationCountsSummary\.total \+ \(refundOpenCount\?\?0\) \+ \(affiliateOpenCount\?\?0\)/);assert.match(app,/notificationCountsUnknown=!Number\.isSafeInteger\(combinedNotificationTotal\)/);assert.match(app,/dashboardView === "refunds" && FINANCE_V2_PREVIEW/);assert.match(app,/<OwnerFinanceAccess key=\{verifiedOwnerId\} client=\{supabase\}><OwnerRefundWorkspace/);assert.match(app,/refundOpenCount\?\?"—"/);
});

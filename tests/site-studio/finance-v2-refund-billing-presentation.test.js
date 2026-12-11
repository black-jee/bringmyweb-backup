import test from "node:test";import assert from "node:assert/strict";
import {groupHistory,paymentGroup,legacyPaymentGroup,paymentAmountPresentation} from "../../src/site-studio/finance-v2/billing-history-presentation.js";
const row=(id,status,day,extra={})=>({id,project_id:"site-a",status,created_at:"2026-12-"+day+"T00:00:00Z",amount_minor:24900,...extra});
test("groups every record once; latest first within status; never mutates source",()=>{
 const rows=[row("a","fulfilled","01"),row("b","fulfilled","11"),row("c","abandoned","12"),row("d","captured_pending","02"),row("e","fulfilled","03",{refund_state:"full"}),row("f","cancelled","08",{project_id:"site-b"})];
 const result=groupHistory(rows);assert.deepEqual(result.visible.map(g=>[g.id,g.rows.map(r=>r.id)]),[["attention",["d"]],["paid",["b","a"]],["refunds",["e"]],["attempts",["c","f"]]]);
 assert.deepEqual(rows.map(r=>r.id),["a","b","c","d","e","f"]);
 assert.deepEqual(groupHistory(rows,{filter:"paid",order:"oldest"}).visible[0].rows.map(r=>r.id),["a","b"]);
 assert.equal(groupHistory(rows,{website:"site-b"}).count,1);assert.equal(groupHistory(rows,{website:"site-b",filter:"paid"}).visible.length,0);
});
test("unresolved and refund evidence remains distinct from successful payments",()=>{
 for(const s of ["reserved","reconciliation_required","payment_pending","captured_pending","late_payment_review"])assert.equal(paymentGroup(row("x",s,"01")),"attention");
 assert.equal(paymentGroup(row("x","fulfilled","01",{refund_state:"review_required"})),"attention");
 assert.equal(paymentGroup(row("x","fulfilled","01",{validity_review_required:true})),"attention");
 assert.equal(paymentGroup(row("x","fulfilled","01",{refund_state:"partial"})),"refunds");
 assert.equal(paymentGroup(row("x","refunded_abandoned","01")),"refunds");
 assert.match(paymentAmountPresentation(row("x","abandoned","01"),false).label,/not confirmed/);
 assert.equal(paymentAmountPresentation(row("x","fulfilled","01",{refund_state:"partial",net_paid_minor:14900}),true).amount,14900);
 assert.equal(paymentAmountPresentation(row("x","fulfilled","01",{refund_state:"full",refunded_minor:24900}),true).label,"Verified refunded amount");
});
test("older records are classified separately without claiming historical capture or refund",()=>{
 assert.equal(legacyPaymentGroup({payment_status:"historical_recorded_paid"}),"paid");
 assert.equal(legacyPaymentGroup({payment_status:"paid",refund_review_status:"open"}),"attention");
 assert.equal(legacyPaymentGroup({payment_status:"refund_review"}),"attention");
 assert.equal(legacyPaymentGroup({payment_status:"failed"}),"attempts");
});

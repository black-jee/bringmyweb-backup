import test from "node:test";
import assert from "node:assert/strict";
import {billingHistoryRowVisible as visible,billingHistoryNeedsAttention} from "../../src/site-studio/finance-v2/billing-transaction-view.js";
const row=(status,extra={})=>({status,project_id:"a",...extra});
test("all payments retains every checkout and refund record",()=>{
 for(const status of ["reserved","cancelled","abandoned","late_payment_review","refunded_abandoned","reconciliation_required","payment_pending","captured_pending","fulfilled"])assert.equal(visible(row(status)),true);
});
test("refund view exposes captured payments and verified refund evidence without assuming a request",()=>{
 for(const status of ["fulfilled","captured_pending","late_payment_review","refunded_abandoned"])assert.equal(visible(row(status),{tab:"refunds"}),true);
 for(const status of ["reserved","cancelled","abandoned","reconciliation_required","payment_pending"])assert.equal(visible(row(status),{tab:"refunds"}),false);
 for(const refund_state of ["partial","full","review_required"])assert.equal(visible(row("cancelled",{refund_state}),{tab:"refunds",refundEvidence:true}),true);
 assert.equal(visible(row("cancelled",{refund_state:"full"}),{tab:"refunds",refundEvidence:false}),false);
});
test("refund view is independent of payment filters",()=>{
 assert.equal(visible(row("fulfilled"),{tab:"refunds",filter:"attempts",website:"b"}),true);
 assert.equal(visible(row("fulfilled"),{filter:"attempts"}),false);
 assert.equal(visible(row("fulfilled"),{website:"b"}),false);
 assert.equal(visible(row("fulfilled"),{filter:"paid",website:"a"}),true);
});
test("attention uses existing classification, including disputed retained validity",()=>{
 for(const r of [row("reserved"),row("captured_pending"),row("late_payment_review"),row("fulfilled",{refund_state:"review_required"}),row("fulfilled",{validity_review_required:true})])assert.equal(billingHistoryNeedsAttention([r]),true);
 assert.equal(billingHistoryNeedsAttention([row("fulfilled"),row("cancelled")]),false);
 assert.equal(billingHistoryNeedsAttention([]),false);
});

import test from "node:test";
import assert from "node:assert/strict";
import {validateRefundPaymentHistory,validateRefundPaymentRow} from "../../src/site-studio/finance-v2/refund-payment-history-model.js";
const start="2026-12-01T00:00:00Z",end="2026-12-31T00:00:00Z",short="2026-12-21T00:00:00Z";
const row={status:"fulfilled",amount_minor:30000,captured_minor:30000,refunded_minor:10000,net_paid_minor:20000,refund_state:"partial",starts_at:start,expires_at:end,retained_end:short,validity_review_required:false};
test("partial and full refunds retain original interval and exact net amount",()=>{
 assert.equal(validateRefundPaymentRow(row),row);
 assert.equal(validateRefundPaymentRow({...row,refunded_minor:30000,net_paid_minor:0,refund_state:"full",retained_end:start}).net_paid_minor,0);
 assert.equal(validateRefundPaymentRow({...row,retained_end:null,validity_review_required:true}).retained_end,null);
 assert.equal(validateRefundPaymentHistory({refund_history_version:1,rows:[row]}).rows.length,1);
});
test("incorrect refund totals or overstated validity fail closed",()=>{
 for(const change of [{net_paid_minor:30000},{refund_state:"full"},{captured_minor:29999},{retained_end:"2027-01-01T00:00:00Z"},{retained_end:null},{validity_review_required:true}])assert.throws(()=>validateRefundPaymentRow({...row,...change}));
 assert.throws(()=>validateRefundPaymentHistory({rows:[row]}));
});
test("uncaptured and unsettled payments cannot manufacture paid time",()=>{
 const pending={...row,status:"payment_pending",captured_minor:null,refunded_minor:0,refund_state:"none",net_paid_minor:null,starts_at:null,expires_at:null,retained_end:null};
 assert.equal(validateRefundPaymentRow(pending).net_paid_minor,null);
 assert.throws(()=>validateRefundPaymentRow({...pending,retained_end:end}));
});

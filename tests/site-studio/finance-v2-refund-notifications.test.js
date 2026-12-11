import test from "node:test";
import assert from "node:assert/strict";
import {validateRefundNotifications,refundNotificationCopy} from "../../src/site-studio/finance-v2/refund-notifications-model.js";
const id="00000000-0000-4000-8000-000000000001";
const event={request_id:id,order_id:id,event:"requested",amount_minor:null,occurred_at:"2026-12-11T00:00:00Z"};
test("refund notifications validate event identity and amounts",()=>{
 assert.deepEqual(validateRefundNotifications([event]),[event]);
 for(const rows of [[event,event],[{...event,event:"processed"}],[{...event,event:"rejected",amount_minor:100}],[{...event,event:"bank_credited",amount_minor:100}],[{...event,order_id:"invalid"}]])assert.throws(()=>validateRefundNotifications(rows));
});
test("approval is not payment and processed is not bank credit",()=>{
 const approved=refundNotificationCopy({...event,event:"approved",amount_minor:10000});
 assert.match(approved.body,/still pending/);
 const processed=refundNotificationCopy({...event,event:"processed",amount_minor:10000});
 assert.match(processed.body,/may take additional time/);
 assert.match(refundNotificationCopy(event).body,/not guaranteed/);
});

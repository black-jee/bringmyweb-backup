import {verifyRazorpayWebhookSignature} from "./razorpay-webhook-core.js";
import {readVerifiedAffiliateRefund} from "./affiliate-refund-evidence.js";
import {readVerifiedAffiliateDispute} from "./affiliate-dispute-evidence.js";
const payment=/^pay_[A-Za-z0-9_-]{1,120}$/;
const types=new Set(["refund.created","refund.processed","refund.failed","payment.dispute.created","payment.dispute.won","payment.dispute.lost","payment.dispute.closed","payment.dispute.under_review"]);
// Candidate server handler. Trusted adapters and credentials are injected by
// deployment code, never by request JSON. No public Edge endpoint is installed.
export async function handleAffiliateProviderEvent({rawBody,signature,webhookSecret,merchantAccountId,keyId,keySecret,enabled=false,loadExpected,blockClearance,recordAdjustment,fetchImpl=fetch}={}){
 if(!enabled)return {status:503,reason:"affiliate_events_disabled"};
 if(!(rawBody instanceof Uint8Array)||rawBody.length===0||rawBody.length>262144)return {status:400,reason:"invalid_body"};
 if(typeof merchantAccountId!=="string"||!/^acc_[A-Za-z0-9]+$/.test(merchantAccountId)||typeof loadExpected!=="function"||typeof blockClearance!=="function"||typeof recordAdjustment!=="function")return {status:503,reason:"configuration_unavailable"};
 try{
 if(!await verifyRazorpayWebhookSignature(rawBody,signature,webhookSecret))return {status:401,reason:"invalid_signature"};
 let envelope;try{envelope=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(rawBody));}catch{return {status:400,reason:"invalid_json"};}
 if(envelope?.account_id!==merchantAccountId)return {status:401,reason:"merchant_mismatch"};
 if(!types.has(envelope.event))return {status:200,reason:"ignored_event"};
 const refund=envelope.event.startsWith("refund.");
 const entity=envelope.payload?.[refund?"refund":"dispute"]?.entity;
 const paymentId=entity?.payment_id,adjustmentId=entity?.id;
 if(typeof paymentId!=="string"||!payment.test(paymentId)||typeof adjustmentId!=="string"||!(refund?/^rfnd_[A-Za-z0-9_-]{1,120}$/:/^disp_[A-Za-z0-9_-]{1,120}$/).test(adjustmentId))return {status:400,reason:"invalid_event_identity"};
 const expected=await loadExpected(paymentId);
 if(expected===null)return {status:200,reason:"untracked_payment"};
 if(expected?.mode!=="live"||expected.paymentId!==paymentId||!Number.isSafeInteger(expected.amountMinor)||expected.amountMinor<=0)return {status:503,reason:"invalid_stored_context"};
 // Invalidate clearance first, even for a pending dispute or failed lookup.
 if(await blockClearance(paymentId)!==true)return {status:503,reason:"block_failed"};
 const args={paymentId,expectedAmountMinor:expected.amountMinor,keyId,keySecret,fetchImpl};
 const evidence=refund?await readVerifiedAffiliateRefund({...args,refundId:adjustmentId}):(await readVerifiedAffiliateDispute({...args,disputeId:adjustmentId})).adjustment;
 if(!evidence)return {status:503,reason:"blocked_retry_reconciliation"};
 if(!await recordAdjustment(evidence))return {status:503,reason:"record_failed"};
 return {status:200,reason:"adjustment_recorded"};
 }catch{return {status:503,reason:"event_processing_failed"};}
}

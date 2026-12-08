import {verifyRazorpayWebhookSignature} from "./razorpay-webhook-core.js";
import {readVerifiedAffiliateTransfer} from "./affiliate-payout-provider.js";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const payout=/^pout_[A-Za-z0-9_-]{1,120}$/;
// Closed server candidate. This records independently verified completed
// transfers only. It never initiates money movement or marks a payout paid.
export async function handleAffiliatePayoutEvent({rawBody,signature,webhookSecret,merchantAccountId,keyId,keySecret,enabled=false,loadPayout,recordTransfer,fetchImpl=fetch}={}){
 if(!enabled||typeof merchantAccountId!=="string"||!/^acc_[A-Za-z0-9]+$/.test(merchantAccountId)||typeof loadPayout!=="function"||typeof recordTransfer!=="function")return {status:503,reason:"payout_events_disabled"};
 if(!(rawBody instanceof Uint8Array)||rawBody.length===0||rawBody.length>262144)return {status:400,reason:"invalid_body"};
 try{
 if(!await verifyRazorpayWebhookSignature(rawBody,signature,webhookSecret))return {status:401,reason:"invalid_signature"};
 let envelope;try{envelope=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(rawBody));}catch{return {status:400,reason:"invalid_json"};}
 if(envelope?.account_id!==merchantAccountId)return {status:401,reason:"merchant_mismatch"};
 if(envelope.event!=="payout.processed")return {status:200,reason:"ignored_event"};
 const entity=envelope.payload?.payout?.entity;
 if(entity?.entity!=="payout"||entity.status!=="processed"||typeof entity.id!=="string"||!payout.test(entity.id)||typeof entity.reference_id!=="string"||!uuid.test(entity.reference_id)||!Number.isSafeInteger(envelope.created_at)||envelope.created_at<=0||envelope.created_at>Math.floor(Date.now()/1000))return {status:400,reason:"invalid_payout_event"};
 const expected=await loadPayout(entity.reference_id);
 if(expected===null)return {status:200,reason:"untracked_payout"};
 if(expected?.payoutId!==entity.reference_id||expected.fundAccountId!==entity.fund_account_id||expected.amountMinor!==entity.amount||entity.currency!=="INR"||entity.mode!=="UPI")return {status:503,reason:"payout_context_mismatch"};
 const evidence=await readVerifiedAffiliateTransfer({expected:{...expected,verifiedProcessedAt:new Date(envelope.created_at*1000).toISOString()},providerPayoutId:entity.id,keyId,keySecret,fetchImpl});
 if(!evidence)return {status:503,reason:"payout_evidence_unavailable"};
 if(await recordTransfer(evidence)!==true)return {status:503,reason:"payout_evidence_record_failed"};
 return {status:200,reason:"transfer_evidence_recorded"};
 }catch{return {status:503,reason:"payout_event_failed"};}
}

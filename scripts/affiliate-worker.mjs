// Server-side runner. Not a browser module or a deployed endpoint.
// A dedicated externally provisioned database login must be allowed to SET ROLE
// bmw_affiliate_worker. Use PG connection environment with verified TLS.
import {spawn} from "node:child_process";
import {readCompleteAffiliateClearance} from "../supabase/functions/_shared/affiliate-complete-clearance.js";
import {reconcileAffiliateAdjustments} from "../supabase/functions/_shared/affiliate-adjustment-reconciliation.js";
import {handleAffiliateProviderEvent} from "../supabase/functions/_shared/affiliate-signed-events.js";
const validPay=v=>typeof v==="string"&&/^pay_[A-Za-z0-9_-]{1,120}$/.test(v);
const safeString=v=>typeof v==="string"&&v.length<=200&&/^[A-Za-z0-9_:.+ -]+$/.test(v);
const literal=v=>v===null?"null":typeof v==="number"&&Number.isSafeInteger(v)?String(v):safeString(v)?"'"+v+"'":(()=>{throw Error("invalid_database_argument");})();
const operations={
 context:["bmw_affiliate_worker_payment_context",["text"]],
 paymentBatch:["bmw_affiliate_worker_payment_batch",["text","integer"]],
 block:["bmw_affiliate_block_payment_clearance",["text"]],
 adjustment:["bmw_affiliate_record_verified_adjustment",["text","text","text","text","integer","text","text","text","timestamptz"]],
 clearance:["bmw_affiliate_record_verified_clearance",["text","text","integer","timestamptz","text"]],
};
export function createWorkerDatabase({execute}={}){
 if(typeof execute!=="function")throw Error("database_executor_required");
 async function call(op,args){
 const [name,types]=operations[op];if(args.length!==types.length)throw Error("invalid_argument_count");
 // All SQL identifiers/types are fixed; literals are strictly allowlisted.
 const query="select coalesce(to_jsonb(private."+name+"("+args.map((v,i)=>literal(v)+"::"+types[i]).join(",")+")), 'null'::jsonb);";
 return execute(query);
 }
 return {
 async accrueNext(after=null){
  if(after!==null&&(!after||typeof after.paidAt!=="string"||!Number.isFinite(Date.parse(after.paidAt))||typeof after.orderId!=="string"||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(after.orderId)))throw Error("invalid_accrual_cursor");
  const args=[after?.paidAt??null,after?.orderId??null];
  // One order per transaction: no multi-affiliate lock accumulation.
  const result=await execute("select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from private.bmw_affiliate_reconcile_order_batch("+literal(args[0])+"::timestamptz,"+literal(args[1])+"::uuid,1) r;");
  if(!Array.isArray(result)||result.length>1)throw Error("invalid_accrual_result");
  if(!result.length)return null;
  const row=result[0];
  if(typeof row.order_id!=="string"||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(row.order_id)||typeof row.paid_at!=="string"||!Number.isFinite(Date.parse(row.paid_at)))throw Error("invalid_accrual_result");
  if(after&&((row.paid_at===after.paidAt&&row.order_id===after.orderId)||Date.parse(row.paid_at)<Date.parse(after.paidAt)))throw Error("nonadvancing_accrual_cursor");
  return {paidAt:row.paid_at,orderId:row.order_id,commissionId:row.commission_id};
 },
 loadExpected:id=>call("context",[id]),
 paymentBatch:(after,limit)=>call("paymentBatch",[after,limit]),
 blockClearance:id=>call("block",[id]),
 recordAdjustment:e=>call("adjustment",[e.paymentId,e.eventId,e.adjustmentId,e.kind,e.amountMinor,e.currency,e.mode,e.digest,e.occurredAt]),
 recordClearance:e=>call("clearance",[e.paymentId,e.orderId,e.amountMinor,e.checkedAt,e.digest])
 };
}
export function createPsqlExecutor({env=process.env,role="bmw_affiliate_worker"}={}){
 if(!["bmw_affiliate_worker","bmw_affiliate_payout_worker"].includes(role))throw Error("worker_role_not_authorized");
 if(env.BMW_AFFILIATE_WORKER_ENABLED!=="true"||env.PGSSLMODE!=="verify-full"||!env.PGHOST||!env.PGUSER||!env.PGDATABASE)throw Error("worker_connection_not_authorized");
 // No secrets in argv, no shell, no query/error output in logs.
 const pgEnv=Object.fromEntries(["PATH","HOME","PGHOST","PGPORT","PGUSER","PGDATABASE","PGPASSWORD","PGSSLMODE","PGSSLROOTCERT","PGCONNECT_TIMEOUT"].filter(k=>typeof env[k]==="string").map(k=>[k,env[k]]));
 return query=>new Promise((resolve,reject)=>{
 const child=spawn("psql",["-X","-qAt","-w","-v","ON_ERROR_STOP=1"],{env:pgEnv,stdio:["pipe","pipe","ignore"]});
 let output="",failed=false;const fail=()=>{if(!failed){failed=true;reject(Error("worker_database_unavailable"));}};
 const timer=setTimeout(()=>{child.kill("SIGKILL");fail();},20000);
 child.stdout.on("data",b=>{output+=b.toString();if(output.length>65536){child.kill("SIGKILL");fail();}});
 child.on("error",fail);child.stdin.on("error",fail);
 child.on("close",code=>{clearTimeout(timer);if(failed)return;if(code!==0){fail();return;}try{resolve(JSON.parse(output.trim()));}catch{fail();}});
 child.stdin.end("begin;\nset local statement_timeout='15s';\nset local role "+role+";\n"+query+"\ncommit;\n");
 });
}
export function createAffiliateWorker({db,keyId,keySecret,enabled=false,providerCoverageAccepted=false,webhookSecret,merchantAccountId,fetchImpl=fetch}={}){
 const worker={
 async reconcile(paymentId){
 if(!enabled||!validPay(paymentId))return {clear:false,reason:"disabled_or_invalid"};
 try{
 const expected=await db.loadExpected(paymentId);
 if(expected?.paymentId!==paymentId||expected.mode!=="live")return {clear:false,reason:"untracked_payment"};
 const adjustments=await reconcileAffiliateAdjustments({expected,keyId,keySecret,blockClearance:db.blockClearance,recordAdjustment:db.recordAdjustment,fetchImpl});
 if(adjustments.recorded>0||adjustments.reason!=="complete_provider_coverage_unverified"||!providerCoverageAccepted)return {clear:false,reason:adjustments.reason,recorded:adjustments.recorded};
 const evidence=await readCompleteAffiliateClearance({expected,keyId,keySecret,fetchImpl});
 if(!evidence.clear)return evidence;
 return await db.recordClearance(evidence)===true?{clear:true,reason:"clearance_recorded"}:{clear:false,reason:"clearance_rejected"};
 }catch{return {clear:false,reason:"worker_failed"};}
 },
 event(rawBody,signature){return handleAffiliateProviderEvent({rawBody,signature,webhookSecret,merchantAccountId,keyId,keySecret,enabled,loadExpected:db.loadExpected,blockClearance:db.blockClearance,recordAdjustment:db.recordAdjustment,fetchImpl});}
 };
 return worker;
}
// One bounded pass, no hidden timer or scheduler. Advance cursor only after
// the caller has persisted the result. A new full pass catches late evidence.
export async function runAffiliatePaymentBatch({db,worker,after=null,limit=5}={}){
 if((after!==null&&!validPay(after))||!Number.isSafeInteger(limit)||limit<1||limit>20)throw Error("invalid_batch");
 const ids=await db.paymentBatch(after,limit);
 if(!Array.isArray(ids)||ids.length>limit||ids.some((id,i)=>!validPay(id)||(i===0?after!==null&&id<=after:id<=ids[i-1])))throw Error("invalid_payment_batch");
 const results=[];
 for(const id of ids){const result=await worker.reconcile(id);
 if(["worker_failed","block_failed","clearance_block_failed","adjustment_record_failed","reconciliation_failed","invalid_context","disabled_or_invalid"].includes(result.reason))throw Error("payment_batch_retry_required");
 results.push({paymentId:id,clear:result.clear===true,reason:result.reason,recorded:Number.isSafeInteger(result.recorded)?result.recorded:0});}
 return {results,nextCursor:ids.length===limit?ids.at(-1):null,complete:ids.length<limit};
}

// Bounded accrual pass; commit one order at a time and never skip a failed order.
export async function runAffiliateAccrualBatch({db,after=null,limit=5}={}){
 if(!Number.isSafeInteger(limit)||limit<1||limit>20)throw Error("invalid_accrual_limit");
 let cursor=after,processed=0,eligible=0;
 for(let i=0;i<limit;i++){
  const next=await db.accrueNext(cursor);
  if(next===null)return {processed,eligible,nextCursor:null,complete:true};
  processed++;if(next.commissionId)eligible++;
  cursor={paidAt:next.paidAt,orderId:next.orderId};
 }
 return {processed,eligible,nextCursor:cursor,complete:false};
}

export function createPayoutWorkerDatabase({execute}={}){
 if(typeof execute!=="function")throw Error("database_executor_required");
 const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
 return {
 async loadPayout(id){
 if(!uuid(id))throw Error("invalid_payout_id");
 return execute("select coalesce(private.bmw_affiliate_worker_payout_context("+literal(id)+"::uuid),'null'::jsonb);");
 },
 async recordTransfer(e){
 if(!uuid(e?.payoutId)||!uuid(e?.destinationId)||typeof e.bankReference!=="string"||! /^[A-Za-z0-9_-]{8,128}$/.test(e.bankReference)||!Number.isSafeInteger(e.amountMinor)||e.amountMinor<50000||e.currency!=="INR"||typeof e.digest!=="string"||! /^[a-f0-9]{64}$/.test(e.digest)||typeof e.transferredAt!=="string"||!Number.isFinite(Date.parse(e.transferredAt)))throw Error("invalid_transfer_evidence");
 const values=[e.payoutId,e.destinationId,e.bankReference,e.amountMinor,e.digest,e.transferredAt],types=["uuid","uuid","text","bigint","text","timestamptz"];
 return execute("select to_jsonb(private.bmw_affiliate_record_verified_transfer("+values.map((v,i)=>literal(v)+"::"+types[i]).join(",")+"));");
 }
 };
}

import {runFinanceV2RefundSubmission} from "./finance-v2-refund-submission-handler-draft.mjs";
import {runFinanceV2RefundRecovery} from "./finance-v2-refund-recovery-handler-draft.mjs";
// Only the isolated server-side RPCs may authorize this transport. General release and email flags are untouched.
export async function runSingleRefund({body,config,userClient,admin,providerGet,fetchImpl=fetch}){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).sort().join(",")!=="action,requestId"||!["single-submit-refund","single-recover-refund"].includes(body.action)||typeof body.requestId!=="string")return {status:400,body:{error:"single_refund_invalid"}};
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.lane!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return {status:503,body:{error:"single_refund_closed"}};
 const submit=body.action==="single-submit-refund";
 const names=submit?{"finance_v2_prepare_refund_submission":"finance_v2_single_refund_prepare","finance_v2_claim_refund_submission":"finance_v2_single_refund_claim"}:{"finance_v2_refund_recovery_target":"finance_v2_single_refund_recovery_target"};
 const scopedClient={rpc:async(name,args)=>{
  if(!Object.hasOwn(names,name)||args?.p_request!==body.requestId)return {error:true};
  const result=await userClient.rpc(names[name],args);
  if(!result.error&&name!=="finance_v2_claim_refund_submission"&&(result.data?.amount_minor!==24900||result.data?.captured_minor!==24900||result.data?.baseline_refunded_minor!==0))return {error:true};
  return result;
 }};
 const normalized={action:submit?"submit-refund":"recover-refund",requestId:body.requestId};
 // These transport flags authorize only the scoped adapter above; all provider writes require a committed one-time scoped permit.
 return submit?runFinanceV2RefundSubmission({body:normalized,config:{...config,executionFlag:"true"},userClient:scopedClient,providerGet,fetchImpl}):runFinanceV2RefundRecovery({body:normalized,config:{...config,recoveryFlag:"true"},userClient:scopedClient,admin,providerGet});
}

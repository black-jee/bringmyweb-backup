// Operator-only, one existing deletion job; never creates jobs or deletes Auth.
import {resumeAccountDeletion} from "../supabase/functions/_shared/account-deletion.ts";
import {createR2DeletionGate} from "../supabase/functions/_shared/r2-deletion-gate.mjs";
const TESTING="https://vctyqqzedytovfsayqae.supabase.co";
const PRODUCTION="https://gttcbcmwibafbvkebhhh.supabase.co";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function validateRecoveryRequest(url:string,userId:string,confirmation:string){
 if(url!==TESTING&&url!==PRODUCTION)throw Error("invalid_recovery_environment");
 if(!UUID.test(userId)||confirmation!=="RESUME:"+userId)throw Error("invalid_recovery_confirmation");
 // The Production private-only candidate has not been released.
 if(url===PRODUCTION)throw Error("production_recovery_not_released");
 return {url,userId};
}
export async function recoverExistingDeletion(config:{url:string;userId:string;confirmation:string;endpoint?:string;token?:string;createAdmin:()=>any;fetcher?:typeof fetch}){
 const {url,userId}=validateRecoveryRequest(config.url,config.userId,config.confirmation);
 const admin=config.createAdmin();
 const gate=createR2DeletionGate({supabaseUrl:url,endpoint:config.endpoint,token:config.token,fetcher:config.fetcher});
 if(typeof gate!=="function")throw Error("mandatory_r2_gate_missing");
 // SQL resume RPC independently proves Auth absence and existing job.
 // The supplied interface excludes every auth/admin method by construction.
 await resumeAccountDeletion({rpc:admin.rpc.bind(admin),storage:admin.storage},userId,gate);
 return {code:"existing_deletion_recovered"};
}

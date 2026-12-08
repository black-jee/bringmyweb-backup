import React,{useRef,useState} from "react";
import AffiliateManualTransfer from "./AffiliateManualTransfer.jsx";
export default function AffiliatePayoutReview({payout,supabase,onUpdated,enabled=false}){
 const [action,setAction]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef(false);
 const status=payout.payout_status;
 const blocked=payout.has_adjustment||payout.has_recovery_debt;
 async function submit(){
 if(!enabled||lock.current||!action)return;
 if(action==="reviewing"&&(status!=="requested"||blocked))return;
 if(["cancelled","rejected"].includes(action)&&status!=="requested")return;
 if(action==="settle"&&status!=="reviewing")return;
 lock.current=true;setBusy(true);setError("");
 try{
 const {data:assurance,error:assuranceError}=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
 if(assuranceError||assurance?.currentLevel!=="aal2")throw Error("mfa_required");
 const result=action==="settle"?await supabase.rpc("bmw_affiliate_owner_settle_payout",{p_id:payout.payout_id}):await supabase.rpc("bmw_affiliate_owner_review_payout",{p_id:payout.payout_id,p_expected:"requested",p_next:action});
 if(result.error||result.data!==(action==="settle"?true:action))throw Error("payout_review_failed");
 setAction("");onUpdated?.();
 }catch{setError("Action unavailable. Refresh and verify current payout status and evidence.");}
 finally{lock.current=false;setBusy(false);}
 }
 if(!enabled)return null;
 return <div className="bmw-affiliate-payout-actions">
 {status==="requested"&&<><button type="button" disabled={busy||blocked} onClick={()=>setAction("reviewing")}>Begin review</button><button type="button" disabled={busy} onClick={()=>setAction("rejected")}>Reject request</button><button type="button" disabled={busy} onClick={()=>setAction("cancelled")}>Cancel request</button></>}
 {status==="reviewing"&&<AffiliateManualTransfer payout={payout} supabase={supabase} onUpdated={onUpdated}/>}
 {action&&<div><p>{action==="settle"?"Record only an independently verified transfer already completed. This action does not send money.":action==="reviewing"?"Begin review only. This does not authorize or initiate a transfer.":"Release the reservation only if no external transfer has begun."}</p><button type="button" disabled={busy} onClick={submit}>Confirm {action}</button><button type="button" disabled={busy} onClick={()=>setAction("")}>Go back</button></div>}
 {error&&<p role="alert">{error}</p>}
 </div>;
}

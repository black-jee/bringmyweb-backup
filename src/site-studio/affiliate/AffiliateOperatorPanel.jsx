import React,{useEffect,useState,useRef} from "react";
import "./affiliate-dashboard.css";
import AffiliatePayoutReview from "./AffiliatePayoutReview.jsx";
import AffiliateCommissionReview from "./AffiliateCommissionReview.jsx";
import AffiliateManualOwner from "./AffiliateManualOwner.jsx";
export default function AffiliateOperatorPanel({supabase,enabled=false,userId}){
 const enrollmentOnly=import.meta.env.VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW==="true";
 const payoutActionsEnabled=!enrollmentOnly&&import.meta.env.VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED==="true";
 const [state,setState]=useState({loading:true,applications:[],payouts:[],error:false});
 const [revision,setRevision]=useState(0);
 const [mfa,setMfa]=useState({factorId:"",code:"",error:"",required:false});
 const [reason,setReason]=useState("");
 const [selected,setSelected]=useState("");
 const [busy,setBusy]=useState(false);
 const pending=useRef(false);
 useEffect(()=>{let active=true;if(!enabled||!userId)return;
 setState({loading:true,applications:[],payouts:[],error:false});
 (async()=>{try{
 const assurance=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
 if(assurance.error)throw Error("assurance_unavailable");
 if(assurance.data?.currentLevel!=="aal2"){
  const factors=await supabase.auth.mfa.listFactors();
  if(!active)return;
  const verified=factors.data?.totp?.find(f=>f.status==="verified");
  setMfa({required:true,factorId:verified?.id||"",code:"",error:factors.error?"Unable to load MFA factors.":""});
  setState({loading:false,applications:[],payouts:[],error:false});return;
 }
 if(active)setMfa({required:false,factorId:"",code:"",error:""});
 const [a,p]=await Promise.all([supabase.rpc("bmw_affiliate_owner_applications",{p_limit:50}),enrollmentOnly?Promise.resolve({data:[],error:null}):supabase.rpc("bmw_affiliate_owner_queue",{p_limit:50})]);
 if(a.error||p.error||!Array.isArray(a.data)||!Array.isArray(p.data))throw Error("operator_unavailable");
 if(active)setState({loading:false,applications:a.data,payouts:p.data,error:false});
 }catch{if(active)setState({loading:false,applications:[],payouts:[],error:true});}})();
 return()=>{active=false;};
 },[supabase,enabled,userId,revision,enrollmentOnly]);
 async function verifyMfa(e){
 e.preventDefault();if(pending.current||!mfa.factorId||!/^\d{6}$/.test(mfa.code))return;
 pending.current=true;setBusy(true);
 try{
 const result=await supabase.auth.mfa.challengeAndVerify({factorId:mfa.factorId,code:mfa.code});
 if(result.error)throw Error("mfa_failed");
 setMfa({required:false,factorId:"",code:"",error:""});setRevision(v=>v+1);
 }catch{setMfa(v=>({...v,code:"",error:"Verification failed. Try a current authenticator code."}));}
 finally{pending.current=false;setBusy(false);}
 }
 async function approve(){
 if(pending.current||!selected||reason.trim().length<5||reason.trim().length>500)return;
 pending.current=true;setBusy(true);
 try{const result=await supabase.rpc("bmw_affiliate_transition_account",{p_id:selected,p_expected:"pending",p_next:"active",p_reason:reason.trim()});
 if(result.error||result.data!=="active")throw Error("approval_failed");
 setSelected("");setReason("");setRevision(v=>v+1);
 }catch{setState(s=>({...s,error:true}));}finally{pending.current=false;setBusy(false);}
 }
 if(!enabled||!userId)return null;
 if(mfa.required)return <section className="bmw-affiliate" aria-label="Affiliate owner verification"><h1>Verify your owner session</h1><p>Affiliate management requires multi-factor authentication.</p>{mfa.factorId?<form onSubmit={verifyMfa}><label>Authenticator code<input autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={mfa.code} onChange={e=>setMfa(v=>({...v,code:e.target.value.replace(/[^0-9]/g,"")}))}/></label><button disabled={busy||mfa.code.length!==6}>Verify</button></form>:<p>No verified authenticator is available. Configure MFA through the approved account security process.</p>}{mfa.error&&<p role="alert">{mfa.error}</p>}<button disabled={busy} onClick={()=>setRevision(v=>v+1)}>Retry</button></section>;
 return <section className="bmw-affiliate" aria-label="Affiliate operator review"><h1>Affiliate review</h1>{enrollmentOnly&&<p role="status">Testing001 enrollment review only. No commissions, withdrawal requests or payouts can be created.</p>}
 <button disabled={busy||state.loading} onClick={()=>setRevision(v=>v+1)}>Refresh</button>
 {state.loading?<p role="status">Loading review queue…</p>:state.error?<p role="alert">Review unavailable. Verify owner access and try again.</p>:<>
 <article><h2>Pending applications (latest 50)</h2>{state.applications.length===0?<p>No pending applications.</p>:state.applications.map(a=><p key={a.affiliate_id}><button disabled={busy} onClick={()=>{setSelected(a.affiliate_id);setReason("");}}>{a.affiliate_id}</button></p>)}
 {selected&&<div><p>Selected application: {selected}</p><label>Approval reason<input value={reason} maxLength={500} onChange={e=>setReason(e.target.value)}/></label><button disabled={busy||reason.trim().length<5} onClick={approve}>Approve application</button><button disabled={busy} onClick={()=>setSelected("")}>Cancel</button></div>}</article>
 {payoutActionsEnabled&&<AffiliateManualOwner key={userId} supabase={supabase} enabled onUpdated={()=>setRevision(v=>v+1)}/>}
 {payoutActionsEnabled&&<AffiliateCommissionReview key={userId} supabase={supabase} enabled={payoutActionsEnabled}/>}
 {!enrollmentOnly&&<article><h2>Latest 50 payout requests</h2>{state.payouts.length===0?<p>No payouts.</p>:state.payouts.map(p=><div key={p.payout_id}><p>{p.payout_id} · ₹{(Number(p.amount_minor)/100).toFixed(2)} · {p.payout_status}{p.has_adjustment?" · Adjustment recorded":""}{p.has_recovery_debt?" · Recovery debt":""}</p><AffiliatePayoutReview payout={p} supabase={supabase} enabled={payoutActionsEnabled} onUpdated={()=>setRevision(v=>v+1)}/></div>)}<p>No transfer is initiated by this dashboard. Manual transfers require your bank confirmation and a unique transaction reference.</p></article>}</>}
 </section>;
}

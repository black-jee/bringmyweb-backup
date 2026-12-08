import React,{useEffect,useState,useRef} from "react";
import "./affiliate-dashboard.css";
export default function AffiliateOperatorPanel({supabase,enabled=false,userId}){
 const [state,setState]=useState({loading:true,applications:[],payouts:[],error:false});
 const [revision,setRevision]=useState(0);
 const [reason,setReason]=useState("");
 const [selected,setSelected]=useState("");
 const [busy,setBusy]=useState(false);
 const pending=useRef(false);
 useEffect(()=>{let active=true;if(!enabled||!userId)return;
 setState({loading:true,applications:[],payouts:[],error:false});
 (async()=>{try{
 const assurance=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
 if(assurance.error||assurance.data?.currentLevel!=="aal2")throw Error("assurance_required");
 const [a,p]=await Promise.all([supabase.rpc("bmw_affiliate_owner_applications",{p_limit:50}),supabase.rpc("bmw_affiliate_owner_queue",{p_limit:50})]);
 if(a.error||p.error||!Array.isArray(a.data)||!Array.isArray(p.data))throw Error("operator_unavailable");
 if(active)setState({loading:false,applications:a.data,payouts:p.data,error:false});
 }catch{if(active)setState({loading:false,applications:[],payouts:[],error:true});}})();
 return()=>{active=false;};
 },[supabase,enabled,userId,revision]);
 async function approve(){
 if(pending.current||!selected||reason.trim().length<5||reason.trim().length>500)return;
 pending.current=true;setBusy(true);
 try{const result=await supabase.rpc("bmw_affiliate_transition_account",{p_id:selected,p_expected:"pending",p_next:"active",p_reason:reason.trim()});
 if(result.error||result.data!=="active")throw Error("approval_failed");
 setSelected("");setReason("");setRevision(v=>v+1);
 }catch{setState(s=>({...s,error:true}));}finally{pending.current=false;setBusy(false);}
 }
 if(!enabled||!userId)return null;
 return <section className="bmw-affiliate" aria-label="Affiliate operator review"><h1>Affiliate review</h1>
 <button disabled={busy||state.loading} onClick={()=>setRevision(v=>v+1)}>Refresh</button>
 {state.loading?<p role="status">Loading review queue…</p>:state.error?<p role="alert">Review unavailable. Verify owner access and try again.</p>:<>
 <article><h2>Pending applications (latest 50)</h2>{state.applications.length===0?<p>No pending applications.</p>:state.applications.map(a=><p key={a.affiliate_id}><button disabled={busy} onClick={()=>{setSelected(a.affiliate_id);setReason("");}}>{a.affiliate_id}</button></p>)}
 {selected&&<div><p>Selected application: {selected}</p><label>Approval reason<input value={reason} maxLength={500} onChange={e=>setReason(e.target.value)}/></label><button disabled={busy||reason.trim().length<5} onClick={approve}>Approve application</button><button disabled={busy} onClick={()=>setSelected("")}>Cancel</button></div>}</article>
 <article><h2>Latest 50 payout requests</h2>{state.payouts.length===0?<p>No payouts.</p>:state.payouts.map(p=><p key={p.payout_id}>{p.payout_id} · ₹{(Number(p.amount_minor)/100).toFixed(2)} · {p.payout_status}{p.has_adjustment?" · Adjustment recorded":""}{p.has_recovery_debt?" · Recovery debt":""}</p>)}<p>Transfers and settlements are not enabled.</p></article></>}
 </section>;
}
